"use strict";
/* ================================================================
   v5.29 Sub-items: a checklist inside a planned block.
   - Write them in the block form (Enter adds the next, a pasted list
     becomes one item per line), in the block's panel, or while you work.
   - Tick them in Focus, in full screen too: 1 to 9 tick the next ones.
   - A block linked to a task shares the task's steps, so what you tick
     in one session is ticked in the next.
   - The block on the timeline shows how many are done.
================================================================ */
const SI_MAX = 30;
let SI_JUST = ""; /* the item that was just ticked, so it lands with a glow */
let SI_FOLD_OPEN = false; /* whether Focus shows its finished sub-items */
let SI_GAP = null; /* where a tick left a gap among the open items: {ctx, at} */
document.addEventListener(
  "toggle",
  (e) => {
    if (e.target.classList && e.target.classList.contains("si-done"))
      SI_FOLD_OPEN = e.target.open;
  },
  true,
);
const siReduced = () =>
  document.documentElement.dataset.motionEffective === "reduced";
const siTask = (b) => (b && b.taskId ? byId(S.tasks, b.taskId) : null);
function siList(b) {
  const t = siTask(b);
  if (t) return Array.isArray(t.steps) ? t.steps : [];
  return b && Array.isArray(b.items) ? b.items : [];
}
function siEnsure(b) {
  const t = siTask(b);
  if (t) return (t.steps = Array.isArray(t.steps) ? t.steps : []);
  return (b.items = Array.isArray(b.items) ? b.items : []);
}
const siReal = (l) => (l || []).filter((x) => x && String(x.t || "").trim());
const siDoneN = (l) => siReal(l).filter((x) => x.done).length;
function siClean(l) {
  return siReal(l)
    .slice(0, SI_MAX)
    .map((x) => ({ t: String(x.t).trim().slice(0, 160), done: !!x.done }));
}
/* where the session's checklist lives: its block, its task, or the session itself */
function siFxSrc() {
  const f = FOCUS;
  if (!f) return null;
  const lk = f.link || {};
  const b = lk.blockId ? byId(S.timelineBlocks, lk.blockId) : null;
  if (b)
    return {
      kind: siTask(b) ? "task" : "block",
      get: () => siList(b),
      ensure: () => siEnsure(b),
    };
  const t = lk.taskId ? byId(S.tasks, lk.taskId) : null;
  if (t)
    return {
      kind: "task",
      get: () => (Array.isArray(t.steps) ? t.steps : []),
      ensure: () => (t.steps = Array.isArray(t.steps) ? t.steps : []),
    };
  return {
    kind: "session",
    get: () => f.steps || [],
    ensure: () => (f.steps = f.steps || []),
  };
}
function siSrc(ctx) {
  if (ctx === "fx") return siFxSrc();
  const b = byId(S.timelineBlocks, String(ctx).slice(3));
  return b
    ? {
        kind: siTask(b) ? "task" : "block",
        b,
        get: () => siList(b),
        ensure: () => siEnsure(b),
      }
    : null;
}
/* the session keeps a copy of a linked checklist, which goes back to the task at the end: keep it current */
function siMirror() {
  const s = siFxSrc();
  if (!s || s.kind === "session") return;
  FOCUS.steps = siClean(s.get());
  if (typeof persistFocusSoon === "function") persistFocusSoon();
}
function siChange(ctx, label, fn) {
  const s = siSrc(ctx);
  if (!s) return;
  if (s.kind === "session") {
    fn(s.ensure());
    if (typeof persistFocusSoon === "function") persistFocusSoon();
  } else {
    commit(label, () => fn(s.ensure()));
    siMirror();
  }
  siRefresh(ctx);
}
function siRefresh() {
  const box = $("#fxSteps");
  if (box && FOCUS) box.innerHTML = fxSteps();
  if (route === "planner" && typeof plRefresh === "function") plRefresh();
}

/* ---------- a soft tick, and a chord when the last one goes ---------- */
function siSound(all) {
  if (S.focusDripAudio === false || typeof dripAudio !== "function") return;
  const ac = dripAudio();
  if (!ac || ac.state !== "running") return;
  try {
    const t = ac.currentTime + 0.005;
    const notes = all ? [880, 1108.7, 1318.5] : [1046.5];
    notes.forEach((f, k) => {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        at = t + k * 0.07;
      o.type = "sine";
      o.frequency.setValueAtTime(f * 0.86, at);
      o.frequency.exponentialRampToValueAtTime(f, at + 0.03);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(all ? 0.12 : 0.16, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + (all ? 0.5 : 0.16));
      o.connect(g).connect(DRIP_OUT || ac.destination);
      o.start(at);
      o.stop(at + 0.55);
    });
  } catch (e) {
    /* sound is a nicety */
  }
}

