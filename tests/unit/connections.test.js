import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const NOW = "2026-03-11T09:00:00";

beforeAll(() => {
  win = loadApp({ now: NOW, skip: ["js/boot.js"] });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev("{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}");
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;S.goals.length=0;S.projects.length=0;
      S.journalEntries.length=0;S.habits.length=0;S.highlights={};S.restDays=[];S.deepWorkTarget=90;`);
});
/* day i days ago, as a key */
const day = (i) => ev(`dayKey(addDays(new Date(),-${i}))`);

describe("statistics", () => {
  it("ranks ties and finds perfect rank links", () => {
    expect(ev("cnRanks([10,20,20,30])")).toEqual([1, 2.5, 2.5, 4]);
    expect(ev("cnSpearman([1,2,3,4,5],[2,4,6,8,100])")).toBeCloseTo(1, 5);
    expect(ev("cnSpearman([1,2,3,4,5],[5,4,3,2,1])")).toBeCloseTo(-1, 5);
    expect(ev("cnSpearman([1,1,1],[1,2,3])")).toBeNull();
  });
  it("shuffle test is seeded, small for real links and large for noise", () => {
    const x = Array.from({ length: 20 }, (_, i) => i);
    const y = x.map((v) => v * 2 + (v % 3));
    const p1 = ev(`cnCorrP(${JSON.stringify(x)},${JSON.stringify(y)},500,7)`);
    expect(p1).toBe(ev(`cnCorrP(${JSON.stringify(x)},${JSON.stringify(y)},500,7)`));
    expect(p1).toBeLessThan(0.01);
    const noise = [5, 1, 4, 2, 5, 3, 1, 4, 2, 3, 5, 2, 4, 1, 3, 2, 5, 1, 3, 4];
    expect(ev(`cnCorrP(${JSON.stringify(x)},${JSON.stringify(noise)},500,7)`)).toBeGreaterThan(0.05);
  });
  it("median ignores one odd value", () => {
    expect(ev("cnMedian([1,1.2,1.4,9])")).toBeCloseTo(1.3);
    expect(ev("cnMedian([])")).toBeNull();
  });
});

describe("connections map", () => {
  it("finds a steady sleep → focus link and words it as a pattern", () => {
    ev(`for(let i=40;i>=1;i--){const d=dayKey(addDays(new Date(),-i)),prev=dayKey(addDays(new Date(),-i-1));
      const sleep=300+(i*37%7)*30;
      S.timelineBlocks.push({id:"sl"+i,date:prev,title:"Sleep",start:1380,dur:sleep,logged:true,done:true});
      S.focusSessions.push({id:"f"+i,date:d,type:"focus",subject:"Physics",minutes:Math.round(sleep/3),distractions:0});}`);
    const links = ev("cnLinks(cnRows(90))");
    const l = links.find((x) => (x.a.id === "focusMin" && x.b.id === "sleepH") || (x.a.id === "sleepH" && x.b.id === "focusMin"));
    expect(l).toBeTruthy();
    expect(l.rho).toBeGreaterThan(0.9);
    expect(l.n).toBeGreaterThanOrEqual(14);
    expect(ev("cnLinkText(" + JSON.stringify(l) + ")")).toMatch(/tends to be higher/);
  });
  it("needs 14 paired days and skips pairs that share a formula", () => {
    ev(`for(let i=10;i>=1;i--){S.focusSessions.push({id:"f"+i,date:dayKey(addDays(new Date(),-i)),type:"focus",subject:"X",minutes:30+i*10,distractions:0});
      S.journalEntries.push({id:"j"+i,date:dayKey(addDays(new Date(),-i)),mood:1+i%5});}`);
    expect(ev("cnLinks(cnRows(90)).length")).toBe(0);
    expect(ev('CN_SKIP.has("focusMin|quality")')).toBe(true);
  });
});

describe("progress and mood", () => {
  it("compares mood on days with a finished must-win", () => {
    for (let i = 1; i <= 12; i++) {
      const d = day(i);
      const prog = i % 2 === 0;
      ev(`S.journalEntries.push({id:"j${i}",date:"${d}",mood:${prog ? 5 : 3}});
        S.focusSessions.push({id:"f${i}",date:"${d}",type:"focus",subject:"X",minutes:40});
        ${prog ? `S.tasks.push({id:"t${i}",title:"Win",mustWin:true,done:true,doneDate:"${d}"});` : ""}`);
    }
    const p = ev("cnProgressMood(cnRows(90))");
    expect(p.ready).toBe(true);
    expect(p.with).toBe(5);
    expect(p.without).toBe(3);
  });
  it("waits for enough days", () => {
    expect(ev("cnProgressMood(cnRows(90)).ready")).toBe(false);
  });
});

describe("best hours and interruptions", () => {
  it("names the best-rated part of the day", () => {
    for (let i = 1; i <= 12; i++) {
      const d = day(i);
      ev(`S.focusSessions.push({id:"m${i}",date:"${d}",type:"focus",subject:"X",minutes:60,quality:5,energy:4,distractions:0,startedAt:new Date("${d}T09:00:00").getTime()});
        S.focusSessions.push({id:"e${i}",date:"${d}",type:"focus",subject:"X",minutes:90,quality:2,energy:2,distractions:4,startedAt:new Date("${d}T21:00:00").getTime()});`);
    }
    const h = ev("cnHours(60)");
    expect(h.peak.label).toBe("Morning");
    expect(h.total).toBe(24);
    const g = ev("cnInterruptions(90)");
    expect(g[0].quality).toBe(5);
    expect(g[2].quality).toBe(2);
  });
});

describe("weekday rhythm", () => {
  it("averages by weekday and leaves rest days out", () => {
    ev(`for(let i=28;i>=1;i--){const d=dayKey(addDays(new Date(),-i)),dow=(parseD(d).getDay()+6)%7;
      S.focusSessions.push({id:"w"+i,date:d,type:"focus",subject:"X",minutes:dow===1?200:60});}`);
    ev(`S.restDays.push(dayKey(addDays(new Date(),-1)));`);
    const w = ev("cnWeekdays(cnRows(90))");
    expect(w[1].focus).toBe(200);
    expect(w.reduce((a, x) => a + x.n, 0)).toBe(27);
  });
});

describe("estimate check", () => {
  it("uses the middle actual ÷ estimate ratio, from focus sessions or actual minutes", () => {
    for (let i = 1; i <= 6; i++) {
      const d = day(i);
      ev(`S.tasks.push({id:"t${i}",title:"T",done:true,doneDate:"${d}",estimated:"30",actualMin:${i === 6 ? "null" : 45}});`);
    }
    ev(`S.focusSessions.push({id:"fs",date:"${day(6)}",type:"focus",subject:"X",minutes:300,taskId:"t6"});`);
    const e = ev("cnEstimates(90)");
    expect(e.nTasks).toBe(6);
    expect(e.taskRatio).toBeCloseTo(1.5);
    expect(e.onTime).toBe(0);
    expect(ev("cnRatioText(1.02)")).toBe("about right");
  });
  it("groups planned blocks by area", () => {
    for (let i = 1; i <= 3; i++)
      ev(`S.timelineBlocks.push({id:"b${i}",date:"${day(i)}",title:"DFT",start:600,dur:60,done:true,domain:"Research",actualStart:600,actualEnd:690});`);
    expect(ev("cnEstimates(90).areas[0]")).toMatchObject({ area: "Research", n: 3, ratio: 1.5 });
  });
});

describe("habit bounce-back", () => {
  it("counts consistency and coming back after a miss, skipping rest days", () => {
    const hist = {};
    for (let i = 14; i >= 1; i--) if (![10, 6, 5].includes(i)) hist[day(i)] = true;
    ev(`S.habits.push({id:"h1",name:"Read",icon:"📖",history:${JSON.stringify(hist)}});S.restDays.push("${day(3)}");`);
    const h = ev("cnHabits(60)")[0];
    expect(h.eligible).toBe(13);
    expect(h.done).toBe(10);
    expect(h.misses).toBe(3);
    expect(h.bounced).toBe(2);
    expect(h.longestGap).toBe(2);
  });
});

describe("scoreboard and goals", () => {
  it("counts only 50+ minute sessions against the weekly target", () => {
    const mon = ev("wkMonday(dayKey())");
    ev(`S.focusSessions.push({id:"d1",date:"${mon}",type:"focus",subject:"X",minutes:60},{id:"d2",date:"${mon}",type:"focus",subject:"X",minutes:25});`);
    const wk = ev("cnScoreboard(12)");
    expect(wk.length).toBe(12);
    const now = wk[11];
    expect(now.deepMin).toBe(60);
    expect(now.partial).toBe(true);
    expect(now.targetMin).toBe(90 * ev(`(parseD(dayKey())-parseD("${mon}"))/864e5+1`));
  });
  it("adds focus time to goals through tasks and projects", () => {
    ev(`S.goals.push({id:"g1",title:"Thesis",progress:40});S.projects.push({id:"p1",title:"DFT",goalId:"g1",progress:10});
      S.tasks.push({id:"t1",title:"Write",goalId:"g1"});
      S.focusSessions.push({id:"a",date:dayKey(),type:"focus",subject:"X",minutes:60,taskId:"t1"},
        {id:"b",date:dayKey(),type:"focus",subject:"X",minutes:30,projectId:"p1"},
        {id:"c",date:dayKey(),type:"focus",subject:"X",minutes:30});`);
    const g = ev("cnGoalTime(90)");
    expect(g.rows[0]).toMatchObject({ title: "Thesis", min: 90, progress: 40 });
    expect(g.share).toBeCloseTo(0.75);
  });
});

describe("Connections page", () => {
  it("renders kindly with no data", () => {
    ev('go("connections")');
    const v = win.document.querySelector("#view");
    expect(v.querySelector("h1").textContent).toBe("Connections");
    expect(v.querySelectorAll(".cn-card").length).toBeGreaterThanOrEqual(9);
    expect(v.querySelectorAll(".cn-empty").length).toBeGreaterThan(3);
    expect(v.querySelector('.ins-tabs [data-route="connections"]').getAttribute("aria-selected")).toBe("true");
    expect(v.textContent).not.toMatch(/NaN|undefined/);
  });
  it("renders links, columns and the heat map with 60 days of data", () => {
    ev(`for(let i=60;i>=1;i--){const d=dayKey(addDays(new Date(),-i)),prev=dayKey(addDays(new Date(),-i-1));
      const good=i%2===0;
      S.timelineBlocks.push({id:"sl"+i,date:prev,title:"Sleep",start:1380,dur:good?480:300,logged:true,done:true});
      S.focusSessions.push({id:"f"+i,date:d,type:"focus",subject:"Physics",minutes:good?120:40,quality:good?5:3,energy:good?4:2,
        distractions:good?0:3,startedAt:new Date(d+"T"+(good?"09":"20")+":00:00").getTime()});
      S.journalEntries.push({id:"j"+i,date:d,mood:good?5:3});}`);
    ev('go("insights");go("connections")');
    const v = win.document.querySelector("#view");
    expect(v.querySelectorAll(".cn-link").length).toBeGreaterThan(0);
    expect(v.querySelectorAll(".cn-cols-7 .cn-col").length).toBe(7);
    expect(v.querySelectorAll(".cn-cols-12 .cn-col").length).toBe(12);
    expect(v.querySelectorAll(".cn-heat .cn-cell").length).toBe(28);
    expect(v.querySelector(".cn-col.best")).not.toBeNull();
    expect(v.querySelectorAll("[data-count]").length).toBeGreaterThan(0);
    expect(v.textContent).not.toMatch(/NaN|undefined|Infinity/);
  });
});
