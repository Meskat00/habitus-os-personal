import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const EVE = "2026-03-10",
  MORN = "2026-03-11";
/* the clock: day 10 or 11 of March 2026, at hh:mm */
const at = (day, hh, mm = 0) =>
  ev(`(() => { window.__RD = window.__RD || Object.getPrototypeOf(Date); const R = window.__RD;
    const t = new R(2026, 2, ${day}, ${hh}, ${mm}).getTime();
    window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; })()`);
const ts = (day, hh, mm) =>
  ev(`new (window.__RD || Date)(2026, 2, ${day}, ${hh}, ${mm}).getTime()`);
const block = (date, id, title, start, dur, extra = {}) =>
  ev(
    `S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:${JSON.stringify(date)},title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`,
  );
const lateSession = (date, extra = {}) =>
  ev(
    `S.focusSessions.push(Object.assign({id:"s1",date:${JSON.stringify(date)},type:"Deep Work",subject:"Study",minutes:110,startedAt:${ts(10, 23, 30)},endedAt:${ts(11, 1, 20)},completed:true,quality:4,blockId:null}, ${JSON.stringify(extra)}))`,
  );

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T01:20:00" });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev(
    "{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}",
  );
});
beforeEach(() => {
  at(11, 1, 20);
  ev(
    `if (FOCUS) { clearInterval(FOCUS.timer); FOCUS = null; } S.timelineBlocks.length=0;S.focusSessions.length=0;PL_SEL=null;plannerMode="day";setPlanDate(null);`,
  );
});

describe("a session from 11:30 PM to 1:20 AM", () => {
  it("is saved under the day it started", () => {
    const d = ev(
      `buildSessionRecord({ id: "x", type: "Deep Work", subject: "Study", total: 6600, startedAt: ${ts(10, 23, 30)}, link: {} }, { status: "completed", finished: false }).date`,
    );
    expect(d).toBe(EVE);
  });
  it("counts in full on the evening, against its block, and shows past midnight", () => {
    block(EVE, "b", "Study: QFT", 23 * 60 + 30, 90);
    lateSession(MORN, { blockId: "b" }); // saved the old way, under the day it ended
    const acts = ev(
      `pvaActuals("${EVE}").map((x) => [x.kind, x.start, x.end])`,
    );
    expect(acts).toEqual([["plan", 1410, 1520]]);
    expect(ev(`pvaSummary("${EVE}").onPlan`)).toBe(110);
    expect(
      ev(
        `pvaStatus(byId(S.timelineBlocks,"b"), "${EVE}", pvaActuals("${EVE}"))`,
      ),
    ).not.toBe("missed");
    const h = ev(`tlInnerHTML("${EVE}")`);
    expect(h).toContain("runs-over");
    expect(h).toContain("11:30 PM–1:20 AM +1 day");
  });
  it("shows on the next morning as carried over, counted nowhere there", () => {
    block(EVE, "b", "Study: QFT", 23 * 60 + 30, 90);
    lateSession(MORN, { blockId: "b" });
    expect(
      ev(`pvaActuals("${MORN}").map((x) => [x.kind, x.start, x.end])`),
    ).toEqual([["carry", 0, 80]]);
    expect(ev(`pvaSummary("${MORN}").unplanned`)).toBe(0);
    expect(ev(`pvaSummary("${MORN}").onPlan`)).toBe(0);
    const h = ev(`tlInnerHTML("${MORN}")`);
    expect(h).toContain("k-carry");
    expect(h).toContain("from last night");
    expect(h).toContain('class="tl-block tl-carry'); // the plan block runs to 1:00 AM, so its tail shows too
  });
  it("sessions saved before the fix move to the day they started, once", () => {
    lateSession(MORN);
    ev(
      `S.focusSessions.push({id:"s2",date:"${MORN}",type:"Deep Work",subject:"Morning",minutes:30,startedAt:${ts(11, 8, 0)},endedAt:${ts(11, 8, 30)},completed:true})`,
    );
    const fix = () =>
      ev(
        `(() => { const s = seedState(); s.focusSessions = JSON.parse(JSON.stringify(S.focusSessions)); return normalizeState(s).focusSessions.map((x) => x.date); })()`,
      );
    expect(fix()).toEqual([EVE, MORN]);
    ev(`S.focusSessions[0].date = "${EVE}"`);
    expect(fix()).toEqual([EVE, MORN]);
  });
});

describe("late-night blocks and logs", () => {
  it("a sleep log from 11:30 PM to 7:00 AM is drawn on both days", () => {
    block(EVE, "z", "Slept", 23 * 60 + 30, 450, {
      logged: true,
      done: true,
      status: "done",
      actualStart: 1410,
      actualEnd: 1860,
    });
    expect(
      ev(`pvaActuals("${MORN}").map((x) => [x.kind, x.start, x.end])`),
    ).toEqual([["carry", 0, 420]]);
    expect(ev(`tlInnerHTML("${EVE}")`)).toContain("11:30 PM–7:00 AM +1 day");
  });
  it("a backup with a block that ends after midnight passes validation", () => {
    expect(
      ev(
        `validateFields("timelineBlocks", {id:"b",date:"${EVE}",title:"Study",start:1410,dur:90,actualStart:1410,actualEnd:1520})`,
      ),
    ).toBe(null);
  });
  it("a session still running after midnight shows on the evening and carries into the morning", () => {
    at(10, 23, 30);
    ev(`go("focus"); startFocusSession("Deep Work", "Study", 120, {});`);
    at(11, 0, 40);
    expect(ev(`pvaActuals("${EVE}").find((x) => x.kind === "live").end`)).toBe(
      1480,
    );
    expect(
      ev(`pvaActuals("${MORN}").map((x) => [x.kind, x.start, x.end])`),
    ).toEqual([["carry", 0, 40]]);
  });
});

describe("pauses saved by 5.31", () => {
  it("are rewritten as {s, e} and still show as gaps", () => {
    lateSession(EVE, { pauses: [[ts(10, 23, 50), ts(11, 0, 20)]] });
    ev("{const st=normalizeState(S);S.focusSessions=st.focusSessions;}");
    const s = ev("S.focusSessions[0]");
    expect(s.pauses).toEqual([{ s: ts(10, 23, 50), e: ts(11, 0, 20) }]);
    /* a pause that came back from the cloud as {0, 1} reads the same */
    ev(
      `S.focusSessions[0].pauses=[{"0":${ts(10, 23, 50)},"1":${ts(11, 0, 20)}}]`,
    );
    expect(ev(`mnPauses(${JSON.stringify(EVE)}).length`)).toBeGreaterThan(0);
  });
});
