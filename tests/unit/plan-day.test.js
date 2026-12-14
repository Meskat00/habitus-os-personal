import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:00:00" });
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;S.highlights={};
      S.workHours={start:540,end:1020};S.dayEnd=1320;S.breakPrefs={between:10,long:15,longAfter:90};`);
});

describe("smart replan", () => {
  it("never moves fixed, done, logged or break blocks, and respects breaks and day end", () => {
    const plan = ev(`rpPlan("${D}",600,pdPrefs(),[
      {id:"fixed1",date:"${D}",title:"Class",start:660,dur:60,fixed:true,actualStart:null},
      {id:"done1",date:"${D}",title:"Done",start:540,dur:60,done:true,actualStart:540},
      {id:"log1",date:"${D}",title:"Slept",start:0,dur:420,logged:true,actualStart:0},
      {id:"brk",date:"${D}",title:"Break",start:780,dur:30,buffer:true,actualStart:null},
      {id:"a",date:"${D}",title:"A",start:540,dur:60,actualStart:null},
      {id:"b",date:"${D}",title:"B",start:600,dur:60,actualStart:null}
    ])`);
    const movedIds = plan.moves.map((m) => m.id);
    expect(movedIds).not.toContain("fixed1");
    expect(movedIds).not.toContain("done1");
    expect(movedIds).not.toContain("log1");
    expect(movedIds).not.toContain("brk");
    // a starts at 10:00 (now), b after a + 10 min break, neither overlaps the fixed class at 11:00
    const a = plan.moves.find((m) => m.id === "a");
    expect(a.to).toBe(600);
    for (const m of plan.moves) expect(m.to + m.dur).toBeLessThanOrEqual(1320);
  });

  it("puts what cannot fit before day end into unfit", () => {
    const plan = ev(`rpPlan("${D}",1260,pdPrefs(),[
      {id:"x",date:"${D}",title:"X",start:900,dur:120,actualStart:null}
    ])`);
    expect(plan.unfit).toEqual(["x"]);
    expect(plan.moves).toEqual([]);
  });
});

describe("estimate calibration", () => {
  function seedCal() {
    ev(`S.timelineBlocks.push(
      ...[1,2,3].map(i=>({id:"w"+i,date:"2026-03-0"+i,title:"Writing paper draft",domain:"Writing",
        start:540,dur:60,done:true,actualStart:540,actualEnd:615,buffer:false,logged:false})),
      ...[1,2,3].map(i=>({id:"g"+i,date:"2026-03-0"+i,title:"General admin",domain:"General",
        start:540,dur:60,done:true,actualStart:540,actualEnd:600,buffer:false,logged:false}))
    )`);
  }
  it("uses the median, needs 3 samples, and prefers title over domain", () => {
    seedCal();
    const byTitle = ev(
      `calFor({title:"Writing paper draft 2",domain:"General"})`,
    );
    expect(byTitle.basis).toBe("title");
    expect(byTitle.ratio).toBeCloseTo(1.25);
    expect(byTitle.n).toBe(3);
    expect(ev(`calFor({title:"Something new",domain:"Nowhere"})`)).toBeNull();
  });
  it("clamps extreme ratios", () => {
    ev(`S.timelineBlocks.push(...[1,2,3].map(i=>({id:"z"+i,date:"2026-03-0"+i,title:"Slow thing",
      domain:"Slow",start:540,dur:10,done:true,actualStart:540,actualEnd:900,buffer:false,logged:false})))`);
    expect(ev(`calFor({title:"Other",domain:"Slow"}).ratio`)).toBe(2.5);
  });
});

describe("plan-my-day placement", () => {
  it("respects existing blocks and puts the highlight first", () => {
    const r = ev(`pdPlace([
      {id:"low",title:"Email",dur:30,energy:"low"},
      {id:"hl",title:"Highlight",dur:60,energy:"med",highlight:true},
      {id:"hi",title:"Deep",dur:60,energy:"high"}
    ],"${D}",480,pdPrefs(),[{id:"e",date:"${D}",title:"Class",start:540,dur:60}])`);
    expect(r.placed[0].id).toBe("hl");
    expect(r.placed[0].start).toBe(600); // after the 9-10 class, highlight in first free slot
    expect(r.placed.map((x) => x.id)).toEqual(["hl", "hi", "low"]);
    expect(r.unfit).toEqual([]);
  });
  it("reports what does not fit in working hours", () => {
    const r = ev(
      `pdPlace([{id:"big",title:"Big",dur:600,energy:"med"}],"${D}",480,pdPrefs(),[])`,
    );
    expect(r.placed).toEqual([]);
    expect(r.unfit.map((x) => x.id)).toEqual(["big"]);
  });
});

describe("new preferences", () => {
  it("normalizeState fills defaults, clamps and caps highlights", () => {
    const out =
      ev(`(()=>{const st=normalizeState({workHours:{start:-5,end:9999},dayEnd:99999,
      breakPrefs:{between:999,long:-1,longAfter:1},
      highlights:Object.fromEntries(Array.from({length:200},(_,i)=>["2025-01-"+String(i%28+1).padStart(2,"0")+"-"+i,{title:"x"}]))});
      return [st.workHours,st.dayEnd,st.breakPrefs,Object.keys(st.highlights).length];})()`);
    expect(out[0]).toEqual({ start: 0, end: 1440 });
    expect(out[1]).toBe(1440);
    expect(out[2].between).toBe(60);
    expect(out[3]).toBeLessThanOrEqual(120);
    const d = ev(`normalizeState({}).workHours`);
    expect(d).toEqual({ start: 540, end: 1020 });
  });
});
