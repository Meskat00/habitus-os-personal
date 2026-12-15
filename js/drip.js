"use strict";
/* ================================================================
   v5.25 The water clock. A tap lets fall one drop every second, in time
   with your flip clock: the drop swells at the spout, lets go, falls
   under gravity (stretching as it speeds up) and lands on the very tick.
   The landing throws a crown of droplets and a rebound jet, rings spread
   across the surface, a wave runs to the walls and a few bubbles rise.
   The glass bucket is sized to the session (a longer session, a bigger
   bucket) and is full exactly when the time is up; in overtime it
   overflows, runs down the outside and pools on the floor. The water is
   a gradient of your accent colours and glows.
   dripMount(canvas, source) starts it; source() says where the session
   is; the returned stop() ends it.
================================================================ */
const DRIP_G = 2400; /* gravity, px/s² */
const DRIP_N = 56; /* columns in the surface wave */

function dripColors() {
  const cs = getComputedStyle(document.documentElement);
  const pick = (v, d) => (cs.getPropertyValue(v) || "").trim() || d;
  /* light themes get dark glass lines, dark themes light ones */
  const t = dripRGBA(pick("--text", "#e6e9f2"), 1).match(/\d+/g) || [
    230, 233, 242,
  ];
  const light = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2] < 128;
  return {
    a: pick("--accent", "#8b5cf6"),
    b: pick("--accent2", "#22d3ee"),
    light,
  };
}
/* any CSS colour to rgba() with an alpha */
function dripRGBA(c, a) {
  const cv =
    dripRGBA.cv ||
    (dripRGBA.cv = document.createElement("canvas").getContext("2d"));
  cv.fillStyle = "#000";
  cv.fillStyle = c;
  const s = cv.fillStyle;
  if (s[0] === "#") {
    const n = parseInt(s.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  return s.replace(
    /rgba?\(([^)]+)\)/,
    (m, p) => `rgba(${p.split(",").slice(0, 3).join(",")},${a})`,
  );
}

/* ---------- the sound of a drop ----------
   A falling drop is heard as two things: a tiny click as it breaks the surface, and the
   "plink" of the air bubble it traps, which rings at a pitch set by its size and rises as
   the bubble closes. Into an empty glass bucket it is a glassy tick on the bottom. As the
   bucket fills, the air above the water shortens and the drip sounds higher, the way a
   bottle does when you fill it. Nothing is a recording: it is all synthesised. */
let DRIP_AC = null,
  DRIP_NOISE = null,
  DRIP_OUT = null;
function dripAudio() {
  if (DRIP_AC) return DRIP_AC;
  try {
    DRIP_AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = DRIP_AC.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    DRIP_OUT = DRIP_AC.createGain();
    DRIP_OUT.gain.value = 0.9;
    DRIP_OUT.connect(comp).connect(DRIP_AC.destination);
    const n = Math.floor(DRIP_AC.sampleRate * 0.06);
    DRIP_NOISE = DRIP_AC.createBuffer(1, n, DRIP_AC.sampleRate);
    const d = DRIP_NOISE.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  } catch (e) {
    DRIP_AC = null;
  }
  return DRIP_AC;
}
/* browsers start sound only after a press: each press on the page lets the drips be heard */
function dripUnlock(create) {
  const ac = create ? dripAudio() : DRIP_AC;
  if (ac && ac.state !== "running") ac.resume().catch(() => {});
}
function dripSound(level, full) {
  const ac = dripAudio();
  if (!ac) return;
  if (ac.state !== "running") {
    ac.resume().catch(() => {});
    return;
  }
  try {
    const t = ac.currentTime + 0.004,
      vary = 0.92 + Math.random() * 0.16,
      lv = Math.min(1, Math.max(0, level || 0));
    /* the click of the surface breaking */
    const src = ac.createBufferSource();
    src.buffer = DRIP_NOISE;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = (lv < 0.04 ? 5200 : 3000) * vary;
    bp.Q.value = 1.4;
    const cg = ac.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(lv < 0.04 ? 0.35 : 0.16, t + 0.0015);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    src.connect(bp).connect(cg).connect(DRIP_OUT);
    src.start(t);
    src.stop(t + 0.06);
    if (lv < 0.04) {
      /* the very first drops hit the glass bottom: a short glassy ring */
      [2630, 4190].forEach((f, k) => {
        const o = ac.createOscillator(),
          g = ac.createGain();
        o.frequency.value = f * vary;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(k ? 0.04 : 0.07, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g).connect(DRIP_OUT);
        o.start(t);
        o.stop(t + 0.24);
      });
      return;
    }
    /* the bubble: a rising "plink", higher as the bucket fills, a touch softer when it is full */
    const f0 = (520 + 620 * lv) * vary,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f0, t + 0.004);
    o.frequency.exponentialRampToValueAtTime(f0 * 2.1, t + 0.07);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(full ? 0.2 : 0.3, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g).connect(DRIP_OUT);
    o.start(t);
    o.stop(t + 0.15);
  } catch (e) {
    hwarn("drip.sound", e);
  }
}
function dripEllipse(c, x, y, rx, ry, rot, a0, a1, ccw) {
  c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, a0, a1, ccw);
}
function dripMount(canvas, source) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {} };
  let W = 0,
    H = 0,
    Z = 1 /* a short canvas draws the whole scene smaller rather than squeezing the bucket away */,
    dpr = 1,
    raf = 0,
    last = 0,
    alive = true;
  let col = dripColors(),
    frames = 0;
  const ink = (a) =>
    col.light
      ? `rgba(30,40,64,${Math.min(1, a * 1.25)})`
      : `rgba(255,255,255,${a})`;
  const S0 = {
    level: 0 /* shown water level, 0..1 */,
    u: new Float32Array(DRIP_N) /* surface wave height */,
    v: new Float32Array(DRIP_N),
    drop: null /* the falling drop */,
    releasedFor: 0 /* the tick whose drop has let go */,
    parts: [] /* splash droplets */,
    rings: [] /* ripples on the surface */,
    bubbles: [],
    spill: [] /* overflow running down the outside */,
    puddle: 0 /* puddle radius on the floor */,
    puddleRings: [],
    audio: null,
  };

  /* ---------- geometry ---------- */
  function geo(st) {
    const tapY = Math.max(26, H * 0.11);
    const floorY = H - 8;
    const room = floorY - (tapY + 64);
    const mins = Math.max(1, (st.total || 1500) / 60);
    const s =
      0.6 +
      0.4 *
        Math.min(
          1,
          Math.max(0, (mins - 15) / 105),
        ); /* 15 min → small, 2 h → full size */
    const maxTop = Math.min(W * 0.84, room * 1.08);
    const topW = maxTop * s,
      botW = topW * 0.72,
      bh = room * 0.9 * s;
    const cx = W * 0.5,
      bottomY = floorY - 7,
      topY = bottomY - bh,
      e = 0.17;
    return {
      tapY,
      floorY,
      cx,
      topW,
      botW,
      bh,
      topY,
      bottomY,
      e,
      sx: cx,
      sy: tapY + 44,
    };
  }
  const halfAt = (g, y) => {
    const t = Math.min(1, Math.max(0, (g.bottomY - y) / g.bh));
    return g.botW / 2 + (g.topW / 2 - g.botW / 2) * t;
  };
  const waterY = (g) => g.bottomY - 5 - S0.level * (g.bh - 9);

  /* ---------- sound: each drop that lands is heard (see dripSound) ---------- */
  function plink() {
    dripSound(S0.level, S0.level >= 0.995);
  }

  /* ---------- physics ---------- */
  function impact(g, x, speed, st) {
    const wy = waterY(g),
      full = S0.level >= 0.995;
    const k = Math.min(1.4, speed / 900);
    /* the wave: push the columns under the drop */
    const hw = halfAt(g, wy) - 3,
      i0 = Math.round(((x - (g.cx - hw)) / (2 * hw)) * (DRIP_N - 1));
    for (let d = -2; d <= 2; d++) {
      const i = i0 + d;
      if (i >= 0 && i < DRIP_N) S0.v[i] += (60 + 40 * k) * (d === 0 ? 1 : 0.45);
    }
    S0.rings.push({ x, r: 2, a: 0.9 }, { x, r: 0, a: 0.6, delay: 0.12 });
    if (st.still) return;
    /* the crown */
    const n = 6 + Math.floor(Math.random() * 4);
    for (let j = 0; j < n; j++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = (110 + Math.random() * 130) * (0.7 + 0.4 * k);
      S0.parts.push({
        x,
        y: wy - 1,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp * 0.9,
        r: 0.9 + Math.random() * 1.5,
        born: performance.now(),
      });
    }
    /* the rebound jet a moment later */
    setTimeout(() => {
      if (alive)
        S0.parts.push({
          x,
          y: waterY(g) - 2,
          vx: (Math.random() - 0.5) * 12,
          vy: -(150 + 70 * k),
          r: 2 + Math.random(),
          jet: true,
          born: performance.now(),
        });
    }, 70);
    const nb = 1 + Math.floor(Math.random() * 3);
    for (let j = 0; j < nb; j++)
      S0.bubbles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: wy + 8 + Math.random() * 16,
        r: 0.8 + Math.random() * 1.6,
        ph: Math.random() * 6,
      });
    /* full: the bucket overflows over the front rim */
    if (full) {
      const side = Math.random() < 0.5 ? -1 : 1;
      for (let j = 0; j < 3; j++)
        S0.spill.push({
          side: j === 2 ? -side : side,
          t: 0,
          s: -j * 6,
          vs: 14 + Math.random() * 24,
          free: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r: 1.8 + Math.random() * 0.9,
        });
      S0.sheen = 1;
    }
  }
  function stepWave(dt) {
    const u = S0.u,
      v = S0.v,
      k = 140,
      damp = 3.2,
      spread = 900;
    for (let s = 0; s < 2; s++) {
      const h = dt / 2;
      for (let i = 0; i < DRIP_N; i++) {
        const l = i > 0 ? u[i - 1] : u[i],
          r = i < DRIP_N - 1 ? u[i + 1] : u[i];
        v[i] +=
          (-k * u[i] - damp * v[i] + spread * (l + r - 2 * u[i]) * 0.05) * h;
      }
      for (let i = 0; i < DRIP_N; i++)
        u[i] = Math.max(-9, Math.min(9, u[i] + v[i] * h));
    }
  }
  function update(dt, now, st, g) {
    /* the level follows the drops that have landed */
    const target = Math.min(1, Math.max(0, st.landed / Math.max(1, st.total)));
    S0.level += (target - S0.level) * Math.min(1, dt * 7);
    const wy = waterY(g);
    /* the next drop: swell, let go so it lands on the tick */
    const dripping =
      (st.status === "running" || st.status === "overtime") && st.tickAt;
    if (dripping && !S0.drop) {
      const d = Math.max(10, wy - g.sy),
        tFall = Math.sqrt((2 * d) / DRIP_G) * 1000;
      const releaseAt = st.tickAt - tFall;
      if (
        now >= releaseAt &&
        S0.releasedFor !== st.tickAt &&
        st.tickAt - now < 1000
      ) {
        S0.releasedFor = st.tickAt;
        S0.drop = { x: g.sx, y: g.sy + 4, vy: 0, r: 3.8 };
      }
      S0.swell = Math.min(
        1,
        Math.max(0, 1 - (releaseAt - now) / Math.max(200, 1000 - tFall)),
      );
    } else if (!dripping) S0.swell = Math.max(0.35, (S0.swell || 0.35) - dt);
    if (S0.drop) {
      const dr = S0.drop;
      dr.vy += DRIP_G * dt;
      dr.y += dr.vy * dt;
      if (dr.y + dr.r >= wy) {
        impact(g, dr.x, dr.vy, st);
        if (st.sound) plink();
        S0.drop = null;
      }
    }
    stepWave(dt);
    /* splash droplets fall back into the water */
    S0.parts = S0.parts.filter((p) => {
      p.vy += DRIP_G * 0.55 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const hw = halfAt(g, wy) - 4;
      if (p.x < g.cx - hw || p.x > g.cx + hw) p.vx *= -0.4;
      if (p.vy > 0 && p.y >= wy) {
        if (p.jet || p.r > 1.6) S0.rings.push({ x: p.x, r: 0, a: 0.4 });
        return false;
      }
      return performance.now() - p.born < 2500;
    });
    S0.rings = S0.rings.filter((r) => {
      if (r.delay > 0) {
        r.delay -= dt;
        return true;
      }
      r.r += 70 * dt;
      r.a -= 0.75 * dt;
      return r.a > 0;
    });
    S0.bubbles = S0.bubbles.filter((b) => {
      b.y -= (22 + b.r * 10) * dt;
      b.ph += dt * 6;
      b.x += Math.sin(b.ph) * 6 * dt;
      return b.y > wy + 2;
    });
    /* overflow: slide down the outside wall, then fall to the floor */
    S0.spill = S0.spill.filter((p) => {
      if (!p.free) {
        p.vs += DRIP_G * 0.35 * dt;
        p.s += p.vs * dt;
        const t = Math.min(1, p.s / g.bh);
        const y = g.topY + t * g.bh,
          hx = halfAt(g, y) + 1.5;
        p.x = g.cx + p.side * hx;
        p.y = y + g.topW * g.e * 0.5 * (1 - t) * 0.4;
        if (t >= 1) {
          p.free = true;
          p.vx = p.side * 18;
          p.vy = p.vs * 0.4;
        }
        return true;
      }
      p.vy += DRIP_G * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y >= g.floorY - 2) {
        S0.puddle = Math.min(g.topW * 0.9, S0.puddle + 0.6);
        S0.puddleRings.push({ x: p.x, r: 0, a: 0.5 });
        return false;
      }
      return true;
    });
    S0.sheen = Math.max(0, (S0.sheen || 0) - dt * 0.6);
    S0.puddleRings = S0.puddleRings.filter(
      (r) => ((r.r += 40 * dt), (r.a -= 0.9 * dt), r.a > 0),
    );
    if (st.status !== "overtime") S0.puddle = Math.max(0, S0.puddle - dt * 4);
  }

  /* ---------- drawing ---------- */
  function faucet(g) {
    const y = g.tapY,
      x0 = g.sx;
    const metal = ctx.createLinearGradient(0, y - 9, 0, y + 9);
    metal.addColorStop(0, "#e9eef7");
    metal.addColorStop(0.45, "#9aa5b8");
    metal.addColorStop(1, "#4b5465");
    ctx.save();
    ctx.lineCap = "round";
    /* wall plate */
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.roundRect(W - 14, y - 15, 14, 30, 4);
    ctx.fill();
    /* pipe and spout */
    ctx.strokeStyle = metal;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(W - 8, y);
    ctx.lineTo(x0 + 20, y);
    ctx.quadraticCurveTo(x0, y, x0, y + 20);
    ctx.lineTo(x0, g.sy - 6);
    ctx.stroke();
    /* the nozzle */
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(x0, g.sy - 9);
    ctx.lineTo(x0, g.sy - 2);
    ctx.stroke();
    /* a shine along the pipe */
    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W - 14, y - 3);
    ctx.lineTo(x0 + 20, y - 3);
    ctx.quadraticCurveTo(x0 - 3, y - 3, x0 - 3, y + 18);
    ctx.stroke();
    /* the handle */
    const hx = Math.min(W - 34, x0 + Math.max(36, (W - x0) * 0.45));
    ctx.strokeStyle = metal;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx, y - 4);
    ctx.lineTo(hx, y - 16);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 11, y - 17);
    ctx.lineTo(hx + 11, y - 17);
    ctx.stroke();
    ctx.restore();
  }
  function dropPath(x, y, r, stretch) {
    /* a teardrop, pointed upward, stretched by speed */
    const h = r * (1.7 + stretch);
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.bezierCurveTo(x + r * 0.35, y - h * 0.55, x + r, y - r * 0.4, x + r, y);
    ctx.arc(x, y, r, 0, Math.PI);
    ctx.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.35, y - h * 0.55, x, y - h);
    ctx.closePath();
  }
  function fillDrop(x, y, r, stretch) {
    const gr = ctx.createRadialGradient(
      x - r * 0.3,
      y - r * 0.4,
      r * 0.1,
      x,
      y,
      r * 1.6,
    );
    gr.addColorStop(0, "rgba(255,255,255,.95)");
    gr.addColorStop(0.35, dripRGBA(col.b, 0.95));
    gr.addColorStop(1, dripRGBA(col.a, 0.9));
    ctx.save();
    ctx.shadowColor = dripRGBA(col.b, 0.9);
    ctx.shadowBlur = 12;
    ctx.fillStyle = gr;
    dropPath(x, y, r, stretch);
    ctx.fill();
    ctx.restore();
  }
  function bucketInner(g) {
    const ins = 3,
      tl = g.cx - g.topW / 2 + ins,
      tr = g.cx + g.topW / 2 - ins,
      bl = g.cx - g.botW / 2 + ins,
      br = g.cx + g.botW / 2 - ins;
    ctx.beginPath();
    ctx.moveTo(tl, g.topY);
    ctx.lineTo(bl, g.bottomY);
    dripEllipse(
      ctx,
      g.cx,
      g.bottomY,
      (br - bl) / 2,
      ((br - bl) / 2) * g.e,
      0,
      Math.PI,
      0,
      true,
    );
    ctx.lineTo(tr, g.topY);
    dripEllipse(
      ctx,
      g.cx,
      g.topY,
      (tr - tl) / 2,
      ((tr - tl) / 2) * g.e,
      0,
      0,
      Math.PI,
      true,
    );
    ctx.closePath();
  }
  function draw(now, st, g) {
    ctx.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const wy = waterY(g),
      hw = halfAt(g, wy) - 3,
      ry = hw * g.e;
    /* the floor: a soft shadow, and the puddle in overtime */
    const sh = ctx.createRadialGradient(
      g.cx,
      g.floorY,
      2,
      g.cx,
      g.floorY,
      g.topW * 0.75,
    );
    sh.addColorStop(0, "rgba(0,0,0,.45)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    dripEllipse(
      ctx,
      g.cx,
      g.floorY - 2,
      g.topW * 0.75,
      g.topW * 0.12,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (S0.puddle > 1) {
      ctx.save();
      ctx.shadowColor = dripRGBA(col.b, 0.8);
      ctx.shadowBlur = 16;
      const pg = ctx.createRadialGradient(
        g.cx,
        g.floorY - 3,
        1,
        g.cx,
        g.floorY - 3,
        g.botW / 2 + S0.puddle,
      );
      pg.addColorStop(0, dripRGBA(col.b, 0.55));
      pg.addColorStop(1, dripRGBA(col.a, 0.15));
      ctx.fillStyle = pg;
      ctx.beginPath();
      dripEllipse(
        ctx,
        g.cx,
        g.floorY - 3,
        g.botW / 2 + S0.puddle,
        (g.botW / 2 + S0.puddle) * 0.13,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
      for (const r of S0.puddleRings) {
        ctx.strokeStyle = `rgba(255,255,255,${r.a * 0.5})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        dripEllipse(ctx, r.x, g.floorY - 3, r.r, r.r * 0.18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    /* the glow the water throws around itself */
    if (S0.level > 0.01) {
      const cy = (wy + g.bottomY) / 2,
        sq = 0.6,
        R = Math.max(
          10,
          Math.min(g.topW * 0.95, (H - cy) / sq - 2, cy / sq - 2, W / 2 - 2),
        );
      ctx.save();
      ctx.translate(g.cx, cy);
      ctx.scale(1, sq);
      const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, R);
      gl.addColorStop(0, dripRGBA(col.b, 0.16 + 0.2 * S0.level));
      gl.addColorStop(1, dripRGBA(col.b, 0));
      ctx.fillStyle = gl;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    /* the handle, resting behind */
    ctx.save();
    ctx.strokeStyle = col.light
      ? "rgba(60,70,90,.45)"
      : "rgba(200,210,225,.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.cx - g.topW / 2 + 2, g.topY + 6);
    ctx.quadraticCurveTo(
      g.cx,
      g.topY - g.topW * 0.2,
      g.cx + g.topW / 2 - 2,
      g.topY + 6,
    );
    ctx.stroke();
    ctx.restore();
    /* the back of the glass */
    bucketInner(g);
    ctx.fillStyle = ink(0.035);
    ctx.fill();
    ctx.strokeStyle = ink(0.12);
    ctx.lineWidth = 1;
    ctx.beginPath();
    dripEllipse(
      ctx,
      g.cx,
      g.topY,
      g.topW / 2,
      (g.topW / 2) * g.e,
      0,
      Math.PI,
      0,
    );
    ctx.stroke();
    /* the water */
    if (S0.level > 0.002) {
      ctx.save();
      bucketInner(g);
      ctx.clip();
      const body = ctx.createLinearGradient(0, wy - ry, 0, g.bottomY + 4);
      body.addColorStop(0, dripRGBA(col.b, 0.82));
      body.addColorStop(1, dripRGBA(col.a, 0.92));
      ctx.fillStyle = body;
      ctx.beginPath();
      /* front edge of the surface, moved by the wave */
      for (let i = 0; i < DRIP_N; i++) {
        const t = i / (DRIP_N - 1),
          x = g.cx - hw + t * 2 * hw,
          ang = Math.PI * (1 - t);
        const y = wy + Math.sin(ang) * ry + S0.u[i];
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineTo(g.cx + g.botW / 2, g.bottomY + 40);
      ctx.lineTo(g.cx - g.botW / 2, g.bottomY + 40);
      ctx.closePath();
      ctx.fill();
      /* light that wanders through the water */
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = `rgba(255,255,255,${0.05 + k * 0.015})`;
        ctx.beginPath();
        for (let x = g.cx - hw; x <= g.cx + hw; x += 6) {
          const y =
            wy +
            ry +
            10 +
            k * 14 +
            Math.sin(x * 0.06 + now * 0.0012 * (k + 1)) * 3 +
            Math.sin(x * 0.021 - now * 0.0007) * 4;
          if (y > g.bottomY) continue;
          if (x === g.cx - hw) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      /* bubbles */
      for (const b of S0.bubbles) {
        ctx.strokeStyle = "rgba(255,255,255,.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
      /* the top of the water: a glowing ellipse with rings */
      const top = ctx.createLinearGradient(g.cx - hw, wy, g.cx + hw, wy);
      top.addColorStop(0, dripRGBA(col.b, 0.55));
      top.addColorStop(0.5, "rgba(255,255,255,.42)");
      top.addColorStop(1, dripRGBA(col.b, 0.5));
      ctx.fillStyle = top;
      ctx.beginPath();
      for (let i = 0; i < DRIP_N; i++) {
        const t = i / (DRIP_N - 1),
          x = g.cx - hw + t * 2 * hw;
        const y = wy - Math.sin(Math.PI * t) * ry;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      for (let i = DRIP_N - 1; i >= 0; i--) {
        const t = i / (DRIP_N - 1),
          x = g.cx - hw + t * 2 * hw;
        ctx.lineTo(x, wy + Math.sin(Math.PI * t) * ry + S0.u[i]);
      }
      ctx.closePath();
      ctx.fill();
      for (const r of S0.rings) {
        if (r.delay > 0 || r.r > hw) continue;
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, r.a) * 0.7})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        dripEllipse(ctx, r.x, wy, r.r, r.r * g.e, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    /* the front of the glass */
    const glass = ctx.createLinearGradient(
      g.cx - g.topW / 2,
      0,
      g.cx + g.topW / 2,
      0,
    );
    glass.addColorStop(0, ink(0.1));
    glass.addColorStop(0.16, ink(0.22));
    glass.addColorStop(0.24, ink(0.05));
    glass.addColorStop(0.8, ink(0.02));
    glass.addColorStop(1, ink(0.12));
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(g.cx - g.topW / 2, g.topY);
    ctx.lineTo(g.cx - g.botW / 2, g.bottomY);
    dripEllipse(
      ctx,
      g.cx,
      g.bottomY,
      g.botW / 2,
      (g.botW / 2) * g.e,
      0,
      Math.PI,
      0,
      true,
    );
    ctx.lineTo(g.cx + g.topW / 2, g.topY);
    dripEllipse(
      ctx,
      g.cx,
      g.topY,
      g.topW / 2,
      (g.topW / 2) * g.e,
      0,
      0,
      Math.PI,
      false,
    );
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink(0.32);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(g.cx - g.topW / 2, g.topY);
    ctx.lineTo(g.cx - g.botW / 2, g.bottomY);
    ctx.moveTo(g.cx + g.topW / 2, g.topY);
    ctx.lineTo(g.cx + g.botW / 2, g.bottomY);
    ctx.stroke();
    ctx.beginPath();
    dripEllipse(
      ctx,
      g.cx,
      g.bottomY,
      g.botW / 2,
      (g.botW / 2) * g.e,
      0,
      0,
      Math.PI,
    );
    ctx.stroke();
    /* the rim, with a highlight */
    ctx.strokeStyle = ink(0.5);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    dripEllipse(
      ctx,
      g.cx,
      g.topY,
      g.topW / 2,
      (g.topW / 2) * g.e,
      0,
      0,
      Math.PI,
    );
    ctx.stroke();
    ctx.strokeStyle = ink(0.85);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    dripEllipse(
      ctx,
      g.cx,
      g.topY,
      g.topW / 2,
      (g.topW / 2) * g.e,
      0,
      Math.PI * 0.62,
      Math.PI * 0.86,
    );
    ctx.stroke();
    /* water lipping over the rim while it overflows */
    if (S0.sheen > 0.01) {
      ctx.save();
      ctx.shadowColor = dripRGBA(col.b, 0.9);
      ctx.shadowBlur = 10;
      ctx.strokeStyle = dripRGBA(col.b, 0.75 * S0.sheen);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      dripEllipse(
        ctx,
        g.cx,
        g.topY,
        g.topW / 2,
        (g.topW / 2) * g.e,
        0,
        0,
        Math.PI,
      );
      ctx.stroke();
      ctx.restore();
    }
    /* the overflow running down the outside */
    for (const p of S0.spill) fillDrop(p.x, p.y, p.r, p.free ? 0.4 : 0.1);
    faucet(g);
    /* the drop: swelling at the spout, or falling */
    if (S0.drop) {
      const d = S0.drop;
      fillDrop(d.x, d.y, d.r, Math.min(1.1, d.vy / 900));
    }
    const sw = S0.swell || 0.35;
    if (!S0.drop || S0.drop.y > g.sy + 18)
      fillDrop(g.sx, g.sy + 1 + sw * 3, 1.4 + sw * 2.4, 0);
    /* splash droplets */
    for (const p of S0.parts) {
      ctx.fillStyle = dripRGBA(col.b, 0.9);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------- the loop ---------- */
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(60, r.width),
      ch = Math.max(80, r.height);
    Z = Math.min(1, ch / 250);
    W = cw / Z;
    H = ch / Z;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
  }
  const ro =
    typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(canvas);
  resize();
  /* start where the session already is, without a burst of old drops */
  {
    const st = source();
    S0.level = Math.min(
      1,
      Math.max(0, (st.landed || 0) / Math.max(1, st.total || 1)),
    );
    S0.releasedFor = st.tickAt || 0;
    if (st.status === "overtime")
      S0.puddle = Math.min(60, (st.overSec || 0) * 0.6);
  }
  function frame(t) {
    if (!alive) return;
    if (!canvas.isConnected) return stop();
    const now = Date.now();
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    const st = source();
    if (!st) return stop();
    if (++frames % 90 === 0) col = dripColors();
    const g = geo(st);
    if (st.still) {
      S0.level = Math.min(1, st.landed / Math.max(1, st.total));
      S0.drop = null;
      S0.swell = 0.6;
    } else update(dt, now, st, g);
    draw(t, st, g);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  const onTheme = () => (col = dripColors());
  window.addEventListener("habitus-theme", onTheme);
  function stop() {
    alive = false;
    cancelAnimationFrame(raf);
    if (ro) ro.disconnect();
    window.removeEventListener("habitus-theme", onTheme);
    try {
      if (S0.audio) S0.audio.close();
    } catch (e) {
      hwarn("drip.close", e);
    }
  }
  return { stop, state: S0 };
}
