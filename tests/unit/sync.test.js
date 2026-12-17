import { describe, it, expect, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);

beforeEach(() => {
  win = loadApp({ now: "2026-03-11T09:30:00" });
  ev(
    'Cloud.uid="owner-1"; Cloud.deviceId="dev-1"; Cloud.meta={}; window.__fbApi={serverTs:()=>"SERVER_TIME"}; S.tasks=[]; S.notes=[]; S.trash=[];',
  );
});

describe("Cloud.envelope", () => {
  it("adds the fields the Firestore rules check", () => {
    const d = ev(
      'Cloud.envelope({id:"t1",title:"A",_rev:9,_owner:"x"},2,false)',
    );
    expect(d._owner).toBe("owner-1");
    expect(d._schema).toBe(1);
    expect(d._rev).toBe(3);
    expect(Number.isInteger(d._rev)).toBe(true);
    expect(typeof d._uAt).toBe("number");
    expect(d._del).toBeNull();
    expect(d.title).toBe("A");
  });

  it("marks a soft delete with a time", () => {
    const d = ev('Cloud.envelope({id:"t1"},0,true)');
    expect(typeof d._del).toBe("number");
    expect(d._rev).toBe(1);
  });
});

describe("Cloud.mergeKind", () => {
  it("adds a new remote record without sync fields", () => {
    ev(
      'Cloud.mergeKind("tasks",[{id:"t1",data:{id:"t1",title:"Cloud task",_rev:1,_owner:"owner-1",_schema:1,_uAt:1}}])',
    );
    const tasks = ev("S.tasks");
    expect(tasks.length).toBe(1);
    expect(tasks[0].title).toBe("Cloud task");
    expect(tasks[0]._owner).toBeUndefined();
  });

  it("takes a newer revision and ignores an older one", () => {
    ev('Cloud.mergeKind("tasks",[{id:"t1",data:{id:"t1",title:"v2",_rev:2}}])');
    ev('Cloud.mergeKind("tasks",[{id:"t1",data:{id:"t1",title:"v1",_rev:1}}])');
    expect(ev("S.tasks[0].title")).toBe("v2");
    ev('Cloud.mergeKind("tasks",[{id:"t1",data:{id:"t1",title:"v3",_rev:3}}])');
    expect(ev("S.tasks[0].title")).toBe("v3");
  });

  it("moves a tombstoned record to the trash once", () => {
    ev('S.tasks=[{id:"t1",title:"Doomed"}]');
    const tomb =
      '[{id:"t1",data:{id:"t1",title:"Doomed",_rev:2,_del:1700000000000}}]';
    ev(`Cloud.mergeKind("tasks",${tomb})`);
    ev(`Cloud.mergeKind("tasks",${tomb})`);
    expect(ev("S.tasks.length")).toBe(0);
    const trash = ev("S.trash");
    expect(trash.length).toBe(1);
    expect(trash[0].kind).toBe("tasks");
    expect(trash[0].item.title).toBe("Doomed");
  });

  it("queues a conflict for long notes edited on both sides", () => {
    ev(
      'S.notes=[{id:"n1",body:"local edit"}]; Cloud.meta[Cloud.docKey("notes","n1")]={rev:1,hash:"old"}; Cloud.conflicts=[];',
    );
    ev("Cloud.queueConflict=function(k,id){this.conflicts.push({k,id});}");
    ev(
      'Cloud.mergeKind("notes",[{id:"n1",data:{id:"n1",body:"cloud edit",_rev:2}}])',
    );
    expect(ev("S.notes[0].body")).toBe("local edit");
    expect(ev("Cloud.conflicts.length")).toBe(1);
  });
});

describe("Cloud.prefsDoc", () => {
  it("leaves out preferences that are not set, so Firestore accepts the settings doc", () => {
    ev("delete S.blockTemplates; S.autoBuffer = false;");
    const keys = ev("Object.keys(Cloud.prefsDoc())");
    expect(keys).not.toContain("blockTemplates");
    expect(keys).toContain("autoBuffer");
    expect(
      ev("Object.values(Cloud.prefsDoc()).some(v => v === undefined)"),
    ).toBe(false);
    ev(
      'S.blockTemplates = [{ title: "GRE drill", dur: 60, domain: "GRE Physics" }]',
    );
    expect(ev("Cloud.prefsDoc().blockTemplates.length")).toBe(1);
  });
});

describe("Cloud.fsSafe (Firestore stores no list inside a list)", () => {
  it("turns an inner list into an object and leaves the rest alone", () => {
    const d = ev(
      'Cloud.envelope({id:"s1",minutes:50,tags:["a","b"],pauses:[[1,2],[3,4]],meta:{grid:[[5]]}},0,false)',
    );
    expect(d.pauses).toEqual([
      { 0: 1, 1: 2 },
      { 0: 3, 1: 4 },
    ]);
    expect(d.meta.grid).toEqual([{ 0: 5 }]);
    expect(d.tags).toEqual(["a", "b"]);
    expect(d.minutes).toBe(50);
  });

  it("keeps a paused session's upload free of lists inside lists", () => {
    ev(
      'S.focusSessions=[{id:"s1",date:"2026-03-11",minutes:50,startedAt:1,endedAt:2,pauses:[[1000,61000]]}]',
    );
    ev("S.focusSessions=normalizeState(S).focusSessions");
    const d = ev("Cloud.envelope(S.focusSessions[0],0,false)");
    const nested = (v) =>
      Array.isArray(v)
        ? v.some((x) => Array.isArray(x) || nested(x))
        : v && typeof v === "object"
          ? Object.values(v).some(nested)
          : false;
    expect(nested(d)).toBe(false);
    expect(d.pauses).toEqual([{ s: 1000, e: 61000 }]);
  });
});

describe("pausePair", () => {
  it("reads every saved shape of a pause", () => {
    expect(ev("pausePair([10,20])")).toEqual([10, 20]);
    expect(ev("pausePair({s:10,e:20})")).toEqual([10, 20]);
    expect(ev('pausePair({"0":10,"1":20})')).toEqual([10, 20]);
    expect(ev("pausePair({s:20,e:10})")).toBeNull();
    expect(ev("pausePair(null)")).toBeNull();
  });
});
