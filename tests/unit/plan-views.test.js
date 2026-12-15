import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11"; // a Wednesday, today in these tests
const day = (k) => ev(`dayKey(addDays(parseD("${D}"), ${k}))`);
const block = (date, id, title, start, dur, extra = {}) =>
  ev(`S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:${JSON.stringify(date)},title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T18:00:00" });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev("{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}");
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;PL_SEL=null;plannerMode="day";setPlanDate(null);`);
});

describe("plan fidelity on Week and Month", () => {
  it("each past day with a plan carries its ring, and the week shows its total", () => {
    block(day(-2), "a", "Problem set", 9 * 60, 120, { done: true, actualStart: 9 * 60, actualEnd: 11 * 60 });
    block(day(-1), "b", "Reading", 9 * 60, 120, { done: true, actualStart: 9 * 60, actualEnd: 10 * 60 });
    block(day(1), "c", "GRE practice", 9 * 60, 60);
    const wk = ev(`plannerWeekHTML("${D}")`);
    expect((wk.match(/class="plv-fid sm/g) || []).length).toBe(2);
    expect(wk).toContain('style="--k:100"');
    expect(wk).toContain('style="--k:50"');
    expect(wk).toContain("75% of the plan kept</b> this week so far");
    const mo = ev(`plannerMonthHTML("${D}")`);
    expect((mo.match(/class="plv-fid xs/g) || []).length).toBe(2);
    expect(mo).toContain("this month so far");
  });
  it("a week with no plan shows no total", () => {
    expect(ev(`plannerWeekHTML("${D}")`)).not.toContain("plv-sum");
  });
});

describe("replay", () => {
  it("is offered on a day with something that really happened", () => {
    block(day(-1), "b", "Reading", 9 * 60, 60, { done: true, actualStart: 9 * 60 + 10, actualEnd: 10 * 60 });
    expect(ev(`plvCanReplay("${day(-1)}")`)).toBe(true);
    expect(ev(`plvCanReplay("${day(-3)}")`)).toBe(false);
    expect(ev(`tlInnerHTML("${day(-1)}")`)).toMatch(/data-s="550" data-e="600" class="tl-actual/);
  });
});
