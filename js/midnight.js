"use strict";
/* ================================================================
   v5.30 After midnight (see the design spec, Part B).
   A session, block or log belongs to the day it starts. The part after
   midnight is also drawn on the next morning, marked "from last night",
   and counted once: on the day it started.
================================================================ */
const mnDay = (s) =>
  +s.startedAt > 0 ? dayKey(new Date(+s.startedAt)) : s.date;
const mnMin = (t, d0) => Math.round((t - d0) / 60000);
const mnPrev = (date) => dayKey(addDays(parseD(date), -1));

/* ---------- saving: the day the session started ---------- */
{
  const base = buildSessionRecord;
  buildSessionRecord = function (f) {
    const r = base.apply(this, arguments);
    if (r && f && +f.startedAt > 0) r.date = dayKey(new Date(+f.startedAt));
    return r;
  };
}

/* ---------- what really happened on a day ---------- */
pvaActuals = function (date) {
  const d0 = parseD(date).getTime(),
    prev = mnPrev(date);
  const bl = plannerBlocks(date),
    ids = new Set(bl.map((b) => b.id)),
    out = [],
    carried = new Set();
  for (const s of S.focusSessions) {
    if (!isFocusSession(s) || !(+s.startedAt > 0)) continue;
    const sd = mnDay(s);
    if (sd === date) {
      const st = clamp(0, 1440, mnMin(+s.startedAt, d0));
      let en =
        +s.endedAt > 0
          ? clamp(0, 2880, mnMin(+s.endedAt, d0))
          : st + Math.round(+s.minutes || 0);
      if (en <= st)
        en = Math.min(2880, st + Math.max(1, Math.round(+s.minutes || 1)));
      const b =
        s.blockId && ids.has(s.blockId)
          ? byId(S.timelineBlocks, s.blockId)
          : null;
      out.push({
        kind: b ? "plan" : "unplanned",
        b,
        s,
        start: st,
        end: en,
        mins: Math.round(+s.minutes || 0) || en - st,
        title: b ? b.title : s.subject || s.type || "Focus",
      });
    } else if (sd === prev && +s.endedAt > d0) {
      /* last night's session, still running after midnight: shown, not counted */
      const ob = s.blockId ? byId(S.timelineBlocks, s.blockId) : null;
      if (ob) carried.add(ob.id);
      const en = clamp(1, 1440, mnMin(+s.endedAt, d0));
      out.push({
        kind: "carry",
        b: null,
        cb: ob,
        s,
        from: prev,
        start: 0,
        end: en,
        mins: en,
        title: ob ? ob.title : s.subject || s.type || "Focus",
      });
    }
  }
  for (const b of bl)
    if (
      b.actualStart != null &&
      b.actualEnd != null &&
      !out.some((x) => x.b === b)
    )
      out.push({
        kind: "manual",
        b,
        start: b.actualStart,
        end: Math.max(b.actualStart + 1, b.actualEnd),
        mins: Math.max(0, b.actualEnd - b.actualStart),
        title: b.title,
      });
  for (const b of loggedBlocks(date))
    out.push({
      kind: "logged",
      b,
      start: b.actualStart ?? b.start,
      end: Math.max(
        (b.actualStart ?? b.start) + 1,
        b.actualEnd ?? b.start + b.dur,
      ),
      mins: +b.dur || 0,
      title: b.title,
    });
  /* last night's recorded times and logs (sleep, a late class) that run into this morning */
  for (const b of plannerBlocks(prev))
    if (!carried.has(b.id) && b.actualStart != null && b.actualEnd > 1440)
      out.push({
        kind: "carry",
        b: null,
        cb: b,
        from: prev,
        start: 0,
        end: Math.min(1440, b.actualEnd - 1440),
        mins: Math.min(1440, b.actualEnd - 1440),
        title: b.title,
      });
  for (const b of loggedBlocks(prev)) {
    const e = b.actualEnd ?? b.start + b.dur;
    if (e > 1440)
      out.push({
        kind: "carry",
        b: null,
        cb: b,
        from: prev,
        logged: true,
        start: 0,
        end: Math.min(1440, e - 1440),
        mins: Math.min(1440, e - 1440),
        title: b.title,
      });
  }
  if (typeof FOCUS !== "undefined" && FOCUS && FOCUS.startedAt) {
    const fd = dayKey(new Date(FOCUS.startedAt)),
      now = Date.now();
    const lb =
      FOCUS.link && FOCUS.link.blockId
        ? byId(S.timelineBlocks, FOCUS.link.blockId)
        : null;
    if (fd === date) {
      const st = clamp(0, 1440, mnMin(FOCUS.startedAt, d0)),
        en = Math.max(st + 1, Math.min(2880, mnMin(now, d0)));
      out.push({
        kind: "live",
        b: lb && ids.has(lb.id) ? lb : null,
        start: st,
        end: en,
        mins: en - st,
        title: lb ? lb.title : FOCUS.subject || FOCUS.type || "Focus",
      });
    } else if (fd === prev && now > d0) {
      const en = clamp(1, 1440, mnMin(now, d0));
      out.push({
        kind: "carry",
        live: true,
        b: null,
        cb: lb,
        from: prev,
        start: 0,
        end: en,
        mins: en,
        title: lb ? lb.title : FOCUS.subject || FOCUS.type || "Focus",
      });
    }
  }
  return out.sort((a, b) => a.start - b.start);
};

