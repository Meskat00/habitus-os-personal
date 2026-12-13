import { describe, it, expect, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);

beforeEach(() => {
  win = loadApp({ now: "2026-03-11T09:30:00" });
});

describe("normalizeState", () => {
  it("fills every missing section of an empty object", () => {
    const st = ev("normalizeState({})");
    const kinds = ev("ENTITY_KINDS");
    for (const k of kinds) expect(Array.isArray(st[k]), k).toBe(true);
    expect(st.quantum.framework).toBe("qiskit");
    expect(typeof st.scoreWeights.execution).toBe("number");
    expect(typeof st.theme).toBe("object");
  });

  it("keeps existing records and maps old score-weight names", () => {
    const st = ev(`normalizeState({tasks:[{id:"t1",title:"Keep me",priority:"high"}],
      scoreWeights:{habits:7,tasks:9,journal:1}})`);
    expect(st.tasks[0].title).toBe("Keep me");
    expect(st.scoreWeights.wellbeing).toBe(7);
    expect(st.scoreWeights.execution).toBe(9);
    expect(st.scoreWeights.journal).toBeUndefined();
  });

  it("replaces a broken quantum framework with the default", () => {
    const st = ev('normalizeState({quantum:{framework:"nope"}})');
    expect(st.quantum.framework).toBe("qiskit");
  });
});

describe("validateImport", () => {
  it("rejects something that is not an object", () => {
    expect(ev("validateImport(null)").errors.length).toBeGreaterThan(0);
    expect(ev('validateImport("text")').errors.length).toBeGreaterThan(0);
  });

  it("accepts a plain state backup and counts records", () => {
    const rep = ev(`validateImport({tasks:[{id:"t1",title:"A",priority:"med",done:false}],
      habits:[{id:"h1",name:"Walk",history:{}}]})`);
    expect(rep.errors).toEqual([]);
    expect(rep.counts.tasks).toBe(1);
    expect(rep.counts.habits).toBe(1);
  });

  it("accepts the {state:...} wrapper", () => {
    const rep = ev('validateImport({state:{tasks:[{id:"t1",title:"A"}]}})');
    expect(rep.errors).toEqual([]);
    expect(rep.counts.tasks).toBe(1);
  });

  it("refuses a section that is not an array", () => {
    const rep = ev('validateImport({tasks:{id:"t1"}})');
    expect(rep.errors.join(" ")).toMatch(/tasks/);
  });

  it("refuses duplicate ids and missing ids", () => {
    expect(ev('validateImport({tasks:[{id:"a",title:"x"},{id:"a",title:"y"}]})').errors.join(" ")).toMatch(/Duplicate/);
    expect(ev('validateImport({tasks:[{title:"x"}]})').errors.join(" ")).toMatch(/id/);
  });

  it("refuses more than 5,000 records in one section", () => {
    const rep = ev('validateImport({tasks:Array.from({length:5001},(_,i)=>({id:"t"+i,title:"x"}))})');
    expect(rep.errors.join(" ")).toMatch(/5,000/);
  });

  it("warns about unknown sections but still imports", () => {
    const rep = ev('validateImport({tasks:[],somethingElse:1})');
    expect(rep.errors).toEqual([]);
    expect(rep.warnings.join(" ")).toMatch(/somethingElse/);
  });

  it("reads the v3 export format", () => {
    const rep = ev('validateImport({v:3,kinds:{tasks:[{id:"t1",title:"A"}]},prefs:{identity:"me"}})');
    expect(rep.errors).toEqual([]);
    expect(rep.counts.tasks).toBe(1);
    expect(rep.state.identity).toBe("me");
  });
});

describe("migrateLegacy", () => {
  it("returns nothing when there is no old data", () => {
    expect(ev("migrateLegacy()")).toBeFalsy();
  });

  it("brings habits and tasks over from an old key", () => {
    win.localStorage.setItem(
      "habitus-os:v1",
      JSON.stringify({
        habits: [{ id: "h1", title: "Read", days: { "2026-03-10": true } }],
        tasks: [{ text: "Old task", dueDate: "2026-03-12", topPriority: true }],
        identity: "Physicist",
      }),
    );
    const st = ev("migrateLegacy()");
    expect(st.onboarded).toBe(true);
    expect(st.habits[0].name).toBe("Read");
    expect(st.habits[0].history["2026-03-10"]).toBe(true);
    expect(st.tasks[0].title).toBe("Old task");
    expect(st.tasks[0].due).toBe("2026-03-12");
    expect(st.tasks[0].top).toBe(true);
    expect(st.identity).toBe("Physicist");
  });

  it("ignores a broken old key", () => {
    win.localStorage.setItem("habitus-os:v1", "{not json");
    expect(() => ev("migrateLegacy()")).not.toThrow();
  });
});
