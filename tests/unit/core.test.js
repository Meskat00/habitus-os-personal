import { describe, it, expect, beforeAll } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:30:00" });
});

describe("date helpers", () => {
  it("dayKey gives a local YYYY-MM-DD", () => {
    expect(ev('dayKey(new Date(2026,0,5,23,59))')).toBe("2026-01-05");
    expect(ev("dayKey()")).toBe("2026-03-11");
  });

  it("addDays crosses month and year ends", () => {
    expect(ev('dayKey(addDays(new Date(2026,0,31),1))')).toBe("2026-02-01");
    expect(ev('dayKey(addDays(new Date(2026,11,31),1))')).toBe("2027-01-01");
    expect(ev('dayKey(addDays(new Date(2026,2,1),-1))')).toBe("2026-02-28");
  });

  it("parseD and dayKey round-trip", () => {
    expect(ev('dayKey(parseD("2024-02-29"))')).toBe("2024-02-29");
  });

  it("mondayOf finds the Monday of the week", () => {
    expect(ev("mondayOf(new Date(2026,2,11))")).toBe("2026-03-09");
    expect(ev("mondayOf(new Date(2026,2,15))")).toBe("2026-03-09");
    expect(ev("mondayOf(new Date(2026,2,16))")).toBe("2026-03-16");
  });

  it("minFmt shows minutes since midnight as a clock time", () => {
    const am = ev("minFmt(9*60+5)");
    const pm = ev("minFmt(13*60)");
    expect(am).toMatch(/9:05/);
    expect(pm).toMatch(/1:00/);
  });
});

describe("small helpers", () => {
  it("esc escapes HTML", () => {
    expect(ev(`esc('<a href="x">&\\'</a>')`)).not.toMatch(/[<>"]/);
  });

  it("clamp keeps a value in range", () => {
    expect(ev("clamp(0,3,5)")).toBe(3);
    expect(ev("clamp(0,3,-1)")).toBe(0);
    expect(ev("clamp(0,3,2)")).toBe(2);
  });

  it("uid gives distinct ids", () => {
    const ids = ev("Array.from({length:200},()=>uid())");
    expect(new Set(ids).size).toBe(200);
  });
});

describe("hwarn", () => {
  it("records a handled error without throwing and merges repeats", () => {
    ev('window.HabitusErrors.length=0; hwarn("test.where", new Error("boom")); hwarn("test.where", new Error("boom"));');
    const list = ev("window.HabitusErrors");
    expect(list.length).toBe(1);
    expect(list[0].where).toBe("test.where");
    expect(list[0].count).toBe(2);
  });

  it("survives odd input", () => {
    expect(() => ev("hwarn(); hwarn(null, null); hwarn('x', {toString(){throw 1}})")).not.toThrow();
  });
});
