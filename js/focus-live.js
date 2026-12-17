"use strict";
/* ================================================================
   v5.31 The Focus screen stays put (see the design spec, Part C).
   - A redraw the session did not ask for (a sync arriving, a change
     elsewhere) updates the screen in place. The full-screen element, the
     clock frame and the water clock are never rebuilt, so full screen
     holds and the clock doesn't flicker.
   - A saved session keeps when each pause was, so Plan vs Actual can
     show the pauses as gaps.
================================================================ */
{
  const base = focusActiveHTML;
  focusActiveHTML = function () {
    const f = FOCUS,
      live = document.getElementById("fx");
    const same =
      f &&
      live &&
      live.dataset.sid === String(f.id) &&
      live.classList.contains("has-water") === (S.focusDrip !== false) &&
      !window.__fxHard;
    window.__fxHard = false;
    if (!same) {
      const r = base.apply(this, arguments);
      const el = document.getElementById("fx");
      if (el && FOCUS) el.dataset.sid = String(FOCUS.id);
      return r;
    }
    /* build the new screen off to the side, then swap in only what changed */
    let html = null;
    const realSet = setHTML,
      realMount = fxWaterMount;
    setHTML = (sel, h) => {
      if (sel === "#view") html = h;
      else realSet(sel, h);
    };
    fxWaterMount = () => {};
    try {
      base.apply(this, arguments);
    } finally {
      setHTML = realSet;
      fxWaterMount = realMount;
    }
    if (!html) return;
    const tpl = document.createElement("div");
    tpl.innerHTML = html;
    const nx = tpl.querySelector("#fx");
    if (!nx) return;
    const act = document.activeElement;
    const swap = (sel) => {
      const a = live.querySelector(sel),
        b = nx.querySelector(sel);
      if (!a || !b || a.outerHTML === b.outerHTML) return;
      /* never under someone's fingers: an open menu, or text being typed */
      if (a.querySelector("details[open]")) return;
      if (
        act &&
        a.contains(act) &&
        act !== document.body &&
        "value" in act &&
        act.value
      )
        return;
      a.replaceWith(b);
    };
    [
      ".fx-top",
      ".fx-task",
      ".fx-stage > .fx-intent, .fx-stage > .fx-intent-add",
      "#fxSteps",
      ".fx-bar",
    ].forEach(swap);
    live.dataset.state = nx.dataset.state;
    if (typeof fxTick === "function") fxTick();
  };
}

/* ---------- each pause, kept with the session ---------- */
function fxPauseList(f, now) {
  /* as [start, end] pairs, for reading; stored as {s, e} */
  const list = (f && Array.isArray(f.pauses) ? f.pauses : [])
    .map(pausePair)
    .filter(Boolean);
  if (f && f.paused) list.push([f.pauseMark || f.pauseStart || now, now]);
  return list;
}
{
  const base = buildSessionRecord;
  buildSessionRecord = function (f) {
    const r = base.apply(this, arguments);
    if (r && f) {
      const now = Date.now(),
        from = (+f.startedAt || 0) - 1000;
      const p = fxPauseList(f, now)
        .filter((x) => x && +x[0] >= from && +x[1] - +x[0] >= 30000)
        .slice(-100)
        .map((x) => ({ s: +x[0], e: +x[1] }));
      if (p.length) r.pauses = p;
    }
    return r;
  };
}
