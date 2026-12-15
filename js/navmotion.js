"use strict";
/* ================================================================
   v5.18.1 Sidebar motion. Every press on the left answers and shows
   where you went:
   - a pressed item sinks a little (CSS), and the page you arrive at
     pops its icon and sends out one soft ring of your glow;
   - a place's pages slide open under its name, the first three
     fading in one after another, and the place you leave folds up;
   - the highlight glides to the new item with a small stretch; when
     places fold and open under it, it fades out and lands again;
   - on the phone the chosen tab pops and a small pill slides to it.
   Uses your accent and glow from Appearance. Off with reduced motion.
================================================================ */
const NAV_EASE_IN = "cubic-bezier(.16,1,.3,1)",
  NAV_EASE_OUT = "cubic-bezier(.4,0,1,1)",
  NAV_SPRING = "cubic-bezier(.2,.9,.25,1.15)";
const NAV_FOLD = 240;
const navStill = () => document.documentElement.dataset.motionEffective === "reduced" || typeof Element === "undefined" || !Element.prototype.animate;
let NAV_BEFORE = null;

/* what the sidebar looks like before a render: the open places with their pages, and the current item */
function navSnap() {
  const nav = document.getElementById("nav");
  if (!nav) return null;
  const open = {};
  nav.querySelectorAll(".nav-group").forEach((g) => {
    const head = g.querySelector(".nav-group-head"),
      items = g.querySelector(".nav-group-items");
    if (head && head.classList.contains("open") && items && items.children.length) open[g.dataset.place] = { html: items.innerHTML, h: items.offsetHeight };
  });
  const act = nav.querySelector(".nav-btn.active");
  return { open, active: act ? act.dataset.route : null };
}
function navOpenNames(nav) {
  return [...nav.querySelectorAll(".nav-group-head.open")].map((h) => h.closest(".nav-group").dataset.place);
}
/* did the set of open places change between the snapshot and now? */
function navPlacesMoved(nav) {
  if (!NAV_BEFORE) return false;
  const now = navOpenNames(nav).sort().join("|"),
    was = Object.keys(NAV_BEFORE.open).sort().join("|");
  return now !== was;
}

/* the highlight: it glides from where it was, the leading edge first, then settles */
navIndPlace = function () {
  const nav = document.getElementById("nav");
  if (!nav) return;
  let act = nav.querySelector(".nav-btn.active"),
    onHead = false;
  if (!act || !act.offsetHeight) {
    /* the page's place is folded: the highlight rests, dimmer, on the place's name */
    const g = typeof navGroupFor === "function" ? navGroupFor(route + (routeParam ? "/" + routeParam : "")) : null;
    const head = g && !g.single ? nav.querySelector(`.nav-group-head[data-g="${g.group}"]`) : null;
    if (!head || !head.offsetHeight) {
      NAV_IND = null;
      nav.classList.remove("has-ind");
      return;
    }
    act = head;
    onHead = true;
  }
  const to = { y: act.offsetTop, h: act.offsetHeight };
  const ind = document.createElement("span");
  ind.className = "nav-ind" + (onHead ? " on-head" : "");
  ind.setAttribute("aria-hidden", "true");
  ind.style.transform = `translateY(${to.y}px)`;
  ind.style.height = to.h + "px";
  nav.prepend(ind);
  nav.classList.add("has-ind");
  const from = NAV_IND;
  NAV_IND = to;
  if (!from || navStill() || (from.y === to.y && from.h === to.h)) return;
  if (navPlacesMoved(nav)) {
    /* places are folding and opening under it: fade out where it was, come back where it lands */
    ind.animate(
      [
        { transform: `translateY(${from.y}px)`, height: `${from.h}px`, opacity: 1 },
        { offset: 0.3, transform: `translateY(${from.y}px)`, height: `${from.h}px`, opacity: 0 },
        { offset: 0.55, transform: `translateY(${to.y}px) scaleX(.92)`, height: `${to.h}px`, opacity: 0 },
        { transform: `translateY(${to.y}px)`, height: `${to.h}px`, opacity: 1 },
      ],
      { duration: 460, easing: "cubic-bezier(.3,.7,.2,1)" },
    );
    return;
  }
  const down = to.y > from.y,
    t0 = from.y,
    b0 = from.y + from.h,
    t1 = to.y,
    b1 = to.y + to.h;
  const tm = down ? t0 + (t1 - t0) * 0.3 : t0 + (t1 - t0) * 0.82,
    bm = down ? b0 + (b1 - b0) * 0.82 : b0 + (b1 - b0) * 0.3;
  ind.animate(
    [
      { transform: `translateY(${t0}px)`, height: `${b0 - t0}px` },
      { offset: 0.5, transform: `translateY(${tm}px)`, height: `${bm - tm}px` },
      { transform: `translateY(${t1}px)`, height: `${b1 - t1}px` },
    ],
    { duration: 340, easing: "cubic-bezier(.3,.7,.2,1)" },
  );
};

