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
  ev(`if (FOCUS) { clearInterval(FOCUS.timer); FOCUS = null; }
      Modal.onClose = null; document.getElementById("modalRoot").innerHTML = "";
      S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;S.highlights={};S.books=[];
      S.focusLen=50;S.deepWorkGoal=0;S.clock.breakAfter=false;FX_NEXT=null;`);
});

describe("what to focus on", () => {
  it("takes the session type from the block's domain or the words", () => {
    expect(ev(`fxTypeFor("Anything", "Study")`)).toBe("Study");
    expect(ev(`fxTypeFor("GRE drill: electromagnetism")`)).toBe("Study");
    expect(ev(`fxTypeFor("Read Nielsen & Chuang chapter 4")`)).toBe("Reading");
    expect(ev(`fxTypeFor("CASTEP band structure run")`)).toBe("Research");
    expect(ev(`fxTypeFor("Manim: Bloch sphere scene")`)).toBe("Content");
    expect(ev(`fxTypeFor("Email Prof. Rahman")`)).toBe("Deep Work");
  });

  it("is filled in from the Now card: the running block, with the rest of it as a length", () => {
    block("b1", "Statement of purpose", 570, 90, { domain: "Applications" });
    block("b2", "CASTEP run", 810, 90, { domain: "Research" });
    at(10, 20);
    const opts = ev("fxOptions()");
    expect(ev("fxDefaultKey(fxOptions())")).toBe("b:b1");
    const run = opts.find((o) => o.key === "b:b1");
    expect(run.rest).toBe(40);
    expect(run.label).toContain("(now)");
    expect(ev("fxFormHTML(true)")).toContain("Rest of block · 40 min");
  });

  it("falls back to the next block within the hour, then today's one thing", () => {
    block("b2", "CASTEP run", 810, 90, { domain: "Research" });
    ev(`S.tasks.push({id:"t1",title:"Email Prof. Rahman",due:"${D}",done:false},{id:"t2",title:"Fee waiver",due:"${D}",done:false});
        S.highlights["${D}"]={taskId:"t2",title:"Fee waiver",done:false,planned:true};`);
    at(12, 50);
    expect(ev("fxDefaultKey(fxOptions())")).toBe("b:b2");
    at(11, 0);
    expect(ev("fxDefaultKey(fxOptions())")).toBe("t:t2");
  });

  it("repeats the last intention for the same task", () => {
    ev(`S.tasks.push({id:"t1",title:"Email Prof. Rahman",due:"${D}",done:false});
        S.focusSessions.push({id:"s1",date:"${D}",minutes:25,taskId:"t1",intention:"Send the first draft"},{id:"s2",date:"${D}",minutes:25,taskId:"t9",intention:"Other"});`);
    expect(ev(`fxLastIntention(fxOptions().find(o => o.key === "t:t1"))`)).toBe("Send the first draft");
  });
});

describe("starting and saving a session", () => {
  it("starts with the intention, the task's steps and the rest of the block, then lands on the block", () => {
    ev(`S.tasks.push({id:"t1",title:"Statement of purpose",due:"${D}",done:false,steps:[{t:"Reread the prompt",done:false},{t:"Draft",done:false}]})`);
    block("b1", "Statement of purpose", 570, 90, { domain: "Applications", taskId: "t1" });
    at(10, 20);
    ev(`go("focus"); fxFormHTML(true); fxStartFrom({ what: "b:b1", intent: "Paragraph two is done", len: "block" })`);
    expect(ev("S.focusLen")).toBe("block");
    expect(ev("FOCUS.total")).toBe(40 * 60);
    expect(ev("FOCUS.intention")).toBe("Paragraph two is done");
    expect(ev("FOCUS.steps.length")).toBe(2);
    expect(ev("FOCUS.link.blockId")).toBe("b1");
    // the running screen: three buttons and the menu
    expect(ev(`document.querySelectorAll(".fx-bar button").length`)).toBe(3);
    expect(ev(`document.querySelector(".fx-clock").getAttribute("src")`)).toContain("bare=1");
    // tick a step, then finish early
    ev(`Actions["fx-step"](null, { i: "0" })`);
    at(10, 45);
    ev(`endFocusSession(false)`);
    expect(ev("FOCUS")).toBe(null);
    expect(ev(`document.querySelector("#mForm .fx-total").textContent`)).toContain("25");
    expect(ev(`document.getElementById("mSBlock").value`)).toBe("b1");
    ev(`document.getElementById("qVal").value = "5"; document.getElementById("fxReflect").value = "Paragraph two drafted"; Modal.submit();`);
    const s = ev("S.focusSessions[S.focusSessions.length - 1]");
    expect(s.intention).toBe("Paragraph two is done");
    expect(s.quality).toBe(5);
    expect(s.outcome).toBe("Paragraph two drafted");
    expect(s.blockId).toBe("b1");
    expect(s.minutes).toBe(25);
    expect(ev(`byId(S.timelineBlocks, "b1").sessionIds`)).toContain(s.id);
    expect(ev(`byId(S.tasks, "t1").steps[0].done`)).toBe(true);
  });

  it("offers to save a session closed without saving", () => {
    block("b1", "Statement of purpose", 570, 90);
    at(10, 20);
    ev(`go("focus"); fxFormHTML(true); fxStartFrom({ what: "b:b1", intent: "", len: "25" })`);
    at(10, 40);
    ev(`endFocusSession(false); document.documentElement.dataset.motionEffective = "reduced"; Modal.close();`);
    expect(ev("S.focusSessions.length")).toBe(0);
    expect(ev(`[...document.querySelectorAll(".toast")].map(t => t.textContent).join(" ")`)).toContain("Session not saved");
  });

  it("adds ten minutes from overtime and keeps the time it already ran", () => {
    ev(`go("focus"); startFocusSession("Deep Work", "Draft", 25, {}); FOCUS.overtime = true; FOCUS.overtimeStart = Date.now() - 120000;`);
    ev(`fxAddTen()`);
    expect(ev("FOCUS.overtime")).toBe(false);
    expect(ev("FOCUS.left")).toBe(600);
    expect(ev("FOCUS.total")).toBe(25 * 60 + 120 + 600);
    expect(ev("Math.round(fcFocusLeft(Date.now()))")).toBe(600);
  });
});

