import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

// The "Unfinished timers" box shown after a reload must only offer what it can do.
let win;
const ev = (code) => win.eval(code);
const NOW = new Date("2026-03-11T09:30:00").getTime();

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:30:00" });
});
afterEach(() => {
  ev("TR_RECOVERY = []; document.getElementById('modalRoot').innerHTML = ''");
});

const show = (items) => {
  ev(`TR_RECOVERY = ${JSON.stringify(items)}; trRender();`);
  return win.document.getElementById("modalRoot");
};
const actions = (root) => [...root.querySelectorAll("[data-action]")].map((b) => b.dataset.action);
const savedFocus = (over = {}) => ({
  id: "f1", type: "Focus", subject: "Thesis chapter",
  originalPlannedSeconds: 3000, adjustedTotalSeconds: 3000, remainingSeconds: 1200,
  startedAt: NOW - 40 * 60000, paused: false, accumulatedPausedMs: 120000,
  distractions: 1, savedAt: NOW - 5 * 60000, ...over,
});

describe("timer recovery box", () => {
  it("only the clock panel open: says so, and has no save or interrupted wording", () => {
    const root = show([{ kind: "fs", rec: { mode: "countdown", savedAt: NOW } }]);
    const text = root.textContent;
    expect(root.querySelector("h2").textContent).toBe("Clock panel was open");
    expect(text).toMatch(/Reopen the clock panel/);
    expect(text).not.toMatch(/save as interrupted|discard it|Resume/i);
    expect(actions(root)).toEqual(expect.arrayContaining(["tr-fs-open", "tr-fs-dismiss"]));
    expect(root.querySelector('button[type="submit"]')).toBeNull();
    const foot = [...root.querySelectorAll(".modal-foot button")].map((b) => b.textContent.trim());
    expect(foot).toEqual(["Decide later"]);
  });

  it("a real unfinished focus timer offers Resume, Save as interrupted and Discard", () => {
    const rec = ev(`trFocusRecord(${JSON.stringify(savedFocus())}, Date.now())`);
    const root = show([{ kind: "focus", rec }, { kind: "fs", rec: { mode: "focus", savedAt: NOW } }]);
    expect(root.querySelector("h2").textContent).toBe("Unfinished timers");
    expect(root.textContent).toMatch(/One timer was still running/);
    expect(actions(root)).toEqual(expect.arrayContaining(["tr-focus-resume", "tr-focus-interrupt", "tr-focus-discard", "tr-fs-open"]));
  });

  it("each listed button has a handler", () => {
    const rec = ev(`trFocusRecord(${JSON.stringify(savedFocus())}, Date.now())`);
    const root = show([
      { kind: "focus", rec },
      { kind: "sw", rec: { running: true, elapsed: 60000, laps: [], savedAt: NOW } },
      { kind: "brk", rec: { endsAt: NOW + 60000, total: 300, savedAt: NOW } },
      { kind: "pres", rec: { running: true, elapsed: 60000, total: 600, savedAt: NOW } },
      { kind: "fs", rec: { mode: "clock", savedAt: NOW } },
    ]);
    expect(root.textContent).toMatch(/4 timers were still running/);
    for (const a of actions(root).filter((a) => a.startsWith("tr-"))) {
      expect(ev(`typeof Actions[${JSON.stringify(a)}]`), a).toBe("function");
    }
  });
});

describe("trFocusRecord", () => {
  it("reads the saved record shape and takes off the time away", () => {
    const r = ev(`trFocusRecord(${JSON.stringify(savedFocus())}, Date.now())`);
    expect(r.total).toBe(3000);
    expect(r.left).toBe(900); // 1200 s saved, 5 min away
    expect(r.remainingSeconds).toBe(900);
  });

  it("keeps the time left as it was when paused", () => {
    expect(ev(`trFocusRecord(${JSON.stringify(savedFocus({ paused: true }))}, Date.now())`).left).toBe(1200);
  });

  it("still reads older total/left saves", () => {
    const r = ev(`trFocusRecord(${JSON.stringify({ total: 1500, left: 600, paused: true, savedAt: NOW })}, Date.now())`);
    expect(r).toMatchObject({ total: 1500, left: 600 });
  });

  it("drops a session with under 30 seconds left, or nothing saved", () => {
    expect(ev(`trFocusRecord(${JSON.stringify(savedFocus({ remainingSeconds: 320 }))}, Date.now())`)).toBeNull();
    expect(ev("trFocusRecord(null, Date.now())")).toBeNull();
  });
});

describe("trInterruptedFocus", () => {
  it("counts only the time focused before the reload", () => {
    const rec = ev(`trFocusRecord(${JSON.stringify(savedFocus({ paused: true }))}, Date.now())`);
    const s = ev(`trInterruptedFocus(${JSON.stringify(rec)})`);
    expect(s).toMatchObject({ status: "interrupted", minutes: 30, actualFocusedSeconds: 1800, subject: "Thesis chapter", completed: false, date: "2026-03-11" });
    expect(s.endedAt).toBe(NOW - 5 * 60000);
  });
});

describe("modal footer", () => {
  it("dialogs with their own buttons get one Close button, not Cancel and Save", () => {
    ev(`openModal("Pick one", "", "<button data-action='x'>A</button>", null, "", "")`);
    const foot = [...win.document.querySelectorAll("#modalRoot .modal-foot button")].map((b) => b.textContent.trim());
    expect(foot).toEqual(["Close"]);
  });

  it("dialogs with a submit handler keep Cancel and Save", () => {
    ev(`openModal("Edit", "", "", () => {}, "Save")`);
    const foot = [...win.document.querySelectorAll("#modalRoot .modal-foot button")].map((b) => b.textContent.trim());
    expect(foot).toEqual(["Cancel", "Save →"]);
  });
});
