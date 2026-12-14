import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";
const at = (h, m = 0) => new Date(2026, 2, 11, h, m).getTime();

beforeAll(() => {
  // 3:00 PM on Wednesday 11 March 2026
  win = loadApp({ now: "2026-03-11T15:00:00" });
});
beforeEach(() => {
  ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;`);
  const B = (id, start, dur, extra) =>
    JSON.stringify(
      Object.assign(
        {
          id,
          date: D,
          title: id,
          start,
          dur,
          done: false,
          domain: "General",
          buffer: false,
          actualStart: null,
          actualEnd: null,
        },
        extra || {},
      ),
    );
  ev(
    `S.timelineBlocks.push(${B("a", 480, 60, { done: true, execState: "completed", actualStart: 495, actualEnd: 570 })},${B("b", 600, 60)},${B("c", 720, 30)},${B("lunch", 780, 45, { buffer: true })},${B("now", 870, 60)},${B("later", 1020, 60)})`,
  );
  ev(`S.focusSessions.push({id:"s1",date:"${D}",type:"Deep Work",minutes:40,blockId:"b",startedAt:${at(10, 10)},endedAt:${at(10, 50)}},
                          {id:"s2",date:"${D}",type:"Deep Work",subject:"Email",minutes:25,startedAt:${at(12, 35)},endedAt:${at(13, 0)}},
                          {id:"s3",date:"${D}",type:"Deep Work",subject:"Old import",minutes:15},
                          {id:"s4",date:"${D}",type:"Stopwatch",minutes:90,startedAt:${at(9)},endedAt:${at(10, 30)}})`);
});

describe("plan vs actual", () => {
  it("places sessions at their times and marks unplanned work", () => {
    const acts = ev(
      `pvaActuals("${D}").map(x=>[x.kind,x.title,x.start,x.end])`,
    );
    expect(acts).toEqual([
      ["manual", "a", 495, 570],
      ["plan", "b", 610, 650],
      ["unplanned", "Email", 755, 780],
    ]);
  });

  it("gives each block a status from the clock and the record", () => {
    const st = ev(
      `(()=>{const a=pvaActuals("${D}");return plannerBlocks("${D}").map(b=>pvaStatus(b,"${D}",a))})()`,
    );
    expect(st).toEqual(["done", "open", "missed", "break", "now", "upcoming"]);
  });

  it("works out the actual window and the variance wording", () => {
    expect(ev(`pvaWindow(byId(S.timelineBlocks,"b"))`)).toEqual({
      start: 610,
      end: 650,
    });
    expect(ev(`pvaWindow(byId(S.timelineBlocks,"a"))`)).toEqual({
      start: 495,
      end: 570,
    });
    expect(ev(`pvaWindow(byId(S.timelineBlocks,"c"))`)).toBeNull();
    expect(
      ev(
        `[pvaStartText(15),pvaStartText(-8),pvaStartText(3),pvaLenText(20),pvaLenText(-20),pvaLenText(0)]`,
      ),
    ).toEqual([
      "15 min late",
      "8 min early",
      "on time",
      "20 min over",
      "20 min short",
      "as planned",
    ]);
    expect(ev(`pvaRange(480,570)`)).toBe("8:00–9:30 AM");
    expect(ev(`pvaRange(690,780)`)).toBe("11:30 AM–1:00 PM");
  });

  it("sums the day without counting breaks or stopwatch runs", () => {
    const P = ev(
      `(()=>{const p=pvaSummary("${D}");return [p.planned,p.onPlan,p.unplanned,p.total,p.done,p.missed,p.onTime,p.measured.length]})()`,
    );
    // planned 60+60+30+60+60; on plan 75 recorded + 40 session; unplanned 25 timed + 15 untimed
    expect(P).toEqual([270, 115, 40, 5, 1, 1, 1, 2]);
  });
});

describe("time inputs", () => {
  it("fills time fields in the 24-hour form they accept", () => {
    expect(ev(`[minHM(0),minHM(545),minHM(1305)]`)).toEqual([
      "00:00",
      "09:05",
      "21:45",
    ]);
  });
});

describe("the Planner's day", () => {
  it("is today unless you browse, and is never saved", () => {
    expect(ev(`(setPlanDate(null),planDate())`)).toBe(D);
    expect(ev(`(setPlanDate("2026-03-09"),planDate())`)).toBe("2026-03-09");
    expect(ev(`(setPlanDate("${D}"),planViewDate)`)).toBeNull();
    expect(
      ev(`normalizeState({blocksDate:"2026-03-01"}).blocksDate`),
    ).toBeNull();
  });

  it("moves from a past day to today when the date changes, but keeps a future day", () => {
    expect(ev(`(setPlanDate("2026-03-10"),planOnNewDay(),planDate())`)).toBe(D);
    expect(ev(`(setPlanDate("2026-03-12"),planOnNewDay(),planDate())`)).toBe(
      "2026-03-12",
    );
    ev(`setPlanDate(null)`);
  });
});
