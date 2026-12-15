"use strict";
/* ================================================================
   v5.27 The Planner's blocks, in motion.
   - The block running now fills with your accent as its time passes,
     with a glowing level line, like the water clock.
   - A dragged block lifts and shows where it will land; dropped, it
     settles with a small bounce. Resizing shows the length as you pull.
   - A new block draws itself in from the top.
   - Blocks slide in when a day opens, not on every change.
   - The now line glows; each new minute a light runs along it, and the
     last stretch of time above it carries a soft haze.
================================================================ */
const PM_FRESH = new Map(); /* new block id → when it was made */
let PM_DAY = ""; /* the day the timeline last showed */
const pmReduced = () =>
  document.documentElement.dataset.motionEffective === "reduced";
const pmNowMin = () => {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60;
};

/* ---------- blocks: fill, settle, draw-in, quiet re-renders ---------- */
{
  const base = blockHTML;
  blockHTML = function (b, i, date, acts) {
    let h = base.apply(this, arguments);
    const cls = [];
    if (!pmReduced()) {
      const fresh = PM_FRESH.get(b.id);
      if (fresh && Date.now() - fresh < 2000) {
        cls.push("is-new");
        PM_FRESH.delete(b.id);
      } else if (
        window.__tlSettle &&
        window.__tlSettle.id === b.id &&
        Date.now() - window.__tlSettle.t < 600
      )
        cls.push("is-settle");
      else if (PM_DAY === date) cls.push("tl-quiet");
    } else cls.push("tl-quiet");
    if (cls.length)
      h = h.replace('class="tl-block ', `class="tl-block ${cls.join(" ")} `);
    if (/ st-now[ "]/.test(h.slice(0, 200)) && !b.done) {
      const p = Math.max(
        0,
        Math.min(1, (pmNowMin() - b.start) / Math.max(1, b.dur)),
      );
      const at = h.lastIndexOf("</div>");
      h =
        h.slice(0, at) +
        `<i class="tl-fill" aria-hidden="true" data-s="${b.start}" data-d="${b.dur}" style="--p:${p.toFixed(4)}"></i>` +
        h.slice(at);
    }
    return h;
  };
}
{
  const base = actualItemHTML;
  actualItemHTML = function (x, i) {
    const h = base.apply(this, arguments);
    return PM_DAY === planDate() || pmReduced()
      ? h.replace('class="tl-actual ', 'class="tl-actual tl-quiet ')
      : h;
  };
}
{
  const base = tlInnerHTML;
  tlInnerHTML = function (date) {
    const h = base.apply(this, arguments);
    /* every block of this render has been drawn; later renders of the same day stay still */
    queueMicrotask(() => (PM_DAY = date));
    return h;
  };
}
{
  const base = plNewBlock;
  plNewBlock = function () {
    const b = base.apply(this, arguments);
    if (b && b.id) PM_FRESH.set(b.id, Date.now());
    return b;
  };
}

/* ---------- a bubble that says where a dragged block lands, or how long it is ---------- */
function plBubble(el, text) {
  if (!el) return;
  let bub = el.querySelector(".tl-bubble");
  if (!text) {
    if (bub) bub.remove();
    return;
  }
  if (!bub) {
    bub = document.createElement("span");
    bub.className = "tl-bubble mono";
    bub.setAttribute("aria-hidden", "true");
    el.appendChild(bub);
  }
  bub.textContent = text;
}

/* ---------- the running block's level, and the now line's minute ---------- */
let PM_MIN = -1;
function pmTick() {
  if (route !== "planner") return;
  const now = pmNowMin();
  for (const f of document.querySelectorAll(".tl-fill[data-s]")) {
    const p = Math.max(
      0,
      Math.min(1, (now - +f.dataset.s) / Math.max(1, +f.dataset.d)),
    );
    f.style.setProperty("--p", p.toFixed(4));
  }
  const line = document.querySelector(".tl-now");
  if (!line) return;
  const m = Math.floor(now);
  if (m !== PM_MIN) {
    if (PM_MIN >= 0 && !pmReduced()) {
      line.classList.remove("is-tick");
      void line.offsetWidth;
      line.classList.add("is-tick");
    }
    PM_MIN = m;
  }
}
setInterval(pmTick, 1000);
