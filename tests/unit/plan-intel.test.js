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
/* two weeks of sessions: 9:00 is the best hour, 14:00 the worst */
const sessions = () =>
  ev(`for (let i = 1; i <= 10; i++) {
    const day = new Date(2026, 2, 11 - i), k = dayKey(day), t = (h) => new Date(2026, 2, 11 - i, h, 0).getTime();
    S.focusSessions.push({id:"m"+i,date:k,minutes:50,type:"Study",subject:"GRE",quality:5,startedAt:t(9)},
                         {id:"a"+i,date:k,minutes:50,type:"Research",subject:"DFT",quality:2,startedAt:t(14)},
                         {id:"e"+i,date:k,minutes:40,type:"Reading",subject:"Paper",quality:3,startedAt:t(20)});
  }`);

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
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;S.highlights={};S.autoBuffer=false;delete S.blockTemplates;
      S.workHours={start:480,end:1080};S.breakPrefs={between:10,long:15,longAfter:90};PI_FIT=null;rpState=null;PI_CACHE={key:"",val:null};
      PL_SEL=null;PL_TAB="day";PL_TAB_FOR="";plannerMode="day";setPlanDate(null);`);
});

describe("the energy curve", () => {
  it("waits for enough sessions, then finds your best and worst hours", () => {
    expect(ev("piEnergy()")).toBe(null);
    sessions();
    const e = ev("piEnergy()");
    expect(e.peak.start).toBe(9 * 60);
    expect(e.level[9]).toBe(1);
    expect(e.level[14]).toBe(0);
    expect(ev("piWord(piLevelAt(9*60+30))")).toBe("peak");
    expect(ev("piWord(piLevelAt(14*60))")).toBe("dip");
    expect(ev("piLevelAt(11*60)")).toBe(null);
    expect(ev(`piBandHTML()`)).toContain("focus quality 5.0 of 5 (10 sessions)");
  });

  it("puts deep work into the peak in Plan my day", () => {
    sessions();
    at(7, 0);
    const r = ev(`pdPlace([{id:"x",title:"Email",dur:30,energy:"low"},{id:"y",title:"Derivation",dur:60,energy:"high"}], "${D}", 7*60, pdPrefs(), [])`);
    const y = r.placed.find((p) => p.id === "y"),
      x = r.placed.find((p) => p.id === "x");
    expect(y.start).toBe(9 * 60);
    expect(x.start).toBe(8 * 60);
  });

  it("marks Today's plan rows with the hour's energy", () => {
    sessions();
    block("a", "GRE drill", 9 * 60, 60);
    block("b", "CASTEP run", 14 * 60, 60);
    const html = ev("tdPlanHTML()");
    expect(html).toContain('pi-dot e-peak');
    expect(html).toContain('pi-dot e-dip');
  });
});

describe("buffers", () => {
  it("finds back-to-back deep blocks and makes room after the first", () => {
    block("a", "Derivation", 9 * 60, 60);
    block("b", "SOP draft", 10 * 60, 90);
    block("c", "Coffee", 11 * 60 + 30, 15, { buffer: true });
    block("d", "Short email", 12 * 60, 15);
    expect(ev(`piTightPairs("${D}").map(p=>p[1].id)`)).toEqual(["b"]);
    expect(ev(`piInsertBuffers("${D}")`)).toBe(1);
    expect(ev(`byId(S.timelineBlocks,"b").start`)).toBe(10 * 60 + 10);
    ev("Undo.undoLast()");
    expect(ev(`byId(S.timelineBlocks,"b").start`)).toBe(10 * 60);
  });

  it("leaves fixed and finished blocks where they are", () => {
    block("a", "Derivation", 9 * 60, 60);
    block("b", "Lecture", 10 * 60, 60, { fixed: true });
    expect(ev(`piTightPairs("${D}").length`)).toBe(0);
  });
});

describe("re-fit with a preview", () => {
  it("shows where blocks go before anything moves, then applies with Undo", () => {
    block("a", "Problem set", 8 * 60, 60);
    block("b", "Reading", 9 * 60, 60);
    at(10, 0);
    ev("go('planner'); rpOpen();");
    expect(ev("!!PI_FIT")).toBe(true);
    expect(ev(`byId(S.timelineBlocks,"a").start`)).toBe(8 * 60);
    expect(ev(`document.querySelectorAll(".tl-ghost.is-fit").length`)).toBe(2);
    expect(ev(`document.querySelector(".pi-fit").textContent`)).toContain("2 blocks move");
    ev(`Actions["pi-fit-cancel"]()`);
    expect(ev(`document.querySelectorAll(".tl-ghost.is-fit").length`)).toBe(0);
    ev("rpOpen(); Actions['pi-fit-apply']();");
    expect(ev(`byId(S.timelineBlocks,"a").start`)).toBe(10 * 60);
    expect(ev(`byId(S.timelineBlocks,"b").start`)).toBe(11 * 60 + 10);
    ev("Undo.undoLast()");
    expect(ev(`[byId(S.timelineBlocks,"a").start, byId(S.timelineBlocks,"b").start]`)).toEqual([8 * 60, 9 * 60]);
  });
});

describe("block templates", () => {
  it("start with three, drop in at the next free time, and save your own", () => {
    expect(ev("piTemplates().map(t=>t.title)")).toEqual(["GRE drill", "Manim session", "Paper reading"]);
    block("a", "Derivation", 9 * 60, 60);
    at(8, 50);
    const b = ev(`piAddFromTpl(0, "${D}")`);
    expect([b.title, b.dur, b.domain, b.start]).toEqual(["GRE drill", 60, "GRE Physics", 10 * 60]);
    ev(`Actions["pi-tpl-save"](null, {id:"a"})`);
    expect(ev("piTemplates()[0]")).toEqual({ title: "Derivation", dur: 60, domain: "General" });
    ev(`Actions["pi-tpl-del"](null, {i:"0"})`);
    expect(ev("piTemplates().length")).toBe(3);
  });

  it("keeps saved templates sane", () => {
    const n = ev(`(() => { const s = JSON.parse(JSON.stringify(S)); s.blockTemplates = [{title:"  Long thing ",dur:999,domain:"X"},{title:""},null]; s.autoBuffer = "yes"; return normalizeState(s); })()`);
    expect(n.blockTemplates).toEqual([{ title: "Long thing", dur: 480, domain: "X" }]);
    expect(n.autoBuffer).toBe(false);
  });
});
