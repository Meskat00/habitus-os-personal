import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";
const at = (hh, mm = 0) =>
  ev(`(() => { window.__RD = window.__RD || Object.getPrototypeOf(Date); const R = window.__RD;
    const t = new R(2026, 2, 11, ${hh}, ${mm}).getTime();
    window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; })()`);
const block = (id, title, start, dur, extra = {}) =>
  ev(
    `S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:"${D}",title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`,
  );
const startFromBlock = (id) =>
  ev(
    `go("focus"); fxFormHTML(true); fxStartFrom({ what: "b:${id}", intent: "", len: 180 })`,
  );

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:00:00" });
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
  at(9, 0);
  ev(
    `if (FOCUS) { clearInterval(FOCUS.timer); FOCUS = null; } S.timelineBlocks.length=0;S.focusSessions.length=0;PL_SEL=null;plannerMode="day";setPlanDate(null);`,
  );
});

describe("a session paused for an hour", () => {
  it("saves when the pause was, and Plan vs Actual shows two stretches with a gap", () => {
    block("b", "Study: QFT", 9 * 60, 150);
    startFromBlock("b");
    at(10, 0);
    ev(`Actions["f-pause"]()`);
    at(11, 0);
    ev(`Actions["f-pause"]()`);
    at(11, 30);
    ev(`endFocusSession(false); Modal.submit();`);
    const s = ev(`S.focusSessions[S.focusSessions.length - 1]`);
    expect(s.pauses.map((p) => Math.round((p.e - p.s) / 60000))).toEqual([60]);
    /* the cloud stores no list inside a list */
    expect(s.pauses.every((p) => !Array.isArray(p))).toBe(true);
    expect(
      ev(
        `pvaActuals("${D}").filter((x) => x.kind === "plan").map((x) => [x.start, x.end, x.mins])`,
      ),
    ).toEqual([
      [540, 600, 60],
      [660, 690, 30],
    ]);
    expect(ev(`pvaSummary("${D}").onPlan`)).toBe(90);
    expect(ev(`mnPauses("${D}").map((p) => [p.start, p.end, p.mins])`)).toEqual(
      [[600, 660, 60]],
    );
    expect(ev(`tlInnerHTML("${D}")`)).toContain("Paused 1h");
    expect(ev(`pvaPausedFor(byId(S.timelineBlocks, "b"), "${D}")`)).toBe(60);
    expect(ev(`pvaReviewHTML("${D}")`)).toContain("paused 1h");
  });
  it("while still paused, the live stretch stops where the pause began and the pause grows", () => {
    block("b", "Study: QFT", 9 * 60, 150);
    startFromBlock("b");
    at(10, 0);
    ev(`Actions["f-pause"]()`);
    at(10, 30);
    expect(
      ev(
        `pvaActuals("${D}").filter((x) => x.kind === "live").map((x) => [x.start, x.end])`,
      ),
    ).toEqual([[540, 600]]);
    expect(ev(`mnPauses("${D}").map((p) => [p.start, p.end, p.live])`)).toEqual(
      [[600, 630, true]],
    );
  });
  it("older sessions with no pause times stay one stretch", () => {
    ev(
      `S.focusSessions.push({id:"o",date:"${D}",type:"Deep Work",subject:"Old",minutes:90,startedAt:new (window.__RD)(2026,2,11,9,0).getTime(),endedAt:new (window.__RD)(2026,2,11,11,30).getTime(),pausedSeconds:3600,completed:true})`,
    );
    expect(ev(`pvaActuals("${D}").map((x) => [x.start, x.end])`)).toEqual([
      [540, 690],
    ]);
  });
});

describe("the Focus screen stays put", () => {
  it("a redraw of the same session updates in place; a new layout rebuilds", () => {
    block("b", "Study: QFT", 9 * 60, 150, {
      items: [{ t: "One", done: false }],
    });
    startFromBlock("b");
    ev(
      `window.__fxRef = document.getElementById("fx"); window.__frRef = document.querySelector(".fx-clock");`,
    );
    ev(
      `byId(S.timelineBlocks, "b").items.push({ t: "Two", done: false }); render();`,
    );
    expect(
      ev(
        `document.getElementById("fx") === window.__fxRef && document.querySelector(".fx-clock") === window.__frRef`,
      ),
    ).toBe(true);
    expect(ev(`document.querySelectorAll("#fxSteps .si-it").length`)).toBe(2);
    ev(`S.focusDrip = !S.focusDrip; render();`);
    expect(ev(`document.getElementById("fx") === window.__fxRef`)).toBe(false);
    ev(`S.focusDrip = !S.focusDrip;`);
  });
});

describe("full screen: three at a time", () => {
  it("says how many more there are past the first three", () => {
    const h = ev(
      `siItemsHTML([1,2,3,4,5].map((n) => ({ t: "Item " + n, done: false })), "fx", { fx: true, keys: true, fold: true })`,
    );
    expect(h).toContain("has-more");
    expect(h).toContain("2 more");
    expect(
      ev(
        `siItemsHTML([1,2,3].map((n) => ({ t: "Item " + n, done: false })), "fx", { fx: true, keys: true, fold: true })`,
      ),
    ).not.toContain("more");
  });
});
