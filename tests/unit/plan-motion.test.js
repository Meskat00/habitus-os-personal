import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";
const block = (id, title, start, dur, extra = {}) =>
  ev(`S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:"${D}",title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T10:30:00" });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev("{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}");
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;PL_SEL=null;plannerMode="day";setPlanDate("${D}");PM_DAY="";PM_FRESH.clear();window.__tlSettle=null;`);
});
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("the Planner's blocks in motion", () => {
  it("the block running now carries a fill at how far through it you are", () => {
    block("b", "Deep work", 10 * 60, 120);
    const h = ev(`tlInnerHTML("${D}")`);
    const m = h.match(/class="tl-fill"[^>]*--p:([\d.]+)/);
    expect(m).not.toBe(null);
    expect(+m[1]).toBeCloseTo(0.25, 2);
  });
  it("blocks slide in when a day opens; a later render of the same day leaves them still", async () => {
    block("a", "Reading", 8 * 60, 60);
    expect(ev(`tlInnerHTML("${D}")`)).not.toContain("tl-quiet");
    await flush();
    expect(ev(`tlInnerHTML("${D}")`)).toContain('class="tl-block tl-quiet');
  });
  it("a new block draws itself in once, and a dropped one settles", async () => {
    block("a", "Reading", 8 * 60, 60);
    ev(`tlInnerHTML("${D}")`);
    await flush();
    const id = ev(`plNewBlock("${D}", 14 * 60, 30, "GRE practice").id`);
    let h = ev(`tlInnerHTML("${D}")`);
    expect(h).toContain(`class="tl-block is-new`);
    await flush();
    h = ev(`tlInnerHTML("${D}")`);
    expect(h).not.toContain("is-new");
    ev(`window.__tlSettle = { id: ${JSON.stringify(id)}, t: Date.now() }`);
    expect(ev(`tlInnerHTML("${D}")`)).toContain(`class="tl-block is-settle`);
  });
});
