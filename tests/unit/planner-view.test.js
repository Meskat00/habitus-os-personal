import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11"; // a Wednesday

const at = (hh, mm = 0) =>
  ev(`(() => { window.__RD = window.__RD || Object.getPrototypeOf(Date); const R = window.__RD;
    const t = new R(2026, 2, 11, ${hh}, ${mm}).getTime();
    window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; })()`);
const block = (id, title, start, dur, extra = {}) =>
  ev(`S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:"${D}",title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`);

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
  at(9);
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;S.highlights={};S.countdowns=[];
      S.workHours={start:540,end:1020};PL_SEL=null;PL_TAB="day";PL_TAB_FOR="";plannerMode="day";setPlanDate(null);`);
});

describe("block icons", () => {
  it("come from the domain and title, and can be chosen", () => {
    expect(ev(`plIconKey({title:"CASTEP band structure run",domain:"DFT / CASTEP"})`)).toBe("atom");
    expect(ev(`plIconKey({title:"GRE drill: electromagnetism",domain:"GRE Physics"})`)).toBe("book");
    expect(ev(`plIconKey({title:"Statement of purpose: Berkeley"})`)).toBe("grad");
    expect(ev(`plIconKey({title:"Manim: Bloch sphere scene",domain:"Content"})`)).toBe("clapper");
    expect(ev(`plIconKey({title:"Lunch",buffer:true})`)).toBe("coffee");
    expect(ev(`plIconKey({title:"Something",icon:"pen"})`)).toBe("pen");
    expect(ev(`plIconKey({title:"Something",icon:"not-an-icon"})`)).toBe("clock");
  });
});

describe("placing work", () => {
  it("finds the next free slot that fits, after now", () => {
    block("a", "A", 600, 60);
    block("b", "B", 660, 30);
    at(9, 50);
    expect(ev(`plFreeSlot("${D}", 60)`)).toBe(690);
    expect(ev(`plFreeSlot("${D}", 30)`)).toBe(690);
    at(8, 0);
    expect(ev(`plFreeSlot("${D}", 45)`)).toBe(540);
  });

  it("reads a task's estimate as the block length", () => {
    expect(ev(`plTaskDur({estimated:"30m"})`)).toBe(30);
    expect(ev(`plTaskDur({estimated:"1.5h"})`)).toBe(90);
    expect(ev(`plTaskDur({estimated:""})`)).toBe(60);
    expect(ev(`plTaskDur({estimated:"7h"})`)).toBe(240);
  });

  it("creates blocks inside the day, snapped and linked", () => {
    const b = ev(`plNewBlock("${D}", 1430, 60, "Late read", {taskId:"t9"})`);
    expect(b.start).toBe(1425 - 0);
    expect(b.start + b.dur).toBeLessThanOrEqual(1440);
    expect(b.taskId).toBe("t9");
  });
});

describe("the inspector", () => {
  it("opens on the day, a block when selected, and the review once the day is over", () => {
    block("a", "Problem set", 600, 60);
    at(10, 30);
    ev(`go("planner")`);
    expect(ev(`document.querySelector("#plInsp [data-v='day']").getAttribute("aria-selected")`)).toBe("true");
    ev(`plSelect("a")`);
    expect(ev(`document.querySelector("#plInsp .pl-blk h3").textContent`)).toBe("Problem set");
    ev(`plSelect(null)`);
    at(18, 0);
    ev(`PL_TAB_FOR=""; go("planner")`);
    expect(ev(`plNeedsDecision("${D}").map(b=>b.id)`)).toEqual(["a"]);
    expect(ev(`document.querySelector("#plInsp [data-v='review']").getAttribute("aria-selected")`)).toBe("true");
    expect(ev(`document.querySelectorAll("#plInsp .pl-need li").length`)).toBe(1);
  });

  it("shows each block once in Day view", () => {
    block("a", "Problem set", 600, 60);
    ev(`go("planner")`);
    expect(ev(`document.querySelectorAll('[data-bl="a"]').length`)).toBe(1);
    expect(ev(`document.querySelectorAll("#execChecklist,.pva-t").length`)).toBe(0);
  });
});

describe("week and month", () => {
  it("sizes the week to the blocks and counts planned hours against capacity", () => {
    block("a", "Early", 6 * 60 + 30, 60);
    block("b", "Late", 21 * 60, 90);
    expect(ev(`plWkRange(["${D}"])`)).toEqual([360, 1350 + 30]);
    const html = ev(`plannerWeekHTML("${D}")`);
    expect(html).toContain("2.5/8 h");
  });

  it("marks deadlines and shades how full each day is", () => {
    block("a", "Deep work", 540, 240);
    ev(`S.countdowns=[{id:"c1",title:"APS abstract",date:"2026-03-13"}]`);
    const html = ev(`plannerMonthHTML("${D}")`);
    expect(html).toContain('data-v="2026-03-11" style="--fill:50%"');
    expect(html).toContain("APS abstract");
    expect(ev(`plannerWeekHTML("${D}")`)).toContain("APS abstract");
  });
});