/* after a render: open and fold places, turn chevrons, and greet the page you arrived at */
function navAfter(before) {
  const nav = document.getElementById("nav");
  if (!nav || !before || navStill()) return;
  let moved = false;
  nav.querySelectorAll(".nav-group").forEach((g) => {
    const name = g.dataset.place,
      head = g.querySelector(".nav-group-head"),
      items = g.querySelector(".nav-group-items");
    if (!head || !items) return;
    const was = !!before.open[name],
      is = head.classList.contains("open");
    if (was === is) return;
    moved = true;
    const chev = head.querySelector(".chev");
    if (chev)
      chev.animate([{ transform: is ? "rotate(-90deg)" : "rotate(0deg)" }, { transform: is ? "rotate(0deg)" : "rotate(-90deg)" }], {
        duration: NAV_FOLD,
        easing: NAV_EASE_IN,
      });
    if (is) {
      const h = items.scrollHeight;
      items.animate([{ height: "0px" }, { height: h + "px" }], { duration: NAV_FOLD, easing: NAV_EASE_IN });
      [...items.children].forEach((b, i) =>
        b.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], {
          duration: 200,
          delay: 20 + Math.min(i, 3) * 25,
          easing: NAV_EASE_IN,
          fill: "backwards",
        }),
      );
    } else {
      /* the folding pages are a picture of what was there: no routes, no focus, gone when folded */
      const ghost = document.createElement("div");
      ghost.className = "nav-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.inert = true;
      ghost.innerHTML = before.open[name].html
        .replace(/\sdata-route="[^"]*"/g, "")
        .replace(/\saria-current="page"/g, "")
        .replace(/nav-btn nav-sub active/g, "nav-btn nav-sub");
      g.appendChild(ghost);
      const a = ghost.animate(
        [
          { height: before.open[name].h + "px", opacity: 1 },
          { height: "0px", opacity: 0 },
        ],
        { duration: 160, easing: NAV_EASE_OUT, fill: "forwards" },
      );
      a.onfinish = a.oncancel = () => ghost.remove();
    }
  });
  const act = nav.querySelector(".nav-btn.active");
  if (act && act.dataset.route !== before.active) navArrive(act, moved ? NAV_FOLD : 0);
}
function navArrive(btn, delay) {
  const ico = btn.querySelector(".ico");
  if (!ico) return;
  ico.animate([{ transform: "scale(1)" }, { offset: 0.4, transform: "scale(1.18)" }, { transform: "scale(1.08)" }], {
    duration: 420,
    delay,
    easing: NAV_SPRING,
    fill: "backwards",
  });
  const ring = document.createElement("span");
  ring.className = "nav-ring";
  ring.setAttribute("aria-hidden", "true");
  ico.appendChild(ring);
  const a = ring.animate(
    [
      { transform: "scale(.6)", opacity: 0.75 },
      { transform: "scale(2.4)", opacity: 0 },
    ],
    { duration: 600, delay, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" },
  );
  a.onfinish = a.oncancel = () => ring.remove();
}
{
  const base = renderNav;
  renderNav = function () {
    const before = navSnap();
    NAV_BEFORE = before;
    base();
    try {
      navAfter(before);
    } catch (e) {
      hwarn("navmotion.after", e);
    }
    NAV_BEFORE = null;
  };
}

/* ---------- phone tab bar: the chosen tab pops, a small pill slides to it ---------- */
let TAB_IND_X = null;
const tabKey = (el) => (el ? el.dataset.route || el.dataset.action || "" : null);
function tabAfter(prevKey) {
  const tb = document.getElementById("tabbar");
  if (!tb || !tb.offsetWidth) {
    TAB_IND_X = null;
    return;
  }
  const on = tb.querySelector(".tab.on");
  if (!on) {
    TAB_IND_X = null;
    return;
  }
  const x = on.offsetLeft + on.offsetWidth / 2 - 10;
  const pill = document.createElement("span");
  pill.className = "tab-ind";
  pill.setAttribute("aria-hidden", "true");
  pill.style.transform = `translateX(${x}px)`;
  tb.appendChild(pill);
  const from = TAB_IND_X;
  TAB_IND_X = x;
  if (navStill() || from == null || from === x) return;
  pill.animate([{ transform: `translateX(${from}px) scaleX(1)` }, { offset: 0.5, transform: `translateX(${(from + x) / 2}px) scaleX(1.8)` }, { transform: `translateX(${x}px) scaleX(1)` }], {
    duration: 260,
    easing: NAV_EASE_IN,
  });
  if (prevKey !== tabKey(on) && !on.classList.contains("tab-focus")) {
    const ico = on.querySelector(".tab-ico");
    if (ico) ico.animate([{ transform: "scale(1)" }, { offset: 0.4, transform: "scale(1.2)" }, { transform: "scale(1)" }], { duration: 320, easing: NAV_SPRING });
  }
}
if (typeof placesRender === "function") {
  const base = placesRender;
  placesRender = function () {
    const tb = document.getElementById("tabbar"),
      prev = tb && tb.querySelector(".tab.on");
    base();
    try {
      tabAfter(tabKey(prev));
    } catch (e) {
      hwarn("navmotion.tabs", e);
    }
  };
}