/* ---------- the list ---------- */
function siRing(d, n) {
  const p = n ? (d / n) * 100 : 0;
  return `<svg class="si-ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" class="si-ring-bg"/><circle cx="12" cy="12" r="9.5" class="si-ring-fg" pathLength="100" stroke-dasharray="${p.toFixed(1)} 100"/></svg>`;
}
const SI_CHECK = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.2 10.4l3.1 3.1 6.6-6.8"/></svg>`;
function siItemsHTML(list, ctx, o = {}) {
  const items = (list || [])
    .map((s, i) => [s, i])
    .filter(([s]) => s && String(s.t || "").trim());
  const open = items.filter(([s]) => !s.done),
    done = items.filter(([s]) => s.done);
  const gap = SI_GAP && SI_GAP.ctx === ctx ? SI_GAP.at : -1;
  const li = ([s, i], k) =>
    `<li class="si-it${s.done ? " is-done" : ""}${SI_JUST === ctx + ":" + i ? " just" : ""}${!s.done && gap >= 0 && k >= gap ? " si-up" : ""}${!s.done && gap >= 0 && gap <= 2 && k === 2 ? " si-fill" : ""}" data-i="${i}">
      <button type="button" class="si-box" data-action="si-tick" data-ctx="${ctx}" data-i="${i}" aria-pressed="${!!s.done}" aria-label="${s.done ? "Mark not done" : "Mark done"}: ${esc(s.t)}">${SI_CHECK}</button>
      <span class="si-t"${o.fx ? ` title="${esc(s.t)}"` : ""}><span class="si-tx">${esc(s.t)}</span></span>${o.keys && !s.done && k < 9 ? `<kbd class="si-k" aria-hidden="true">${k + 1}</kbd>` : ""}${o.del ? `<button type="button" class="icon-btn si-x" data-action="si-del" data-ctx="${ctx}" data-i="${i}" aria-label="Remove: ${esc(s.t)}" title="Remove">${UI_I.x}</button>` : ""}</li>`;
  /* full screen shows three open items; the rest scroll, and a line says how many */
  const more = o.fx && open.length > 3 ? open.length - 3 : 0;
  const moreHTML = more
    ? `<p class="si-more" aria-hidden="true">${more} more <span class="si-more-a">↓</span></p>`
    : "";
  if (o.fold && open.length && done.length)
    /* in Focus the finished ones fold away, so what is left stays in view */
    return `<ol class="si-list fx-steps${more ? " has-more" : ""}">${open.map(li).join("")}</ol>${moreHTML}
      <details class="si-done"${SI_FOLD_OPEN ? " open" : ""}><summary>${UI_I.check} ${done.length} done</summary><ol class="si-list">${done.map((x) => li(x, 99)).join("")}</ol></details>`;
  if (o.fold && open.length)
    return `<ol class="si-list fx-steps${more ? " has-more" : ""}">${open.map(li).join("")}</ol>${moreHTML}`;
  return `<ol class="si-list fx-steps">${open.map(li).join("")}${done.map((x) => li(x, 99)).join("")}</ol>`;
}
function siAddHTML(ctx, empty) {
  return `<form class="si-add${empty ? " is-empty" : ""}" data-si-add="${ctx}"><span class="si-plus" aria-hidden="true">${UI_I.plus}</span><input class="si-in" name="si" maxlength="160" autocomplete="off" placeholder="${empty ? "Add sub-items: what are the steps?" : "Add a sub-item"}" aria-label="Add a sub-item"/></form>`;
}
function siCardHTML(ctx, list, kind, o = {}) {
  const n = siReal(list).length,
    d = siDoneN(list);
  if (!n && o.fx)
    return `<div class="si si-fx is-empty">${siAddHTML(ctx, true)}</div>`;
  return `<section class="si ${o.fx ? "si-fx" : "si-pl"}${n && d === n ? " is-all" : ""}" aria-label="Sub-items">
    <header class="si-h">${siRing(d, n)}<b>Sub-items</b><span class="si-n mono">${n ? `${d} of ${n}` : "none yet"}</span>${kind === "task" ? `<span class="si-src" title="Ticks here tick the task too">shared with the task</span>` : ""}</header>
    ${n ? siItemsHTML(list, ctx, o) : ""}
    ${o.fx && n && d === n ? `<p class="si-all">${UI_I.check} All done. <button type="button" class="btn btn-xs btn-primary" data-action="fx-done">Finish the session <kbd>D</kbd></button></p>` : ""}
    ${siAddHTML(ctx, !n)}
  </section>`;
}