/* ---------- drawing past midnight, and last night's carry-over ---------- */
{
  const base = pvaRange;
  pvaRange = function (a, b) {
    return base(a, b) + (a < 1440 && b > 1440 ? " +1 day" : "");
  };
}
const mnUntil = (end) =>
  `<span class="tl-over mono" aria-hidden="true">until ${minFmt(end)}</span>`;
{
  const base = actualItemHTML;
  actualItemHTML = function (x, i) {
    if (x.kind === "carry") {
      const h = base.call(
        this,
        { ...x, kind: x.live ? "live" : "manual", b: x.cb || null },
        i,
      );
      /* a button: it opens last night, where this time is counted */
      return h
        .replace(/^<div /, '<button type="button" ')
        .replace(/<\/div>$/, "</button>")
        .replace(/ role="listitem"/, "")
        .replace(
          /class="tl-actual k-[a-z]+/,
          `data-action="mn-prev" data-v="${x.from}" title="From last night: open ${esc(fmtD(x.from))}" class="tl-actual k-carry`,
        )
        .replace(
          /(<span class="tt">)(?:● |✓ |Unplanned · )?/,
          `$1<span class="tl-from">from last night</span> `,
        )
        .replace(
          /aria-label="[^"]*"/,
          `aria-label="${esc(`From last night: ${x.title}, until ${minFmt(x.end)}`)}"`,
        );
    }
    if (x.end <= 1440) return base.apply(this, arguments);
    /* drawn to midnight; its times still read as they really were */
    return base
      .call(this, { ...x, end: 1440 }, i)
      .replace('class="tl-actual ', 'class="tl-actual runs-over ')
      .replace(pvaRange(x.start, 1440), pvaRange(x.start, x.end))
      .replace(`to ${minFmt(1440)}`, `to ${minFmt(x.end)}`);
  };
}
{
  const base = blockHTML;
  blockHTML = function (b) {
    let h = base.apply(this, arguments);
    const end = b.start + b.dur;
    if (end <= 1440) return h;
    const hh = Math.max(30, ((1440 - b.start) / 60) * HOUR_H - 6);
    h = h
      .replace(/height:[\d.]+px/, `height:${hh}px`)
      .replace('class="tl-block ', 'class="tl-block runs-over ');
    /* a short block has no time line, so it says where it really ends */
    if (!/^<div class="tl-block[^"]*\bcompact\b/.test(h)) return h;
    const at = h.lastIndexOf("</div>");
    return h.slice(0, at) + mnUntil(end) + h.slice(at);
  };
}
{
  const base = tlInnerHTML;
  tlInnerHTML = function (date) {
    const h = base.apply(this, arguments);
    const prev = mnPrev(date),
      g = tlGeom();
    const ghosts = plannerBlocks(prev)
      .filter((b) => b.start + b.dur > 1440)
      .map((b) => {
        const end = Math.min(1440, b.start + b.dur - 1440),
          hh = Math.max(26, (end / 60) * HOUR_H - 6);
        return `<button type="button" class="tl-block tl-carry" data-action="mn-prev" data-v="${prev}" style="left:${g.pl};right:${g.pr};top:0;height:${hh}px" title="Planned last night: open ${esc(fmtD(prev))}" aria-label="${esc(`${b.title}, planned last night, until ${minFmt(b.start + b.dur)}`)}"><span class="tl-ct"><span class="tl-from">from last night</span>${esc(b.title)}</span><span class="tm mono">until ${minFmt(b.start + b.dur)}</span></button>`;
      });
    return ghosts.length ? h + ghosts.join("") : h;
  };
}
Actions["mn-prev"] = (el, ds) => {
  if (!ds.v) return;
  setPlanDate(ds.v);
  PL_SEL = null;
  plannerMode = "day";
  render();
};
