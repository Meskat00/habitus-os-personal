import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loadApp } from "../helpers/load-app.js";

let win;
const ev = (code) => win.eval(code);

beforeAll(() => {
  win = loadApp({ now: "2026-12-14T09:00:00", skip: ["js/boot.js"] });
  ev(
    "{const st=normalizeState(seedState());for(const k of Object.keys(S))delete S[k];Object.assign(S,st);S.onboarded=true;S.navOpen=S.navOpen||{};}",
  );
});
beforeEach(() => {
  ev(`S.projects.length=0;S.portfolio=normPortfolio({});S.figImages={};S.grad=normGrad({});
    S.grad.profs.push({id:"pr1",name:"Prof. A. Rahman",school:"UC Berkeley",lab:"Quantum Materials Lab"});
    S.projects.push({id:"p1",title:"Strain in MoS₂",desc:"",progress:40,status:"Active",tags:[],next:"",milestones:[],
      role:"Undergraduate researcher",supervisor:"Dr. N. Islam",start:"2025-03",end:"",
      quantum:"Strain-tuned 2D materials can host spin qubits",
      story:{question:"How does strain change the band gap of monolayer MoS₂?",did:"PBE and HSE06 calculations in CASTEP on 12 strained cells",
        found:"The gap closes at 9% biaxial strain",next:"Add spin-orbit coupling",labs:["pr1"]}},
      {id:"p0",title:"Older project",desc:"",progress:100,status:"Done",tags:[],next:"",milestones:[],start:"2024-06",end:"2024-12",story:{}});
    S.portfolio.outputs.push({id:"o1",kind:"poster",title:"Strain & gaps",link:"https://example.org/p",date:"2026-05-10",contribution:"made the figures",projectId:"p1"});`);
});

describe("CV section", () => {
  it("lists projects newest first with dates, role and the three story lines", () => {
    const t = ev("pfCvText(pfProjects())");
    expect(t.startsWith("Research experience")).toBe(true);
    expect(t.indexOf("Strain in MoS₂")).toBeLessThan(
      t.indexOf("Older project"),
    );
    expect(t).toContain("Mar 2025 – present");
    expect(t).toContain("Undergraduate researcher, supervised by Dr. N. Islam");
    expect(t).toContain("• Result: The gap closes at 9% biaxial strain.");
    expect(t).toContain(
      "• Strain & gaps. Poster, May 2026. Made the figures. https://example.org/p",
    );
  });

  it("escapes LaTeX and keeps links as \\url", () => {
    const t = ev("pfCvLatex(pfProjects())");
    expect(t).toContain("\\section*{Research Experience}");
    expect(t).toContain("Strain \\& gaps");
    expect(t).toContain("9\\% biaxial");
    expect(t).toContain("\\url{https://example.org/p}");
    expect(t).toContain("Mar 2025 -- present");
  });
});

describe("statement paragraph", () => {
  it("runs question, method, result, next step, the bridge to quantum and the labs", () => {
    const p = ev('pfParagraph(byId(S.projects,"p1"))');
    expect(p).toBe(
      "In Strain in MoS₂ with Dr. N. Islam, my question was: How does strain change the band gap of monolayer MoS₂? " +
        "My method: PBE and HSE06 calculations in CASTEP on 12 strained cells. I found that the gap closes at 9% biaxial strain. " +
        "The next step I want to take is to add spin-orbit coupling. Strain-tuned 2D materials can host spin qubits. " +
        "This is why the work of Prof. A. Rahman (Quantum Materials Lab, UC Berkeley) draws me.",
    );
  });
});

describe("one-page summary", () => {
  it("holds the story, the labs and the project's outputs", () => {
    ev(
      'S.portfolio.me=normPortfolio({me:{name:"Meskat",school:"University of Dhaka",email:"m@example.org"}}).me',
    );
    const h = ev('pfSummaryHTML(byId(S.projects,"p1"))');
    expect(h).toContain("<h1>Meskat</h1>");
    expect(h).toContain("Link to quantum computing");
    expect(h).toContain("Quantum Materials Lab");
    expect(h).toContain("Strain &amp; gaps");
  });
});

describe("figure standard and data", () => {
  it("ships the Matplotlib style and the Manim colours", () => {
    const m = ev("PF_MPLSTYLE");
    expect(m).toContain("font.size: 9.5");
    expect(m).toContain("savefig.dpi: 300");
    expect(m).toContain("svg.fonttype: none");
    expect(ev("PF_MANIM")).toContain('ACCENT = ManimColor("#58C4DD")');
  });

  it("normPortfolio keeps only safe links and known kinds", () => {
    const g = ev(
      `normPortfolio({me:{web:"javascript:alert(1)"},figures:[{title:"F",kind:"weird",code:"ftp://x",date:"2026-12-01"}],outputs:[{title:"O",kind:"paper",link:"https://ok.org",date:"2026-13"}]})`,
    );
    expect(g.me.web).toBe("");
    expect(g.figures[0]).toMatchObject({
      kind: "other",
      code: "",
      date: "2026-12-01",
    });
    expect(g.outputs[0]).toMatchObject({ link: "https://ok.org", date: "" });
    expect(
      ev('normFigImages({a:"data:image/png;base64,AAAA",b:"javascript:x"})'),
    ).toEqual({ a: "data:image/png;base64,AAAA" });
  });

  it("renders the page with the projects as a CV list", () => {
    ev('go("portfolio")');
    expect(win.document.querySelector("#view h1").textContent).toBe(
      "Research portfolio",
    );
    expect(win.document.querySelectorAll(".pf-row").length).toBe(3);
    expect(win.document.querySelector(".pf-row .pf-score").textContent).toBe(
      "Story 5 of 5",
    );
    ev('go("today")');
  });
});
