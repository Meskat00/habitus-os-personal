"use strict";
/* ================================================================
   Visual Lab (v5.16): five physics instruments to study with and to
   film. Loaded only when the page opens (js/vlab-entry.js). Physics is
   in js/vlab-core.js (VL); this file draws and handles input.
   Each instrument: params (sliders), actions (buttons), draw(ctx,w,h),
   step(dt), equations, readouts, and keyable params for recording.
   Line colours are Manim CE defaults, so Lab clips cut with Manim scenes.
================================================================ */
/* canvas roundRect for older browsers */
if (
  typeof CanvasRenderingContext2D !== "undefined" &&
  !CanvasRenderingContext2D.prototype.roundRect
)
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) {
    this.rect(x, y, w, h);
  };
const VLAB = (() => {
  const C = {
    bg: "#0b0d14",
    black: "#000000",
    blue: "#58C4DD",
    green: "#83C167",
    gold: "#F0AC5F",
    red: "#FC6255",
    purple: "#9A72AC",
    teal: "#5CD0B3",
    grey: "#888888",
    white: "#FFFFFF",
  };
  const PI = Math.PI;
  const fmt = (v, d) =>
    (Math.abs(v) < 5e-13 ? 0 : v).toFixed(d == null ? 3 : d);
  const cfmt = (z) => {
    const re = Math.abs(z[0]) < 5e-4 ? 0 : z[0],
      im = Math.abs(z[1]) < 5e-4 ? 0 : z[1];
    if (!im) return fmt(re);
    if (!re) return fmt(im) + "i";
    return `(${fmt(re)}${im < 0 ? "−" : "+"}${fmt(Math.abs(im))}i)`;
  };
  const U = (w, h) =>
    Math.min(w, h) / 600; /* drawing unit: everything scales with the canvas */
  const font = (u, px, wt) =>
    `${wt || 600} ${Math.round(px * u)}px Inter, system-ui, sans-serif`;

  /* ================= Bloch sphere ================= */
  const bloch = {
    id: "bloch",
    name: "Bloch sphere",
    stage: "Stage 1, Quantum information foundations",
    s: {
      v: [0, 0, 1],
      yaw: -0.6,
      pitch: 0.32,
      anim: null,
      trail: null,
      log: [],
      alpha: PI / 2,
    },
    params: {
      theta: {
        label: "θ (polar angle)",
        min: 0,
        max: PI,
        step: 0.01,
        unit: "rad",
        get: (s) => VL.blochAngles(s.v).theta,
        set: (s, x) => (s.v = VL.blochVec(x, VL.blochAngles(s.v).phi)),
      },
      phi: {
        label: "φ (phase)",
        min: 0,
        max: 2 * PI,
        step: 0.01,
        unit: "rad",
        get: (s) => VL.blochAngles(s.v).phi,
        set: (s, x) => (s.v = VL.blochVec(VL.blochAngles(s.v).theta, x)),
      },
      alpha: {
        label: "Rotation angle for Rx, Ry, Rz",
        min: 0,
        max: 2 * PI,
        step: 0.01,
        unit: "rad",
        get: (s) => s.alpha,
        set: (s, x) => (s.alpha = x),
      },
    },
    actions: ["X", "Y", "Z", "H", "S", "T", "Rx", "Ry", "Rz", "Reset"],
    act(name) {
      const s = this.s;
      if (name === "Reset") {
        s.v = [0, 0, 1];
        s.anim = null;
        s.trail = null;
        s.log = [];
        return;
      }
      if (s.anim) this.finish();
      let axis, ang;
      if (VL.BLOCH_ROT[name]) [axis, ang] = VL.BLOCH_ROT[name];
      else {
        axis =
          name === "Rx" ? [1, 0, 0] : name === "Ry" ? [0, 1, 0] : [0, 0, 1];
        ang = s.alpha;
      }
      s.anim = { axis, ang, from: s.v.slice(), t: 0, dur: 0.4 };
      s.trail = { from: s.v.slice(), axis, ang: 0 };
      s.log.push(
        name === "Rx" || name === "Ry" || name === "Rz"
          ? `${name}(${fmt(s.alpha, 2)})`
          : name,
      );
      if (s.log.length > 8) s.log.shift();
    },
    finish() {
      const a = this.s.anim;
      this.s.v = VL.rotateVec(a.from, a.axis, a.ang);
      this.s.anim = null;
    },
    step(dt) {
      const a = this.s.anim;
      if (!a) return;
      a.t = Math.min(a.dur, a.t + dt);
      const f = a.t / a.dur,
        e = vlReduced() ? f : f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f);
      this.s.v = VL.rotateVec(a.from, a.axis, a.ang * e);
      this.s.trail = { from: a.from, axis: a.axis, ang: a.ang * e };
      if (a.t >= a.dur) this.finish();
    },
    proj(p, w, h) {
      const s = this.s,
        R = Math.min(w, h) * 0.36,
        cx = w * 0.5,
        cy = h * 0.52;
      const cy_ = Math.cos(s.yaw),
        sy = Math.sin(s.yaw),
        cp = Math.cos(s.pitch),
        sp = Math.sin(s.pitch);
      const x1 = p[0] * cy_ - p[1] * sy,
        y1 = p[0] * sy + p[1] * cy_,
        z1 = p[2];
      const y2 = y1 * cp - z1 * sp,
        z2 = y1 * sp + z1 * cp;
      return { x: cx + R * x1, y: cy - R * z2, front: y2 > 0, R, cx, cy };
    },
    unproj(sx, sy, w, h) {
      const s = this.s,
        R = Math.min(w, h) * 0.36,
        x1 = (sx - w * 0.5) / R,
        z2 = (h * 0.52 - sy) / R;
      const r2 = x1 * x1 + z2 * z2;
      if (r2 > 1) {
        const r = Math.sqrt(r2);
        return this.unproj(
          w * 0.5 + (x1 / r) * R * 0.999,
          h * 0.52 - (z2 / r) * R * 0.999,
          w,
          h,
        );
      }
      const y2 = Math.sqrt(1 - r2);
      const cp = Math.cos(s.pitch),
        sp = Math.sin(s.pitch);
      const y1 = y2 * cp + z2 * sp,
        z1 = -y2 * sp + z2 * cp;
      const cyw = Math.cos(s.yaw),
        syw = Math.sin(s.yaw);
      return [x1 * cyw + y1 * syw, -x1 * syw + y1 * cyw, z1];
    },
    drag: null,
    pointer(type, x, y, w, h) {
      const s = this.s;
      if (type === "down") {
        const tip = this.proj(s.v, w, h);
        this.drag =
          Math.hypot(tip.x - x, tip.y - y) < 26 * U(w, h) && tip.front
            ? { mode: "state" }
            : { mode: "view", x, y, yaw: s.yaw, pitch: s.pitch };
        if (this.drag.mode === "state") {
          s.anim = null;
          s.trail = null;
        }
        return true;
      }
      if (!this.drag) return false;
      if (type === "move") {
        if (this.drag.mode === "state") s.v = this.unproj(x, y, w, h);
        else {
          s.yaw = this.drag.yaw + (x - this.drag.x) * 0.008;
          s.pitch = Math.max(
            -1.2,
            Math.min(1.2, this.drag.pitch + (y - this.drag.y) * 0.008),
          );
        }
        return true;
      }
      this.drag = null;
      return true;
    },
    draw(ctx, w, h, bg) {
      const u = U(w, h),
        s = this.s;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const P = (p) => this.proj(p, w, h);
      const c0 = P([0, 0, 0]);
      /* sphere */
      const g = ctx.createRadialGradient(
        c0.cx - c0.R * 0.35,
        c0.cy - c0.R * 0.4,
        c0.R * 0.1,
        c0.cx,
        c0.cy,
        c0.R,
      );
      g.addColorStop(0, "rgba(88,196,221,0.16)");
      g.addColorStop(1, "rgba(88,196,221,0.03)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c0.cx, c0.cy, c0.R, 0, 2 * PI);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.5 * u;
      ctx.stroke();
      /* great circles: equator and two meridians, back halves dashed */
      const circle = (f, col) => {
        for (const front of [false, true]) {
          ctx.beginPath();
          let pen = false;
          for (let i = 0; i <= 120; i++) {
            const q = P(f((i / 120) * 2 * PI));
            if (q.front === front) {
              if (pen) ctx.lineTo(q.x, q.y);
              else ctx.moveTo(q.x, q.y);
              pen = true;
            } else pen = false;
          }
          ctx.setLineDash(front ? [] : [4 * u, 5 * u]);
          ctx.strokeStyle = col;
          ctx.globalAlpha = front ? 0.55 : 0.25;
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      };
      ctx.lineWidth = 1.2 * u;
      circle((a) => [Math.cos(a), Math.sin(a), 0], "#ffffff");
      circle((a) => [Math.cos(a), 0, Math.sin(a)], "#ffffff");
      circle((a) => [0, Math.cos(a), Math.sin(a)], "#ffffff");
      /* axes and labels */
      const axes = [
        [[0, 0, 1], "|0⟩"],
        [[0, 0, -1], "|1⟩"],
        [[1, 0, 0], "|+⟩"],
        [[-1, 0, 0], "|−⟩"],
        [[0, 1, 0], "|+i⟩"],
        [[0, -1, 0], "|−i⟩"],
      ];
      ctx.font = font(u, 15);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const [p, l] of axes) {
        const a = P(p),
          b = P(p.map((x) => x * 1.16));
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath();
        ctx.moveTo(c0.x, c0.y);
        ctx.lineTo(a.x, a.y);
        ctx.stroke();
        ctx.fillStyle = a.front
          ? "rgba(255,255,255,0.9)"
          : "rgba(255,255,255,0.45)";
        ctx.fillText(l, b.x, b.y);
      }
      /* rotation axis while a gate plays */
      if (s.anim) {
        const a = P(s.anim.axis),
          b = P(s.anim.axis.map((x) => -x));
        ctx.strokeStyle = C.purple;
        ctx.lineWidth = 2 * u;
        ctx.setLineDash([7 * u, 6 * u]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(a.x, a.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      /* path of the last gate */
      if (s.trail && s.trail.ang) {
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 2.4 * u;
        ctx.beginPath();
        const steps = Math.max(8, Math.ceil(Math.abs(s.trail.ang) * 30));
        for (let i = 0; i <= steps; i++) {
          const q = P(VL.rotateVec(s.trail.from, s.trail.axis, (s.trail.ang * i) / steps));
          if (i) ctx.lineTo(q.x, q.y);
          else ctx.moveTo(q.x, q.y);
        }
        ctx.stroke();
      }
      /* projection onto the equator, then the state vector */
      const tip = P(s.v),
        foot = P([s.v[0], s.v[1], 0]);
      ctx.strokeStyle = "rgba(88,196,221,0.45)";
      ctx.lineWidth = 1.2 * u;
      ctx.setLineDash([3 * u, 4 * u]);
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.lineTo(c0.x, c0.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 4 * u;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.fillStyle = C.blue;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 8 * u, 0, 2 * PI);
      ctx.fill();
      ctx.strokeStyle = bg;
      ctx.lineWidth = 2 * u;
      ctx.stroke();
      /* gate history */
      if (s.log.length) {
        ctx.font = font(u, 14, 500);
        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fillText("Gates: " + s.log.join(" → "), 20 * u, h - 22 * u);
      }
    },
    readouts() {
      const { theta, phi } = VL.blochAngles(this.s.v),
        { a, b } = VL.blochAmps(theta, phi);
      return [
        ["θ", `${fmt(theta)} rad · ${fmt((theta * 180) / PI, 1)}°`],
        ["φ", `${fmt(phi)} rad · ${fmt((phi * 180) / PI, 1)}°`],
        ["α", cfmt(a)],
        ["β", cfmt(b)],
        ["P(0)", fmt(VL.cabs2(a), 4)],
        ["P(1)", fmt(VL.cabs2(b), 4)],
        ["Bloch vector", `(${this.s.v.map((x) => fmt(x, 3)).join(", ")})`],
      ];
    },
    tex() {
      const { theta, phi } = VL.blochAngles(this.s.v),
        { a, b } = VL.blochAmps(theta, phi);
      return [
        String.raw`|\psi\rangle = \cos\tfrac{\theta}{2}\,|0\rangle + e^{i\varphi}\sin\tfrac{\theta}{2}\,|1\rangle`,
        String.raw`|\psi\rangle = ${fmt(a[0])}\,|0\rangle + ${cfmt(b).replace("−", "-").replace(/\(|\)/g, "")}\,|1\rangle`,
        String.raw`H = \tfrac{1}{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix},\quad R_n(\alpha) = e^{-i\alpha\,\hat n\cdot\vec\sigma/2}`,
      ];
    },
    hint: "Drag the blue tip to set the state. Drag anywhere else to turn the sphere.",
    keyParams: ["theta", "phi", "alpha"],
  };

  /* ================= circuit sandbox ================= */
  const NCOL = 10;
  const circ = {
    id: "circuit",
    name: "Circuit sandbox",
    stage: "Stage 2, Gates and circuits",
    s: {
      n: 2,
      cols: Array.from({ length: NCOL }, () => []),
      tool: "H",
      pend: null,
      k: NCOL,
      cache: null,
    },
    params: {
      n: {
        label: "Qubits",
        min: 1,
        max: 5,
        step: 1,
        unit: "",
        get: (s) => s.n,
        set: (s, x) => circ.setN(Math.round(x)),
      },
      k: {
        label: "Step through the circuit",
        min: 0,
        max: NCOL,
        step: 1,
        unit: "",
        get: (s) => s.k,
        set: (s, x) => (s.k = Math.round(x)),
      },
    },
    actions: [
      "H",
      "X",
      "Y",
      "Z",
      "S",
      "T",
      "CX",
      "CZ",
      "Erase",
      "Bell",
      "GHZ",
      "Grover",
      "Clear",
    ],
    toolActions: ["H", "X", "Y", "Z", "S", "T", "CX", "CZ", "Erase"],
    setN(n) {
      const s = this.s;
      if (n === s.n) return;
      s.n = n;
      s.cols = s.cols.map((col) =>
        col
          .filter((op) => [op.q, op.c, op.t].every((q) => q == null || q < n))
          .filter((op) => op.g !== "ORACLE" || op.mark < 1 << n),
      );
      s.pend = null;
      s.cache = null;
    },
    act(name) {
      const s = this.s;
      if (this.toolActions.includes(name)) {
        s.tool = name;
        s.pend = null;
        return;
      }
      const empty = () => Array.from({ length: NCOL }, () => []);
      if (name === "Clear") s.cols = empty();
      if (name === "Bell") {
        this.setN(2);
        s.cols = empty();
        s.cols[0] = [{ g: "H", q: 0 }];
        s.cols[1] = [{ g: "CX", c: 0, t: 1 }];
      }
      if (name === "GHZ") {
        this.setN(Math.max(3, s.n));
        s.cols = empty();
        s.cols[0] = [{ g: "H", q: 0 }];
        for (let q = 1; q < s.n; q++) s.cols[q] = [{ g: "CX", c: q - 1, t: q }];
      }
      if (name === "Grover") {
        const n = Math.max(2, s.n);
        this.setN(n);
        const k = Math.max(1, Math.floor((PI / 4) * Math.sqrt(1 << n)));
        const kk = Math.min(k, Math.floor((NCOL - 1) / 2));
        const g = VL.groverCols(n, (1 << n) - 2, kk);
        s.cols = empty();
        g.forEach((c, i) => (s.cols[i] = c));
      }
      s.k = NCOL;
      s.cache = null;
    },
    states() {
      const s = this.s,
        key = JSON.stringify([s.n, s.cols]);
      if (!s.cache || s.cache.key !== key)
        s.cache = { key, st: VL.runCircuit(s.n, s.cols) };
      return s.cache.st;
    },
    geo(w, h) {
      const u = U(w, h),
        portrait = w < h * 1.1,
        left = 70 * u,
        top = 50 * u;
      const cw = portrait
        ? (w - left - 16 * u) / NCOL
        : Math.min(64 * u, (w * 0.62 - left) / NCOL);
      const rh = portrait
        ? Math.min(56 * u, (h * 0.42 - top) / Math.max(2, this.s.n))
        : Math.min(64 * u, (h - top - 70 * u) / Math.max(2, this.s.n));
      return { u, left, top, cw, rh, right: left + cw * NCOL, portrait };
    },
    pointer(type, x, y, w, h) {
      if (type !== "down") return false;
      const s = this.s,
        G = this.geo(w, h);
      const col = Math.floor((x - G.left) / G.cw),
        q = Math.floor((y - G.top) / G.rh);
      if (col < 0 || col >= NCOL || q < 0 || q >= s.n) return false;
      const ops = s.cols[col];
      const at = ops.findIndex(
        (op) =>
          op.q === q ||
          op.c === q ||
          op.t === q ||
          op.g === "ORACLE" ||
          op.g === "DIFF",
      );
      if (s.tool === "Erase") {
        if (at >= 0) ops.splice(at, 1);
      } else if (s.tool === "CX" || s.tool === "CZ") {
        if (!s.pend || s.pend.col !== col) s.pend = { col, c: q };
        else if (s.pend.c !== q) {
          s.cols[col] = ops.filter(
            (op) =>
              ![op.q, op.c, op.t].some((z) => z === q || z === s.pend.c) &&
              op.g !== "ORACLE" &&
              op.g !== "DIFF",
          );
          s.cols[col].push({ g: s.tool, c: s.pend.c, t: q });
          s.pend = null;
        }
      } else {
        if (at >= 0) ops.splice(at, 1);
        ops.push({ g: s.tool, q });
      }
      s.cache = null;
      s.k = NCOL;
      return true;
    },
    step() {},
    draw(ctx, w, h, bg) {
      const s = this.s,
        G = this.geo(w, h),
        u = G.u;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const st = this.states(),
        cur = st[Math.min(s.k, st.length - 1)];
      /* wires */
      ctx.lineWidth = 1.5 * u;
      ctx.font = font(u, 15);
      ctx.textBaseline = "middle";
      for (let q = 0; q < s.n; q++) {
        const y = G.top + (q + 0.5) * G.rh;
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath();
        ctx.moveTo(G.left - 8 * u, y);
        ctx.lineTo(G.right, y);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.textAlign = "right";
        ctx.fillText(`q${q} |0⟩`, G.left - 14 * u, y);
      }
      /* step cursor */
      const kx = G.left + s.k * G.cw;
      ctx.fillStyle = "rgba(92,208,179,0.10)";
      ctx.fillRect(G.left, G.top - 10 * u, s.k * G.cw, s.n * G.rh + 20 * u);
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(kx, G.top - 16 * u);
      ctx.lineTo(kx, G.top + s.n * G.rh + 16 * u);
      ctx.stroke();
      /* gates */
      const box = (x, y, label, col) => {
        const b = Math.min(G.cw, G.rh) * 0.66;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(x - b / 2, y - b / 2, b, b, 6 * u);
        ctx.fill();
        ctx.fillStyle = "#0b0d14";
        ctx.textAlign = "center";
        ctx.font = font(u, 16, 700);
        ctx.fillText(label, x, y + 1);
      };
      s.cols.forEach((ops, ci) => {
        const x = G.left + (ci + 0.5) * G.cw;
        for (const op of ops) {
          if (op.g === "ORACLE" || op.g === "DIFF") {
            const b = G.cw * 0.7;
            ctx.fillStyle = op.g === "ORACLE" ? C.red : C.purple;
            ctx.beginPath();
            ctx.roundRect(
              x - b / 2,
              G.top + 6 * u,
              b,
              s.n * G.rh - 12 * u,
              6 * u,
            );
            ctx.fill();
            ctx.fillStyle = "#0b0d14";
            ctx.textAlign = "center";
            ctx.font = font(u, 13, 700);
            ctx.fillText(
              op.g === "ORACLE" ? "O" : "D",
              x,
              G.top + (s.n * G.rh) / 2,
            );
          } else if (op.g === "CX" || op.g === "CZ") {
            const yc = G.top + (op.c + 0.5) * G.rh,
              yt = G.top + (op.t + 0.5) * G.rh;
            ctx.strokeStyle = C.blue;
            ctx.lineWidth = 2 * u;
            ctx.beginPath();
            ctx.moveTo(x, yc);
            ctx.lineTo(x, yt);
            ctx.stroke();
            ctx.fillStyle = C.blue;
            ctx.beginPath();
            ctx.arc(x, yc, 6 * u, 0, 2 * PI);
            ctx.fill();
            if (op.g === "CZ") {
              ctx.beginPath();
              ctx.arc(x, yt, 6 * u, 0, 2 * PI);
              ctx.fill();
            } else {
              const r = 13 * u;
              ctx.beginPath();
              ctx.arc(x, yt, r, 0, 2 * PI);
              ctx.moveTo(x - r, yt);
              ctx.lineTo(x + r, yt);
              ctx.moveTo(x, yt - r);
              ctx.lineTo(x, yt + r);
              ctx.stroke();
            }
          } else
            box(
              x,
              G.top + (op.q + 0.5) * G.rh,
              op.g,
              op.g === "H"
                ? C.gold
                : op.g === "X" || op.g === "Y" || op.g === "Z"
                  ? C.green
                  : C.teal,
            );
        }
      });
      if (s.pend) {
        const x = G.left + (s.pend.col + 0.5) * G.cw,
          y = G.top + (s.pend.c + 0.5) * G.rh;
        ctx.strokeStyle = C.blue;
        ctx.setLineDash([4 * u, 4 * u]);
        ctx.beginPath();
        ctx.arc(x, y, 12 * u, 0, 2 * PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      /* probabilities */
      const p = VL.probs(cur),
        N = p.length;
      const bx = G.portrait ? 16 * u : G.right + 40 * u,
        bw = w - bx - 24 * u,
        by = G.portrait ? G.top + s.n * G.rh + 30 * u : G.top - 10 * u,
        bh = Math.min(h - by - 120 * u, 26 * u * N + 10 * u);
      const rowH = bh / N;
      ctx.textAlign = "left";
      ctx.font = font(u, Math.max(9, Math.min(14, rowH * 0.55)), 600);
      for (let i = 0; i < N; i++) {
        const y = by + i * rowH;
        const lab = "|" + i.toString(2).padStart(s.n, "0") + "⟩";
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.fillText(lab, bx, y + rowH / 2);
        const x0 = bx + 70 * u,
          ww = Math.max(0, bw - 140 * u);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(x0, y + rowH * 0.2, ww, rowH * 0.6);
        ctx.fillStyle = C.blue;
        ctx.fillRect(x0, y + rowH * 0.2, ww * p[i], rowH * 0.6);
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillText(fmt(p[i], 3), x0 + ww + 8 * u, y + rowH / 2);
      }
      /* entanglement per qubit */
      const ey = G.portrait
        ? by + bh + 24 * u
        : Math.max(by + bh + 30 * u, G.top + s.n * G.rh + 40 * u);
      ctx.font = font(u, 14, 600);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText("Entanglement with the rest (bits)", G.left - 50 * u, ey);
      for (let q = 0; q < s.n; q++) {
        const e = VL.entropy1(cur, s.n, q),
          x = G.left - 50 * u + q * Math.min(110 * u, (w - 40 * u) / s.n);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(x, ey + 16 * u, 90 * u, 10 * u);
        ctx.fillStyle = C.purple;
        ctx.fillRect(x, ey + 16 * u, 90 * u * Math.min(1, e), 10 * u);
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.fillText(`q${q}: ${fmt(e, 3)}`, x, ey + 44 * u);
      }
    },
    readouts() {
      const st = this.states(),
        s = this.s,
        cur = st[Math.min(s.k, st.length - 1)];
      const terms = cur
        .map((a, i) => [a, i])
        .filter(([a]) => VL.cabs2(a) > 1e-9);
      return [
        ["Step", `${s.k} of ${NCOL}`],
        ["Tool", s.pend ? `${s.tool}: now tap the target qubit` : s.tool],
        ...terms
          .slice(0, 8)
          .map(([a, i]) => [
            "|" + i.toString(2).padStart(s.n, "0") + "⟩",
            `${cfmt(a)} · p ${fmt(VL.cabs2(a), 4)}`,
          ]),
      ];
    },
    tex() {
      const st = this.states(),
        s = this.s,
        cur = st[Math.min(s.k, st.length - 1)];
      const terms = cur
        .map((a, i) => [a, i])
        .filter(([a]) => VL.cabs2(a) > 1e-9)
        .slice(0, 4)
        .map(
          ([a, i]) =>
            `${cfmt(a).replace("−", "-")}\\,|${i.toString(2).padStart(s.n, "0")}\\rangle`,
        );
      return [
        String.raw`|\psi_{${s.k}}\rangle = ${terms.join(" + ").replace(/\+ -/g, "- ")}${cur.filter((a) => VL.cabs2(a) > 1e-9).length > 4 ? " + \\dots" : ""}`,
        String.raw`S(\rho_q) = -\operatorname{tr}\,\rho_q \log_2 \rho_q`,
      ];
    },
    hint: "Pick a gate, then tap a wire. For CX and CZ tap the control, then the target. Grover marks the second-to-last basis state.",
    keyParams: ["k"],
  };

  /* ================= wavefunction viewer ================= */
  const wave = {
    id: "wavefunction",
    name: "Wavefunction viewer",
    stage: "Stage 0, Prerequisites",
    s: { kind: "well", c: [1, 1, 0, 0, 0, 0], t: 0, play: true, speed: 0.15 },
    params: Object.assign(
      {},
      ...[0, 1, 2, 3, 4, 5].map((i) => ({
        ["c" + i]: {
          label: `Weight of level ${i + 1}`,
          min: 0,
          max: 1,
          step: 0.01,
          unit: "",
          get: (s) => s.c[i],
          set: (s, x) => (s.c[i] = x),
          level: i,
        },
      })),
      {
        speed: {
          label: "Speed",
          min: 0.02,
          max: 1,
          step: 0.01,
          unit: "×",
          get: (s) => s.speed,
          set: (s, x) => (s.speed = x),
        },
        t: {
          label: "Time t",
          min: 0,
          max: 6.28,
          step: 0.001,
          unit: "",
          get: (s) => s.t,
          set: (s, x) => (s.t = x),
        },
      },
    ),
    actions: ["Infinite well", "Oscillator", "Play", "Pause", "Restart"],
    act(name) {
      const s = this.s;
      if (name === "Infinite well") s.kind = "well";
      if (name === "Oscillator") s.kind = "ho";
      if (name === "Play") s.play = true;
      if (name === "Pause") s.play = false;
      if (name === "Restart") s.t = 0;
    },
    period() {
      return this.s.kind === "well" ? VL.wellRevival() : 2 * PI;
    },
    coefs() {
      const s = this.s;
      return s.c
        .map((c, i) => ({ n: s.kind === "well" ? i + 1 : i, c }))
        .filter((k) => k.c > 0);
    },
    xs() {
      const s = this.s,
        N = 360;
      return Array.from({ length: N }, (_, i) =>
        s.kind === "well" ? (i + 0.5) / N : -5 + (10 * (i + 0.5)) / N,
      );
    },
    step(dt) {
      const s = this.s;
      if (!s.play) return;
      s.t = (s.t + dt * s.speed) % this.period();
    },
    draw(ctx, w, h, bg) {
      const s = this.s,
        u = U(w, h);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const co = this.coefs();
      const xs = this.xs(),
        psi = co.length ? VL.mixPsi(s.kind, co, xs, s.t) : xs.map(() => [0, 0]);
      const L = 60 * u,
        R = w - 30 * u,
        T = 50 * u,
        B = h - 60 * u,
        mid = (T + B) / 2;
      const x0 = xs[0],
        x1 = xs[xs.length - 1];
      const X = (x) => L + ((x - x0) / (x1 - x0)) * (R - L);
      let m = 0.0001;
      for (const p of psi)
        m = Math.max(m, Math.abs(p[0]), Math.abs(p[1]), VL.cabs2(p));
      const Y = (v) => mid - (v / m) * (B - T) * 0.45;
      /* potential and walls */
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      if (s.kind === "well") {
        ctx.moveTo(L, T);
        ctx.lineTo(L, B);
        ctx.moveTo(R, T);
        ctx.lineTo(R, B);
      } else
        for (let i = 0; i <= 100; i++) {
          const x = -5 + i / 10,
            v = (0.5 * x * x) / 12.5;
          const px = X(x),
            py = B - v * (B - T);
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(L, mid);
      ctx.lineTo(R, mid);
      ctx.stroke();
      /* |psi|^2 filled, then Re and Im */
      ctx.fillStyle = "rgba(240,172,95,0.28)";
      ctx.beginPath();
      ctx.moveTo(X(xs[0]), mid);
      xs.forEach((x, i) => ctx.lineTo(X(x), Y(VL.cabs2(psi[i]))));
      ctx.lineTo(X(xs[xs.length - 1]), mid);
      ctx.fill();
      const line = (f, col, wd) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = wd * u;
        ctx.beginPath();
        xs.forEach((x, i) => {
          const y = Y(f(psi[i]));
          if (i) ctx.lineTo(X(x), y);
          else ctx.moveTo(X(x), y);
        });
        ctx.stroke();
      };
      line((p) => VL.cabs2(p), C.gold, 2.5);
      line((p) => p[0], C.blue, 2);
      line((p) => p[1], C.green, 2);
      /* <x> */
      if (co.length) {
        const ex = VL.expectX(xs, psi);
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 2 * u;
        ctx.setLineDash([5 * u, 5 * u]);
        ctx.beginPath();
        ctx.moveTo(X(ex), T);
        ctx.lineTo(X(ex), B);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      /* legend */
      ctx.font = font(u, 14, 600);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      [
        ["Re ψ", C.blue],
        ["Im ψ", C.green],
        ["|ψ|²", C.gold],
        ["⟨x⟩", C.red],
      ].forEach(([l, c], i) => {
        const x = L + i * 90 * u;
        ctx.fillStyle = c;
        ctx.fillRect(x, 22 * u, 16 * u, 4 * u);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fillText(l, x + 22 * u, 24 * u);
      });
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillText(
        `${s.kind === "well" ? "Infinite well" : "Harmonic oscillator"} · t = ${fmt(s.t, 3)}`,
        R,
        24 * u,
      );
      ctx.textAlign = "center";
      ctx.fillText(
        s.kind === "well" ? "x / L" : "x / √(ħ/mω)",
        (L + R) / 2,
        h - 24 * u,
      );
      ctx.textAlign = "left";
      ctx.fillText(s.kind === "well" ? "0" : "−5", L, h - 40 * u);
      ctx.textAlign = "right";
      ctx.fillText(s.kind === "well" ? "1" : "5", R, h - 40 * u);
    },
    readouts() {
      const co = this.coefs(),
        xs = this.xs();
      const psi = co.length ? VL.mixPsi(this.s.kind, co, xs, this.s.t) : null;
      return [
        ["t", fmt(this.s.t, 4)],
        ["⟨x⟩", psi ? fmt(VL.expectX(xs, psi), 4) : "—"],
        ["⟨E⟩", co.length ? fmt(VL.expectE(this.s.kind, co), 4) : "—"],
        [
          this.s.kind === "well" ? "Revival time" : "Period",
          fmt(this.period(), 4),
        ],
        ...co
          .slice(0, 3)
          .map((k) => [
            `E${this.s.kind === "well" ? k.n : k.n}`,
            fmt(this.s.kind === "well" ? VL.wellE(k.n) : VL.hoE(k.n), 4),
          ]),
      ];
    },
    tex() {
      return this.s.kind === "well"
        ? [
            String.raw`\psi(x,t) = \sum_n c_n \sqrt{\tfrac{2}{L}}\sin\tfrac{n\pi x}{L}\, e^{-iE_n t/\hbar}`,
            String.raw`E_n = \frac{n^2\pi^2\hbar^2}{2mL^2},\qquad T_{rev} = \frac{4mL^2}{\pi\hbar}`,
          ]
        : [
            String.raw`\psi(x,t) = \sum_n c_n\, \phi_n(x)\, e^{-i(n+\frac12)\omega t}`,
            String.raw`\phi_n(x) = \frac{1}{\sqrt{2^n n!}}\left(\tfrac{m\omega}{\pi\hbar}\right)^{1/4} H_n(\xi)\,e^{-\xi^2/2}`,
          ];
    },
    hint: "Weights are normalised for you. Units: ħ = m = 1, L = 1, ω = 1.",
    keyParams: ["c0", "c1", "c2", "c3", "c4", "c5", "speed"],
  };

  /* ================= band structure ================= */
  const bands = {
    id: "bands",
    name: "Band structure",
    stage: "Stage 8, Quantum applications",
    s: { lat: "graphene", t: 2.7, e0: 0, strain: 0, cache: null },
    params: {
      t: {
        label: "Hopping t",
        min: 0.5,
        max: 3.5,
        step: 0.05,
        unit: "eV",
        get: (s) => s.t,
        set: (s, x) => (s.t = x),
      },
      e0: {
        label: "On-site energy ε₀",
        min: -2,
        max: 2,
        step: 0.05,
        unit: "eV",
        get: (s) => s.e0,
        set: (s, x) => (s.e0 = x),
      },
      strain: {
        label: "Strain along x",
        min: -0.1,
        max: 0.1,
        step: 0.005,
        unit: "",
        get: (s) => s.strain,
        set: (s, x) => (s.strain = x),
        pct: true,
      },
    },
    actions: ["Graphene", "Square lattice"],
    act(name) {
      this.s.lat = name === "Graphene" ? "graphene" : "square";
      this.s.cache = null;
    },
    data() {
      const s = this.s,
        key = [s.lat, s.t, s.e0, s.strain].join();
      if (!s.cache || s.cache.key !== key) {
        const p = { t: s.t, e0: s.e0, strain: s.strain };
        s.cache = {
          key,
          path: VL.bandPath(s.lat, p, 90),
          dos: VL.dos(s.lat, p, 110, 150),
        };
      }
      return s.cache;
    },
    step() {},
    draw(ctx, w, h, bg) {
      const u = U(w, h),
        d = this.data(),
        s = this.s;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const L = 70 * u,
        R = w * 0.7,
        T = 40 * u,
        B = h - 60 * u,
        DL = R + 30 * u,
        DR = w - 24 * u;
      const lo = d.dos.lo,
        hi = d.dos.hi;
      const Y = (e) => B - ((e - lo) / (hi - lo)) * (B - T),
        X = (x) => L + (x / d.path.len) * (R - L);
      ctx.lineWidth = 1 * u;
      ctx.font = font(u, 13, 500);
      ctx.textBaseline = "middle";
      /* energy grid */
      const stepE = hi - lo > 12 ? 4 : hi - lo > 6 ? 2 : 1;
      for (let e = Math.ceil(lo / stepE) * stepE; e <= hi; e += stepE) {
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath();
        ctx.moveTo(L, Y(e));
        ctx.lineTo(DR, Y(e));
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.textAlign = "right";
        ctx.fillText(String(e), L - 10 * u, Y(e));
      }
      /* symmetry points */
      ctx.textAlign = "center";
      for (const t of d.path.ticks) {
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.beginPath();
        ctx.moveTo(X(t.x), T);
        ctx.lineTo(X(t.x), B);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = font(u, 15, 600);
        ctx.fillText(t.label, X(t.x), B + 20 * u);
      }
      /* Fermi level at half filling */
      ctx.strokeStyle = "rgba(252,98,85,0.7)";
      ctx.setLineDash([6 * u, 5 * u]);
      ctx.beginPath();
      ctx.moveTo(L, Y(s.e0));
      ctx.lineTo(DR, Y(s.e0));
      ctx.stroke();
      ctx.setLineDash([]);
      /* bands */
      const nb = d.path.pts[0].e.length;
      for (let b = 0; b < nb; b++) {
        ctx.strokeStyle = b ? C.gold : C.blue;
        ctx.lineWidth = 2.6 * u;
        ctx.beginPath();
        d.path.pts.forEach((p, i) => {
          if (i) ctx.lineTo(X(p.x), Y(p.e[b]));
          else ctx.moveTo(X(p.x), Y(p.e[b]));
        });
        ctx.stroke();
      }
      /* density of states */
      const gmax = Math.max(...d.dos.g) || 1;
      ctx.fillStyle = "rgba(154,114,172,0.35)";
      ctx.strokeStyle = C.purple;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(DL, B);
      d.dos.g.forEach((g, i) =>
        ctx.lineTo(DL + (g / gmax) * (DR - DL), Y(lo + (i + 0.5) * d.dos.w)),
      );
      ctx.lineTo(DL, T);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = font(u, 13, 600);
      ctx.textAlign = "center";
      ctx.fillText("DOS", (DL + DR) / 2, B + 20 * u);
      ctx.save();
      ctx.translate(22 * u, (T + B) / 2);
      ctx.rotate(-PI / 2);
      ctx.fillText("Energy (eV)", 0, 0);
      ctx.restore();
      ctx.textAlign = "left";
      ctx.fillText(
        s.lat === "graphene"
          ? "Graphene, nearest-neighbour tight binding"
          : "Square lattice, nearest-neighbour tight binding",
        L,
        20 * u,
      );
    },
    readouts() {
      const d = this.data(),
        s = this.s;
      const all = d.path.pts.flatMap((p) => p.e);
      const lo = Math.min(...all),
        hi = Math.max(...all);
      let gap = Infinity;
      if (s.lat === "graphene")
        for (const p of d.path.pts) gap = Math.min(gap, p.e[1] - p.e[0]);
      const r = [
        ["Bandwidth", fmt(hi - lo, 3) + " eV"],
        ["Band bottom", fmt(lo, 3) + " eV"],
      ];
      if (s.lat === "graphene")
        r.push(["Smallest gap on the path", fmt(gap, 4) + " eV"]);
      else
        r.push([
          "t_x, t_y",
          `${fmt(s.t * (1 - 3 * s.strain), 3)}, ${fmt(s.t, 3)} eV`,
        ]);
      return r;
    },
    tex() {
      return this.s.lat === "graphene"
        ? [
            String.raw`E_\pm(\mathbf k) = \varepsilon_0 \pm \Big|\sum_{j=1}^{3} t_j\, e^{i\mathbf k\cdot\boldsymbol\delta_j}\Big|`,
            String.raw`t_3 = t\,(1 - 3\varepsilon_{xx}),\quad E(K) = \varepsilon_0 \text{ when unstrained}`,
          ]
        : [
            String.raw`E(\mathbf k) = \varepsilon_0 - 2t_x\cos k_x a - 2t_y\cos k_y a`,
            String.raw`t_x = t\,(1 - 3\varepsilon_{xx}),\quad W = 4(t_x + t_y)`,
          ];
    },
    hint: "Strain uses a linear model for the hopping along x. The dashed red line is half filling.",
    keyParams: ["t", "e0", "strain"],
  };

  /* ================= waves and Fourier ================= */
  const waves = {
    id: "waves",
    name: "Waves and Fourier",
    stage: "Stage 0, Prerequisites",
    s: { N: 2, w: 2, d: 10, lam: 550, time: 0, play: true, buf: null },
    params: {
      N: {
        label: "Slits",
        min: 1,
        max: 8,
        step: 1,
        unit: "",
        get: (s) => s.N,
        set: (s, x) => (s.N = Math.round(x)),
      },
      w: {
        label: "Slit width",
        min: 0.5,
        max: 10,
        step: 0.1,
        unit: "µm",
        get: (s) => s.w,
        set: (s, x) => (s.w = Math.min(x, s.d)),
      },
      d: {
        label: "Slit spacing",
        min: 1,
        max: 40,
        step: 0.5,
        unit: "µm",
        get: (s) => s.d,
        set: (s, x) => (s.d = Math.max(x, s.w)),
      },
      lam: {
        label: "Wavelength",
        min: 400,
        max: 700,
        step: 1,
        unit: "nm",
        get: (s) => s.lam,
        set: (s, x) => (s.lam = x),
      },
    },
    actions: ["Play", "Pause"],
    act(name) {
      this.s.play = name === "Play";
    },
    step(dt) {
      if (this.s.play) this.s.time += dt;
    },
    draw(ctx, w, h, bg) {
      const s = this.s,
        u = U(w, h);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const rgb = VL.waveRGB(s.lam),
        lamU = s.lam / 1000; /* µm */
      /* near field from point sources (Huygens), low resolution then scaled up */
      const FW = 220,
        FH = 140;
      if (!s.buf || s.buf.width !== FW) {
        s.buf = document.createElement("canvas");
        s.buf.width = FW;
        s.buf.height = FH;
      }
      const bctx = s.buf.getContext("2d"),
        img = bctx.createImageData(FW, FH);
      const lamPx = 10,
        k = (2 * PI) / lamPx,
        om = 2 * PI * 1.2;
      const dPx = Math.min(
        (FH * 0.8) / Math.max(1, s.N - 1 || 1),
        (s.d / lamU) * lamPx * 0.25 + 6,
      );
      const src = Array.from(
        { length: s.N },
        (_, i) => FH / 2 + (i - (s.N - 1) / 2) * dPx,
      );
      for (let y = 0; y < FH; y++)
        for (let x = 0; x < FW; x++) {
          let a = 0;
          for (const sy of src) {
            const r = Math.hypot(x + 2, y - sy);
            a += Math.cos(k * r - om * s.time) / Math.sqrt(r + 2);
          }
          a /= Math.sqrt(s.N);
          const v = Math.max(0, Math.min(1, 0.5 + a * 0.9)),
            o = (y * FW + x) * 4;
          img.data[o] = rgb[0] * v;
          img.data[o + 1] = rgb[1] * v;
          img.data[o + 2] = rgb[2] * v;
          img.data[o + 3] = 255;
        }
      bctx.putImageData(img, 0, 0);
      const fx = 24 * u,
        fy = 40 * u,
        fw = w * 0.62,
        fh = h * 0.52;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(s.buf, fx, fy, fw, fh);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (const sy of src)
        ctx.fillRect(fx - 4 * u, fy + (sy / FH) * fh - 3 * u, 6 * u, 6 * u);
      ctx.font = font(u, 13, 500);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fillText(
        "Near field from the slits (spacing not to scale)",
        fx,
        fy - 16 * u,
      );
      /* far-field pattern on the screen: exact Fraunhofer intensity */
      const sx = fx + fw + 26 * u,
        sw = w - sx - 24 * u;
      const maxS = Math.min(1, (3.2 * lamU) / Math.max(s.w, 0.3));
      for (let i = 0; i < fh; i++) {
        const st = (1 - (2 * i) / fh) * maxS;
        const I = VL.slitsI(st, s.N, s.w, s.d, lamU);
        ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.min(1, Math.sqrt(I))})`;
        ctx.fillRect(sx, fy + i, sw * 0.35, 1.5);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      for (let i = 0; i <= fh; i += 1) {
        const st = (1 - (2 * i) / fh) * maxS;
        const x =
          sx + sw * 0.4 + sw * 0.58 * VL.slitsI(st, s.N, s.w, s.d, lamU);
        if (i) ctx.lineTo(x, fy + i);
        else ctx.moveTo(x, fy + i);
      }
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fillText("Screen", sx, fy - 16 * u);
      /* Fourier: the pattern is |FT of the aperture|^2 */
      const gy = fy + fh + 60 * u,
        gh = h - gy - 36 * u,
        gx = 70 * u,
        gw = w - gx - 24 * u;
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      const line = (f, col, dash) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2 * u;
        ctx.setLineDash(dash || []);
        ctx.beginPath();
        for (let i = 0; i <= 400; i++) {
          const st = -maxS + (2 * maxS * i) / 400;
          const x = gx + (i / 400) * gw,
            y = gy + gh - f(st) * gh;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };
      line((st) => VL.slitsI(st, 1, s.w, s.d, lamU), "rgba(255,255,255,0.45)", [
        5 * u,
        5 * u,
      ]);
      line((st) => VL.slitsI(st, s.N, s.w, s.d, lamU), C.gold);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.textAlign = "left";
      ctx.fillText(
        "Spectrum of the aperture = far-field intensity (dashed: one slit)",
        gx,
        gy - 14 * u,
      );
      ctx.textAlign = "center";
      ctx.fillText("sin θ", gx + gw / 2, h - 14 * u);
      ctx.textAlign = "left";
      ctx.fillText(fmt(-maxS, 2), gx, h - 14 * u);
      ctx.textAlign = "right";
      ctx.fillText(fmt(maxS, 2), gx + gw, h - 14 * u);
    },
    readouts() {
      const s = this.s,
        lamU = s.lam / 1000;
      const r = [["λ / d", fmt(lamU / s.d, 4)]];
      if (s.N > 1)
        r.push([
          "First grating maximum",
          lamU / s.d <= 1
            ? `${fmt((Math.asin(lamU / s.d) * 180) / PI, 3)}°`
            : "none",
        ]);
      r.push([
        "First single-slit zero",
        lamU / s.w <= 1
          ? `${fmt((Math.asin(lamU / s.w) * 180) / PI, 3)}°`
          : "none (slit narrower than λ)",
      ]);
      if (s.N > 1)
        r.push([
          "Bright fringes inside the envelope",
          String(2 * Math.floor(s.d / s.w - 1e-9) + 1),
        ]);
      return r;
    },
    tex() {
      return [
        String.raw`I(\theta) = I_0 \left(\frac{\sin\beta}{\beta}\right)^{2}\left(\frac{\sin N\alpha}{N\sin\alpha}\right)^{2}`,
        String.raw`\beta = \frac{\pi w \sin\theta}{\lambda},\quad \alpha = \frac{\pi d\sin\theta}{\lambda},\quad I \propto \big|\tilde t(k\sin\theta)\big|^2`,
      ];
    },
    hint: "The screen and the spectrum are exact Fraunhofer results. The near field is a sketch.",
    keyParams: ["N", "w", "d", "lam"],
  };

  const INSTR = { bloch, circuit: circ, wavefunction: wave, bands, waves };
  const ORDER = ["bloch", "circuit", "wavefunction", "bands", "waves"];
  const vlReduced = () =>
    document.documentElement.dataset.motionEffective === "reduced";

  /* ================= page ================= */
  let cur = "bloch",
    raf = 0,
    last = 0,
    readT = 0;
  const inst = () => INSTR[cur];
  function sliderHTML(key, p, s) {
    const v = p.get(s);
    const shown = p.pct
      ? `${fmt(v * 100, 1)}%`
      : `${fmt(v, p.step >= 1 ? 0 : p.step >= 0.1 ? 1 : 2)}${p.unit ? " " + p.unit : ""}`;
    return `<label class="vl-slider"><span class="vl-sl-top"><span>${esc(p.label)}</span><output class="mono" id="vlOut-${key}">${esc(shown)}</output></span>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" data-vl-param="${key}" aria-label="${esc(p.label)}"></label>`;
  }
  function panelHTML() {
    const I = inst(),
      s = I.s;
    const params = Object.entries(I.params);
    const acts = I.actions
      .map((a) => {
        const on =
          (I === circ && I.toolActions.includes(a) && s.tool === a) ||
          (I === wave &&
            ((a === "Infinite well" && s.kind === "well") ||
              (a === "Oscillator" && s.kind === "ho") ||
              (a === "Play" && s.play) ||
              (a === "Pause" && !s.play))) ||
          (I === bands &&
            ((a === "Graphene" && s.lat === "graphene") ||
              (a === "Square lattice" && s.lat === "square"))) ||
          (I === waves &&
            ((a === "Play" && s.play) || (a === "Pause" && !s.play)));
        return `<button type="button" class="chip${on ? " sel" : ""}" aria-pressed="${!!on}" data-action="vl-act" data-v="${esc(a)}">${esc(a)}</button>`;
      })
      .join("");
    return `<div class="vl-acts" role="group" aria-label="${esc(I.name)} actions">${acts}</div>
      <div class="vl-sliders">${params.map(([k, p]) => sliderHTML(k, p, s)).join("")}</div>
      <div class="vl-eqs" id="vlEqs">${eqsHTML()}</div>
      <dl class="vl-read" id="vlRead">${readHTML()}</dl>
      <p class="hint">${esc(I.hint)}</p>`;
  }
  function eqsHTML() {
    return inst()
      .tex()
      .map(
        (t) =>
          `<div class="vl-eq">${window.katex ? window.katex.renderToString(t, { throwOnError: false, displayMode: true, output: "html" }) : `<code>${esc(t)}</code>`}</div>`,
      )
      .join("");
  }
  function readHTML() {
    return inst()
      .readouts()
      .map(
        ([k, v]) =>
          `<div><dt>${esc(k)}</dt><dd class="mono">${esc(v)}</dd></div>`,
      )
      .join("");
  }
  function render(which) {
    if (which && INSTR[which]) cur = which;
    const I = inst();
    setHTML(
      "#view",
      `${viewHead("Visual Lab", "Physics instruments to study with, and to film.", `<button class="btn btn-primary" data-action="vl-rec">${UI_I.camera} Record a clip</button>`)}
    <div class="seg vl-tabs" role="tablist" aria-label="Instruments">${ORDER.map((id) => `<button type="button" role="tab" aria-selected="${id === cur}" class="${id === cur ? "sel" : ""}" data-route="visual/${id}">${INSTR[id].name}</button>`).join("")}</div>
    <div class="vl-layout">
      <div class="vl-stage card"><canvas id="vlCanvas" class="${I === bloch ? "vl-drag" : ""}" aria-label="${esc(I.name)}" role="img"></canvas></div>
      <aside class="vl-panel card" id="vlPanel">${panelHTML()}</aside>
    </div>
    <div class="vl-strip"><span class="sub">Goes with</span>
      <button class="btn btn-ghost btn-sm" data-route="learn/quantum">Quantum path: ${esc(I.stage)}</button>
      <button class="btn btn-ghost btn-sm" data-action="vl-studio">Plan a video: ${esc(I.name)}</button>
      <button class="btn btn-ghost btn-sm" data-action="vl-portfolio">Add this view to my portfolio</button></div>`,
    );
    const cv = document.getElementById("vlCanvas");
    cv.addEventListener("pointerdown", onPointer);
    cv.addEventListener("pointermove", onPointer);
    cv.addEventListener("pointerup", onPointer);
    cv.addEventListener("pointercancel", onPointer);
    start();
  }
  function canvasXY(cv, e) {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, r.width, r.height];
  }
  function onPointer(e) {
    const I = inst();
    if (!I.pointer) return;
    const cv = e.currentTarget,
      [x, y, w, h] = canvasXY(cv, e);
    const type =
      e.type === "pointerdown"
        ? "down"
        : e.type === "pointermove"
          ? "move"
          : "up";
    if (type === "move" && !e.buttons) return;
    if (I.pointer(type, x, y, w, h)) {
      if (type === "down") cv.setPointerCapture(e.pointerId);
      e.preventDefault();
      if (type !== "move") refreshPanel(true);
    }
  }
  function refreshPanel(full) {
    const p = document.getElementById("vlPanel");
    if (!p) return;
    if (full) {
      p.innerHTML = panelHTML();
      return;
    }
    const I = inst();
    for (const [k, prm] of Object.entries(I.params)) {
      const inp = p.querySelector(`[data-vl-param="${k}"]`);
      if (inp && document.activeElement !== inp) inp.value = prm.get(I.s);
      const o = document.getElementById("vlOut-" + k);
      if (o) {
        const v = prm.get(I.s);
        o.textContent = prm.pct
          ? `${fmt(v * 100, 1)}%`
          : `${fmt(v, prm.step >= 1 ? 0 : prm.step >= 0.1 ? 1 : 2)}${prm.unit ? " " + prm.unit : ""}`;
      }
    }
    const r = document.getElementById("vlRead");
    if (r) r.innerHTML = readHTML();
  }
  let eqT = 0;
  function frame(ts) {
    raf = 0;
    const cv = document.getElementById("vlCanvas");
    if (!cv || route !== "visual" || REC.open) return;
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    const I = inst();
    I.step(dt);
    const dpr = window.devicePixelRatio || 1,
      r = cv.getBoundingClientRect();
    const W = Math.max(10, Math.round(r.width * dpr)),
      H = Math.max(10, Math.round(r.height * dpr));
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    I.draw(ctx, r.width, r.height, C.bg);
    if (ts - readT > 120) {
      readT = ts;
      refreshPanel(false);
    }
    if (ts - eqT > 400) {
      eqT = ts;
      const e = document.getElementById("vlEqs");
      if (e && cur !== "waves") e.innerHTML = eqsHTML();
    }
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  function start() {
    last = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && route === "visual") start();
  });
  document.addEventListener("input", (e) => {
    const k = e.target && e.target.dataset && e.target.dataset.vlParam;
    if (!k) return;
    const I = inst(),
      p = I.params[k];
    if (!p) return;
    p.set(I.s, +e.target.value);
    if (I === bloch && I.s.anim) I.finish();
    refreshPanel(false);
  });

  /* ================= recording ================= */
  const REC = {
    open: false,
    frame: "16:9",
    res: 1080,
    dur: 10,
    keys: [],
    bgName: "black",
    playing: false,
    recorder: null,
    raf: 0,
    url: "",
  };
  function recSize() {
    const long = REC.res === 2160 ? 3840 : 1920,
      short = REC.res === 2160 ? 2160 : 1080;
    return REC.frame === "16:9" ? [long, short] : [short, long];
  }
  function recKeyOpts() {
    const I = inst();
    return I.keyParams
      .map((k) => [`p:${k}`, I.params[k].label])
      .concat(I.actions.map((a) => [`a:${a}`, `Press: ${a}`]));
  }
  function recKeysHTML() {
    const opts = recKeyOpts();
    return `${REC.keys
      .map(
        (
          k,
          i,
        ) => `<div class="vl-key"><input class="input mono" type="number" min="0" max="${REC.dur}" step="0.1" value="${k.t}" data-vl-key="${i}" data-f="t" aria-label="Key ${i + 1} time (s)">
      <select class="input" data-vl-key="${i}" data-f="what" aria-label="Key ${i + 1} change">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === k.what ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>
      ${k.what.startsWith("p:") ? `<input class="input mono" type="number" step="any" value="${k.v}" data-vl-key="${i}" data-f="v" aria-label="Key ${i + 1} value">` : `<span></span>`}
      <button class="icon-btn" data-action="vl-key-del" data-i="${i}" aria-label="Remove key ${i + 1}">${UI_I.x}</button></div>`,
      )
      .join(
        "",
      )}<button class="btn btn-ghost btn-sm" data-action="vl-key-add">${UI_I.plus} Add a keyframe</button>`;
  }
  function recOpen() {
    const I = inst();
    if (!REC.keys.length || REC.keysFor !== cur) {
      REC.keysFor = cur;
      REC.keys =
        cur === "bloch"
          ? [
              { t: 1, what: "a:H", v: 0 },
              { t: 3, what: "a:S", v: 0 },
              { t: 5, what: "p:theta", v: +(PI / 2).toFixed(3) },
            ]
          : [
              {
                t: Math.min(REC.dur, 5),
                what: "p:" + I.keyParams[0],
                v: I.params[I.keyParams[0]].max,
              },
            ];
    }
    REC.open = true;
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div class="vl-rec" id="vlRec" role="dialog" aria-modal="true" aria-label="Record a clip">
      <div class="vl-rec-stage"><canvas id="vlRecCv"></canvas><div class="vl-rec-badge mono" id="vlRecBadge" hidden></div></div>
      <div class="vl-rec-bar">
        <div class="vl-rec-row">
          <span class="seg" role="group" aria-label="Frame">${["16:9", "9:16"].map((f) => `<button type="button" class="${REC.frame === f ? "sel" : ""}" aria-pressed="${REC.frame === f}" data-action="vl-rec-set" data-k="frame" data-v="${f}">${f === "16:9" ? "16:9 YouTube" : "9:16 Shorts"}</button>`).join("")}</span>
          <span class="seg" role="group" aria-label="Resolution">${[1080, 2160].map((r) => `<button type="button" class="${REC.res === r ? "sel" : ""}" aria-pressed="${REC.res === r}" data-action="vl-rec-set" data-k="res" data-v="${r}">${r === 1080 ? "1080p" : "4K"}</button>`).join("")}</span>
          <span class="seg" role="group" aria-label="Background">${[
            ["black", "Black (Manim)"],
            ["night", "Night"],
          ]
            .map(
              ([v, l]) =>
                `<button type="button" class="${REC.bgName === v ? "sel" : ""}" aria-pressed="${REC.bgName === v}" data-action="vl-rec-set" data-k="bgName" data-v="${v}">${l}</button>`,
            )
            .join("")}</span>
          <label class="vl-dur">Length <input class="input mono" type="number" min="1" max="120" step="1" value="${REC.dur}" id="vlRecDur" aria-label="Clip length in seconds"> s</label>
        </div>
        <div class="vl-keys" id="vlKeys">${recKeysHTML()}</div>
        <div class="vl-rec-row">
          <button class="btn" data-action="vl-rec-play">${UI_I.play} Preview</button>
          <button class="btn btn-primary" data-action="vl-rec-go" id="vlRecGo">${UI_I.camera} Record WebM</button>
          <button class="btn btn-ghost" data-action="vl-rec-png">Save this frame (PNG)</button>
          <span class="vl-rec-out" id="vlRecOut">${REC.url ? `<a class="btn btn-sm" href="${REC.url}" download="habitus-${cur}.webm">Download the clip</a>` : ""}</span>
          <span class="spacer"></span>
          <button class="btn btn-ghost" data-action="vl-rec-close">Close</button>
        </div>
      </div></div>`,
    );
    recDrawStill();
    window.addEventListener("resize", recDrawStill);
  }
  function recClose() {
    recStop();
    REC.open = false;
    window.removeEventListener("resize", recDrawStill);
    const r = document.getElementById("vlRec");
    if (r) r.remove();
    start();
  }
  function recLayout() {
    const cv = document.getElementById("vlRecCv");
    if (!cv) return null;
    const box = cv.parentElement.getBoundingClientRect();
    const [W, H] = recSize(),
      sc = Math.min(box.width / W, box.height / H);
    cv.style.width = Math.floor(W * sc) + "px";
    cv.style.height = Math.floor(H * sc) + "px";
    return cv;
  }
  const recBg = () => (REC.bgName === "black" ? C.black : C.bg);
  /* the clip is drawn at a fixed 960x540-unit layout scaled to the output size, so text and lines match at any resolution */
  function recDrawTo(cv, dt) {
    const [W, H] = recSize();
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const ctx = cv.getContext("2d");
    const lw = REC.frame === "16:9" ? 960 : 540,
      lh = REC.frame === "16:9" ? 540 : 960,
      k = W / lw;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (dt) inst().step(dt);
    inst().draw(ctx, lw, lh, recBg());
  }
  function recDrawStill() {
    const cv = recLayout();
    if (cv) recDrawTo(cv, 0);
  }
  function snapshot() {
    const I = inst();
    return JSON.parse(
      JSON.stringify(I.s, (k, v) =>
        k === "cache" || k === "buf" ? undefined : v,
      ),
    );
  }
  function restore(snap) {
    const I = inst();
    Object.assign(I.s, snap, { cache: null });
    if (I === bloch) I.s.anim = null;
  }
  /* apply keyframes at time t: params interpolate from their value at the start; actions fire once */
  function applyKeys(t, startVals, fired) {
    const I = inst();
    const byParam = {};
    REC.keys.forEach((k, i) => {
      if (k.what.startsWith("a:")) {
        if (t >= k.t && !fired.has(i)) {
          fired.add(i);
          I.act(k.what.slice(2));
        }
      } else
        (byParam[k.what.slice(2)] = byParam[k.what.slice(2)] || []).push(k);
    });
    for (const [p, ks] of Object.entries(byParam)) {
      const prm = I.params[p];
      if (!prm) continue;
      ks.sort((a, b) => a.t - b.t);
      let t0 = 0,
        v0 = startVals[p],
        val = v0;
      for (const k of ks) {
        if (t <= k.t) {
          const f = k.t > t0 ? (t - t0) / (k.t - t0) : 1;
          val = v0 + (k.v - v0) * Math.max(0, Math.min(1, f));
          break;
        }
        t0 = k.t;
        v0 = k.v;
        val = k.v;
      }
      prm.set(I.s, Math.max(prm.min, Math.min(prm.max, val)));
    }
  }
  function recRun(recording) {
    recStop();
    const I = inst(),
      snap = snapshot();
    const startVals = {};
    for (const k of I.keyParams) startVals[k] = I.params[k].get(I.s);
    const fired = new Set(),
      cv = recLayout(),
      badge = document.getElementById("vlRecBadge");
    let t = 0,
      prev = 0,
      chunks = [];
    if (recording) {
      if (!cv.captureStream || typeof MediaRecorder === "undefined") {
        toast(
          "This browser can't record the canvas. Try Chrome, Edge or Firefox.",
        );
        return;
      }
      const type =
        ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(
          (m) => MediaRecorder.isTypeSupported(m),
        ) || "";
      recDrawTo(cv, 0);
      const stream = cv.captureStream(60);
      REC.recorder = new MediaRecorder(
        stream,
        type
          ? {
              mimeType: type,
              videoBitsPerSecond: REC.res === 2160 ? 40e6 : 12e6,
            }
          : undefined,
      );
      REC.recorder.ondataavailable = (e) =>
        e.data && e.data.size && chunks.push(e.data);
      REC.recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        if (REC.url) URL.revokeObjectURL(REC.url);
        REC.url = URL.createObjectURL(blob);
        const out = document.getElementById("vlRecOut");
        if (out)
          out.innerHTML = `<a class="btn btn-sm" href="${REC.url}" download="habitus-${cur}.webm">Download the clip (${(blob.size / 1e6).toFixed(1)} MB)</a>`;
        toast("Clip ready to download");
      };
      REC.recorder.start(250);
    }
    REC.playing = true;
    if (badge) badge.hidden = false;
    const tick = (ts) => {
      if (!REC.playing) return;
      const dt = prev ? Math.min(0.05, (ts - prev) / 1000) : 0;
      prev = ts;
      t += dt;
      applyKeys(t, startVals, fired);
      recDrawTo(cv, dt);
      if (badge)
        badge.textContent = `${recording ? "● REC " : "▶ "}${t.toFixed(1)} / ${REC.dur} s`;
      if (t >= REC.dur) {
        recStop();
        restore(snap);
        recDrawStill();
        return;
      }
      REC.raf = requestAnimationFrame(tick);
    };
    REC.raf = requestAnimationFrame(tick);
  }
  function recStop() {
    REC.playing = false;
    if (REC.raf) cancelAnimationFrame(REC.raf);
    REC.raf = 0;
    if (REC.recorder && REC.recorder.state !== "inactive") REC.recorder.stop();
    REC.recorder = null;
    const b = document.getElementById("vlRecBadge");
    if (b) b.hidden = true;
  }

  /* ================= actions ================= */
  Object.assign(Actions, {
    "vl-act": (el, ds) => {
      inst().act(ds.v);
      refreshPanel(true);
    },
    "vl-rec": () => recOpen(),
    "vl-rec-close": () => recClose(),
    "vl-rec-set": (el, ds) => {
      REC[ds.k] = ds.k === "res" ? +ds.v : ds.v;
      segSelect(el);
      recDrawStill();
    },
    "vl-rec-play": () => recRun(false),
    "vl-rec-go": () => recRun(true),
    "vl-rec-png": () => {
      const cv = document.getElementById("vlRecCv");
      if (!cv) return;
      recDrawTo(cv, 0);
      const a = document.createElement("a");
      a.href = cv.toDataURL("image/png");
      a.download = `habitus-${cur}-frame.png`;
      a.click();
    },
    "vl-key-add": () => {
      const I = inst(),
        k = I.keyParams[0];
      REC.keys.push({
        t: Math.min(
          REC.dur,
          (REC.keys.length ? Math.max(...REC.keys.map((x) => x.t)) : 0) + 2,
        ),
        what: "p:" + k,
        v: I.params[k].get(I.s),
      });
      document.getElementById("vlKeys").innerHTML = recKeysHTML();
    },
    "vl-key-del": (el, ds) => {
      REC.keys.splice(+ds.i, 1);
      document.getElementById("vlKeys").innerHTML = recKeysHTML();
    },
    "vl-portfolio": () => {
      const cv = document.getElementById("vlCanvas");
      if (!cv || typeof pfAddLabStill !== "function") return;
      pfAddLabStill(`${inst().name} (Visual Lab)`, cv.toDataURL("image/png"));
      toast("Added to your portfolio figures");
    },
    "vl-studio": () => {
      if (typeof studioModal !== "function") return;
      studioModal(null, "idea");
      setTimeout(() => {
        const t = document.querySelector('#mForm [name="title"]');
        if (t && !t.value)
          t.value = `Explainer: ${inst().name}`;
        const n = document.querySelector('#mForm [name="notes"]');
        if (n && !n.value)
          n.value = `Uses Visual Lab: ${inst().name}. Record the clip with Record a clip.`;
      }, 30);
    },
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "vlRecDur") {
      REC.dur = Math.max(1, Math.min(120, Math.round(+t.value || 10)));
      return;
    }
    if (t.dataset && t.dataset.vlKey != null) {
      const k = REC.keys[+t.dataset.vlKey];
      if (!k) return;
      const f = t.dataset.f;
      if (f === "t") k.t = Math.max(0, Math.min(REC.dur, +t.value || 0));
      else if (f === "v") k.v = +t.value || 0;
      else {
        k.what = t.value;
        if (k.what.startsWith("p:"))
          k.v = inst().params[k.what.slice(2)].get(inst().s);
        document.getElementById("vlKeys").innerHTML = recKeysHTML();
      }
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && REC.open) {
      e.preventDefault();
      recClose();
    }
  });

  return {
    render,
    INSTR,
    ORDER,
    REC,
    applyKeys,
    recSize,
    snapshot,
    restore,
    setCur: (id) => (cur = id),
    cur: () => cur,
  };
})();
self.VLAB = VLAB;
