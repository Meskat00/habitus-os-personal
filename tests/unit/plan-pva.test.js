import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11"; // today in these tests
const day = (k) => ev(`dayKey(addDays(parseD("${D}"), ${k}))`);
const block = (date, id, title, start, dur, extra = {}) =>
  ev(`S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:${JSON.stringify(date)},title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`);
const sess = (date, subject, a, b, blockId = null) =>
  ev(`(() => { const t0 = parseD("${date}").getTime(); S.focusSessions.push({id:"s"+Math.random(),date:"${date}",type:"Deep Work",subject:${JSON.stringify(subject)},minutes:${b - a},blockId:${JSON.stringify(blockId)},startedAt:t0+${a}*60000,endedAt:t0+${b}*60000,completed:true,quality:4}); })()`);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:00:00" });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev("{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}");
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.insDismiss={};PL_SEL=null;PL_TAB="day";plannerMode="day";setPlanDate(null);`);
});

describe("the fidelity ring", () => {
  it("counts the plan kept, the time missed and the unplanned time", () => {
    const y = day(-1);
    block(y, "a", "Problem set", 8 * 60, 120, { done: true, actualStart: 8 * 60, actualEnd: 9 * 60 + 30 });
    block(y, "b", "Reading", 14 * 60, 60);
    sess(y, "Email", 16 * 60, 16 * 60 + 30);
    const v = ev(`(() => { const v = pvaRingVals("${y}"); return { kept: v.kept, miss: Math.round(v.missedMin), un: Math.round(v.P.unplanned), on: Math.round(v.on) }; })()`);
    expect(v).toEqual({ kept: 50, miss: 60, un: 30, on: 50 });
    const html = ev(`pvaSummaryHTML("${y}")`);
    expect(html).toContain("of the plan kept");
    expect(html).toContain("50% of the plan kept: 1h 30m done on plan of 3h, 1h missed, 30m unplanned");
  });
});

describe("variance rows and drift ribbons", () => {
  it("draws a plan bar and an actual bar per block, and one ribbon per piece of work", () => {
    const y = day(-1);
    block(y, "a", "Problem set", 8 * 60, 90, { done: true, actualStart: 8 * 60 + 20, actualEnd: 10 * 60 });
    block(y, "b", "Reading", 14 * 60, 60);
    sess(y, "Reading", 14 * 60 + 5, 14 * 60 + 25, "b");
    sess(y, "Reading", 14 * 60 + 35, 15 * 60 + 5, "b");
    const rows = ev(`pvaReviewHTML("${y}")`);
    expect((rows.match(/class="pvr-plan"/g) || []).length).toBe(2);
    expect((rows.match(/class="pvr-act"/g) || []).length).toBe(2);
    expect(rows).toContain("20 min late");
    const rib = ev(`tlConnectorsHTML(plannerBlocks("${y}"), pvaActuals("${y}"))`);
    expect((rib.match(/class="rib-g/g) || []).length).toBe(3);
    expect(rib).toContain("t-late");
  });
});

describe("lessons from the last two weeks", () => {
  const history = () => {
    for (let k = 1; k <= 5; k++) {
      const d = day(-k);
      block(d, "f" + k, "Deep work", 8 * 60, 90, { done: true, actualStart: 8 * 60 + 20, actualEnd: 9 * 60 + 50 });
      block(d, "g" + k, "GRE practice", 13 * 60, 60, { done: true, actualStart: 13 * 60, actualEnd: 14 * 60 + 20 });
      if (k <= 3) sess(d, "Email", 16 * 60, 16 * 60 + 30);
    }
    const t = day(1);
    block(t, "t1", "Deep work", 8 * 60, 90);
    block(t, "t2", "Planning", 9 * 60 + 45, 30);
    block(t, "t3", "GRE practice", 13 * 60, 60);
  };
  it("finds late starts, recurring unplanned work and overruns", () => {
    history();
    const ids = ev("pvaLessons().map((l) => l.id)");
    expect(ids).toEqual(["late-start", "unpl:email", "over:gre practice"]);
  });
  it("each fix changes tomorrow, and Undo puts it back", () => {
    history();
    ev(`Actions["pvl-shift"](null, { by: "20" })`);
    expect(ev(`[byId(S.timelineBlocks,"t1").start, byId(S.timelineBlocks,"t2").start]`)).toEqual([8 * 60 + 20, 10 * 60 + 5]);
    ev("Undo.undoLast()");
    expect(ev(`[byId(S.timelineBlocks,"t1").start, byId(S.timelineBlocks,"t2").start]`)).toEqual([8 * 60, 9 * 60 + 45]);
    ev(`Actions["pvl-len"](null, { key: "gre practice", by: "20" })`);
    expect(ev(`byId(S.timelineBlocks,"t3").dur`)).toBe(80);
    ev(`Actions["pvl-add"](null, { title: "Email", start: "960", dur: "30" })`);
    expect(ev(`plannerBlocks("${day(1)}").find((b) => b.title === "Email").start`)).toBe(16 * 60);
    expect(ev(`pvaLessons().find((l) => l.id === "unpl:email").act`)).toBe(null);
  });
  it("a hidden lesson stays hidden for two weeks", () => {
    history();
    ev(`Actions["pvl-x"](null, { id: "late-start" })`);
    expect(ev("pvaLessons().map((l) => l.id)")).not.toContain("late-start");
  });
});