/* ---------- Focus ---------- */
fxSteps = function () {
  const s = siFxSrc();
  if (!s) return "";
  return siCardHTML("fx", s.get(), s.kind, {
    fx: true,
    keys: true,
    fold: true,
  });
};
Actions["fx-step"] = (el, ds) => siTick("fx", +ds.i, true);
{
  const base = startFocusSession;
  startFocusSession = function () {
    const r = base.apply(this, arguments);
    if (FOCUS) siMirror();
    return r;
  };
}
document.addEventListener("keydown", (e) => {
  if (route !== "focus" || !FOCUS || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!/^[1-9]$/.test(e.key) || !document.getElementById("fx")) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))
    return;
  const s = siFxSrc();
  const open = (s ? s.get() : [])
    .map((x, i) => [x, i])
    .filter(([x]) => x && String(x.t || "").trim() && !x.done);
  const it = open[+e.key - 1];
  if (!it) return;
  e.preventDefault();
  siTick("fx", it[1], true);
});

/* ---------- ticking, adding, removing ---------- */
function siTick(ctx, i, toDone) {
  const s = siSrc(ctx);
  if (!s) return;
  const item = s.get()[i];
  if (!item) return;
  const on = toDone == null ? !item.done : !!toDone;
  if (on === !!item.done) return;
  if (on) {
    const openIdx = s
      .get()
      .map((x, k) => [x, k])
      .filter(([x]) => x && String(x.t || "").trim() && !x.done)
      .findIndex(([, k]) => k === i);
    SI_GAP = { ctx, at: openIdx };
  } else SI_GAP = null;
  /* the tick is kept at once; only the redraw waits for the animation */
  item.done = on;
  if (s.kind !== "session") siMirror();
  else if (typeof persistFocusSoon === "function") persistFocusSoon();
  if (on) siSound(siReal(s.get()).every((x) => x.done));
  const save = () => {
    SI_JUST = on ? ctx + ":" + i : "";
    siChange(ctx, on ? "subitem-done" : "subitem-undo", (l) => {
      if (l[i]) l[i].done = on;
    });
    setTimeout(() => {
      SI_JUST = "";
      SI_GAP = null;
    }, 900);
  };
  /* ticked: the box fills and the line strikes through before the item moves down */
  const btn =
    !siReduced() &&
    on &&
    document.querySelector(`.si-box[data-ctx="${ctx}"][data-i="${i}"]`);
  if (btn) {
    btn.closest(".si-it").classList.add("is-ticking");
    btn.setAttribute("aria-pressed", "true");
    setTimeout(save, 430);
  } else save();
}
function siAdd(ctx, text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((x) => x.replace(/^\s*(?:[-*•–]|\d+[.)]|\[[ xX]?\])\s*/, "").trim())
    .filter(Boolean);
  if (!lines.length) return;
  siChange(ctx, "subitem-add", (l) => {
    for (const t of lines)
      if (siReal(l).length < SI_MAX)
        l.push({ t: t.slice(0, 160), done: false });
  });
}
Object.assign(Actions, {
  "si-tick": (el, ds) => siTick(ds.ctx, +ds.i),
  "si-del": (el, ds) => {
    const s = siSrc(ds.ctx);
    const item = s && s.get()[+ds.i];
    if (!item) return;
    const copy = { ...item },
      at = +ds.i;
    siChange(ds.ctx, "subitem-del", (l) => l.splice(at, 1));
    if (s.kind !== "session") {
      Undo.push("sub-item", () => {
        s.ensure().splice(at, 0, copy);
        siMirror();
        siRefresh(ds.ctx);
      });
      toastUndo("Sub-item removed");
    }
  },
});
document.addEventListener(
  "submit",
  (e) => {
    const f = e.target.closest && e.target.closest("form[data-si-add]");
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    const ctx = f.dataset.siAdd,
      inp = f.querySelector(".si-in");
    const v = inp ? inp.value : "";
    if (!String(v).trim()) return;
    siAdd(ctx, v);
    requestAnimationFrame(() => {
      const n = document.querySelector(`form[data-si-add="${ctx}"] .si-in`);
      if (n) n.focus();
    });
  },
  true,
);
/* a list pasted into the add box becomes one item per line */
document.addEventListener("paste", (e) => {
  const inp = e.target;
  if (!inp || !inp.classList || !inp.classList.contains("si-in")) return;
  const txt = (e.clipboardData || window.clipboardData).getData("text");
  if (!/\n/.test(txt)) return;
  e.preventDefault();
  const f = inp.closest("form[data-si-add]");
  if (f) siAdd(f.dataset.siAdd, (inp.value ? inp.value + "\n" : "") + txt);
});

