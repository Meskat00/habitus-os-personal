"use strict";
/* ================================================================
   v5.28 The Planner's views, joined up.
   - Moving between Day, Week, Month and Agenda zooms in or out, the
     previous and next arrows slide, and a day picked in Week or Month
     grows into its Day view (View Transitions, where the browser has it).
   - Week and Month carry each past day's plan fidelity as a small ring,
     with the week's or month's total at the top.
   - Replay: a past day plays back. A playhead runs down the timeline,
     what really happened grows in at its times, and the ribbons follow.
================================================================ */
const plvReduced = () =>
  document.documentElement.dataset.motionEffective === "reduced";
const PLV_DEPTH = { month: 0, week: 1, agenda: 1.5, day: 2 };

/* ---------- view transitions ----------
   The date and view change at once; only the redraw is animated, so a
   click is never "lost" while the picture moves. Automated browsers skip
   the animation (pointer events pause during a transition) unless a test asks. */
function plvTransition(dir, run, from) {
  if (
    typeof document.startViewTransition !== "function" ||
    plvReduced() ||
    (navigator.webdriver && !window.__plvForceVT)
  ) {
    run();
    return;
  }
  const root = document.documentElement;
  root.classList.add("pl-vt", "pl-vt-" + dir);
  if (from) from.style.viewTransitionName = "pl-day";
  let vt;
  try {
    vt = document.startViewTransition(() => {
      if (from) from.style.viewTransitionName = "";
      run();
      if (from) {
        const card = document.querySelector(".pl-tl-card");
        if (card) card.style.viewTransitionName = "pl-day";
      }
    });
  } catch (e) {
    root.classList.remove("pl-vt", "pl-vt-" + dir);
    run();
    return;
  }
  vt.finished.finally(() => {
    root.classList.remove("pl-vt", "pl-vt-" + dir);
    const card = document.querySelector(".pl-tl-card");
    if (card) card.style.viewTransitionName = "";
  });
}
{
  const mode = Actions["pl-mode"];
  Actions["pl-mode"] = (el, ds) => {
    if (ds.v === plannerMode || route !== "planner") return mode(el, ds);
    const dir =
      (PLV_DEPTH[ds.v] ?? 2) > (PLV_DEPTH[plannerMode] ?? 2) ? "in" : "out";
    plannerMode = ds.v;
    PL_SEL = null;
    plvTransition(dir, () => viewPlanner());
  };
  const go = Actions["week-goto"];
  Actions["week-goto"] = (el, ds) => {
    if (route !== "planner") return go(el, ds);
    setPlanDate(ds.v);
    plannerMode = "day";
    PL_SEL = null;
    plvTransition(
      "in",
      () => viewPlanner(),
      el && el.closest && el.closest(".mo-d, .wk-head"),
    );
  };
}
{
  const step = plStep;
  plStep = function (n) {
    if (route !== "planner") return step(n);
    const d = parseD(planDate());
    const next =
      plannerMode === "week"
        ? addDays(d, 7 * n)
        : plannerMode === "month"
          ? new Date(d.getFullYear(), d.getMonth() + n, 1)
          : addDays(d, n);
    setPlanDate(dayKey(next));
    PL_SEL = null;
    plvTransition(n > 0 ? "next" : "prev", () => render());
  };
}

/* ---------- plan fidelity on Week and Month ---------- */
const PLV_FID = { key: "", map: new Map() };
function plvFid(d) {
  /* recomputed once per render of the page, then read per day */
  const key =
    S.timelineBlocks.length +
    ":" +
    S.focusSessions.length +
    ":" +
    (window.__plvGen || 0);
  if (PLV_FID.key !== key) {
    PLV_FID.key = key;
    PLV_FID.map.clear();
  }
  if (!PLV_FID.map.has(d)) {
    const v = pvaRingVals(d);
    PLV_FID.map.set(
      d,
      v.P.planned
        ? { kept: v.kept, on: v.P.onPlan, planned: v.P.planned }
        : null,
    );
  }
  return PLV_FID.map.get(d);
}
const plvTone = (k) => (k >= 80 ? "hi" : k >= 50 ? "mid" : "lo");
const plvRing = (f, cls) =>
  `<span class="plv-fid ${cls} t-${plvTone(f.kept)}" style="--k:${f.kept}" title="${f.kept}% of the plan kept" aria-label="${f.kept}% of the plan kept"><b class="mono">${f.kept}</b></span>`;
