import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-12-14";
const TM = "2026-12-15";
const task = (o) =>
  JSON.stringify(
    Object.assign(
      {
        priority: "med",
        due: "",
        done: false,
        doneDate: "",
        createdAt: D,
        mustWin: false,
        top: false,
      },
      o,
    ),
  );

beforeAll(() => {
  win = loadApp({ now: "2026-12-14T09:00:00", skip: ["js/boot.js"] });
  ev(
    "{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}",
  );
});
beforeEach(() => {
  ev(`S.tasks.length=0;S.highlights={};`);
});

describe("today's one thing", () => {
  it("uses the named one thing, with the task's live title and state", () => {
    ev(
      `S.tasks.push(${task({ id: "a", title: "Draft statement" })});S.highlights["${D}"]={title:"old",taskId:"a",done:false};`,
    );
    expect(ev(`oneThing("${D}")`)).toMatchObject({
      title: "Draft statement",
      taskId: "a",
      done: false,
    });
    ev(`byId(S.tasks,"a").done=true;`);
    expect(ev(`oneThing("${D}").done`)).toBe(true);
  });

  it("keeps a typed one thing with no task", () => {
    ev(`S.highlights["${D}"]={title:"Call the lab",taskId:null,done:false};`);
    expect(ev(`oneThing("${D}")`)).toMatchObject({
      title: "Call the lab",
      taskId: null,
    });
  });

  it("falls back to an older must-win task today, but never to another day's one thing", () => {
    ev(`S.tasks.push(${task({ id: "t", title: "Tomorrow's", mustWin: true })},${task({ id: "m", title: "Legacy", mustWin: true })});
        S.highlights["${TM}"]={title:"",taskId:"t",done:false};`);
    expect(ev(`oneThing("${D}").taskId`)).toBe("m");
    expect(ev(`oneThing("${TM}").taskId`)).toBe("t");
    ev(`byId(S.tasks,"m").due="${TM}"`);
    expect(ev(`oneThing("${D}")`)).toBeNull();
  });

  it("setting today's one thing retires older must-win flags", () => {
    ev(
      `S.tasks.push(${task({ id: "x", title: "Old", mustWin: true })},${task({ id: "y", title: "New" })});oneThingSet("${D}",{taskId:"y"});`,
    );
    expect(ev(`byId(S.tasks,"x").mustWin`)).toBe(false);
    expect(ev(`byId(S.tasks,"y").mustWin`)).toBe(true);
    expect(ev(`isOneThingTask(byId(S.tasks,"y"))`)).toBe(true);
    expect(ev(`oneThingSet("${D}",{title:"  "})`)).toBe(false);
  });

  it("clearing keeps the planned mark from Plan my day", () => {
    ev(
      `S.highlights["${D}"]={title:"X",taskId:null,done:false,planned:true};oneThingClear("${D}")`,
    );
    expect(ev(`S.highlights["${D}"]`)).toEqual({
      title: "",
      taskId: null,
      done: false,
      planned: true,
    });
    expect(ev(`oneThing("${D}")`)).toBeNull();
    ev(
      `S.highlights["${TM}"]={title:"Y",taskId:null,done:false};oneThingClear("${TM}")`,
    );
    expect(ev(`S.highlights["${TM}"]`)).toBeUndefined();
  });

  it("counts a progress day only when that day's one thing was done that day", () => {
    ev(`S.tasks.push(${task({ id: "d", title: "Done later", done: true, doneDate: TM })});
        S.highlights["${D}"]={title:"",taskId:"d",done:false};`);
    expect(ev(`oneThingDoneOn("${D}")`)).toBe(false);
    ev(`S.highlights["${TM}"]={title:"",taskId:"d",done:false};`);
    expect(ev(`oneThingDoneOn("${TM}")`)).toBe(true);
  });
});

describe("Inbox", () => {
  it("lists open tasks with no date, newest first, and badges the sidebar", () => {
    ev(`S.tasks.push(${task({ id: "1", title: "Old idea", createdAt: "2026-12-01" })},${task({ id: "2", title: "New idea" })},
        ${task({ id: "3", title: "Dated", due: D })},${task({ id: "4", title: "Finished", done: true })});`);
    expect(ev("inboxTasks().map(t=>t.id)")).toEqual(["2", "1"]);
    expect(ev('navBadge("inbox")')).toBe(2);
    ev('go("inbox")');
    expect(win.document.querySelector("#view h1").textContent).toBe("Inbox");
    expect(win.document.querySelectorAll("#ibList .ib-row")).toHaveLength(2);
    expect(
      win.document.querySelector('#nav [data-route="inbox"] .nav-badge')
        .textContent,
    ).toBe("2");
  });

  it("gives a task a day from the Inbox", () => {
    ev(`S.tasks.push(${task({ id: "z", title: "Sort me" })});go("inbox");`);
    win.document
      .querySelector('[data-action="ib-date"][data-id="z"][data-v="tomorrow"]')
      .click();
    expect(ev('byId(S.tasks,"z").due')).toBe(TM);
    expect(win.document.querySelectorAll("#ibList .ib-row")).toHaveLength(0);
    ev(`byId(S.tasks,"z").due="";Actions["ib-date"](null,{id:"z",v:"week"})`);
    expect(ev('byId(S.tasks,"z").due')).toBe("2026-12-21");
    ev('go("today")');
  });
});

describe("task dialog", () => {
  it("saves edits to the real task and can make it today's one thing", () => {
    ev(
      `S.tasks.push(${task({ id: "e", title: "Before" })});taskModal(byId(S.tasks,"e"));`,
    );
    const f = win.document.getElementById("mForm");
    f.querySelector('[name="title"]').value = "After";
    f.querySelector('[name="oneThing"]').checked = true;
    ev("Modal.submit()");
    expect(ev('byId(S.tasks,"e").title')).toBe("After");
    expect(ev(`oneThing("${D}").taskId`)).toBe("e");
    expect(win.document.querySelector('[name="top"]')).toBeNull();
  });
});

describe("normalizeState", () => {
  it("folds old top-priority tasks into high priority", () => {
    const st = ev(
      `normalizeState({tasks:[${task({ id: "p", title: "Was top", top: true, priority: "low" })}]})`,
    );
    expect(st.tasks[0]).toMatchObject({ top: false, priority: "high" });
  });
});

describe("keyboard", () => {
  it("maps G then a place letter to that place's first page", () => {
    const keys = ev("GO_KEYS");
    expect(keys).toMatchObject({
      t: "today",
      p: "planner",
      s: "learn/quantum",
      a: "apps",
      c: "studio",
      r: "journal",
    });
    for (const g of ev("NAV.map(g=>[g.key,g.children[0].id])"))
      expect(keys[g[0]]).toBe(g[1]);
  });
});
