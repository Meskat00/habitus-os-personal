import { describe, it, expect, beforeAll } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
// Wednesday 11 March 2026
const TODAY = "new Date(2026,2,11)";
const qa = (text) => ev(`parseQuickAdd(${JSON.stringify(text)}, ${TODAY})`);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:30:00" });
});

describe("parseQuickAdd", () => {
  it("leaves a plain title alone, due today, medium priority", () => {
    expect(qa("Write abstract")).toMatchObject({
      title: "Write abstract",
      due: "2026-03-11",
      priority: "med",
      top: false,
      parsed: false,
    });
  });

  it("reads tomorrow and a priority", () => {
    expect(qa("Call lab tomorrow !high")).toMatchObject({
      title: "Call lab",
      due: "2026-03-12",
      priority: "high",
      parsed: true,
    });
    expect(qa("Call lab tmrw !1").priority).toBe("high");
    expect(qa("Tidy desk !low").priority).toBe("low");
  });

  it("reads weekday names as the next such day", () => {
    expect(qa("Seminar on friday")).toMatchObject({
      title: "Seminar",
      due: "2026-03-13",
    });
    expect(qa("Read paper fri").due).toBe("2026-03-13");
    expect(qa("Submit abstract fri !high")).toMatchObject({
      title: "Submit abstract",
      due: "2026-03-13",
      priority: "high",
    });
    expect(qa("Group meeting next wed").due).toBe("2026-03-18");
    expect(qa("Plan week monday").due).toBe("2026-03-16");
  });

  it("keeps short weekday words inside a title", () => {
    expect(qa("Sun salutation practice")).toMatchObject({
      title: "Sun salutation practice",
      due: "2026-03-11",
    });
    expect(qa("Sat exam prep").title).toBe("Sat exam prep");
  });

  it("reads in N days / weeks, next week, ISO dates and someday", () => {
    expect(qa("Renew visa photos in 3 days").due).toBe("2026-03-14");
    expect(qa("Submit draft in 2 weeks").due).toBe("2026-03-25");
    expect(qa("Review goals next week").due).toBe("2026-03-16");
    expect(qa("Conference deadline 2026-04-01")).toMatchObject({
      title: "Conference deadline",
      due: "2026-04-01",
    });
    expect(qa("Learn Rust someday")).toMatchObject({
      title: "Learn Rust",
      due: "",
    });
  });

  it("ignores an impossible ISO date", () => {
    expect(qa("Odd 2026-02-30").due).toBe("2026-03-11");
  });

  it("reads * or !top as high priority (top priority folded into high)", () => {
    expect(qa("Finish chapter * today")).toMatchObject({
      priority: "high",
      top: false,
    });
    expect(qa("Finish chapter !top").priority).toBe("high");
  });

  it("leaves the date empty for the Inbox when asked", () => {
    const inbox = (t) =>
      ev(`parseQuickAdd(${JSON.stringify(t)}, ${TODAY}, {inbox:true})`);
    expect(inbox("Read the Preskill notes").due).toBe("");
    expect(inbox("Read the Preskill notes fri").due).toBe("2026-03-13");
  });

  it("does not eat words that only contain a keyword", () => {
    expect(qa("Todays notes").title).toBe("Todays notes");
    expect(qa("Monday.com review").title).toBe("Monday.com review");
  });
});

describe("habit year map", () => {
  it("counts the best streak across gaps", () => {
    const h = {
      history: {
        "2026-01-01": true,
        "2026-01-02": true,
        "2026-01-05": true,
        "2026-01-06": true,
        "2026-01-07": true,
        "2026-01-08": false,
      },
    };
    expect(ev(`habitBestStreak(${JSON.stringify(h)})`)).toBe(3);
    expect(ev("habitBestStreak({history:{}})")).toBe(0);
  });

  it("builds 53 full weeks ending with this week, starting on a Monday", () => {
    const cells = ev(
      `habitYearCells([{history:{"2026-03-10":true}},{history:{"2026-03-10":true,"2026-03-09":true}}], ${TODAY})`,
    );
    expect(cells.length).toBe(53 * 7);
    expect(ev(`parseD(${JSON.stringify(cells[0].key)}).getDay()`)).toBe(1);
    const byKey = Object.fromEntries(cells.map((c) => [c.key, c]));
    expect(byKey["2026-03-10"].n).toBe(2);
    expect(byKey["2026-03-09"].n).toBe(1);
    expect(byKey["2026-03-12"].future).toBe(true);
    expect(byKey["2026-03-11"].future).toBe(false);
  });

  it("maps completion to five levels", () => {
    expect(ev("habitLevel({n:0,of:3})")).toBe(0);
    expect(ev("habitLevel({n:1,of:3})")).toBe(2);
    expect(ev("habitLevel({n:3,of:3})")).toBe(4);
    expect(ev("habitLevel({n:3,of:3,future:true})")).toBe(0);
  });
});

