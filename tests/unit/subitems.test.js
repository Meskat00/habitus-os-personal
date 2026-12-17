import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";
const block = (id, title, start, dur, extra = {}) =>
  ev(`S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:"${D}",title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T10:00:00" });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev("{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}");
});
beforeEach(() => {
  ev(`if (FOCUS) { clearInterval(FOCUS.timer); FOCUS = null; } S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;PL_SEL=null;plannerMode="day";setPlanDate("${D}");`);
});

describe("where a block's sub-items live", () => {
  it("in the block, or in its task's steps when it is linked to one", () => {
    block("a", "Reading", 9 * 60, 60, { items: [{ t: "Chapter 4", done: false }] });
    ev(`S.tasks.push({id:"t1",title:"Statement of purpose",done:false,steps:[{t:"Reread the prompt",done:true},{t:"Draft",done:false}]})`);
    block("b", "SOP", 11 * 60, 60, { taskId: "t1" });
    expect(ev(`siList(byId(S.timelineBlocks,"a")).map((x) => x.t)`)).toEqual(["Chapter 4"]);
    expect(ev(`siList(byId(S.timelineBlocks,"b")).map((x) => x.t)`)).toEqual(["Reread the prompt", "Draft"]);
  });
  it("the timeline block shows how many are done", () => {
    block("a", "Reading", 9 * 60, 60, { items: [{ t: "One", done: true }, { t: "Two", done: false }, { t: "Three", done: false }] });
    const h = ev(`tlInnerHTML("${D}")`);
    expect(h).toContain("1/3");
    expect(h).toContain('class="tl-si-bar');
  });
  it("saving keeps only real items, at most 30", () => {
    const st = ev(`(() => { const s = seedState(); s.timelineBlocks = [{id:"x",date:"${D}",title:"X",start:60,dur:30,items:[{t:"  keep  ",done:1},{t:""},null,{t:5}]},{id:"y",date:"${D}",title:"Y",start:90,dur:30,items:[]}]; const n = normalizeState(s); return [n.timelineBlocks[0].items, "items" in n.timelineBlocks[1]]; })()`);
    expect(st).toEqual([[{ t: "keep", done: true }], false]);
  });
});

describe("ticking, adding and removing", () => {
  it("ticks and unticks in the block's panel", () => {
    block("a", "Reading", 9 * 60, 60, { items: [{ t: "One", done: false }] });
    ev(`siTick("pl:a", 0)`);
    expect(ev(`byId(S.timelineBlocks,"a").items[0].done`)).toBe(true);
    ev(`siTick("pl:a", 0)`);
    expect(ev(`byId(S.timelineBlocks,"a").items[0].done`)).toBe(false);
  });
  it("a pasted list becomes one item per line, without its bullets", () => {
    block("a", "Reading", 9 * 60, 60);
    ev(`siAdd("pl:a", "- Skim chapter 4\\n• Problems 1-3\\n3. Summary\\n[ ] Flashcards")`);
    expect(ev(`byId(S.timelineBlocks,"a").items.map((x) => x.t)`)).toEqual(["Skim chapter 4", "Problems 1-3", "Summary", "Flashcards"]);
  });
  it("removing one can be undone", () => {
    block("a", "Reading", 9 * 60, 60, { items: [{ t: "One", done: false }, { t: "Two", done: false }] });
    ev(`Actions["si-del"](null, { ctx: "pl:a", i: "0" })`);
    expect(ev(`byId(S.timelineBlocks,"a").items.map((x) => x.t)`)).toEqual(["Two"]);
    ev("Undo.undoLast()");
    expect(ev(`byId(S.timelineBlocks,"a").items.map((x) => x.t)`)).toEqual(["One", "Two"]);
  });
});

describe("the block form", () => {
  const save = (json) => {
    ev(`document.querySelector('#siEd input[name="items"]').value = ${JSON.stringify(json)}; Modal.submit();`);
  };
  it("saves the list with a block", () => {
    block("a", "Reading", 9 * 60, 60);
    ev(`blockModal(byId(S.timelineBlocks,"a"))`);
    expect(ev(`!!document.getElementById("siEd")`)).toBe(true);
    save(JSON.stringify([{ t: "Chapter 4", done: false }, { t: "Problems", done: true }]));
    expect(ev(`byId(S.timelineBlocks,"a").items`)).toEqual([{ t: "Chapter 4", done: false }, { t: "Problems", done: true }]);
  });
  it("a block linked to a task saves into the task's steps", () => {
    ev(`S.tasks.push({id:"t1",title:"SOP",done:false,steps:[{t:"Old",done:false}]})`);
    block("b", "SOP", 11 * 60, 60, { taskId: "t1" });
    ev(`blockModal(byId(S.timelineBlocks,"b"))`);
    expect(ev(`document.querySelectorAll("#siEd .si-ed-row").length`)).toBe(1);
    save(JSON.stringify([{ t: "Old", done: true }, { t: "New", done: false }]));
    expect(ev(`byId(S.tasks,"t1").steps`)).toEqual([{ t: "Old", done: true }, { t: "New", done: false }]);
    expect(ev(`"items" in byId(S.timelineBlocks,"b")`)).toBe(false);
  });
});

describe("Focus", () => {
  it("ticks the block's list, keeps the session's copy current and sends it back to the task", async () => {
    ev(`S.tasks.push({id:"t1",title:"SOP",due:"${D}",done:false,steps:[{t:"Reread the prompt",done:false},{t:"Draft",done:false}]})`);
    block("b", "SOP", 10 * 60, 90, { taskId: "t1" });
    ev(`go("focus"); fxFormHTML(true); fxStartFrom({ what: "b:b", intent: "", len: "block" })`);
    expect(ev(`document.querySelectorAll("#fxSteps .si-box").length`)).toBe(2);
    expect(ev(`document.querySelector("#fxSteps .si-k").textContent`)).toBe("1");
    ev(`Actions["fx-step"](null, { i: "0" })`);
    expect(ev(`byId(S.tasks,"t1").steps[0].done`)).toBe(true);
    expect(ev(`FOCUS.steps[0].done`)).toBe(true);
    ev(`siAdd("fx", "Proofread")`);
    expect(ev(`byId(S.tasks,"t1").steps.map((x) => x.t)`)).toEqual(["Reread the prompt", "Draft", "Proofread"]);
    ev(`siTick("fx", 1, true); siTick("fx", 2, true)`);
    await new Promise((r) => setTimeout(r, 520)); // the redraw waits for the tick animation
    expect(ev(`document.querySelector("#fxSteps .si-all") !== null`)).toBe(true);
    ev(`endFocusSession(false); Modal.submit();`);
    expect(ev(`byId(S.tasks,"t1").steps.every((x) => x.done)`)).toBe(true);
  });
  it("a session with no block keeps its own list", () => {
    ev(`go("focus"); startFocusSession("Deep Work", "Reading", 25, {});`);
    ev(`siAdd("fx", "Page 40-55")`);
    expect(ev(`FOCUS.steps.map((x) => x.t)`)).toEqual(["Page 40-55"]);
  });
});
