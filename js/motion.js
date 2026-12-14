"use strict";
/* ================================================================
   Motion (v5.15): the moments from the motion catalogue that were still
   to build. Every one answers an action or shows something live, uses
   only transform and opacity, finishes within 320 ms, and switches off
   with reduced motion (Settings or the system).
   - a segmented control's pill glides to the new choice
   - a new task row grows in; a deleted one collapses first
   - planner blocks slide from their old time to the new one (replan, move)
   - chart lines draw once per session
   - one ring of light when today's one thing is done (once a day)
   - phone dialogs are sheets you can drag down to close
================================================================ */
const motionOK = () => document.documentElement.dataset.motionEffective !== "reduced";
const MOTION_DUR = { instant: 80, fast: 140, normal: 220, slow: 320 };
const cssEsc = (v) => (window.CSS && CSS.escape ? CSS.escape(String(v)) : String(v).replace(/["\\]/g, "\\$&"));

/* ---------- segmented control: the pill glides ---------- */
let segFrom = null;
document.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest && e.target.closest(".seg button");
    if (!b || !motionOK()) return;
    const g = b.closest(".seg");
    if (!g || g.classList.contains("fc-modes")) return;
    const cur = g.querySelector("button.sel");
    if (!cur || cur === b) return;
    const gr = g.getBoundingClientRect(),
      r = cur.getBoundingClientRect();
    segFrom = { key: g.getAttribute("aria-label") || "", idx: [...b.parentElement.children].indexOf(b), x: r.left - gr.left, y: r.top - gr.top, w: r.width, h: r.height, at: Date.now() };
    requestAnimationFrame(() => requestAnimationFrame(segGlide));
  },
  true,
);
function segGlide() {
  const f = segFrom;
  segFrom = null;
  if (!f || Date.now() - f.at > 600) return;
  const groups = [...document.querySelectorAll(".seg")].filter((g) => (g.getAttribute("aria-label") || "") === f.key);
  const g = groups.find((x) => x.querySelector("button.sel"));
  if (!g) return;
  const sel = g.querySelector("button.sel"),
    gr = g.getBoundingClientRect(),
    r = sel.getBoundingClientRect();
  const to = { x: r.left - gr.left, y: r.top - gr.top, w: r.width, h: r.height };
  if (Math.abs(to.x - f.x) < 1 && Math.abs(to.y - f.y) < 1) return;
  if (Math.abs(to.y - f.y) > 2) return; /* wrapped onto another line: just switch */
  const ind = document.createElement("span");
  ind.className = "seg-ind";
  ind.setAttribute("aria-hidden", "true");
  Object.assign(ind.style, { left: "0px", top: f.y + "px", width: to.w + "px", height: to.h + "px", transform: `translateX(${f.x}px) scaleX(${f.w / to.w})` });
  g.classList.add("seg-anim");
  g.prepend(ind);
  void ind.offsetWidth;
  ind.style.transition = `transform ${MOTION_DUR.normal}ms var(--ease-enter)`;
  ind.style.transform = `translateX(${to.x}px) scaleX(1)`;
  const done = () => {
    ind.remove();
    g.classList.remove("seg-anim");
  };
  ind.addEventListener("transitionend", done, { once: true });
  setTimeout(done, MOTION_DUR.normal + 120);
}

/* ---------- tasks: new rows grow in, deleted rows collapse ---------- */
let motionTaskIds = null;
function motionSeenTasks() {
  motionTaskIds = new Set((S.tasks || []).map((t) => t.id));
}
function motionNewRows() {
  if (!motionTaskIds) return motionSeenTasks();
  const fresh = (S.tasks || []).filter((t) => !motionTaskIds.has(t.id)).map((t) => t.id);
  motionSeenTasks();
  if (!fresh.length || !motionOK()) return;
  for (const id of fresh.slice(0, 3))
    for (const b of document.querySelectorAll(`#view [data-action="toggle-task"][data-id="${cssEsc(id)}"]`)) {
      const row = b.closest(".row-item");
      if (row) {
        row.classList.remove("row-in");
        void row.offsetWidth;
        row.classList.add("row-in");
      }
    }
}
(function () {
  const base = Regions.tasks;
  Regions.tasks = function () {
    base.apply(Regions, arguments);
    motionNewRows();
  };
  const del = Actions["del-task"];
  Actions["del-task"] = (el, ds, e) => {
    const rows = [...document.querySelectorAll(`#view [data-action="toggle-task"][data-id="${cssEsc(ds.id || "")}"]`)].map((b) => b.closest(".row-item")).filter(Boolean);
    if (!rows.length || !motionOK()) return del(el, ds, e);
    if (typeof Menu !== "undefined" && Menu.close) Menu.close();
    rows.forEach((r) => r.classList.add("row-out"));
    setTimeout(() => del(el, ds, e), 180);
  };
})();

/* ---------- planner: blocks slide from their old time to the new one ---------- */
function tlSnap() {
  const tl = document.getElementById("tl");
  if (!tl || route !== "planner") return null;
  const top = tl.getBoundingClientRect().top,
    out = {};
  for (const b of tl.querySelectorAll(".tl-block[data-bl]")) out[b.dataset.bl] = b.getBoundingClientRect().top - top;
  return { date: planDate(), h: HOUR_H, pos: out };
}
function tlPlay(before) {
  if (!before || !motionOK() || Date.now() - (window.__tlDrop || 0) < 200) return;
  const tl = document.getElementById("tl");
  if (!tl || planDate() !== before.date || HOUR_H !== before.h) return;
  const top = tl.getBoundingClientRect().top;
  let n = 0;
  for (const b of tl.querySelectorAll(".tl-block[data-bl]")) {
    const was = before.pos[b.dataset.bl];
    if (was == null) continue;
    const dy = was - (b.getBoundingClientRect().top - top);
    if (Math.abs(dy) < 2) continue;
    if (++n > 12) break;
    b.style.animation = "none";
    b.style.transition = "none";
    b.style.transform = `translateY(${dy}px)`;
    void b.offsetWidth;
    b.style.transition = `transform ${MOTION_DUR.slow}ms var(--ease-enter)`;
    b.style.transform = "";
    setTimeout(() => {
      b.style.transition = "";
    }, MOTION_DUR.slow + 40);
  }
}
(function () {
  const base = Regions.plannerBlocks;
  Regions.plannerBlocks = function () {
    const s = tlSnap();
    base.apply(Regions, arguments);
    tlPlay(s);
  };
})();

/* ---------- chart lines draw once per session ---------- */
const drawnLines = new Set();
function motionDrawLines() {
  for (const p of document.querySelectorAll("#view [data-draw]")) {
    const key = p.dataset.draw;
    if (drawnLines.has(key)) continue;
    drawnLines.add(key);
    if (!motionOK()) continue;
    p.classList.remove("line-draw");
    void p.getBoundingClientRect();
    p.classList.add("line-draw");
  }
}

/* ---------- one ring of light when today's one thing is done ---------- */
function motionRing() {
  if (typeof oneThing !== "function" || route !== "today") return;
  const o = oneThing(dayKey());
  if (!o || !o.done) return;
  let seen = "";
  try {
    seen = localStorage.getItem("habitus-ring") || "";
  } catch (e) {
    void e;
  }
  if (seen === dayKey()) return;
  try {
    localStorage.setItem("habitus-ring", dayKey());
  } catch (e) {
    void e;
  }
  if (!motionOK()) return;
  const h = document.querySelector("#view .one-thing");
  if (h) {
    h.classList.remove("ring");
    void h.offsetWidth;
    h.classList.add("ring");
  }
}
(function () {
  for (const name of ["toggle-task", "one-done"]) {
    const base = Actions[name];
    if (!base) continue;
    Actions[name] = (el, ds, e) => {
      base(el, ds, e);
      setTimeout(motionRing, 450);
    };
  }
})();

/* ---------- phone dialogs are sheets: drag the top down to close ---------- */
function sheetDrag() {
  const m = document.querySelector("#modalRoot .modal");
  if (!m || !window.matchMedia("(max-width: 760px)").matches) return;
  const head = m.querySelector(".modal-head");
  if (!head) return;
  let y0 = null,
    dy = 0;
  head.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button,input,select,textarea,a")) return;
    y0 = e.clientY;
    dy = 0;
    m.style.transition = "none";
    head.setPointerCapture && head.setPointerCapture(e.pointerId);
  });
  head.addEventListener("pointermove", (e) => {
    if (y0 == null) return;
    dy = Math.max(0, e.clientY - y0);
    m.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (y0 == null) return;
    y0 = null;
    m.style.transition = "";
    if (dy > 90) {
      m.style.transform = "";
      Modal.close();
    } else m.style.transform = "";
  };
  head.addEventListener("pointerup", end);
  head.addEventListener("pointercancel", end);
}
(function () {
  const open = Modal.open;
  Modal.open = function () {
    const r = open.apply(Modal, arguments);
    sheetDrag();
    return r;
  };
})();

/* ---------- after every full render ---------- */
(function () {
  const base = render;
  render = function () {
    const s = tlSnap();
    const r = base.apply(this, arguments);
    motionSeenTasks();
    tlPlay(s);
    motionDrawLines();
    return r;
  };
})();
