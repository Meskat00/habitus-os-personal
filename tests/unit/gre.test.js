import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-12-14";

beforeAll(() => {
  win = loadApp({ now: "2026-12-14T09:00:00", skip: ["js/boot.js"] });
  ev(
    "{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}",
  );
  win.eval(readFileSync("js/gre-bank.js", "utf8"));
  ev("GRE_BANK=greParse(self.GRE_BANK_SRC)");
});
beforeEach(() => {
  ev(
    "S.gre=normGre({});S.greSession=null;S.problems.length=0;S.timelineBlocks.length=0;",
  );
});

describe("question bank", () => {
  it("parses every question with five choices, an answer and an explanation", () => {
    const bank = ev("GRE_BANK");
    expect(bank.length).toBeGreaterThanOrEqual(90);
    for (const q of bank) {
      expect(q.choices, q.id).toHaveLength(5);
      expect(q.answer, q.id).toBeGreaterThanOrEqual(0);
      expect(q.explain.length, q.id).toBeGreaterThan(10);
    }
    expect(new Set(bank.map((q) => q.id)).size).toBe(bank.length);
    expect(new Set(bank.map((q) => q.area))).toEqual(
      new Set(["cm", "em", "ow", "th", "qm", "at", "sr", "lab", "sp"]),
    );
  });

  it("has enough questions in every area for one full mock", () => {
    const alloc = ev("greAlloc(70)");
    for (const [area, n] of Object.entries(alloc))
      expect(
        ev(`GRE_BANK.filter(q=>q.area==="${area}").length`),
        area,
      ).toBeGreaterThanOrEqual(n);
  });

  it("renders maths with KaTeX when it is there and escapes everything else", () => {
    expect(ev('greMath("<b>x</b> $a<b$")')).toBe(
      '&lt;b&gt;x&lt;/b&gt; <span class="gre-tex">a&lt;b</span>',
    );
  });
});

