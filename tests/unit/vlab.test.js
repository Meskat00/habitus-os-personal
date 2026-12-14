import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

/* the physics has no DOM: load it alone */
let VL;
beforeAll(() => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    runScripts: "outside-only",
  });
  dom.window.eval(readFileSync("js/vlab-core.js", "utf8"));
  VL = dom.window.VL;
});
const sig4 = (a, b) =>
  expect(Math.abs(a - b)).toBeLessThan(Math.max(1e-12, Math.abs(b) * 5e-5));

describe("Bloch sphere", () => {
  it("rotates |0> to |+> with H and to |1> with X, along the true path", () => {
    const [n, a] = VL.BLOCH_ROT.H;
    const v = VL.rotateVec([0, 0, 1], n, a);
    sig4(v[0], 1);
    expect(Math.abs(v[2])).toBeLessThan(1e-12);
    const half = VL.rotateVec([0, 0, 1], n, a / 2); // halfway: off the equator plane, on the great circle
    sig4(Math.hypot(...half), 1);
    const x = VL.rotateVec([0, 0, 1], ...VL.BLOCH_ROT.X);
    sig4(x[2], -1);
    const { theta, phi } = VL.blochAngles(
      VL.rotateVec([1, 0, 0], ...VL.BLOCH_ROT.S),
    );
    sig4(theta, Math.PI / 2);
    sig4(phi, Math.PI / 2);
  });

  it("gives amplitudes whose squares are the measurement probabilities", () => {
    const { a, b } = VL.blochAmps(Math.PI / 3, 1.2);
    sig4(VL.cabs2(a), Math.cos(Math.PI / 6) ** 2);
    sig4(VL.cabs2(a) + VL.cabs2(b), 1);
  });
});

describe("circuit sandbox", () => {
  it("makes a Bell state with entanglement of one bit per qubit", () => {
    const st = VL.runCircuit(2, [
      [{ g: "H", q: 0 }],
      [{ g: "CX", c: 0, t: 1 }],
    ]);
    const p = VL.probs(st[2]);
    sig4(p[0], 0.5);
    sig4(p[3], 0.5);
    expect(p[1] + p[2]).toBeLessThan(1e-12);
    sig4(VL.entropy1(st[2], 2, 0), 1);
    expect(VL.entropy1(st[1], 2, 0)).toBeLessThan(1e-9);
  });

  it("makes a 3-qubit GHZ state", () => {
    const st = VL.runCircuit(3, [
      [{ g: "H", q: 0 }],
      [{ g: "CX", c: 0, t: 1 }],
      [{ g: "CX", c: 1, t: 2 }],
    ]);
    const p = VL.probs(st[3]);
    sig4(p[0], 0.5);
    sig4(p[7], 0.5);
  });

  it("matches Grover's success probability after k steps", () => {
    for (const [n, k] of [
      [2, 1],
      [3, 1],
      [3, 2],
      [4, 3],
      [5, 4],
    ]) {
      const mark = (1 << n) - 2;
      const st = VL.runCircuit(n, VL.groverCols(n, mark, k));
      sig4(VL.probs(st[st.length - 1])[mark], VL.groverP(n, k));
    }
    sig4(VL.groverP(2, 1), 1);
    sig4(VL.groverP(3, 2), 0.9453125);
  });

  it("applies rotations and phase gates", () => {
    const s = VL.runCircuit(1, [[{ g: "RY", q: 0, a: Math.PI / 3 }]])[1];
    sig4(VL.probs(s)[1], Math.sin(Math.PI / 6) ** 2);
    const z = VL.runCircuit(1, [
      [{ g: "H", q: 0 }],
      [{ g: "Z", q: 0 }],
      [{ g: "H", q: 0 }],
    ])[3];
    sig4(VL.probs(z)[1], 1);
  });
});

describe("wavefunction viewer", () => {
  it("has the infinite-well and oscillator energy levels", () => {
    sig4(VL.wellE(1), Math.PI ** 2 / 2);
    sig4(VL.wellE(3) / VL.wellE(1), 9);
    sig4(VL.hoE(2), 2.5);
  });

  it("uses normalised, orthogonal eigenfunctions", () => {
    const N = 4000;
    const dx = 12 / N;
    const xs = Array.from({ length: N }, (_, i) => -6 + (i + 0.5) * dx);
    let n00 = 0,
      n33 = 0,
      n13 = 0;
    for (const x of xs) {
      n00 += VL.hoPsi(0, x) ** 2 * dx;
      n33 += VL.hoPsi(3, x) ** 2 * dx;
      n13 += VL.hoPsi(1, x) * VL.hoPsi(3, x) * dx;
    }
    sig4(n00, 1);
    sig4(n33, 1);
    expect(Math.abs(n13)).toBeLessThan(1e-9);
    let w = 0;
    for (let i = 0; i < N; i++) w += VL.wellPsi(2, (i + 0.5) / N) ** 2 / N;
    sig4(w, 1);
  });

  it("returns to the start after the revival time and keeps <E>", () => {
    const xs = Array.from({ length: 101 }, (_, i) => i / 100);
    const co = [
      { n: 1, c: 1 },
      { n: 2, c: 1 },
    ];
    const a = VL.mixPsi("well", co, xs, 0),
      b = VL.mixPsi("well", co, xs, VL.wellRevival());
    for (let i = 0; i < xs.length; i++) {
      expect(Math.abs(a[i][0] - b[i][0])).toBeLessThan(1e-9);
      expect(Math.abs(a[i][1] - b[i][1])).toBeLessThan(1e-9);
    }
    sig4(VL.expectE("well", co), (VL.wellE(1) + VL.wellE(2)) / 2);
    sig4(VL.expectX(xs, VL.mixPsi("well", [{ n: 1, c: 1 }], xs, 0.3)), 0.5);
  });
});

