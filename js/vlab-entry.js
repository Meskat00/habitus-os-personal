"use strict";
/* ================================================================
   Visual Lab entry (v5.16): the route and its loader. The instruments
   (js/vlab-core.js, js/vlab.js) and KaTeX load the first time the
   page opens, so the rest of the app stays light.
================================================================ */
let vlabLoading = null;
function vlabScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
}
function vlabLoad() {
  if (window.VLAB) return Promise.resolve();
  if (vlabLoading) return vlabLoading;
  const v = typeof BUILD === "string" ? BUILD : "1";
  if (!document.getElementById("katexCss")) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.id = "katexCss";
    l.href = "./vendor/katex/0.16.47/katex.min.css";
    document.head.appendChild(l);
  }
  const katexP = window.katex
    ? Promise.resolve()
    : vlabScript("./vendor/katex/0.16.47/katex.min.js").catch((e) =>
        hwarn("vlab.katex", e),
      );
  vlabLoading = (
    window.VL ? Promise.resolve() : vlabScript("./js/vlab-core.js?v=" + v)
  )
    .then(() => (window.VLAB ? null : vlabScript("./js/vlab.js?v=" + v)))
    .then(() => katexP)
    .catch((e) => {
      vlabLoading = null;
      throw e;
    });
  return vlabLoading;
}
function viewVisual() {
  const id = routeParam || "bloch";
  if (window.VLAB) {
    VLAB.render(id);
    return;
  }
  setHTML(
    "#view",
    `${viewHead("Visual Lab", "Loading the instruments…")}<div class="card"><p class="sub">One moment.</p></div>`,
  );
  vlabLoad()
    .then(() => {
      if (route === "visual") VLAB.render(routeParam || "bloch");
    })
    .catch(() => {
      if (route === "visual")
        setHTML(
          "#view",
          `${viewHead("Visual Lab", "Couldn't load the instruments.")}<div class="card"><p class="sub">Check your connection, then open this page again.</p></div>`,
        );
    });
}
VIEWS.visual = () => viewVisual();
Cmdk.cmds.push(
  { t: "Visual Lab", s: "Go to", i: UI_I.atom, run: () => go("visual") },
  {
    t: "Bloch sphere",
    s: "Visual Lab",
    i: UI_I.atom,
    run: () => go("visual/bloch"),
  },
  {
    t: "Circuit sandbox",
    s: "Visual Lab",
    i: UI_I.atom,
    run: () => go("visual/circuit"),
  },
  {
    t: "Wavefunction viewer",
    s: "Visual Lab",
    i: UI_I.atom,
    run: () => go("visual/wavefunction"),
  },
  {
    t: "Band structure",
    s: "Visual Lab",
    i: UI_I.atom,
    run: () => go("visual/bands"),
  },
  {
    t: "Waves and Fourier",
    s: "Visual Lab",
    i: UI_I.atom,
    run: () => go("visual/waves"),
  },
);
