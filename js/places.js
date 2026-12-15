"use strict";
/* ================================================================
   Places (v5.13): today's one thing, the Inbox, quick add from anywhere,
   the live Focus button, and the phone shell (tab bar, More sheet and
   a row of the current place's pages). The six places live in
   js/views.js (NAV); this file only reads them.
================================================================ */

/* ---------- today's one thing ----------
   One per day, stored in S.highlights[date] as {title, taskId, done, planned}.
   Older data used a task's mustWin flag; that still counts for today when
   nothing is named, unless the task is another day's one thing. */
function oneThingOtherDays(date) {
  const out = new Set(),
    H = S.highlights || {};
  for (const k of Object.keys(H))
    if (k !== date && H[k] && H[k].taskId) out.add(H[k].taskId);
  return out;
}
function oneThing(date) {
  date = date || dayKey();
  const hl = S.highlights && S.highlights[date];
  if (hl) {
    const t = hl.taskId ? byId(S.tasks, hl.taskId) : null;
    if (t)
      return {
        title: t.title,
        taskId: t.id,
        done: !!t.done,
        due: t.due || "",
        date,
      };
    const title = String(hl.title || "").trim();
    if (title) return { title, taskId: null, done: !!hl.done, due: "", date };
  }
  if (date !== dayKey()) return null;
  const other = oneThingOtherDays(date);
  const t = S.tasks.find(
    (x) =>
      !x.done && x.mustWin && !other.has(x.id) && (!x.due || x.due <= date),
  );
  return t
    ? {
        title: t.title,
        taskId: t.id,
        done: false,
        due: t.due || "",
        date,
        legacy: true,
      }
    : null;
}
function isOneThingTask(t, date) {
  const o = t && oneThing(date || dayKey());
  return !!o && o.taskId === t.id;
}
/* A day counts as a progress day when its one thing got done that day. */
function oneThingDoneOn(date) {
  const hl = S.highlights && S.highlights[date];
  if (hl) {
    if (hl.done) return true;
    const t = hl.taskId ? byId(S.tasks, hl.taskId) : null;
    if (t && t.done && t.doneDate === date) return true;
  }
  return S.tasks.some((t) => t.mustWin && t.done && t.doneDate === date);
}
/* Call inside commit(). Naming today's one thing retires older must-win flags. */
function oneThingSet(date, o) {
  if (!S.highlights) S.highlights = {};
  const prev = S.highlights[date] || {};
  const t = o && o.taskId ? byId(S.tasks, o.taskId) : null;
  const title = t
    ? t.title
    : String((o && o.title) || "")
        .trim()
        .slice(0, 300);
  if (!t && !title) return false;
  if (date === dayKey())
    for (const x of S.tasks)
      if (x.mustWin && !x.done && (!t || x.id !== t.id)) x.mustWin = false;
  if (t) t.mustWin = true;
  S.highlights[date] = {
    title,
    taskId: t ? t.id : null,
    done: false,
    planned: !!prev.planned,
  };
  return true;
}
function oneThingClear(date) {
  const o = oneThing(date);
  if (o && o.taskId) {
    const t = byId(S.tasks, o.taskId);
    if (t) t.mustWin = false;
  }
  const hl = S.highlights && S.highlights[date];
  if (hl) {
    if (hl.planned)
      S.highlights[date] = {
        title: "",
        taskId: null,
        done: false,
        planned: true,
      };
    else delete S.highlights[date];
  }
}
function oneThingModal(date) {
  date = date || dayKey();
  const cur = oneThing(date),
    isToday = date === dayKey();
  const open = S.tasks
    .filter((t) => !t.done)
    .sort((a, b) => (a.due || "9").localeCompare(b.due || "9"))
    .slice(0, 80);
  openModal(
    isToday ? "Today's one thing" : `One thing for ${fmtD(date)}`,
    "If you finish only one thing, make it this.",
    `<label class="f" for="otTask">Pick a task</label>
     <select class="input" id="otTask" name="taskId" style="margin-top:.32rem"><option value="">None, I'll type it</option>${open
       .map(
         (t) =>
           `<option value="${t.id}"${cur && cur.taskId === t.id ? " selected" : ""}>${esc(t.title)}${t.due ? ` · ${fmtD(t.due)}` : ""}</option>`,
       )
       .join("")}</select>` +
      `<label class="f" style="margin-top:.8rem">Or type it<input class="input" id="otTitle" name="title" style="margin-top:.32rem" value="${esc(cur && !cur.taskId ? cur.title : "")}" placeholder="e.g. Draft the Berkeley statement" autocomplete="off"/></label>` +
      (cur
        ? `<label class="checkline" style="margin-top:.6rem"><input type="checkbox" name="clear"/> Clear the one thing</label>`
        : ""),
    (v) => {
      if (v.clear) {
        commit("one-clear", () => oneThingClear(date));
        render();
        toast(isToday ? "Today's one thing cleared" : "One thing cleared");
        return;
      }
      const title = String(v.title || "").trim();
      const pick = title ? { title } : v.taskId ? { taskId: v.taskId } : null;
      if (!pick) {
        toast("Pick a task or type one");
        return;
      }
      commit("one-set", () => oneThingSet(date, pick));
      render();
      toast(
        isToday ? "Today's one thing set" : `One thing set for ${fmtD(date)}`,
      );
    },
    isToday ? "Set today's one thing" : "Set the one thing",
    UI_I.target,
  );
  const sel = $("#otTask"),
    tt = $("#otTitle");
  if (sel && tt)
    sel.addEventListener("change", () => {
      if (sel.value) tt.value = "";
    });
  if (tt && sel)
    tt.addEventListener("input", () => {
      if (tt.value.trim()) sel.value = "";
    });
}
function oneThingDone() {
  const d = dayKey(),
    o = oneThing(d);
  if (!o) return;
  if (o.taskId) {
    Actions["toggle-task"](null, { id: o.taskId });
    return;
  }
  commit("one-done", () => {
    S.highlights[d].done = !S.highlights[d].done;
  });
  render();
  toast(S.highlights[d].done ? "Today's one thing is done" : "Marked not done");
}
function focusOneThing() {
  if (typeof FOCUS !== "undefined" && FOCUS) {
    go("focus");
    return;
  }
  const o = oneThing(dayKey());
  if (o && !o.done && o.taskId) {
    Actions["f-start-task"](null, { id: o.taskId });
    return;
  }
  if (o && !o.done) {
    go("focus");
    setTimeout(() => startFocusSession("Deep Work", o.title, 50, null), 160);
    return;
  }
  go("focus");
}

