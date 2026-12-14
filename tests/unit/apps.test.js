import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);
const D = "2026-12-14";

beforeAll(() => {
  win = loadApp({ now: "2026-12-14T09:00:00" });
});
beforeEach(() => {
  ev(`S.grad=normGrad({});S.tasks.length=0;S.countdowns=[];`);
});

describe("normGrad", () => {
  it("keeps valid records and drops bad fields", () => {
    const g =
      ev(`normGrad({programs:[{id:"p1",school:"Berkeley",deadline:"2026-12-15",status:"nope",pgre:"required",portal:"javascript:alert(1)",docs:{cv:true,x:true}},"junk"],
      recs:[{id:"r1",name:"Dr. K",programs:{p1:"requested",ghost:"submitted",p2:"weird"}}],
      sop:{base:"Hello",versions:[{at:1,text:"v1"},{at:"x",text:"bad"}],checks:{question:true,evil:true}}})`);
    expect(g.programs).toHaveLength(1);
    expect(g.programs[0].status).toBe("researching");
    expect(g.programs[0].pgre).toBe("required");
    expect(g.programs[0].portal).toBe("");
    expect(g.programs[0].docs).toEqual({
      cv: true,
      sop: false,
      why: false,
      transcripts: false,
      scores: false,
      fee: false,
    });
    expect(g.recs[0].programs).toEqual({ p1: "requested" });
    expect(g.sop.versions).toHaveLength(1);
    expect(g.sop.checks).toEqual({
      question: true,
      result: false,
      profs: false,
      short: false,
    });
  });
});

describe("what is due next", () => {
  it("orders deadlines, documents, letters and follow-ups by date", () => {
    ev(`S.grad=normGrad({programs:[
        {id:"a",school:"Berkeley",name:"Physics PhD",deadline:"2026-12-15",status:"preparing",docs:{cv:true,sop:true,why:true,transcripts:true,scores:true,fee:true}},
        {id:"b",school:"Yale",name:"Physics PhD",deadline:"2027-01-04",status:"researching"},
        {id:"c",school:"Done U",deadline:"2026-12-20",status:"submitted"}],
      recs:[{id:"r",name:"Dr. K",programs:{b:"ask"}}],
      profs:[{id:"x",name:"Prof. Q",emailed:"2026-11-20",reply:"none"}]})`);
    const due = ev(`gaDue().map(x=>x.kind+":"+x.date)`);
    expect(due.slice(0, 2)).toEqual([`letter:${D}`, `prof:${D}`]);
    expect(due).toContain("deadline:2026-12-15");
    expect(due).toContain("docs:2026-12-30");
    expect(due.some((x) => x.includes("2026-12-20"))).toBe(false); // submitted programs are not due
  });
  it("feeds open deadlines into the countdowns", () => {
    ev(`S.grad=normGrad({programs:[{id:"a",school:"Berkeley",deadline:"2026-12-15",status:"preparing"},{id:"b",school:"Old",deadline:"2026-12-01",status:"preparing"}]});
        S.countdowns=[{id:"c1",title:"GRE",date:"2027-04-19"}];`);
    const list = ev(`upcomingCountdowns().map(c=>c.title)`);
    expect(list).toEqual(["Berkeley deadline", "GRE"]);
  });
});

describe("application template", () => {
  it("dates four tasks back from the deadline, never before today", () => {
    const tasks = ev(
      `gaTemplateTasks({school:"Berkeley",deadline:"2026-12-30"}).map(t=>t.due+" "+t.title)`,
    );
    expect(tasks).toEqual([
      "2026-12-29 Berkeley: submit the application",
      "2026-12-27 Berkeley: pay the fee and upload documents",
      "2026-12-20 Berkeley: write the why-this-program paragraph",
      `${D} Berkeley: confirm letters are requested`,
    ]);
  });
  it("cycles a letter through to ask, requested, submitted and back", () => {
    ev(
      `S.grad=normGrad({programs:[{id:"a",school:"B",deadline:"2027-01-01"}],recs:[{id:"r",name:"K",programs:{}}]});`,
    );
    const states = [];
    for (let i = 0; i < 4; i++) {
      ev(`GA_ACTIONS["ga-letter"](null,{id:"r",p:"a"})`);
      states.push(ev(`S.grad.recs[0].programs.a||""`));
    }
    expect(states).toEqual(["ask", "requested", "submitted", ""]);
  });
});
