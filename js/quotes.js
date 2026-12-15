"use strict";
/* ================================================================
   v5.24 Quotes on Today: a card of their own, a new quote every 2
   minutes (a hairline shows the time left), the words arriving one by
   one, and ‹ › to browse. The Settings switch still hides it.
================================================================ */
let TQ_OFF = 0; /* how far you browsed with ‹ › */
const tqLeft = () => PQ_MS - (Date.now() % PQ_MS);
function tqHTML(cls) {
  if (S.showQuote === false) return "";
  const i = physQuoteIdx(TQ_OFF),
    [w, who, src] = PHYS_QUOTES[i];
  const words = String(w).split(" ");
  const left = tqLeft();
  return `<figure class="tq${cls ? " " + cls : ""}" id="physQuote" data-qidx="${i}" style="--n:${words.length};--left:${left}ms;--from:${(1 - left / PQ_MS).toFixed(4)}">
    <span class="tq-mark" aria-hidden="true">“</span>
    <blockquote class="tq-text" aria-live="polite">${words.map((x, k) => `<span style="--i:${k}">${esc(x)}</span>`).join(" ")}</blockquote>
    <figcaption class="tq-by"><b>${esc(who)}</b>${src ? `<span class="tq-src">${esc(src)}</span>` : ""}</figcaption>
    <span class="tq-nav"><button type="button" class="tq-b" data-action="tq-prev" aria-label="Previous quote" title="Previous quote">‹</button><button type="button" class="tq-b" data-action="tq-next" aria-label="Next quote" title="Next quote">›</button></span>
    <i class="tq-time" aria-hidden="true"></i>
  </figure>`;
}
function tqSwap() {
  const el = document.getElementById("physQuote");
  if (!el) return;
  const still = document.documentElement.dataset.motionEffective === "reduced";
  const put = () => {
    const cur = document.getElementById("physQuote");
    if (cur) cur.outerHTML = tqHTML(still ? "" : "in");
  };
  if (still) return put();
  el.classList.add("out");
  setTimeout(put, 200);
}
/* called every few seconds from boot */
tickPhysQuote = function () {
  const el = document.getElementById("physQuote");
  if (el && String(physQuoteIdx(TQ_OFF)) !== el.dataset.qidx) tqSwap();
};
Object.assign(Actions, {
  "tq-next": () => {
    TQ_OFF++;
    tqSwap();
  },
  "tq-prev": () => {
    TQ_OFF--;
    tqSwap();
  },
});