/* ---------- the Planner: on the block, and in its panel ---------- */
{
  const base = blockHTML;
  blockHTML = function (b) {
    let h = base.apply(this, arguments);
    const l = siReal(siList(b));
    if (!l.length) return h;
    const d = siDoneN(l),
      all = d === l.length;
    const chip = `<span class="tl-si${all ? " is-all" : ""}" title="${d} of ${l.length} sub-items done" aria-label="${d} of ${l.length} sub-items done">${SI_CHECK}${d}/${l.length}</span>`;
    if (/<div class="tm mono">/.test(h))
      h = h.replace(/(<div class="tm mono">[\s\S]*?)(<\/div>)/, `$1${chip}$2`);
    else
      h = h.replace(
        '<button class="icon-btn good tl-done"',
        chip + '<button class="icon-btn good tl-done"',
      );
    const at = h.lastIndexOf("</div>");
    return (
      h.slice(0, at) +
      `<i class="tl-si-bar${all ? " is-all" : ""}" aria-hidden="true" style="--p:${(d / l.length).toFixed(3)}"></i>` +
      h.slice(at)
    );
  };
}
{
  const base = plBlockInspHTML;
  plBlockInspHTML = function (b) {
    const h = base.apply(this, arguments);
    if (b.logged) return h;
    const card = siCardHTML(
      "pl:" + b.id,
      siList(b),
      siTask(b) ? "task" : "block",
      { del: true },
    );
    for (const mark of ['<div class="pl-blk-go">', '<p class="sub pl-keys">'])
      if (h.includes(mark)) return h.replace(mark, card + mark);
    return h + card;
  };
}