function plvSumHTML(days, label) {
  const t = dayKey();
  let on = 0,
    planned = 0,
    best = null,
    n = 0;
  for (const d of days) {
    if (d > t) continue;
    const f = plvFid(d);
    if (!f) continue;
    n++;
    on += Math.min(f.on, f.planned);
    planned += f.planned;
    if (d < t && (!best || f.kept > best.kept)) best = { d, kept: f.kept };
  }
  if (!n) return "";
  const k = Math.round((on / Math.max(1, planned)) * 100);
  return `<div class="plv-sum"><span class="plv-fid lg t-${plvTone(k)}" style="--k:${k}" aria-hidden="true"><b class="mono">${k}</b></span>
    <span class="plv-sum-t"><b>${k}% of the plan kept</b> ${label}<small>${pvaDur(on)} done on plan of ${pvaDur(planned)}${best ? ` · best day ${esc(fmtD(best.d))}, ${best.kept}%` : ""}</small></span></div>`;
}
{
  const base = plannerWeekHTML;
  plannerWeekHTML = function (anchor) {
    window.__plvGen = (window.__plvGen || 0) + 1;
    let h = base.apply(this, arguments);
    const t = dayKey(),
      days = [];
    h = h.replace(
      /(data-action="week-goto" data-v="(\d{4}-\d\d-\d\d)"[^>]*>\s*<span class="wk-dn">[\s\S]*?<\/span>)/g,
      (m, all, d) => {
        days.push(d);
        const f = d <= t ? plvFid(d) : null;
        return f ? all.replace(/<\/span>$/, plvRing(f, "sm") + "</span>") : all;
      },
    );
    const sum = plvSumHTML(
      days,
      days.some((d) => d >= t) ? "this week so far" : "this week",
    );
    return sum
      ? h.replace('<div class="wk-scroll">', sum + '<div class="wk-scroll">')
      : h;
  };
}
{
  const base = plannerMonthHTML;
  plannerMonthHTML = function (anchor) {
    window.__plvGen = (window.__plvGen || 0) + 1;
    let h = base.apply(this, arguments);
    const t = dayKey(),
      m = parseD(anchor).getMonth(),
      days = [];
    h = h.replace(
      /(<button type="button" class="mo-d([^"]*)" data-action="week-goto" data-v="(\d{4}-\d\d-\d\d)"[^>]*>)/g,
      (x, open, cls, d) => {
        if (!/\bout\b/.test(cls)) days.push(d);
        const f = d <= t && !/\bout\b/.test(cls) ? plvFid(d) : null;
        return f ? open + plvRing(f, "xs") : open;
      },
    );
    const sum = plvSumHTML(
      days,
      parseD(anchor).getMonth() === new Date().getMonth() &&
        days.some((d) => d >= t)
        ? "this month so far"
        : "this month",
    );
    void m;
    return sum
      ? h.replace('<div class="mo-dn"', sum + '<div class="mo-dn"')
      : h;
  };
}

