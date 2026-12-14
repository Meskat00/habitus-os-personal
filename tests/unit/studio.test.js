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
  ev(`S.studioItems.length=0;S.manimScenes=[];S.portfolio=normPortfolio({});S.projects.length=0;`);
});
const words = (n) => Array.from({ length: n }, (_, i) => "word" + i).join(" ");

describe("script timing", () => {
  it("splits scenes on ## and times them at 150 words a minute, without the [cues]", () => {
    const sc = ev(`stScenes(${JSON.stringify(`## Hook\n${words(25)}?\n[Bloch sphere turns]\n\n## The idea\n${words(150)}.`)})`);
    expect(sc.map((s) => [s.title, s.words, s.secs, s.start])).toEqual([
      ["Hook", 25, 10, 0],
      ["The idea", 150, 60, 10],
    ]);
    expect(ev(`stFmt(stTotal(stScenes(${JSON.stringify(`## A\n${words(375)}`)})))`)).toBe("2:30");
  });
  it("treats text before the first marker as an opening scene and gives duplicate names their own keys", () => {
    const sc = ev(`stScenes("Hello there.\\n## Part\\na b\\n## Part\\nc d")`);
    expect(sc.map((s) => s.key)).toEqual(["opening", "part", "part #2"]);
    expect(sc[0].say).toBe("Hello there.");
  });
  it("writes YouTube chapters from the scenes", () => {
    const ch = ev(`stChapters({script:${JSON.stringify(`## Hook\n${words(25)}\n## Bands\n${words(150)}\n## Wrap\n${words(10)}`)}})`);
    expect(ch).toBe("0:00 Hook\n0:10 Bands\n1:10 Wrap");
  });
  it("reads durations as m:ss or seconds", () => {
    expect(ev(`["2:45","65","","1:75","x"].map(stParseDur)`)).toEqual([165, 65, null, null, null]);
  });
});

describe("pieces", () => {
  it("normalises the new fields and drops bad ones", () => {
    const x = ev(`normStudioPiece({id:"a",title:"T",qStage:"s9",greArea:"qm",frames:[{key:"hook",src:"manim",ref:"m1"},{bad:1}],
      links:[{label:"YouTube",url:"https://youtu.be/x"},{label:"bad",url:"ftp://x"}],checks:{hook:true,one:"yes"},m7:{views:120,avd:-3}})`);
    expect(x.qStage).toBe("");
    expect(x.greArea).toBe("qm");
    expect(x.frames).toHaveLength(1);
    expect(x.links).toEqual([{ label: "YouTube", url: "https://youtu.be/x" }]);
    expect(x.checks).toEqual({ hook: true, one: false, visual: false, eq: false, sources: false });
    expect(x.m7).toEqual({ views: 120, avd: null, comments: null });
    expect(x.titleOpts).toEqual(["", "", ""]);
  });
  it("passes import validation with the new fields", () => {
    const errs = ev(`validateFields("studioItems",normStudioPiece({id:"a",title:"T",kind:"video",stage:"script",script:"## A\\nb",parentId:"p1",qStage:"s2"}))`);
    expect(errs).toBeNull();
  });
  it("counts linked storyboard frames and names the next step by stage", () => {
    const r = ev(`(()=>{const s=normStudioPiece({id:"a",title:"T",kind:"video",stage:"storyboard",script:"## A\\nx\\n## B\\ny",publishDate:""});
      S.studioItems.push(s);const a=stNextStep(s);stFrameSet(s,"a",{src:"vlab",ref:"bloch"});const b=stNextStep(s);
      s.stage="idea";const c=stNextStep(s);s.stage="published";s.publishDate="2026-11-01";const d=stNextStep(s);s.m7.views=10;const e=stNextStep(s);
      return [a,b,c,d,e];})()`);
    expect(r).toEqual(["0 of 2 frames linked", "1 of 2 frames linked", "Write the one idea", "Add the 7-day numbers", "Add the 28-day numbers"]);
  });
});

describe("what holds attention", () => {
  it("compares retention by length and by hook", () => {
    const I = ev(`(()=>{
      S.studioItems.push(normStudioPiece({id:"a",title:"Short one",stage:"published",hook:"Why?",script:"## A\\n${words(300)}",m7:{views:100,avd:90}}),
        normStudioPiece({id:"b",title:"Long one",stage:"published",hook:"Bands form.",script:"## A\\n${words(1500)}",m7:{views:50,avd:180}}),
        normStudioPiece({id:"c",title:"No numbers",stage:"published",script:"## A\\nx"}));
      return stInsights();})()`);
    expect(I.rows.map((r) => [r.s.id, r.ret])).toEqual([
      ["a", 75],
      ["b", 30],
    ]);
    expect(I.lens.map((g) => g.avg)).toEqual([75, null, 30]);
    expect(I.hooks.map((g) => g.avg)).toEqual([75, 30]);
  });
});

describe("teaching and outreach", () => {
  it("lists published pieces, newest first, without their repurposed children, in text and LaTeX", () => {
    ev(`S.studioItems.push(
      normStudioPiece({id:"a",title:"Why a qubit is not a coin",kind:"video",stage:"published",publishDate:"2026-10-02",links:[{label:"YouTube",url:"https://youtu.be/a"}],m28:{views:1240}}),
      normStudioPiece({id:"b",title:"Bands & gaps",kind:"talk",stage:"retrospective",publishDate:"2026-11-20"}),
      normStudioPiece({id:"c",title:"Short: qubit",kind:"short",stage:"published",publishDate:"2026-10-05",parentId:"a"}),
      normStudioPiece({id:"d",title:"Draft",kind:"video",stage:"script"}));`);
    const t = ev("stOutreachText()");
    expect(t.split("\n")).toEqual([
      "Teaching and outreach",
      "",
      "• Bands & gaps. Talk, Nov 2026.",
      "• Why a qubit is not a coin. Video, Oct 2026. 1,240 views. https://youtu.be/a",
      "",
    ]);
    const tex = ev("stOutreachLatex()");
    expect(tex).toContain("\\section*{Teaching and Outreach}");
    expect(tex).toContain("\\item Bands \\& gaps. Talk, Nov 2026.");
    expect(tex).toContain("\\url{https://youtu.be/a}");
    expect(ev("pfCvText([])")).toContain("Teaching and outreach");
  });
  it("is empty when nothing is published", () => {
    expect(ev("stOutreachText()")).toBe("");
  });
});

describe("scene library", () => {
  it("keeps valid scenes with tags and drops nameless ones", () => {
    const m = ev(`normManim([{cls:" BlochRotation ",code:"class BlochRotation(Scene): pass",tags:["bloch"," ",""],preview:"javascript:x"},{cls:""}])`);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ cls: "BlochRotation", tags: ["bloch"], preview: "" });
  });
});