/* ---------- Inbox: open tasks with no date ---------- */
function inboxTasks() {
  return S.tasks
    .filter((t) => !t.done && !t.due)
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
    );
}
function navBadge(id) {
  if (id !== "inbox") return 0;
  return inboxTasks().length;
}
function ibNextMonday() {
  const b = new Date();
  const n = (8 - b.getDay()) % 7 || 7;
  return dayKey(addDays(b, n));
}
function ibDateBtns(t) {
  return `<span class="ib-dates" role="group" aria-label="Plan ${esc(t.title)}">
    <button class="btn btn-sm" data-action="ib-date" data-id="${t.id}" data-v="today">Today</button>
    <button class="btn btn-sm" data-action="ib-date" data-id="${t.id}" data-v="tomorrow">Tomorrow</button>
    <button class="btn btn-sm" data-action="ib-date" data-id="${t.id}" data-v="week">Next week</button></span>
    <span class="ib-tools"><button class="icon-btn" data-action="edit-task" data-id="${t.id}" aria-label="Edit or pick a date: ${esc(t.title)}" title="Edit or pick a date">${UI_I.pen}</button>
    <button class="icon-btn" data-action="del-task" data-id="${t.id}" aria-label="Delete ${esc(t.title)}" title="Delete">${UI_I.trash}</button></span>`;
}
function ibRowHTML(t) {
  const meta = [
    t.createdAt ? `Added ${fmtD(t.createdAt)}` : "",
    t.priority === "high"
      ? "high priority"
      : t.priority === "low"
        ? "low priority"
        : "",
    t.estimated ? `~${esc(t.estimated)} min` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return `<div class="row-item ib-row">
    <button class="check" role="checkbox" aria-checked="false" aria-label="Mark done: ${esc(t.title)}" data-action="toggle-task" data-id="${t.id}"></button>
    <div class="t"><b>${esc(t.title)}</b>${meta ? `<small>${meta}</small>` : ""}</div>${ibDateBtns(t)}</div>`;
}
function inboxListHTML() {
  const list = inboxTasks();
  if (!list.length)
    return emptyHTML(
      NAV_ICONS.inbox,
      "Your Inbox is empty. A task added with no date lands here until you give it a day.",
    );
  return list.map(ibRowHTML).join("");
}
function viewInbox() {
  const n = inboxTasks().length;
  setHTML(
    "#view",
    `
  ${viewHead("Inbox", `Tasks with no date wait here. Give each one a day, or let it go.${n ? ` <span class="mono" id="ibCount">${n} waiting</span>` : ""}`)}
  <div class="card ib-card">
    <form id="inboxAdd" class="today-add" autocomplete="off"><input class="input" name="title" placeholder="Add to Inbox…" aria-label="Add a task to the Inbox" aria-describedby="ibHint"/><button class="btn btn-primary" type="submit">Add</button></form>
    <p class="hint" id="ibHint">Typing a day, like “fri” or “tomorrow”, dates it instead.</p>
    <div id="ibList">${inboxListHTML()}</div>
  </div>`,
  );
}
function ibRefresh() {
  setHTML("#ibList", inboxListHTML());
  const c = $("#ibCount"),
    n = inboxTasks().length;
  if (c) c.textContent = n + " waiting";
}

/* ---------- quick add from anywhere (Q) ---------- */
function quickAddModal() {
  openModal(
    "Quick add",
    "Add a day like “tomorrow” or “fri” to date it. With no day it goes to your Inbox.",
    `<label class="f" for="qaInput">Task</label><input class="input" id="qaInput" name="title" autocomplete="off" style="margin-top:.32rem" placeholder="e.g. Email Prof. Lee fri !high"/>
     <p class="qa-hint sub" id="qaHint" aria-live="polite">Goes to your Inbox</p>`,
    (v) => {
      const raw = String(v.title || "").trim();
      if (!raw) return;
      const q = parseQuickAdd(raw, null, { inbox: true }),
        title = q.title || raw;
      commit("quick-add", () => {
        S.tasks.unshift({
          id: uid(),
          title,
          priority: q.priority,
          due: q.due,
          ...(q.evening ? { evening: true } : {}),
          top: false,
          done: false,
          doneDate: "",
          createdAt: dayKey(),
        });
      });
      Regions.tasks();
      Regions.dashStats();
      Regions.dashScore();
      updateMiniScore();
      toast(q.due ? "Task added · " + quickAddSummary(q) : "Added to Inbox");
    },
    "Add task",
    UI_I.plus,
  );
  setTimeout(() => {
    const i = $("#qaInput");
    if (i) i.focus();
  }, 60);
}
function qaHintText(raw) {
  const q = parseQuickAdd(raw, null, { inbox: true });
  return q.due
    ? "Will be " + quickAddSummary(q)
    : "Goes to your Inbox" +
        (q.priority !== "med" ? ` · ${q.priority} priority` : "");
}
/* N: the page's own "new" button, else a new task. */
function newOnThisPage() {
  if (route === "gre" && typeof greQuestionModal === "function") {
    greQuestionModal();
    return;
  }
  if (route === "inbox") {
    const i = $("#inboxAdd input");
    if (i) {
      i.focus();
      return;
    }
  }
  const b =
    document.querySelector(
      "#view .view-head .btn-primary,#view .pl-toolbar .btn-primary",
    ) ||
    document.querySelector(
      '#view .view-head [data-action^="add-"],#view .view-head [data-action$="-add"],#view .view-head [data-action^="new-"]',
    );
  if (b) {
    b.click();
    return;
  }
  taskModal();
}

/* ---------- live Focus button (top bar and phone tab) ---------- */
function focusLabel() {
  if (typeof FOCUS === "undefined" || !FOCUS) return null;
  return (FOCUS.overtime ? "+" : "") + fmtClock(Math.max(0, FOCUS.left));
}
function tbFocusTick() {
  const lab = focusLabel();
  for (const el of document.querySelectorAll("[data-focus-live]")) {
    const txt = el.querySelector(".fl-txt");
    if (txt) txt.textContent = lab || "Focus";
    el.classList.toggle("running", !!lab);
    el.setAttribute(
      "aria-label",
      lab
        ? `Focus session running, ${lab} ${FOCUS.overtime ? "over" : "left"}. Open it`
        : "Focus",
    );
  }
}

/* ---------- phone shell: tab bar, place pages, More sheet ---------- */
const TAB_MORE_ICON = navIcon(
  '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
);
const TABS = [
  {
    id: "today",
    label: "Today",
    icon: NAV_ICONS.today,
    route: "today",
    place: "Today",
  },
  {
    id: "plan",
    label: "Plan",
    icon: NAV_ICONS.planner,
    route: "planner",
    place: "Plan",
  },
  {
    id: "focus",
    label: "Focus",
    icon: NAV_ICONS.focus,
    route: "focus",
    center: true,
  },
  {
    id: "study",
    label: "Study",
    icon: NAV_ICONS.resources,
    route: "learn/quantum",
    place: "Study",
  },
  { id: "more", label: "More", icon: TAB_MORE_ICON, more: true },
];
const MORE_PLACES = ["Applications", "Create", "Reflect"];
function curPlaceName() {
  if (route === "focus") return "Focus";
  if (route === "settings") return "Settings";
  const g = navGroupFor(route + (routeParam ? "/" + routeParam : ""));
  return g ? g.group : "";
}
function tabBarHTML() {
  const place = curPlaceName();
  const active = (tb) =>
    tb.more
      ? MORE_PLACES.includes(place) || place === "Settings"
      : tb.center
        ? place === "Focus"
        : tb.place === place;
  return TABS.map((tb) => {
    const on = active(tb);
    const attrs = tb.more
      ? `data-action="more-open" aria-haspopup="dialog" aria-expanded="${!!$("#moreBack")}"`
      : `data-route="${tb.route}"`;
    return `<button type="button" class="tab${tb.center ? " tab-focus" : ""}${on ? " on" : ""}" ${attrs}${on && !tb.more ? ' aria-current="page"' : ""}${tb.center ? " data-focus-live" : ""}>
      <span class="tab-ico" aria-hidden="true">${tb.icon}</span><span class="tab-txt${tb.center ? " fl-txt" : ""}">${tb.label}</span></button>`;
  }).join("");
}
function placeBarHTML() {
  const cur = route + (routeParam ? "/" + routeParam : "");
  const g = navGroupFor(cur);
  if (!g || g.children.length < 2) return "";
  const item = navItemFor(cur);
  return `<div class="place-bar-in" role="list">${g.children
    .map((c) => {
      const on = c === item;
      const n = navBadge(c.id);
      return `<button type="button" role="listitem" class="pb-chip${on ? " on" : ""}" data-route="${c.id}"${on ? ' aria-current="page"' : ""}>${c.label}${n ? ` <span class="mono pb-n">${n}</span>` : ""}</button>`;
    })
    .join("")}</div>`;
}
function placesRender() {
  const tb = document.getElementById("tabbar");
  if (tb) tb.innerHTML = tabBarHTML();
  const pb = document.getElementById("placeBar");
  if (pb) {
    const h = placeBarHTML();
    pb.innerHTML = h;
    pb.hidden = !h;
    const on = pb.querySelector(".pb-chip.on");
    if (on && pb.scrollWidth > pb.clientWidth)
      pb.scrollLeft = Math.max(0, on.offsetLeft - 16);
  }
  tbFocusTick();
}
let moreReturn = null;
function moreOpen() {
  if ($("#moreBack")) return;
  moreReturn = document.activeElement;
  const place = curPlaceName(),
    cur = route + (routeParam ? "/" + routeParam : ""),
    item = navItemFor(cur);
  const sections = NAV.filter((g) => MORE_PLACES.includes(g.group))
    .map(
      (g) => `<section class="more-place" aria-labelledby="more-${g.group}">
      <h3 id="more-${g.group}">${g.group} <small>${g.q}</small></h3>
      <div class="more-items">${g.children.map((c) => `<button type="button" class="more-item${c === item ? " on" : ""}" data-route="${c.id}"${c === item ? ' aria-current="page"' : ""}><span class="ico" aria-hidden="true">${c.icon}</span>${c.label}</button>`).join("")}</div></section>`,
    )
    .join("");
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="sheet-back" id="moreBack">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="More places" id="moreSheet">
      <div class="sheet-grip" aria-hidden="true"></div>
      ${sections}
      <section class="more-place more-foot">
        <button type="button" class="more-item${place === "Settings" ? " on" : ""}" data-route="settings"><span class="ico" aria-hidden="true">${NAV_ICONS.settings}</span>Settings</button>
        <button type="button" class="more-item" data-action="more-shortcuts"><span class="ico" aria-hidden="true">${UI_I.zap}</span>Shortcuts</button>
        <button type="button" class="btn btn-ghost more-close" data-action="more-close">Close</button>
      </section>
    </div></div>`,
  );
  const back = $("#moreBack"),
    sheet = $("#moreSheet");
  requestAnimationFrame(() => back.classList.add("in"));
  back.addEventListener("click", (e) => {
    if (e.target === back) {
      moreClose();
      return;
    }
    if (e.target.closest("[data-route]")) moreClose(true);
  });
  /* drag the sheet down to close it */
  let y0 = null,
    dy = 0;
  sheet.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || sheet.scrollTop > 0) return;
    y0 = e.clientY;
    dy = 0;
    sheet.style.transition = "none";
  });
  sheet.addEventListener("pointermove", (e) => {
    if (y0 == null) return;
    dy = Math.max(0, e.clientY - y0);
    sheet.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (y0 == null) return;
    y0 = null;
    sheet.style.transition = "";
    if (dy > 80) moreClose();
    else sheet.style.transform = "";
  };
  sheet.addEventListener("pointerup", end);
  sheet.addEventListener("pointercancel", end);
  const first = sheet.querySelector(".more-item");
  if (first) first.focus({ preventScroll: true });
  placesRender();
}
function moreClose(navigated) {
  const back = $("#moreBack");
  if (!back) return;
  back.classList.remove("in");
  back.classList.add("out");
  const reduce = document.documentElement.dataset.motionEffective === "reduced";
  setTimeout(
    () => {
      back.remove();
      placesRender();
      if (!navigated) {
        const r =
          moreReturn && document.body.contains(moreReturn)
            ? moreReturn
            : document.querySelector('#tabbar [data-action="more-open"]');
        if (r) r.focus({ preventScroll: true });
      }
    },
    reduce ? 0 : 200,
  );
}

/* ---------- weekly review: empty the Inbox, check this week's top 3 ---------- */
function wrInboxInner() {
  const list = inboxTasks();
  return `<div class="plan-col-head"><h3>Empty your Inbox</h3><span class="sub">${list.length ? `${list.length} waiting` : "empty"}</span></div>
    ${
      list.length
        ? list.slice(0, 5).map(ibRowHTML).join("") +
          (list.length > 5
            ? `<button class="btn btn-ghost btn-sm" data-route="inbox" style="margin-top:.6rem">Open the Inbox (${list.length})</button>`
            : "")
        : `<p class="sub" style="margin-top:.4rem">Nothing is waiting for a date.</p>`
    }`;
}
function wrStepsHTML() {
  ensurePlanRollover();
  const wp = S.weeklyPlan,
    done = wp.mits.filter((m) => m.done && m.text).length;
  return `<div class="grid g2 wr-steps">
    <div class="card" id="wrInbox">${wrInboxInner()}</div>
    <div class="card"><div class="plan-col-head"><h3>This week's top 3</h3><span class="sub">${done} of 3 done</span></div>
      <div class="mit-list">${wp.mits
        .map(
          (m, i) => `
        <div class="mit-row ${m.done ? "done" : ""}">
          <button class="mit-check" data-action="mit-toggle" data-v="${i}" aria-label="Mark top ${i + 1} done">${m.done ? UI_I.check : ""}</button>
          <input class="input mit-input" data-mit="${i}" value="${esc(m.text)}" placeholder="Top ${i + 1} this week…" aria-label="This week's top ${i + 1}">
        </div>`,
        )
        .join("")}</div>
      <p class="hint">Set them on Monday. They show in the Planner and in Plan my day.</p></div>
  </div>`;
}

/* ---------- actions, routes, commands ---------- */
const PLACES_ACTIONS = {
  "one-set": (el, ds) => oneThingModal(ds.d || dayKey()),
  "one-done": () => oneThingDone(),
  "one-focus": () => focusOneThing(),
  "quick-add": () => quickAddModal(),
  "more-open": () => moreOpen(),
  "more-close": () => moreClose(),
  "more-shortcuts": () => {
    moreClose(true);
    setTimeout(() => shortcutsModal(), 210);
  },
  "ib-date": (el, ds) => {
    const t = byId(S.tasks, ds.id);
    if (!t) return;
    const due =
      ds.v === "today"
        ? dayKey()
        : ds.v === "tomorrow"
          ? dayKey(addDays(new Date(), 1))
          : ibNextMonday();
    commit("ib-date", () => {
      t.due = due;
    });
    Undo.push("plan task", (st) => {
      const x = byId(st.tasks, ds.id);
      if (x) x.due = "";
    });
    Regions.tasks();
    Regions.dashStats();
    Regions.dashScore();
    updateMiniScore();
    toastUndo(
      ds.v === "today"
        ? "Moved to today"
        : ds.v === "tomorrow"
          ? "Planned for tomorrow"
          : `Planned for ${fmtD(due)}`,
    );
  },
};
Object.assign(Actions, PLACES_ACTIONS);
VIEWS.inbox = () => viewInbox();
/* any change to tasks also refreshes the Inbox, the review card and the badge */
(function () {
  const base = Regions.tasks;
  Regions.tasks = function () {
    base.apply(Regions, arguments);
    if (route === "inbox") ibRefresh();
    if (route === "today") {
      const h = document.querySelector("#view .one-thing");
      if (h) h.outerHTML = oneThingHTML();
    }
    if (route === "review") {
      const w = $("#wrInbox");
      if (w) w.innerHTML = wrInboxInner();
    }
    if (document.getElementById("nav")) renderNav();
  };
})();
Cmdk.cmds.push(
  { t: "Inbox", s: "Go to", i: UI_I.check, run: () => go("inbox") },
  { t: "Insights", s: "Go to", i: UI_I.chart, run: () => go("insights") },
  {
    t: "Quick add a task",
    s: "Action",
    i: UI_I.plus,
    run: () => quickAddModal(),
  },
  {
    t: "Set today's one thing",
    s: "Action",
    i: UI_I.target,
    run: () => oneThingModal(dayKey()),
  },
  {
    t: "Start focus on today's one thing",
    s: "Action",
    i: UI_I.play,
    run: () => focusOneThing(),
  },
);
document.addEventListener("submit", (e) => {
  if (e.target.id !== "inboxAdd") return;
  e.preventDefault();
  const raw = String(new FormData(e.target).get("title") || "").trim();
  if (!raw) return;
  const q = parseQuickAdd(raw, null, { inbox: true }),
    title = q.title || raw;
  commit("inbox-add", () => {
    S.tasks.unshift({
      id: uid(),
      title,
      priority: q.priority,
      due: q.due,
      ...(q.evening ? { evening: true } : {}),
      top: false,
      done: false,
      doneDate: "",
      createdAt: dayKey(),
    });
  });
  e.target.reset();
  Regions.tasks();
  Regions.dashStats();
  const i = $("#inboxAdd input");
  if (i) i.focus();
  toast(q.due ? "Task added · " + quickAddSummary(q) : "Added to Inbox");
});
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "qaInput") {
    const h = $("#qaHint");
    if (h) h.textContent = qaHintText(e.target.value);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#moreBack")) {
    e.preventDefault();
    moreClose();
  }
});
setInterval(tbFocusTick, 1000);