/* ---------- replay a day ---------- */
let PLV_RP = null;
{
  /* each actual piece and ribbon knows its times, for the replay */
  const base = actualItemHTML;
  actualItemHTML = function (x, i) {
    return base
      .apply(this, arguments)
      .replace(
        ' class="tl-actual',
        ` data-s="${x.start}" data-e="${x.end}" class="tl-actual`,
      );
  };
}
function plvCanReplay(date) {
  return date <= dayKey() && pvaActuals(date).some((x) => x.kind !== "live");
}
{
  const base = viewPlanner;
  viewPlanner = function () {
    plvStop(true);
    base.apply(this, arguments);
    const date = planDate();
    const tools = document.querySelector(".tl-card-tools");
    if (plannerMode === "day" && tools && !plvReduced() && plvCanReplay(date))
      tools.insertAdjacentHTML(
        "afterbegin",
        `<button type="button" class="btn btn-sm plv-rp-b" data-action="plv-replay" title="Play the day back">${UI_I.play} Replay</button>`,
      );
  };
  VIEWS.planner = () => viewPlanner();
}
function plvStop(quiet) {
  if (!PLV_RP) return;
  cancelAnimationFrame(PLV_RP.raf);
  const tl = PLV_RP.tl;
  tl.classList.remove("is-replay");
  for (const el of tl.querySelectorAll(".tl-actual, .rib-g, .tl-block"))
    (el.style.removeProperty("--rp"), el.classList.remove("rp-on"));
  const ph = tl.querySelector(".tl-play");
  if (ph) ph.remove();
  const b = document.querySelector(".plv-rp-b");
  if (b && !quiet) b.innerHTML = `${UI_I.play} Replay`;
  PLV_RP = null;
}
function plvReplay() {
  const tl = document.getElementById("tl");
  if (!tl) return;
  if (PLV_RP) return plvStop();
  const pieces = [...tl.querySelectorAll(".tl-actual[data-s]")].map((el) => ({
    el,
    s: +el.dataset.s,
    e: +el.dataset.e,
  }));
  if (!pieces.length) return;
  const ribs = [...tl.querySelectorAll(".rib-g[data-s]")].map((el) => ({
    el,
    s: +el.dataset.s,
    e: +el.dataset.e,
  }));
  const plans = [...tl.querySelectorAll(".tl-block[data-bl]")].map((el) => {
    const b = byId(S.timelineBlocks, el.dataset.bl);
    return { el, s: b ? b.start : 0 };
  });
  const starts = pieces.map((p) => p.s).concat(plans.map((p) => p.s)),
    ends = pieces.map((p) => p.e);
  const t0 = Math.max(0, Math.min(...starts) - 20),
    t1 = Math.min(1440, Math.max(...ends) + 10);
  const D = Math.max(4500, Math.min(9000, ((t1 - t0) / 60) * 650));
  tl.classList.add("is-replay");
  const ph = document.createElement("div");
  ph.className = "tl-play";
  ph.setAttribute("aria-hidden", "true");
  ph.innerHTML = `<span class="tl-play-t mono"></span>`;
  tl.appendChild(ph);
  const lbl = ph.firstChild;
  const btn = document.querySelector(".plv-rp-b");
  if (btn) btn.innerHTML = `${UI_I.x} Stop`;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const start = performance.now();
  PLV_RP = { tl, raf: 0 };
  const frame = (now) => {
    if (!PLV_RP) return;
    const k = clamp01((now - start) / D),
      e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2,
      m = t0 + (t1 - t0) * (0.06 * k + 0.94 * e);
    const y = (m / 60) * HOUR_H;
    ph.style.top = y + "px";
    lbl.textContent = minFmt(Math.round(m));
    for (const p of pieces)
      p.el.style.setProperty(
        "--rp",
        clamp01((m - p.s) / Math.max(1, p.e - p.s)).toFixed(3),
      );
    for (const r of ribs)
      r.el.style.setProperty("--rp", clamp01((m - r.s) / 15).toFixed(3));
    for (const p of plans) p.el.classList.toggle("rp-on", m >= p.s);
    const want = y - tl.clientHeight * 0.42;
    tl.scrollTop += (want - tl.scrollTop) * 0.12;
    if (k < 1) PLV_RP.raf = requestAnimationFrame(frame);
    else PLV_RP.raf = setTimeout(() => plvStop(), 900);
  };
  PLV_RP.raf = requestAnimationFrame(frame);
}
Object.assign(Actions, {
  "plv-replay": () => plvReplay(),
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && PLV_RP) plvStop();
});
