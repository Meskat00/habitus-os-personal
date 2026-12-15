import { describe, it, expect, beforeAll } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
beforeAll(() => {
  win = loadApp({ now: "2026-03-11T09:00:30" });
});

describe("quotes", () => {
  it("are complete and not repeated", () => {
    const q = ev("PHYS_QUOTES");
    expect(q.length).toBeGreaterThanOrEqual(60);
    for (const [w, who] of q) {
      expect(w.length).toBeGreaterThan(5);
      expect(who.length).toBeGreaterThan(2);
    }
    expect(new Set(q.map((x) => x[0])).size).toBe(q.length);
  });

  it("change every 2 minutes and visit every quote before repeating", () => {
    const seen = new Set();
    let same = 0;
    let prev = null;
    for (let k = 0; k < 60; k++) {
      const i = ev(`(() => { const R = Date.now; Date.now = () => ${k} * PQ_MS; const v = physQuoteIdx(); Date.now = R; return v; })()`);
      seen.add(i);
      const who = ev(`PHYS_QUOTES[${i}][1]`);
      if (who === prev) same++;
      prev = who;
    }
    expect(seen.size).toBe(60);
    expect(same).toBeLessThanOrEqual(6); // the same person rarely twice in a row
    expect(ev("physQuoteIdx(1)")).not.toBe(ev("physQuoteIdx(0)"));
  });

  it("draw a card with the words, who said it and where", () => {
    ev("S.showQuote = true; TQ_OFF = 0;");
    const html = ev("tqHTML()");
    const [w, who, src] = ev("PHYS_QUOTES[physQuoteIdx()]");
    expect(html).toContain('id="physQuote"');
    expect(html).toContain(who.replace("&", "&amp;"));
    if (src) expect(html).toContain("tq-src");
    expect(html.match(/--i:/g).length).toBe(w.split(" ").length);
    ev("S.showQuote = false;");
    expect(ev("tqHTML()")).toBe("");
    ev("S.showQuote = true;");
  });
});