describe("band structure", () => {
  it("square lattice: band bottom at Γ, top at M, width 8t", () => {
    const p = { t: 1.5, e0: 0, strain: 0 };
    sig4(VL.bandsAt("square", [0, 0], p)[0], -6);
    sig4(VL.bandsAt("square", [Math.PI, Math.PI], p)[0], 6);
  });

  it("graphene: ±3t at Γ and Dirac point at K", () => {
    const p = { t: 2.7, e0: 0, strain: 0 };
    const g = VL.bandsAt("graphene", [0, 0], p);
    sig4(g[0], -8.1);
    sig4(g[1], 8.1);
    const k = VL.bandsAt("graphene", VL.HSP.graphene[1][1], p);
    expect(Math.abs(k[0])).toBeLessThan(1e-9);
    expect(
      Math.abs(
        VL.bandsAt("graphene", VL.HSP.graphene[1][1], {
          t: 2.7,
          e0: 0,
          strain: 0.05,
        })[0],
      ),
    ).toBeGreaterThan(0.05);
  });

  it("density of states holds one state per band", () => {
    const d = VL.dos("square", { t: 1, e0: 0, strain: 0 }, 100, 120);
    sig4(
      d.g.reduce((a, x) => a + x * d.w, 0),
      1,
    );
  });
});

describe("waves and Fourier", () => {
  it("puts grating maxima at d sinθ = mλ and the single-slit zero at w sinθ = λ", () => {
    const lam = 0.5,
      d = 2,
      w = 0.4;
    sig4(
      VL.slitsI(lam / d, 4, w, d, lam),
      (Math.sin((Math.PI * w) / d) / ((Math.PI * w) / d)) ** 2,
    );
    expect(VL.slitsI(lam / w, 1, w, d, lam)).toBeLessThan(1e-20);
    expect(VL.slitsI(lam / (4 * d), 4, w, d, lam)).toBeLessThan(1e-20); // first grating zero for N = 4
    sig4(VL.slitsI(0, 5, w, d, lam), 1);
  });

  it("builds the aperture and colours visible light", () => {
    expect(VL.aperture(0, 2, 0.4, 2)).toBe(0);
    expect(VL.aperture(1, 2, 0.4, 2)).toBe(1);
    expect(VL.waveRGB(650)).toEqual([255, 0, 0]);
  });
});

describe("recording keyframes", () => {
  let win;
  beforeAll(async () => {
    const { loadApp } = await import("../helpers/load-app.js");
    win = loadApp({ now: "2026-12-14T09:00:00", skip: ["js/boot.js"] });
    win.eval(readFileSync("js/vlab-core.js", "utf8"));
    win.eval(readFileSync("js/vlab.js", "utf8"));
  });
  it("interpolates a parameter between keys and fires each action once", () => {
    const r = win.eval(`(() => {
      VLAB.setCur("bloch");
      const I = VLAB.INSTR.bloch; I.act("Reset");
      VLAB.REC.keys = [{ t: 4, what: "p:theta", v: Math.PI / 2 }, { t: 1, what: "a:X", v: 0 }];
      const fired = new Set(), start = { theta: 0, phi: 0, alpha: I.s.alpha };
      VLAB.applyKeys(0.5, start, fired);
      const a = fired.size;
      VLAB.applyKeys(2, start, fired);
      const th = I.params.theta.get(I.s);
      VLAB.applyKeys(2.1, start, fired);
      return [a, fired.size, th, I.s.log.length];
    })()`);
    expect(r[0]).toBe(0);
    expect(r[1]).toBe(1);
    expect(Math.abs(r[2] - Math.PI / 4)).toBeLessThan(1e-3);
    expect(r[3]).toBe(1);
  });
  it("sizes clips for YouTube and Shorts", () => {
    win.eval('VLAB.REC.frame="9:16";VLAB.REC.res=2160');
    expect(win.eval("VLAB.recSize()")).toEqual([2160, 3840]);
    win.eval('VLAB.REC.frame="16:9";VLAB.REC.res=1080');
    expect(win.eval("VLAB.recSize()")).toEqual([1920, 1080]);
  });
});