describe("the week and the flow guard", () => {
  it("counts this week's focus against the goal", () => {
    ev(`S.focusSessions.push({id:"a",date:"2026-03-09",minutes:120,type:"Study"},{id:"b",date:"${D}",minutes:90,type:"Deep Work"},
        {id:"c",date:"2026-03-08",minutes:300,type:"Study"},{id:"d",date:"${D}",minutes:30,type:"Stopwatch"}); S.deepWorkGoal = 20;`);
    expect(ev("fxWeekMin()")).toBe(210);
    expect(ev("fxGoalHTML()")).toContain("3.5 of 20 h this week");
  });

  it("holds planner reminders while a session runs", () => {
    win.localStorage.setItem("habitus-reminders", "10");
    block("b2", "CASTEP run", 810, 90);
    at(13, 25);
    ev(`Reminders.seen = {}; go("focus"); startFocusSession("Deep Work", "Draft", 25, {}); FX_HELD.length = 0; Reminders.tick();`);
    expect(ev("FX_HELD")).toEqual(["CASTEP run"]);
    ev(`clearInterval(FOCUS.timer); FOCUS = null; Reminders.tick();`);
    expect(ev("FX_HELD.length")).toBe(0);
    expect(ev(`[...document.querySelectorAll(".toast")].map(t => t.textContent).join(" ")`)).toContain("While you focused: CASTEP run");
  });

  it("keeps the length and goal preferences sane", () => {
    const n = ev(`(() => { const s = JSON.parse(JSON.stringify(S)); s.focusLen = "77"; s.deepWorkGoal = 300; return normalizeState(s); })()`);
    expect(n.focusLen).toBe(50);
    expect(n.deepWorkGoal).toBe(80);
    const k = ev(`(() => { const s = JSON.parse(JSON.stringify(S)); s.focusLen = "block"; s.deepWorkGoal = "12.3"; return normalizeState(s); })()`);
    expect(k.focusLen).toBe("block");
    expect(k.deepWorkGoal).toBe(12.5);
  });
});

describe("Plan my day and the weekly goal", () => {
  it("adds the deep work today needs for the week to end on goal", () => {
    ev(`S.focusSessions.push({id:"a",date:"2026-03-09",minutes:120,type:"Study"},{id:"b",date:"2026-03-10",minutes:90,type:"Deep Work"});
        S.deepWorkGoal = 20; S.restDays = []; pdState = null;`);
    const p = ev(`fxGoalPace("${D}")`);
    expect([p.done, p.left, p.pace]).toEqual([210, 990, 210]); // 990 min over Wed–Sun
    block("x", "Derivation", 9 * 60, 60);
    expect(ev(`fxGoalItem("${D}").mins`)).toBe(150); // 60 already planned as deep work
    ev(`pdOpen("${D}")`);
    const it = ev(`pdState.items.find(i => i.id === "deep-goal")`);
    expect(it.checked).toBe(true);
    expect(it.energy).toBe("high");
    ev(`pdClose(); pdState = null; S.deepWorkGoal = 0;`);
    expect(ev(`fxGoalItem("${D}")`)).toBe(null);
  });
});

describe("the water clock's timing", () => {
  it("lands a drop on every second of the countdown, and fills exactly at the end", () => {
    ev(`go("focus"); startFocusSession("Deep Work", "Draft", 25, {});`);
    let st = ev("fxDripState()");
    expect(st.status).toBe("running");
    expect(st.total).toBe(1500);
    expect(st.landed).toBe(0);
    // 10 minutes and a third of a second in: 600 drops landed, the next lands in 2/3 s
    ev("FOCUS.endsAt -= 600333;");
    st = ev("fxDripState()");
    expect(st.landed).toBe(600);
    expect(ev("fxDripState().tickAt - Date.now()")).toBeCloseTo(667, -1);
    ev("FOCUS.paused = true; FOCUS.pauseStart = Date.now(); FOCUS.left = (FOCUS.endsAt + FOCUS.pausedTotal - Date.now()) / 1000;");
    st = ev("fxDripState()");
    expect([st.status, st.tickAt]).toEqual(["paused", 0]);
    ev("FOCUS.paused = false; FOCUS.overtime = true; FOCUS.overtimeStart = Date.now() - 4250;");
    st = ev("fxDripState()");
    expect([st.status, st.landed]).toEqual(["overtime", 1500]);
    expect(Math.floor(st.overSec)).toBe(4);
    ev("clearInterval(FOCUS.timer); FOCUS = null;");
  });
});

describe("the drip sound setting", () => {
  it("is on unless switched off, and replaces 5.25's off-by-default setting", () => {
    expect(ev(`(() => { const s = seedState(); s.focusDripSound = false; delete s.focusDripAudio; const n = normalizeState(s); return [n.focusDripAudio, "focusDripSound" in n]; })()`)).toEqual([true, false]);
    expect(ev(`normalizeState(Object.assign(seedState(), { focusDripAudio: false })).focusDripAudio`)).toBe(false);
  });
});
