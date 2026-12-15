import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11"; // a Wednesday

/* move the window's clock to HH:MM on D (the loader pins one time per window) */
const at = (hh, mm = 0) =>
  ev(`(() => { window.__RD = window.__RD || Object.getPrototypeOf(Date); const R = window.__RD;
    const t = new R(${2026}, 2, 11, ${hh}, ${mm}).getTime();
    window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; })()`);

const block = (id, title, start, dur, extra = {}) =>
  ev(
    `S.timelineBlocks.push(Object.assign({id:${JSON.stringify(id)},date:"${D}",title:${JSON.stringify(title)},start:${start},dur:${dur},done:false,domain:"General",taskId:null,projectId:null,intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[]}, ${JSON.stringify(extra)}))`,
  );

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:00:00" });
});
beforeEach(() => {
  at(9);
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;S.highlights={};S.dayClosed=[];S.restDays=[];
      S.workHours={start:540,end:1020};`);
});

describe("the Now card's clock", () => {
  it("finds the block running now and the next one, skipping breaks and done blocks", () => {
    block("a", "GRE drill", 480, 60, { done: true });
    block("b", "Statement of purpose", 570, 90);
    block("lunch", "Lunch", 750, 45, { buffer: true });
    block("c", "CASTEP run", 810, 90);
    at(10, 20);
    expect(ev("tdRunning().id")).toBe("b");
    expect(ev("tdNext().id")).toBe("c");
    expect(ev("tdNowKey()")).toBe("run:b");
    at(12, 50); // during lunch: a break is not "now", so the card shows what is next
    expect(ev("tdRunning()")).toBe(null);
    expect(ev("tdNext().id")).toBe("c");
    expect(ev("tdNowKey()")).toBe("next:c");
  });

  it("calls it evening after 17:00 once nothing is left, and always after 21:00", () => {
    block("late", "Nielsen & Chuang", 1020, 60);
    at(17, 30);
    expect(ev("tdEvening()")).toBe(false); // a block is still running
    at(18, 5);
    expect(ev("tdEvening()")).toBe(true);
    ev(
      `S.timelineBlocks.push({id:"night",date:"${D}",title:"Night read",start:1290,dur:60,done:false,buffer:false})`,
    );
    at(21, 10);
    expect(ev("tdEvening()")).toBe(true); // 21:00 wins even with a block still to come
    expect(ev("tdNowKey()")).toBe("evening");
  });

  it("says closed once the day is closed", () => {
    ev(`S.dayClosed=["${D}"]`);
    expect(ev("tdNowKey()")).toBe("closed");
    expect(ev("tdNoticeHTML()")).toBe("");
  });
});

describe("the running card", () => {
  it("shows minutes left, the next block and a single deadline chip", () => {
    block("b", "Statement of purpose", 570, 90);
    block("c", "CASTEP run", 810, 90);
    at(10, 20);
    const html = ev("oneThingHTML()");
    expect(html).toContain("Statement of purpose");
    expect(html).toMatch(/data-nc-left>40<\/b> min left/);
    expect(html).toContain("not started yet"); // 50 minutes in, nothing logged
    expect(html).toContain("CASTEP run");
    expect(html).toContain('data-action="td-start"');
    expect(html.match(/ga-hero-chip/g) || []).toHaveLength(0); // no deadline within a week here
  });
});

describe("one notice at most", () => {
  it("asks to plan the day in the morning when nothing is planned", () => {
    at(8, 30);
    expect(ev("tdNoticeHTML()")).toContain('data-action="pd-open"');
  });
  it("names the missed block, and only that", () => {
    block("b", "Statement of purpose", 570, 90);
    block("c", "CASTEP run", 810, 90);
    at(12, 50);
    const html = ev("tdNoticeHTML()");
    expect(html).toContain("9:30 AM block was missed");
    expect(html).toContain('data-action="rp-open"');
    expect(html.match(/td-notice/g)).toHaveLength(1);
  });
});

describe("the plan strip", () => {
  it("labels each block, with a progress line only on the running one", () => {
    block("a", "GRE drill", 480, 60, { done: true });
    block("b", "Statement of purpose", 570, 90);
    block("c", "Worked block", 600, 30, { actualStart: 605 });
    block("d", "CASTEP run", 810, 90);
    at(10, 40);
    const html = ev("tdPlanHTML()");
    expect(html.match(/td-bar/g)).toHaveLength(1);
    expect(html).toContain("is-done");
    expect(html).toContain('<span class="td-s">now</span>');
    expect(html).toContain('<span class="td-s">worked</span>');
    expect(html).toContain("is-later");
  });
});

describe("this evening", () => {
  it("reads 'tonight' as due today and saved for the evening", () => {
    const q = ev(`parseQuickAdd("Call home tonight", new Date())`);
    expect(q.title).toBe("Call home");
    expect(q.due).toBe(D);
    expect(q.evening).toBe(true);
    const q2 = ev(`parseQuickAdd("Read paper this evening !high", new Date())`);
    expect(q2.evening).toBe(true);
    expect(q2.priority).toBe("high");
    expect(
      ev(`parseQuickAdd("Read paper today", new Date()).evening`),
    ).toBeFalsy();
  });

  it("keeps evening tasks out of Due today until the evening", () => {
    ev(`S.tasks.push({id:"t1",title:"Email Prof. Rahman",priority:"high",due:"${D}",done:false},
                     {id:"t2",title:"Call home",priority:"med",due:"${D}",done:false,evening:true})`);
    at(10);
    let html = ev("dashTodayHTML()");
    expect(html).toContain("1 waiting for this evening");
    expect(html).toContain("1 task");
    at(21, 30);
    html = ev("dashTodayHTML()");
    expect(html).toContain("This evening");
    expect(html).not.toContain("waiting for this evening");
  });
});

describe("the shutdown", () => {
  it("drafts the journal from the day", () => {
    block("a", "GRE drill", 480, 60, { done: true });
    ev(`S.focusSessions.push({id:"s1",date:"${D}",minutes:55,type:"Study",subject:"GRE",blockId:"a",quality:4});
        S.tasks.push({id:"t1",title:"Review 10 GRE mistakes",due:"${D}",done:true,doneDate:"${D}"});
        S.highlights["${D}"]={title:"Email Prof. Rahman",done:false,planned:true};`);
    at(21, 30);
    const d = ev("tdJournalDraft()");
    expect(d).toContain("Focused 55m in 1 session: GRE drill (55m).");
    expect(d).toContain("Finished: Review 10 GRE mistakes; GRE drill.");
    expect(d).toContain("Today's one thing is still open: Email Prof. Rahman.");
  });
});

describe("saved preferences", () => {
  it("keeps showQuote a boolean and dayClosed a short list of real dates", () => {
    const n = ev(
      `(() => { const s = JSON.parse(JSON.stringify(S)); s.showQuote = "no"; s.dayClosed = ["2026-03-10","bad","2026-03-10","2026-03-09"]; return normalizeState(s); })()`,
    );
    expect(n.showQuote).toBe(true);
    expect([...n.dayClosed]).toEqual(["2026-03-09", "2026-03-10"]);
    const off = ev(
      `(() => { const s = JSON.parse(JSON.stringify(S)); s.showQuote = false; return normalizeState(s).showQuote; })()`,
    );
    expect(off).toBe(false);
    const many = ev(
      `(() => { const s = JSON.parse(JSON.stringify(S)); s.dayClosed = Array.from({length:80},(_,i)=>dayKey(addDays(new Date(2026,0,1),i))); return normalizeState(s).dayClosed; })()`,
    );
    expect(many).toHaveLength(60);
    expect(many[59]).toBe("2026-03-21");
  });
});
