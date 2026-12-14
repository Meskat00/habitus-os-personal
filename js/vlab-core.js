"use strict";
/* ================================================================
   Visual Lab physics (v5.16). Pure functions, no DOM: the instruments
   in js/vlab.js draw what these return, and tests/unit/vlab.test.js
   checks them against analytic results.
   Units: hbar = m = 1 for the wavefunction viewer; energies in eV and
   lengths in units of the lattice constant for band structure.
================================================================ */
const VL = (() => {
  /* ---------- complex numbers as [re, im] ---------- */
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const cabs2 = (a) => a[0] * a[0] + a[1] * a[1];
  const cexp = (t) => [Math.cos(t), Math.sin(t)];
  const S2 = Math.SQRT1_2;

  /* ---------- single-qubit gates (2x2, row major) ---------- */
  const GATES = {
    I: [
      [1, 0],
      [0, 0],
      [0, 0],
      [1, 0],
    ],
    X: [
      [0, 0],
      [1, 0],
      [1, 0],
      [0, 0],
    ],
    Y: [
      [0, 0],
      [0, -1],
      [0, 1],
      [0, 0],
    ],
    Z: [
      [1, 0],
      [0, 0],
      [0, 0],
      [-1, 0],
    ],
    H: [
      [S2, 0],
      [S2, 0],
      [S2, 0],
      [-S2, 0],
    ],
    S: [
      [1, 0],
      [0, 0],
      [0, 0],
      [0, 1],
    ],
    T: [[1, 0], [0, 0], [0, 0], cexp(Math.PI / 4)],
  };
  const rot = (axis, a) => {
    const c = Math.cos(a / 2),
      s = Math.sin(a / 2);
    if (axis === "x")
      return [
        [c, 0],
        [0, -s],
        [0, -s],
        [c, 0],
      ];
    if (axis === "y")
      return [
        [c, 0],
        [-s, 0],
        [s, 0],
        [c, 0],
      ];
    return [cexp(-a / 2), [0, 0], [0, 0], cexp(a / 2)];
  };

  /* ---------- Bloch sphere ---------- */
  /* rotation axis and angle of each gate on the Bloch sphere */
  const BLOCH_ROT = {
    X: [[1, 0, 0], Math.PI],
    Y: [[0, 1, 0], Math.PI],
    Z: [[0, 0, 1], Math.PI],
    H: [[S2, 0, S2], Math.PI],
    S: [[0, 0, 1], Math.PI / 2],
    T: [[0, 0, 1], Math.PI / 4],
  };
  const blochVec = (theta, phi) => [
    Math.sin(theta) * Math.cos(phi),
    Math.sin(theta) * Math.sin(phi),
    Math.cos(theta),
  ];
  const blochAngles = (v) => {
    const z = Math.max(-1, Math.min(1, v[2]));
    const theta = Math.acos(z);
    let phi = Math.atan2(v[1], v[0]);
    if (phi < 0) phi += 2 * Math.PI;
    if (Math.sin(theta) < 1e-9) phi = 0;
    return { theta, phi };
  };
  /* Rodrigues: rotate v about unit axis n by angle a */
  function rotateVec(v, n, a) {
    const c = Math.cos(a),
      s = Math.sin(a),
      d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
    const x = [
      n[1] * v[2] - n[2] * v[1],
      n[2] * v[0] - n[0] * v[2],
      n[0] * v[1] - n[1] * v[0],
    ];
    return [0, 1, 2].map((i) => v[i] * c + x[i] * s + n[i] * d * (1 - c));
  }
  /* amplitudes with the global phase chosen so alpha is real */
  const blochAmps = (theta, phi) => ({
    a: [Math.cos(theta / 2), 0],
    b: cmul([Math.sin(theta / 2), 0], cexp(phi)),
  });

  /* ---------- statevector simulator (up to 5 qubits) ---------- */
  function zeroState(n) {
    const s = Array.from({ length: 1 << n }, () => [0, 0]);
    s[0] = [1, 0];
    return s;
  }
  const bit = (i, q, n) => (i >> (n - 1 - q)) & 1;
  function apply1(s, n, q, m) {
    const out = s.map((a) => a.slice()),
      mask = 1 << (n - 1 - q);
    for (let i = 0; i < s.length; i++) {
      if (i & mask) continue;
      const j = i | mask,
        a0 = s[i],
        a1 = s[j];
      out[i] = cadd(cmul(m[0], a0), cmul(m[1], a1));
      out[j] = cadd(cmul(m[2], a0), cmul(m[3], a1));
    }
    return out;
  }
  function applyCtrl(s, n, c, t, m) {
    const out = s.map((a) => a.slice()),
      cm = 1 << (n - 1 - c),
      tm = 1 << (n - 1 - t);
    for (let i = 0; i < s.length; i++) {
      if (!(i & cm) || i & tm) continue;
      const j = i | tm,
        a0 = s[i],
        a1 = s[j];
      out[i] = cadd(cmul(m[0], a0), cmul(m[1], a1));
      out[j] = cadd(cmul(m[2], a0), cmul(m[3], a1));
    }
    return out;
  }
  /* Grover blocks: flip the sign of one basis state; inversion about the mean */
  const oracle = (s, mark) =>
    s.map((a, i) => (i === mark ? [-a[0], -a[1]] : a));
  function diffusion(s) {
    const mean = s
      .reduce((acc, a) => cadd(acc, a), [0, 0])
      .map((v) => v / s.length);
    return s.map((a) => [2 * mean[0] - a[0], 2 * mean[1] - a[1]]);
  }
  function applyOp(s, n, op) {
    if (op.g === "CX") return applyCtrl(s, n, op.c, op.t, GATES.X);
    if (op.g === "CZ") return applyCtrl(s, n, op.c, op.t, GATES.Z);
    if (op.g === "ORACLE") return oracle(s, op.mark | 0);
    if (op.g === "DIFF") return diffusion(s);
    if (op.g === "RX" || op.g === "RY" || op.g === "RZ")
      return apply1(s, n, op.q, rot(op.g[1].toLowerCase(), op.a || 0));
    return apply1(s, n, op.q, GATES[op.g] || GATES.I);
  }
  /* state after each column: states[0] is the input, states[k] after column k */
  function runCircuit(n, cols) {
    const states = [zeroState(n)];
    for (const col of cols) {
      let s = states[states.length - 1];
      for (const op of col || []) s = applyOp(s, n, op);
      states.push(s);
    }
    return states;
  }
  const probs = (s) => s.map(cabs2);
  /* entanglement of qubit q with the rest: von Neumann entropy of its reduced state, in bits */
  function entropy1(s, n, q) {
    const mask = 1 << (n - 1 - q);
    let p0 = 0,
      p1 = 0,
      r = [0, 0];
    for (let i = 0; i < s.length; i++) {
      if (i & mask) continue;
      const a0 = s[i],
        a1 = s[i | mask];
      p0 += cabs2(a0);
      p1 += cabs2(a1);
      r = cadd(r, cmul(a0, [a1[0], -a1[1]]));
    }
    const d = Math.sqrt((p0 - p1) * (p0 - p1) + 4 * cabs2(r));
    const l = [(1 + d) / 2, (1 - d) / 2];
    return -l.reduce((acc, x) => (x > 1e-12 ? acc + x * Math.log2(x) : acc), 0);
  }
  /* success probability of Grover search on n qubits after k iterations (analytic) */
  const groverP = (n, k) => {
    const th = Math.asin(1 / Math.sqrt(1 << n));
    return Math.sin((2 * k + 1) * th) ** 2;
  };
  function groverCols(n, mark, k) {
    const cols = [Array.from({ length: n }, (_, q) => ({ g: "H", q }))];
    for (let i = 0; i < k; i++)
      cols.push([{ g: "ORACLE", mark }], [{ g: "DIFF" }]);
    return cols;
  }

  /* ---------- wavefunctions (hbar = m = 1) ---------- */
  const WELL_L = 1;
  const wellE = (n) => (n * n * Math.PI * Math.PI) / (2 * WELL_L * WELL_L);
  const wellPsi = (n, x) =>
    x <= 0 || x >= WELL_L
      ? 0
      : Math.sqrt(2 / WELL_L) * Math.sin((n * Math.PI * x) / WELL_L);
  const hoE = (n) => n + 0.5; /* omega = 1 */
  /* normalised Hermite functions by the stable recurrence */
  function hoPsi(n, x) {
    let p0 = Math.PI ** -0.25 * Math.exp((-x * x) / 2);
    if (n === 0) return p0;
    let p1 = Math.SQRT2 * x * p0;
    for (let k = 2; k <= n; k++) {
      const p2 = Math.sqrt(2 / k) * x * p1 - Math.sqrt((k - 1) / k) * p0;
      p0 = p1;
      p1 = p2;
    }
    return p1;
  }
  /* psi(x,t) for a mix of eigenstates; coefs = [{n, c}] with c real (normalised here) */
  function mixPsi(kind, coefs, xs, t) {
    const norm = Math.sqrt(coefs.reduce((a, k) => a + k.c * k.c, 0)) || 1;
    const E = kind === "well" ? wellE : hoE,
      f = kind === "well" ? wellPsi : hoPsi;
    return xs.map((x) => {
      let re = 0,
        im = 0;
      for (const k of coefs) {
        if (!k.c) continue;
        const a = (k.c / norm) * f(k.n, x),
          ph = -E(k.n) * t;
        re += a * Math.cos(ph);
        im += a * Math.sin(ph);
      }
      return [re, im];
    });
  }
  function expectX(xs, psi) {
    const dx = xs[1] - xs[0];
    let m = 0,
      p = 0;
    for (let i = 0; i < xs.length; i++) {
      const d = cabs2(psi[i]);
      m += xs[i] * d * dx;
      p += d * dx;
    }
    return p ? m / p : 0;
  }
  const expectE = (kind, coefs) => {
    const E = kind === "well" ? wellE : hoE,
      n2 = coefs.reduce((a, k) => a + k.c * k.c, 0) || 1;
    return coefs.reduce((a, k) => a + ((k.c * k.c) / n2) * E(k.n), 0);
  };
  const wellRevival = () => (4 * WELL_L * WELL_L) / Math.PI;

  /* ---------- tight-binding bands (energies in eV, k in 1/a) ---------- */
  function bandsAt(lat, k, p) {
    if (lat === "square") {
      const tx = p.t * (1 - 3 * p.strain),
        ty = p.t;
      return [p.e0 - 2 * tx * Math.cos(k[0]) - 2 * ty * Math.cos(k[1])];
    }
    /* graphene: nearest-neighbour vectors (C-C distance 1), d3 along x */
    const d = [
      [0.5, Math.sqrt(3) / 2],
      [0.5, -Math.sqrt(3) / 2],
      [-1, 0],
    ];
    const ts = [p.t, p.t, p.t * (1 - 3 * p.strain)];
    let re = 0,
      im = 0;
    for (let j = 0; j < 3; j++) {
      const ph = k[0] * d[j][0] + k[1] * d[j][1];
      re += ts[j] * Math.cos(ph);
      im += ts[j] * Math.sin(ph);
    }
    const m = Math.hypot(re, im);
    return [p.e0 - m, p.e0 + m];
  }
  const HSP = {
    square: [
      ["Γ", [0, 0]],
      ["X", [Math.PI, 0]],
      ["M", [Math.PI, Math.PI]],
      ["Γ", [0, 0]],
    ],
    graphene: [
      ["Γ", [0, 0]],
      ["K", [(2 * Math.PI) / 3, (2 * Math.PI) / (3 * Math.sqrt(3))]],
      ["M", [(2 * Math.PI) / 3, 0]],
      ["Γ", [0, 0]],
    ],
  };
  /* bands along the high-symmetry path: {x (path length), e:[bands]} plus tick positions */
  function bandPath(lat, p, per) {
    per = per || 80;
    const pts = HSP[lat],
      out = [],
      ticks = [];
    let x = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s][1],
        b = pts[s + 1][1],
        len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      ticks.push({ label: pts[s][0], x });
      for (let i = 0; i < per; i++) {
        const f = i / per,
          k = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        out.push({ x: x + len * f, e: bandsAt(lat, k, p) });
      }
      x += len;
    }
    out.push({ x, e: bandsAt(lat, pts[pts.length - 1][1], p) });
    ticks.push({ label: pts[pts.length - 1][0], x });
    return { pts: out, ticks, len: x };
  }
  /* density of states: histogram over a uniform grid of the Brillouin zone, normalised to 1 state per band */
  function dos(lat, p, bins, grid) {
    bins = bins || 120;
    grid = grid || 160;
    const es = [];
    if (lat === "square")
      for (let i = 0; i < grid; i++)
        for (let j = 0; j < grid; j++)
          es.push(
            ...bandsAt(
              lat,
              [
                -Math.PI + (2 * Math.PI * (i + 0.5)) / grid,
                -Math.PI + (2 * Math.PI * (j + 0.5)) / grid,
              ],
              p,
            ),
          );
    else {
      /* reciprocal vectors for a1 = (3/2, sqrt3/2), a2 = (3/2, -sqrt3/2) */
      const b1 = [(2 * Math.PI) / 3, (2 * Math.PI) / Math.sqrt(3)],
        b2 = [(2 * Math.PI) / 3, (-2 * Math.PI) / Math.sqrt(3)];
      for (let i = 0; i < grid; i++)
        for (let j = 0; j < grid; j++) {
          const u = (i + 0.5) / grid,
            v = (j + 0.5) / grid;
          es.push(
            ...bandsAt(lat, [u * b1[0] + v * b2[0], u * b1[1] + v * b2[1]], p),
          );
        }
    }
    let lo = Infinity,
      hi = -Infinity;
    for (const e of es) {
      if (e < lo) lo = e;
      if (e > hi) hi = e;
    }
    lo -= 0.05;
    hi += 0.05;
    const h = new Array(bins).fill(0),
      w = (hi - lo) / bins;
    for (const e of es) h[Math.min(bins - 1, Math.floor((e - lo) / w))]++;
    const nb = lat === "square" ? 1 : 2;
    return { lo, hi, w, g: h.map((c) => c / (grid * grid * w * nb)) };
  }

  /* ---------- waves: N slits ---------- */
  /* Fraunhofer intensity, normalised to 1 at the centre: single-slit envelope times the grating factor */
  function slitsI(sinT, N, w, d, lam) {
    const b = (Math.PI * w * sinT) / lam,
      a = (Math.PI * d * sinT) / lam;
    const env = Math.abs(b) < 1e-9 ? 1 : (Math.sin(b) / b) ** 2;
    const s = Math.sin(a);
    const grat = Math.abs(s) < 1e-9 ? 1 : (Math.sin(N * a) / (N * s)) ** 2;
    return env * grat;
  }
  /* aperture transmission t(y) for N slits of width w and spacing d, centred on 0 */
  function aperture(y, N, w, d) {
    for (let i = 0; i < N; i++) {
      const c = (i - (N - 1) / 2) * d;
      if (Math.abs(y - c) <= w / 2) return 1;
    }
    return 0;
  }
  /* visible wavelength (nm) to an RGB colour */
  function waveRGB(nm) {
    let r = 0,
      g = 0,
      b = 0;
    if (nm < 440) [r, g, b] = [-(nm - 440) / 60, 0, 1];
    else if (nm < 490) [r, g, b] = [0, (nm - 440) / 50, 1];
    else if (nm < 510) [r, g, b] = [0, 1, -(nm - 510) / 20];
    else if (nm < 580) [r, g, b] = [(nm - 510) / 70, 1, 0];
    else if (nm < 645) [r, g, b] = [1, -(nm - 645) / 65, 0];
    else [r, g, b] = [1, 0, 0];
    return [r, g, b].map((v) => Math.round(255 * Math.max(0, Math.min(1, v))));
  }

  return {
    cmul,
    cadd,
    cabs2,
    cexp,
    GATES,
    rot,
    BLOCH_ROT,
    blochVec,
    blochAngles,
    rotateVec,
    blochAmps,
    zeroState,
    bit,
    apply1,
    applyCtrl,
    applyOp,
    runCircuit,
    probs,
    entropy1,
    groverP,
    groverCols,
    WELL_L,
    wellE,
    wellPsi,
    hoE,
    hoPsi,
    mixPsi,
    expectX,
    expectE,
    wellRevival,
    bandsAt,
    HSP,
    bandPath,
    dos,
    slitsI,
    aperture,
    waveRGB,
  };
})();
self.VL = VL;