describe("calendar export", () => {
  const state = {
    timelineBlocks: [
      {
        id: "b1",
        date: "2026-03-11",
        start: 9 * 60,
        dur: 90,
        title: "Deep work; thesis, ch. 2",
        intention: "Draft\nsection 2",
      },
      { id: "b2", date: "2026-03-01", start: 600, dur: 30, title: "Old block" },
      {
        id: "b3",
        date: "2026-03-12",
        start: 23 * 60 + 30,
        dur: 60,
        title: "Late",
      },
      {
        id: "b4",
        date: "2026-03-12",
        start: 600,
        dur: 30,
        title: "Skipped",
        status: "skipped",
      },
    ],
    tasks: [
      {
        id: "t1",
        title: "Send report",
        due: "2026-03-13",
        priority: "high",
        done: false,
      },
      { id: "t2", title: "Done task", due: "2026-03-13", done: true },
      { id: "t3", title: "No date", due: "" },
    ],
  };
  const build = () =>
    ev(
      `buildICS(${JSON.stringify(state)}, {now:new Date(Date.UTC(2026,2,11,3,30))})`,
    );

  it("exports future blocks and open dated tasks only", () => {
    const r = build();
    expect(r.events).toBe(3);
    expect(r.text).toContain("UID:block-b1@habitus-os");
    expect(r.text).toContain("UID:block-b3@habitus-os");
    expect(r.text).toContain("UID:task-t1@habitus-os");
    expect(r.text).not.toContain("Old block");
    expect(r.text).not.toContain("Skipped");
    expect(r.text).not.toContain("Done task");
  });

  it("writes valid times, escapes text and uses CRLF", () => {
    const { text } = build();
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text).toContain("DTSTART:20260311T090000");
    expect(text).toContain("DTEND:20260311T103000");
    expect(text).toContain("DTEND:20260313T003000"); // crosses midnight
    expect(text).toContain("SUMMARY:Deep work\\; thesis\\, ch. 2");
    expect(text).toContain("Intention: Draft\\nsection 2");
    expect(text).toContain("DTSTART;VALUE=DATE:20260313");
    expect(text).toContain("PRIORITY:1");
    for (const line of text.split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it("folds long lines", () => {
    const folded = ev(`icsFold("SUMMARY:" + "é".repeat(80))`);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.slice(1).every((l) => l.startsWith(" "))).toBe(true);
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join("")).toBe(
      "SUMMARY:" + "é".repeat(80),
    );
  });
});

describe("reminders", () => {
  const blocks = [
    { id: "a", date: "2026-03-11", start: 600, title: "Ten" },
    { id: "b", date: "2026-03-11", start: 640, title: "Later" },
    { id: "c", date: "2026-03-11", start: 605, title: "Done", status: "done" },
    { id: "d", date: "2026-03-12", start: 600, title: "Tomorrow" },
  ];
  const due = (lead, seen = {}) =>
    ev(
      `dueReminders(${JSON.stringify(blocks)}, new Date(2026,2,11,9,52), ${lead}, ${JSON.stringify(seen)})`,
    ).map((b) => b.id);

  it("is silent when switched off", () => {
    expect(due(0)).toEqual([]);
  });

  it("picks today's open blocks inside the lead time", () => {
    expect(due(10)).toEqual(["a"]);
    expect(due(5)).toEqual([]);
  });

  it("does not repeat a block already announced", () => {
    expect(due(10, { "2026-03-11:a": 1 })).toEqual([]);
  });
});