describe("sets follow the ETS weights", () => {
  it("splits 70 and 25 questions by area weight", () => {
    expect(ev("greAlloc(70)")).toEqual({
      cm: 14,
      em: 13,
      ow: 6,
      th: 7,
      qm: 9,
      at: 7,
      sr: 4,
      lab: 4,
      sp: 6,
    });
    const a25 = ev("greAlloc(25)");
    expect(Object.values(a25).reduce((x, y) => x + y, 0)).toBe(25);
    expect(a25.cm).toBe(5);
  });

  it("builds a 70-question mock with no repeats and a 2-hour clock", () => {
    const s = ev('greNewSession("mock")');
    expect(s.qids).toHaveLength(70);
    expect(new Set(s.qids).size).toBe(70);
    expect(s.endsAt - s.startedAt).toBe(120 * 60000);
    const cm = ev(
      `(${JSON.stringify(s.qids)}).filter(id=>greQ(id).area==="cm").length`,
    );
    expect(cm).toBe(14);
    for (const q of s.qids)
      expect([...s.order[q]].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it("drills one area, unseen questions first", () => {
    ev(
      'S.gre.answers.push({sid:"x",q:"b-ow-01",area:"ow",ok:true,c:1,sec:40,at:"2026-12-13",mode:"drill",why:""})',
    );
    const s = ev('greNewSession("drill","ow")');
    expect(
      ev(`(${JSON.stringify(s.qids)}).every(id=>greQ(id).area==="ow")`),
    ).toBe(true);
    expect(s.qids[s.qids.length - 1]).toBe("b-ow-01");
  });
});

describe("answers, review cards and scores", () => {
  it("a wrong answer becomes a card that retires after right answers on two different days", () => {
    ev('S.greSession=greNewSession("drill","sr");');
    const qid = ev("S.greSession.qids[0]");
    ev(`greRecord(S.greSession,"${qid}",false,0,50)`);
    expect(ev(`S.gre.cards["${qid}"]`)).toEqual({ due: "2026-12-15", ok: [] });
    ev(`greRecord(S.greSession,"${qid}",true,1,30)`);
    expect(ev(`S.gre.cards["${qid}"]`)).toEqual({ due: "2026-12-17", ok: [D] });
    ev(`greRecord(S.greSession,"${qid}",true,1,30)`); // same day again: still one day
    expect(ev(`S.gre.cards["${qid}"].ok`)).toEqual([D]);
    ev(
      `S.gre.cards["${qid}"].ok=["2026-12-10"];greRecord(S.greSession,"${qid}",true,1,30)`,
    );
    expect(ev(`S.gre.cards["${qid}"]`)).toBeUndefined();
  });

  it("scores a mock, counts blanks as wrong and keeps the score", () => {
    ev('S.greSession=greNewSession("mock");');
    // answer the first 35 correctly, leave the rest blank
    ev(
      "for(const id of S.greSession.qids.slice(0,35))S.greSession.picks[id]={c:greQ(id).answer,sec:60,flag:false};",
    );
    ev("greFinish(true)");
    expect(ev("S.greSession")).toBeNull();
    const m = ev("S.gre.mocks[0]");
    expect(m).toMatchObject({
      correct: 35,
      total: 70,
      pct: 50,
      source: "habitus",
    });
    expect(ev("S.gre.answers.length")).toBe(70);
    expect(ev("Object.keys(S.gre.cards).length")).toBe(35);
  });

  it("keeps a set in progress through a reload", () => {
    ev('S.greSession=greNewSession("mock");');
    const id = ev("S.greSession.qids[3]");
    ev(`S.greSession.picks["${id}"]={c:2,sec:80,flag:true};S.greSession.i=3;`);
    const before = ev("S.greSession");
    const after = ev(
      "normalizeState(JSON.parse(JSON.stringify(S))).greSession",
    );
    expect(after.qids).toEqual(before.qids);
    expect(after.picks[id]).toMatchObject({ c: 2, sec: 80, flag: true });
    expect(after.endsAt).toBe(before.endsAt);
    expect(after.i).toBe(3);
  });
});

describe("statistics", () => {
  it("uses the last 50 answers per area and needs 3 to call an area weak", () => {
    ev(`for(let i=0;i<60;i++)S.gre.answers.push({sid:"s",q:"b-cm-0"+(i%9+1),area:"cm",ok:i>=10,c:0,sec:90,at:"${D}",mode:"drill",why:""});
        S.gre.answers.push({sid:"s",q:"b-em-01",area:"em",ok:false,c:0,sec:200,at:"${D}",mode:"drill",why:"concept"});`);
    const st = ev("greStats()");
    const cm = st.areas.find((a) => a.id === "cm");
    expect(cm.n).toBe(50);
    expect(cm.acc).toBe(1);
    expect(st.weak).toEqual(["cm"]);
    expect(st.why.concept).toBe(1);
    expect(st.pace).toBeGreaterThan(90);
  });

  it("counts logged problems tagged with a GRE area", () => {
    ev(
      `S.problems.push({id:"p1",greArea:"qm",attempts:[{date:"${D}",quality:4},{date:"${D}",quality:1},{date:"${D}",quality:2}]});`,
    );
    const qm = ev('greStats().areas.find(a=>a.id==="qm")');
    expect(qm.n).toBe(3);
    expect(Math.round(qm.acc * 100)).toBe(33);
    expect(ev("greStats().weak")).toEqual(["qm"]);
    expect(ev("greDrillArea()")).toBe("qm");
  });
});

describe("links and data", () => {
  it("counts down to the next window, or to your booked date", () => {
    expect(ev("greTarget()")).toMatchObject({
      date: "2027-04-19",
      booked: false,
    });
    ev('S.gre.testDate="2027-04-24"');
    expect(ev("greTarget()")).toMatchObject({
      date: "2027-04-24",
      booked: true,
    });
    expect(ev("greCountdowns()")[0]).toMatchObject({
      title: "Physics GRE",
      route: "gre",
    });
  });

  it("suggests one drill block in Plan my day", () => {
    const it1 = ev(`greSuggestItem("${D}")`);
    expect(it1).toMatchObject({ id: "gre-drill", mins: 15 });
    expect(it1.title).toMatch(/^GRE drill: /);
    ev(
      `S.timelineBlocks.push({id:"b",date:"${D}",title:"GRE drill: Optics",start:600,dur:15})`,
    );
    expect(ev(`greSuggestItem("${D}")`)).toBeNull();
  });

  it("normGre drops bad records and bad sessions", () => {
    const g =
      ev(`normGre({testDate:"soon",target:500,answers:[{q:"b-cm-01",area:"cm",ok:1,c:9,sec:-4,at:"x"},{q:"z",area:"nope"}],
      mocks:[{date:"2026-12-01",correct:80,total:70}],cards:{a:{due:"2026-12-20",ok:["2026-12-01","bad"]},b:{due:"never"}},
      custom:[{area:"qm",stem:"S",choices:["a","b","c","d","e"],answer:7},{area:"qm",choices:["a"]}]})`);
    expect(g.testDate).toBe("");
    expect(g.target).toBe(100);
    expect(g.answers).toHaveLength(1);
    expect(g.answers[0]).toMatchObject({ ok: true, c: 4, sec: 0 });
    expect(g.mocks[0]).toMatchObject({ correct: 70, total: 70, pct: 100 });
    expect(g.cards).toEqual({ a: { due: "2026-12-20", ok: ["2026-12-01"] } });
    expect(g.custom).toHaveLength(1);
    expect(g.custom[0].answer).toBe(4);
    expect(ev('normGreSession({mode:"drill",qids:[]})')).toBeNull();
    expect(ev('normGreSession({mode:"x",qids:["a"]})')).toBeNull();
  });

  it("renders the trainer page and a question", () => {
    ev('go("gre")');
    expect(win.document.querySelector("#view h1").textContent).toBe(
      "GRE trainer",
    );
    expect(win.document.querySelectorAll(".gre-arow")).toHaveLength(9);
    ev(
      'S.greSession=greNewSession("drill","sr");greUI={view:"session",qStart:Date.now()};viewGre();',
    );
    expect(win.document.querySelectorAll(".gre-choice")).toHaveLength(5);
    expect(win.document.querySelector(".gre-top-n").textContent).toBe("1 / 7");
    ev('S.greSession=null;greUI={view:"home",qStart:0};go("today")');
  });
});
