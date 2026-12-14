import { describe, it, expect, beforeAll } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);

beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:30:00", skip: ["js/boot.js"] });
  win.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  ev("{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}");
});

describe("readable primary buttons", () => {
  it("keeps white button text at 4.5:1 or better for every accent", () => {
    for (const hex of ["#8b5cf6", "#22d3ee", "#34d399", "#fbbf24", "#fb7185", "#f472b6", "#6d28d9", "#0891b2"]) {
      const r = ev(`contrastOnWhite(hexRgb(readableForWhite(${JSON.stringify(hex)})))`);
      expect(r, hex).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("leaves dark accents unchanged", () => {
    expect(ev('readableForWhite("#6d28d9")')).toBe("#6d28d9");
  });
});

describe("toasts", () => {
  it("treats failure messages as errors and the rest as info", () => {
    expect(ev('Toast.kindOf("Sync failed — check your connection")')).toBe("error");
    expect(ev('Toast.kindOf("Could not save the file")')).toBe("error");
    expect(ev('Toast.kindOf("Task added")')).toBe("info");
  });

  it("keeps an error on screen until it is dismissed", async () => {
    ev('document.querySelectorAll(".toast").forEach(t=>t.remove());toastError("Upload failed")');
    await new Promise((r) => setTimeout(r, 50));
    const t = win.document.querySelector(".toast.toast-error");
    expect(t).not.toBeNull();
    expect(t.getAttribute("role")).toBe("alert");
    expect(t.querySelector(".toast-x")).not.toBeNull();
  });
});

describe("navigation groups", () => {
  it("puts the Insights tabs under Reflect", () => {
    for (const r of ["insights", "connections", "analytics", "analytics/planning", "reading"]) {
      expect(ev(`navGroupFor(${JSON.stringify(r)}).group`), r).toBe("Reflect");
      expect(ev(`navItemFor(${JSON.stringify(r)}).id`), r).toBe("insights");
    }
  });

  it("has six places, each with a question, and Focus is a button rather than a place", () => {
    expect(ev("NAV.map(g=>g.group)")).toEqual(["Today", "Plan", "Study", "Applications", "Create", "Reflect"]);
    expect(ev("NAV.every(g=>g.q&&g.key)")).toBe(true);
    expect(ev('navGroupFor("planner").group')).toBe("Plan");
    expect(ev('navGroupFor("inbox").group')).toBe("Plan");
    expect(ev('navGroupFor("research/calculations").group')).toBe("Applications");
    expect(ev('navGroupFor("focus")')).toBeUndefined();
  });

  it("opens only the current place in the sidebar", () => {
    ev('S.theme.nav="full";go("learn/topics")');
    const open = [...win.document.querySelectorAll("#nav .nav-group")]
      .filter((g) => g.querySelector(".nav-btn") && !g.classList.contains("nav-group-single"))
      .map((g) => g.dataset.place);
    expect(open).toEqual(["Study"]);
    ev('go("today")');
  });

  it("titles each page exactly as its sidebar label", () => {
    for (const [r, label] of [["inbox", "Inbox"], ["review", "Weekly review"], ["tasks", "Tasks"], ["apps", "Applications"]]) {
      ev(`go(${JSON.stringify(r)})`);
      expect(win.document.querySelector("#view h1").textContent.trim(), r).toBe(label);
      expect(ev(`navItemFor(${JSON.stringify(r)}).label`)).toBe(label);
    }
    ev('go("today")');
  });
});

describe("danger confirm", () => {
  it("names the action on the button, focuses Cancel and resolves false on Cancel", async () => {
    const p = ev('confirmDanger({title:"Delete forever?",body:"This can’t be undone.",verb:"Delete forever"})');
    const box = win.document.getElementById("modalRoot");
    const btns = [...box.querySelectorAll(".modal-foot button")].map((b) => b.textContent.trim());
    expect(btns).toEqual(["Cancel", "Delete forever"]);
    expect(win.document.activeElement && win.document.activeElement.id).toBe("mCancel");
    win.document.getElementById("mCancel").click();
    await expect(p).resolves.toBe(false);
  });
});

describe("every screen renders", () => {
  it("draws each route without throwing", () => {
    const routes = [
      "today", "planner", "focus", "habits", "journal", "tasks", "goals",
      "learn/topics", "learn/review", "learn/problems", "resources", "notes",
      "research/projects", "research/calculations", "research/manuscripts", "studio",
      "review", "insights", "connections", "analytics", "analytics/planning", "reading", "settings",
    ];
    for (const r of routes) {
      expect(() => ev(`go(${JSON.stringify(r)})`), r).not.toThrow();
      expect(win.document.querySelector("#view").innerHTML.length, r).toBeGreaterThan(100);
    }
  });

  it("puts one primary button on Today and moves planning tools into the Plan menu", () => {
    ev('go("today")');
    const prim = win.document.querySelectorAll("#view .btn-primary");
    expect(prim.length).toBeLessThanOrEqual(1);
    ev('go("planner")');
    expect(win.document.querySelector('#plPlanMenu [data-action="pd-open-plan"]')).not.toBeNull();
    expect(win.document.querySelector('.tl-card-head [data-action="pl-zoom"][data-v="compact"]').textContent).toBe("Compact");
    expect(win.document.querySelector("#plIntent summary").textContent).toContain("This week's top 3");
  });

  it("shows the Insights tabs on all four sections", () => {
    for (const r of ["insights", "connections", "analytics", "analytics/planning", "reading"]) {
      ev(`go(${JSON.stringify(r)})`);
      const sel = win.document.querySelector('.ins-tabs [aria-selected="true"]');
      expect(sel && sel.dataset.route, r).toBe(r);
    }
  });
});
