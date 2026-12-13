import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
// Wednesday 11 March 2026
const TODAY = "new Date(2026,2,11)";
const at = (d, h, m = 0) => new Date(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`).getTime();

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:30:00" });
});

beforeEach(() => {
  ev(`S.books.length=0;S.focusSessions.length=0;S.habits.length=0;S.restDays=[];S.countdowns=[];S.tasks.length=0;S.journalEntries.length=0;
      localStorage.removeItem("habitus-clock-imported");localStorage.removeItem("fc.log");`);
});

describe("book pages and finish forecast", () => {
  it("turns pages into progress and marks the book done at the last page", () => {
    const b = ev(`(()=>{const b={id:"b1",title:"Griffiths",status:"queued",progress:0};bookPagesSet(b,30,300);return b;})()`);
    expect(b).toMatchObject({ totalPages: 300, pagesRead: 30, progress: 10, status: "reading" });
    expect(b.startedOn).toBe("2026-03-11");
    const done = ev(`(()=>{const b={id:"b2",title:"Short",status:"reading",progress:0,totalPages:50,pagesRead:40};bookPagesSet(b,60,null);return b;})()`);
    expect(done).toMatchObject({ pagesRead: 50, progress: 100, status: "done", finishedOn: "2026-03-11" });
  });

  it("forecasts from the last 14 days of logged pages", () => {
    ev(`S.books.push({id:"b1",title:"Jackson",status:"reading",progress:33,totalPages:300,pagesRead:100});
        S.focusSessions.push({id:"s1",date:"2026-03-10",type:"Reading",minutes:40,bookId:"b1",pages:40},
                             {id:"s2",date:"2026-03-01",type:"Reading",minutes:30,bookId:"b1",pages:30},
                             {id:"s3",date:"2026-02-01",type:"Reading",minutes:90,bookId:"b1",pages:300});`);
    const f = ev(`bookForecast(byId(S.books,"b1"),${TODAY})`);
    // 70 pages in 14 days = 5 a day; 200 left = 40 days
    expect(f).toMatchObject({ left: 200, rate: 5, days: 40, date: "2026-04-20", done: false });
  });

  it("has no date without pages logged, and no forecast without a page count", () => {
    ev(`S.books.push({id:"b1",title:"A",status:"reading",progress:0,totalPages:120,pagesRead:0},{id:"b2",title:"B",status:"reading",progress:0});`);
    expect(ev(`bookForecast(byId(S.books,"b1"),${TODAY})`)).toMatchObject({ left: 120, rate: 0, date: null });
    expect(ev(`bookForecast(byId(S.books,"b2"),${TODAY})`)).toBeNull();
  });
});

describe("rest days", () => {
  it("keeps a habit streak alive across a rest day without counting it", () => {
    ev(`S.habits.push({id:"h1",name:"Read",history:{"2026-03-11":true,"2026-03-10":true,"2026-03-08":true,"2026-03-07":true}});`);
    expect(ev(`habitStreak(S.habits[0])`)).toBe(2);
    ev(`S.restDays=["2026-03-09"]`);
    expect(ev(`habitStreak(S.habits[0])`)).toBe(4);
    expect(ev(`habitBestStreak(S.habits[0])`)).toBe(4);
  });

  it("toggles today on and off", () => {
    expect(ev(`toggleRestDay()`)).toBe(true);
    expect(ev(`isRestDay("2026-03-11")`)).toBe(true);
    expect(ev(`toggleRestDay()`)).toBe(false);
    expect(ev(`S.restDays.length`)).toBe(0);
  });
});

describe("countdowns", () => {
  it("adds future dates, refuses past ones, and sorts the soonest first", () => {
    expect(ev(`countdownAdd("GRE","2026-09-01")`)).toBe(true);
    expect(ev(`countdownAdd("Viva","2026-04-02")`)).toBe(true);
    expect(ev(`countdownAdd("Old","2026-03-01")`)).toBe(false);
    expect(ev(`upcomingCountdowns().map(c=>c.title)`)).toEqual(["Viva", "GRE"]);
    expect(ev(`cdDaysLeft("2026-04-02")`)).toBe(22);
  });
});

describe("My Clock link", () => {
  it("imports a clock backup once, with books and pages", () => {
    const log = {
      v: 1,
      subjects: [
        { id: "x1", name: "Griffiths QM" },
        { id: "x2", name: "Thesis" },
      ],
      sessions: [
        { id: "c1", sid: "x1", t0: at("2026-03-10", 8), t1: at("2026-03-10", 8, 50), ms: 50 * 60000, pg: 12, done: true },
        { id: "c2", sid: "x2", t0: at("2026-03-10", 14), t1: at("2026-03-10", 14, 25), ms: 25 * 60000, pg: 0, done: false },
        { id: "c3", sid: "x1", t0: at("2026-03-10", 15), t1: at("2026-03-10", 15, 0) + 10000, ms: 10000, pg: 0, done: false },
      ],
    };
    ev(`S.books.push({id:"b9",title:"griffiths qm",status:"queued",progress:0,totalPages:400,pagesRead:0})`);
    expect(ev(`rdImportClockLog(${JSON.stringify(log)},true)`)).toBe(2);
    const ss = ev("S.focusSessions");
    expect(ss.length).toBe(2);
    expect(ss[0]).toMatchObject({ bookId: "b9", type: "Reading", minutes: 50, pages: 12, clockId: "c1", date: "2026-03-10", completed: true });
    expect(ss[1]).toMatchObject({ subject: "Thesis", type: "Reading", clockId: "c2", completed: false });
    expect(ev(`byId(S.books,"b9")`)).toMatchObject({ pagesRead: 12, progress: 3, status: "reading" });
    expect(ev("S.books.length")).toBe(2);
    expect(ev(`rdImportClockLog(${JSON.stringify(log)},true)`)).toBe(0);
    expect(ev("S.focusSessions.length")).toBe(2);
  });

  it("refuses a file that isn't a clock backup", () => {
    expect(ev(`rdImportClockLog({hello:1},true)`)).toBe(0);
    expect(ev("S.focusSessions.length")).toBe(0);
  });

  it("logs a finished clock session once and adds its pages to the book", () => {
    ev(`S.books.push({id:"b1",title:"Jackson",status:"reading",progress:0,totalPages:100,pagesRead:10})`);
    const d = `{durationMs:1800000,startedAt:${at("2026-03-11", 7)},endedAt:${at("2026-03-11", 7, 30)},bookId:"b1",pages:5,clockId:"k1",done:true}`;
    const s = ev(`rdLogClockSession(${d})`);
    expect(s).toMatchObject({ minutes: 30, bookId: "b1", subject: "Jackson", pages: 5, date: "2026-03-11" });
    expect(ev(`rdLogClockSession(${d})`)).toBeNull();
    ev(`rdClockPages("k1",8)`);
    expect(ev(`byId(S.books,"b1").pagesRead`)).toBe(18);
    expect(ev(`S.focusSessions[0].pages`)).toBe(8);
  });
});

describe("month and year review", () => {
  it("adds up focus, reading, books and habits for a period", () => {
    ev(`S.focusSessions.push({id:"a",date:"2026-03-02",type:"Reading",minutes:60,pages:20,quality:4,bookId:"b1"},
                             {id:"b",date:"2026-03-02",type:"Deep Work",subject:"Thesis",minutes:90,quality:5},
                             {id:"c",date:"2026-03-05",type:"Stopwatch",minutes:30},
                             {id:"d",date:"2026-02-20",type:"Reading",minutes:45});
        S.books.push({id:"b1",title:"X",status:"done",progress:100,finishedOn:"2026-03-04"});
        S.habits.push({id:"h1",name:"Run",history:{"2026-03-01":true,"2026-03-02":true}});
        S.restDays=["2026-03-03"];`);
    const p = ev(`periodSummary(new Date(2026,2,1),${TODAY})`);
    expect(p).toMatchObject({ mins: 150, sessions: 2, activeDays: 1, readMins: 60, pages: 20, booksDone: 1, habitChecks: 2, perfect: 2, restDays: 1 });
    expect(p.best).toEqual({ date: "2026-03-02", mins: 150 });
    expect(p.top[0]).toEqual(["Thesis", 90]);
    expect(p.quality).toBe(4.5);
  });
});

describe("state normalization", () => {
  it("cleans reading preferences, rest days and countdowns", () => {
    const st = ev(`normalizeState({reading:{goal:-5,filter:"x",range:12},restDays:["2026-03-01","bad","2026-03-01"],
      countdowns:[{title:"Ok",date:"2026-05-01"},{title:"No date"},null]})`);
    expect(st.reading).toEqual({ goal: 60, streakMin: 15, filter: "reading", range: 30 });
    expect(st.restDays).toEqual(["2026-03-01"]);
    expect(st.countdowns.length).toBe(1);
    expect(st.countdowns[0]).toMatchObject({ title: "Ok", date: "2026-05-01" });
    expect(typeof st.countdowns[0].id).toBe("string");
  });

  it("accepts the new session and book fields", () => {
    expect(ev(`validateFields("focusSessions",{id:"s1",date:"2026-03-11",minutes:30,bookId:"b1",pages:12,clockId:"c1"})`)).toBeNull();
    expect(ev(`validateFields("focusSessions",{id:"s1",date:"2026-03-11",minutes:30,pages:-1})`)).toBe('"pages" invalid');
    expect(ev(`validateFields("books",{id:"b1",title:"T",totalPages:300,pagesRead:20,startedOn:"2026-03-01",finishedOn:""})`)).toBeNull();
  });
});
