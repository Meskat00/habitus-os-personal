import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);

beforeAll(() => {
  win = loadApp({ now: "2026-12-14T09:00:00", skip: ["js/boot.js"] });
  ev(
    "{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}",
  );
  win.eval(readFileSync("js/qpath-bank.js", "utf8"));
});
beforeEach(() => {
  ev(`S.qpath=normQpath({});S.studioItems.length=0;S.papers.length=0;S.grad=normGrad({});
    S.grad.profs.push({id:"pr1",name:"Prof. A. Rahman",school:"UC Berkeley"});`);
});

describe("checkpoint bank", () => {
  it("has ten valid questions for each of the six stages", () => {
    const n = ev(`(()=>{const b=greParse(self.QPATH_BANK_SRC,QP_IDS);return QP_IDS.map(id=>b.filter(q=>q.area===id).length);})()`);
    expect(n).toEqual([10, 10, 10, 10, 10, 10]);
  });
  it("scores answers and records the best attempt", () => {
    const r = ev(`(()=>{const qs=greParse(self.QPATH_BANK_SRC,QP_IDS).filter(q=>q.area==="s1");
      const v={};qs.forEach((q,i)=>{v["q"+i]=String(i<7?q.answer:(q.answer+1)%5);});
      const a=qpScore(qs,v);qpRecord("s1",a.pct);
      const w={};qs.forEach((q,i)=>{w["q"+i]=String(q.answer);});const b=qpScore(qs,w);qpRecord("s1",b.pct);
      qpRecord("s1",40);return [a.right,a.pct,b.pct,S.qpath.stages.s1.cp];})()`);
    expect(r[0]).toBe(7);
    expect(r[1]).toBe(70);
    expect(r[2]).toBe(100);
    expect(r[3]).toMatchObject({ best: 100, last: 40, n: 3, at: "2026-12-14" });
  });
});

describe("stage progress", () => {
  it("starts at stage 1 with a reading as the next action", () => {
    const r = ev(`(()=>{const c=qpCurrent();return [c.id,qpNext(c).action,qpNext(c).i];})()`);
    expect(r).toEqual(["s1", "qp-read", 0]);
  });
  it("goes read, checkpoint, build, explainer, and a stage is done only with all three linked", () => {
    const steps = ev(`(()=>{const st=qpStage("s1"),s=qpS("s1"),out=[];
      s.read=st.read.map(()=>true);out.push(qpNext(st).action);
      qpRecord("s1",70);out.push(qpNext(st).action);
      qpRecord("s1",80);out.push(qpNext(st).action);
      s.build.url="https://github.com/me/sv";out.push(qpNext(st).action);
      out.push(qpStatus("s1").done);
      qpSendExplainer("s1");out.push(qpNext(st));out.push(qpStatus("s1").done);out.push(qpCurrent().id);
      return out;})()`);
    expect(steps).toEqual(["qp-check", "qp-check", "qp-build", "qp-explain", false, null, true, "s2"]);
  });
  it("sends the explainer to Studio as an idea with the stage attached, once", () => {
    const r = ev(`(()=>{qpSendExplainer("s3");qpSendExplainer("s3");const x=S.studioItems.filter(i=>i.qStage==="s3");
      return [x.length,x[0].stage,x[0].title,Array.isArray(x[0].frames)];})()`);
    expect(r).toEqual([1, "idea", "What the QFT actually does", true]);
  });
  it("adds a linked build to the portfolio as code, once", () => {
    const r = ev(`(()=>{S.portfolio=normPortfolio({});const s=qpS("s2");s.build.url="https://github.com/me/bell";s.build.title="bell-ghz";
      qpAddToPortfolio("s2");qpAddToPortfolio("s2");const o=S.portfolio.outputs;return [o.length,o[0].kind,o[0].link,o[0].title,s.build.pfId===o[0].id];})()`);
    expect(r).toEqual([1, "code", "https://github.com/me/bell", "bell-ghz", true]);
  });
  it("normalises bad data to six clean stages", () => {
    const q = ev(`normQpath({stages:{s1:{read:[true,"x"],build:{url:"javascript:alert(1)",status:"weird"},cp:{best:180,n:-2,at:"nope"}},s9:{}}})`);
    expect(Object.keys(q.stages)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6"]);
    expect(q.stages.s1.read).toEqual([true, false]);
    expect(q.stages.s1.build).toMatchObject({ url: "", status: "planned" });
    expect(q.stages.s1.cp).toEqual({ best: 100, last: 0, n: 0, at: "" });
  });
});

describe("tabs", () => {
  it("has four tabs and maps the old views to their new homes", () => {
    const r = ev(`[QP_TABS.length,qpTabOf("overview")[0],qpTabOf("roadmap")[0],qpTabOf("reviews")[0],qpTabOf("lab")[0],qpTabOf("resources")[0]]`);
    expect(r).toEqual([4, "path", "path", "practice", "build", "papers"]);
  });
});

describe("paper notes", () => {
  it("reads arXiv IDs in the usual forms", () => {
    const r = ev(`["2301.12345","arXiv:2301.12345v2","https://arxiv.org/abs/2105.01234","https://arxiv.org/pdf/2105.01234v3.pdf","quant-ph/0101001","hello"].map(qpArxivId)`);
    expect(r).toEqual(["2301.12345", "2301.12345v2", "2105.01234", "2105.01234v3", "quant-ph/0101001", ""]);
  });
  it("counts notes per professor and keeps the note fields through normalisation", () => {
    const r = ev(`(()=>{S.papers.push({id:"pa1",title:"VQE on ions",arxiv:"2301.12345",claim:"c",openQ:"q",profId:"pr1",qStage:"s6"},{id:"pa2",title:"Other",profId:"pr1",qStage:"s9"});
      const st=normalizeState(JSON.parse(JSON.stringify(S)));return [qpProfPapers("pr1"),st.papers[0].arxiv,st.papers[0].openQ,st.papers[1].qStage];})()`);
    expect(r).toEqual([2, "2301.12345", "q", ""]);
  });
});