/* ---------- the block form ---------- */
function siEdRow(s) {
  return `<li class="si-ed-row${s.done ? " is-done" : ""}"><button type="button" class="si-box sm" data-action="si-ed-tick" aria-pressed="${!!s.done}" aria-label="Done">${SI_CHECK}</button><input class="input si-ed-t" maxlength="160" value="${esc(s.t)}" aria-label="Sub-item"/><button type="button" class="icon-btn si-x" data-action="si-ed-x" aria-label="Remove" title="Remove">${UI_I.x}</button></li>`;
}
function siEdSync() {
  const ed = document.getElementById("siEd");
  if (!ed) return;
  const items = [...ed.querySelectorAll(".si-ed-row")].map((r) => ({
    t: r.querySelector(".si-ed-t").value,
    done: r.querySelector(".si-box").getAttribute("aria-pressed") === "true",
  }));
  ed.querySelector('input[name="items"]').value = JSON.stringify(
    siClean(items),
  );
}
function siEdAdd(text, after) {
  const ed = document.getElementById("siEd");
  if (!ed) return null;
  const ol = ed.querySelector(".si-ed-list");
  let last = null;
  for (const t of String(text).split(/\r?\n/)) {
    const v = t.replace(/^\s*(?:[-*•–]|\d+[.)]|\[[ xX]?\])\s*/, "").trim();
    if (!v || ol.children.length >= SI_MAX) continue;
    const tmp = document.createElement("ol");
    tmp.innerHTML = siEdRow({ t: v, done: false });
    const row = tmp.firstElementChild;
    if (after && after.parentNode === ol) after.after(row);
    else ol.appendChild(row);
    after = row;
    last = row;
  }
  siEdSync();
  return last;
}
function siFormMount(b) {
  const bf = document.getElementById("bf");
  if (!bf || bf.querySelector("#siEd") || (b && b.logged)) return;
  const at = bf.querySelector('[name="intention"]');
  const host = at ? at.closest("label") : null;
  if (!host) return;
  const list = b ? siClean(siList(b)) : [];
  const t = b ? siTask(b) : null;
  host.insertAdjacentHTML(
    "afterend",
    `<div class="si-ed" id="siEd"><span class="bf-label">Sub-items <span class="bf-opt">steps you can tick in Focus</span></span>
      <ol class="si-ed-list">${list.map(siEdRow).join("")}</ol>
      <div class="si-ed-new"><span class="si-plus" aria-hidden="true">${UI_I.plus}</span><input class="input si-ed-in" maxlength="160" autocomplete="off" placeholder="Add a sub-item, then Enter" aria-label="Add a sub-item"/></div>
      ${t ? `<p class="bf-hint si-ed-hint">Shared with the task “${esc(t.title)}”: ticks in one session carry to the next.</p>` : ""}
      <input type="hidden" name="items" value='${esc(JSON.stringify(list))}'/></div>`,
  );
  const ed = document.getElementById("siEd");
  ed.addEventListener("input", siEdSync);
  ed.addEventListener("keydown", (e) => {
    const inp = e.target;
    if (e.key === "Enter" && !e.isComposing) {
      if (inp.classList.contains("si-ed-in")) {
        e.preventDefault();
        e.stopPropagation();
        if (inp.value.trim()) {
          siEdAdd(inp.value);
          inp.value = "";
        }
      } else if (inp.classList.contains("si-ed-t")) {
        e.preventDefault();
        e.stopPropagation();
        const row = siEdAdd(" ", inp.closest(".si-ed-row"));
        if (!row) {
          const tmp = document.createElement("ol");
          tmp.innerHTML = siEdRow({ t: "", done: false });
          inp.closest(".si-ed-row").after(tmp.firstElementChild);
        }
        const nx = inp.closest(".si-ed-row").nextElementSibling;
        if (nx) nx.querySelector(".si-ed-t").focus();
      }
    } else if (
      e.key === "Backspace" &&
      inp.classList.contains("si-ed-t") &&
      !inp.value
    ) {
      e.preventDefault();
      const row = inp.closest(".si-ed-row"),
        prev = row.previousElementSibling;
      row.remove();
      siEdSync();
      (prev
        ? prev.querySelector(".si-ed-t")
        : ed.querySelector(".si-ed-in")
      ).focus();
    }
  });
  ed.addEventListener("paste", (e) => {
    const inp = e.target;
    const txt = (e.clipboardData || window.clipboardData).getData("text");
    if (!/\n/.test(txt) || !inp.classList.contains("si-ed-in")) return;
    e.preventDefault();
    siEdAdd(txt);
  });
}
Object.assign(Actions, {
  "si-ed-tick": (el) => {
    const on = el.getAttribute("aria-pressed") !== "true";
    el.setAttribute("aria-pressed", String(on));
    el.closest(".si-ed-row").classList.toggle("is-done", on);
    siEdSync();
  },
  "si-ed-x": (el) => {
    el.closest(".si-ed-row").remove();
    siEdSync();
  },
});
{
  const base = blockModal;
  blockModal = function (b) {
    const r = base.apply(this, arguments);
    siFormMount(b || null);
    return r;
  };
}
{
  const base = bfSubmit;
  bfSubmit = function (v, b) {
    const before = new Set(S.timelineBlocks.map((x) => x.id)),
      was = b ? b.taskId || null : null;
    const r = base.apply(this, arguments);
    if (r === false || v.items == null) return r;
    let items;
    try {
      items = siClean(JSON.parse(v.items));
    } catch (e) {
      return r;
    }
    const targets = b
      ? [b]
      : S.timelineBlocks.filter((x) => !before.has(x.id) && !x.logged);
    if (!targets.length) return r;
    commit("subitems", () => {
      for (const blk of targets) {
        const t = siTask(blk);
        if (t) {
          const keep = Array.isArray(t.steps) ? siClean(t.steps) : [];
          /* a task newly linked keeps its own steps; the form adds to them */
          t.steps =
            b && t.id === was
              ? items.map((x) => ({ ...x }))
              : keep
                  .concat(
                    items
                      .filter((x) => !keep.some((k) => k.t === x.t))
                      .map((x) => ({ ...x })),
                  )
                  .slice(0, SI_MAX);
        } else if (items.length) blk.items = items.map((x) => ({ ...x }));
        else delete blk.items;
      }
    });
    siMirror();
    if (route === "planner" && typeof plRefresh === "function") plRefresh();
    return r;
  };
}
