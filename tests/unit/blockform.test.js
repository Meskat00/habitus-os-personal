import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-03-11";

beforeAll(() => {
  // 10:29 AM on Wednesday 11 March 2026
  win = loadApp({ now: "2026-03-11T10:29:00" });
});
beforeEach(() => ev(`S.timelineBlocks.length=0;S.focusSessions.length=0;`));

const parse = (t, mode) =>
  ev(
    `(()=>{const p=bfParse(${JSON.stringify(t)},"${mode}","${D}");return p&&[p.start,p.end];})()`,
  );

describe("reading times out of what you type", () => {
  it("reads your two examples the way you mean them", () => {
    expect(parse("Slept 12:35-9:12", "done")).toEqual([35, 552]); // 12:35 AM to 9:12 AM
    expect(parse("i wanted to study 11:00-1:00 WKB", "plan")).toEqual([
      660, 780,
    ]); // 11 AM to 1 PM
  });

  it("handles am/pm, 24-hour times, words and the night", () => {
    expect(parse("Lab 2pm-4:30pm", "plan")).toEqual([840, 990]);
    expect(parse("Seminar 14:00 to 15:30", "plan")).toEqual([840, 930]);
    expect(parse("Work 9-5", "plan")).toEqual([540, 1020]);
    expect(parse("Slept 11-7", "done")).toEqual([-60, 420]); // from 11 PM the night before
    expect(parse("Read 2-4", "plan")).toEqual([840, 960]); // the 2 AM reading is long past
    expect(parse("No times here", "plan")).toBeNull();
  });

  it("cleans the title", () => {
    const clean = (t, mode) =>
      ev(
        `bfCleanTitle(${JSON.stringify(t)},bfParse(${JSON.stringify(t)},"${mode}","${D}"))`,
      );
    expect(clean("i wanted to study 11:00-1:00 WKB", "plan")).toBe("Study WKB");
    expect(clean("Slept 12:35-9:12", "done")).toBe("Slept");
    expect(clean("i slept from 11pm to 7am", "done")).toBe("Slept");
  });
});

describe("saving", () => {
  const submit = (v) =>
    ev(
      `bfSubmit(${JSON.stringify(v)},null).map(b=>[b.date,b.start,b.dur,!!b.logged,b.done,b.title,b.domain])`,
    );

  it("logs time that already happened on the Actual side, not as plan", () => {
    expect(
      submit({
        mode: "done",
        title: "Slept 12:35-9:12",
        date: D,
        start: "00:35",
        end: "09:12",
        domain: "Health",
      }),
    ).toEqual([[D, 35, 517, true, true, "Slept", "Health"]]);
    expect(ev(`plannerBlocks("${D}").length`)).toBe(0);
    expect(ev(`loggedBlocks("${D}").length`)).toBe(1);
    const acts = ev(`pvaActuals("${D}").map(x=>[x.kind,x.start,x.end])`);
    expect(acts).toEqual([["logged", 35, 552]]);
    const P = ev(
      `(()=>{const p=pvaSummary("${D}");return [p.planned,p.onPlan,p.unplanned,p.total];})()`,
    );
    expect(P).toEqual([0, 0, 0, 0]);
  });

  it("plans a block, and splits one that runs past midnight", () => {
    expect(
      submit({
        mode: "plan",
        title: "Study WKB",
        date: D,
        start: "11:00",
        end: "13:00",
        domain: "Quantum Computing",
      }),
    ).toEqual([[D, 660, 120, false, false, "Study WKB", "Quantum Computing"]]);
    expect(
      submit({
        mode: "done",
        title: "Slept",
        date: D,
        start: "23:30",
        end: "07:00",
        domain: "Health",
      }),
    ).toEqual([
      [D, 1410, 30, true, true, "Slept", "Health"],
      ["2026-03-12", 0, 420, true, true, "Slept", "Health"],
    ]);
  });

  it("repeats a plan", () => {
    const days = (r) => ev(`bfRepeatDates("${D}","${r}")`);
    expect(days("once")).toEqual([D]);
    expect(days("daily").length).toBe(7);
    expect(days("weekdays")).toEqual([
      "2026-03-11",
      "2026-03-12",
      "2026-03-13",
      "2026-03-16",
      "2026-03-17",
    ]);
    expect(days("weekly")).toEqual([
      "2026-03-11",
      "2026-03-18",
      "2026-03-25",
      "2026-04-01",
    ]);
  });

  it("gives every domain a colour and suggests your domains first", () => {
    expect(ev(`dColor("WKB")[1]`)).toMatch(/^#/);
    expect(ev(`dColor("WKB")[1]===dColor("WKB")[1]`)).toBe(true);
    expect(ev(`bfDomains().slice(0,1)`)).toEqual([ev("S.focusAreas[0]")]);
  });
});
