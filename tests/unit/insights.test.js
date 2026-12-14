import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:00:00" });
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;S.tasks.length=0;
      S.journalEntries.length=0;S.habits.length=0;S.highlights={};S.restDays=[];`);
});

describe("focus quality", () => {
  it("is null under 30 minutes and scores deep, calm days high", () => {
    ev(`S.focusSessions.push({id:"s1",date:"${D}",type:"focus",subject:"Physics",minutes:20,distractions:0});`);
    expect(ev(`fqScore("${D}")`)).toBeNull();
    ev(`S.focusSessions[0].minutes=60;`);
    const q = ev(`fqScore("${D}")`);
    expect(q).toBeGreaterThanOrEqual(85);
    expect(ev(`fqLabel(${q})`)).toBe("Deep");
  });
  it("drops with distractions and fragmentation", () => {
    ev(`for(let i=0;i<6;i++)S.focusSessions.push({id:"f"+i,date:"${D}",type:"focus",subject:"X",minutes:10,distractions:2});`);
    expect(ev(`fqScore("${D}")`)).toBeLessThan(40);
  });
});

describe("sleep assignment", () => {
  it("assigns split-midnight sleep to the wake-up day", () => {
    const out = ev(`insSleepMin([
      {date:"2026-03-10",title:"Sleep",start:1380,dur:480,logged:true},
      {date:"2026-03-11",title:"Nap",start:840,dur:30,logged:true},
      {date:"2026-03-11",title:"Class",start:600,dur:60,logged:true}])`);
    expect(out["2026-03-11"]).toBe(510);
    expect(out["2026-03-10"]).toBeUndefined();
  });
});

describe("patterns", () => {
  it("permutation test is seeded and repeatable", () => {
    const a = ev(`insPermTest([300,320,280,310,290,305,315],[150,160,140,155,145,150,158],2000,42)`);
    const b = ev(`insPermTest([300,320,280,310,290,305,315],[150,160,140,155,145,150,158],2000,42)`);
    expect(a).toBe(b);
    expect(a).toBeLessThan(0.1);
  });
  it("does not report noise", () => {
    const p = ev(`insPermTest([200,210,190,205,195,200,202],[198,203,197,201,199,200,204],2000,42)`);
    expect(p).toBeGreaterThanOrEqual(0.1);
    expect(ev(`insCompare([1,2,3],[1,2,3])`)).toBeNull();
  });
});

describe("weekly summary", () => {
  it("aggregates the Monday week", () => {
    const out = ev(`(()=>{const mon=wkMonday("${D}");
      S.focusSessions.push({id:"w1",date:mon,type:"focus",subject:"Physics",minutes:120,distractions:1});
      S.tasks.push({id:"t1",title:"Must",mustWin:true,done:true,doneDate:mon});
      S.highlights[mon]={title:"H",done:true};
      return wkSummary(mon);})()`);
    expect(out.focusMin).toBe(120);
    expect(out.mustWins).toBe(1);
    expect(out.mitsSet).toBe(0);
    expect(out.highlights).toBe(1);
    expect(out.domains[0][0]).toBe("Physics");
  });
});

describe("v5.8.1 fixes", () => {
  it("compares a week in progress with the same days of last week", () => {
    /* D is a Wednesday: 3 days elapsed */
    const out = ev(`(()=>{const mon=wkMonday("${D}");
      const prevMon=dayKey(addDays(parseD(mon),-7));
      S.focusSessions.push({id:"a",date:mon,type:"focus",subject:"X",minutes:120,distractions:0});
      S.focusSessions.push({id:"b",date:prevMon,type:"focus",subject:"X",minutes:100,distractions:0});
      S.focusSessions.push({id:"c",date:dayKey(addDays(parseD(prevMon),5)),type:"focus",subject:"X",minutes:600,distractions:0});
      return wkSummary(mon);})()`);
    expect(out.elapsed).toBe(3);
    expect(out.partial).toBe(true);
    expect(out.prevMin).toBe(100);
    expect(out.changePct).toBe(20);
  });
  it("starts the insight series at the first tracked day", () => {
    ev(`S.focusSessions.push({id:"f1",date:dayKey(addDays(parseD("${D}"),-9)),type:"focus",subject:"X",minutes:40,distractions:0});`);
    const rows = ev(`insSeries(90)`);
    expect(rows.length).toBe(10);
    expect(ev(`insSeries(30,true).length`)).toBe(30);
    ev(`S.focusSessions.length=0;`);
    expect(ev(`insSeries(90).length`)).toBe(0);
  });
  it("keeps time logged as done out of Today's plan list", () => {
    ev(`S.timelineBlocks.push({id:"l1",date:dayKey(),title:"Slept",start:0,dur:300,logged:true,done:true},
      {id:"p1",date:dayKey(),title:"Study",start:600,dur:60});`);
    const ids = ev(`todayBlocksSorted().map(b=>b.id)`);
    expect(ids).toEqual(["p1"]);
  });
  it("pluralizes the weekly text", () => {
    expect(ev(`wkPlural(1,"planned block")`)).toBe("1 planned block");
    expect(ev(`wkPlural(3,"day")`)).toBe("3 days");
  });
});
