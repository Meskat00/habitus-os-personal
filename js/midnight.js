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

/* ---------- pauses (v5.31): a session is its stretches of work, with gaps where it was paused ---------- */
/* a session's pauses as minutes from the day's midnight, merged; [start, end] in ms in, minutes out */
function mnPauseMins(pauses, d0) {
  const out = [];
  for (const q of pauses || []) {
    const p = pausePair(q);
    if (!p) continue;
    const a = (p[0] - d0) / 60000,
      b = (p[1] - d0) / 60000;
    if (b - a >= 0.5) out.push([a, b]);
  }
  out.sort((x, y) => x[0] - y[0]);
  const m = [];
  for (const p of out) {
    const l = m[m.length - 1];
    if (l && p[0] <= l[1]) l[1] = Math.max(l[1], p[1]);
    else m.push(p.slice());
  }
  return m;
}
/* [st, en] less its pauses: the stretches of work, in whole minutes */
function mnWork(st, en, pm) {
  const segs = [];
  let cur = st;
  for (const [a, b] of pm) {
    if (b <= cur || a >= en) continue;
    if (a > cur) segs.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < en) segs.push([cur, en]);
  return segs
    .map(([a, b]) => [Math.round(a), Math.round(b)])
    .filter(([a, b]) => b > a);
}
/* one piece per stretch; the session's minutes are shared by length */
function mnPush(out, piece, pm) {
  const segs = pm && pm.length ? mnWork(piece.start, piece.end, pm) : [];
  if (segs.length < 2) {
    if (segs.length === 1)
      Object.assign(piece, { start: segs[0][0], end: segs[0][1] });
    out.push(piece);
    return;
  }
  const tot = segs.reduce((a, [x, y]) => a + (y - x), 0) || 1;
  let left = piece.mins;
  segs.forEach(([a, b], k) => {
    const m =
      k === segs.length - 1 ? left : Math.round((piece.mins * (b - a)) / tot);
    left -= m;
    out.push({ ...piece, start: a, end: b, mins: m, seg: k });
  });
}
const mnLivePauses = () =>
  typeof FOCUS !== "undefined" && FOCUS
    ? typeof fxPauseList === "function"
      ? fxPauseList(FOCUS, Date.now())
      : (FOCUS.pauses || []).map(pausePair).filter(Boolean)
    : [];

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
      mnPush(
        out,
        {
          kind: b ? "plan" : "unplanned",
          b,
          s,
          start: st,
          end: en,
          mins: Math.round(+s.minutes || 0) || en - st,
          title: b ? b.title : s.subject || s.type || "Focus",
        },
        mnPauseMins(s.pauses, d0),
      );
    } else if (sd === prev && +s.endedAt > d0) {
      /* last night's session, still running after midnight: shown, not counted */
      const ob = s.blockId ? byId(S.timelineBlocks, s.blockId) : null;
      if (ob) carried.add(ob.id);
      const en = clamp(1, 1440, mnMin(+s.endedAt, d0));
      mnPush(
        out,
        {
          kind: "carry",
          b: null,
          cb: ob,
          s,
          from: prev,
          start: 0,
          end: en,
          mins: en,
          title: ob ? ob.title : s.subject || s.type || "Focus",
        },
        mnPauseMins(s.pauses, d0),
      );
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
      const pm = mnPauseMins(mnLivePauses(), d0),
        work = mnWork(st, en, pm).reduce((a, [x, y]) => a + y - x, 0);
      mnPush(
        out,
        {
          kind: "live",
          b: lb && ids.has(lb.id) ? lb : null,
          start: st,
          end: en,
          mins: work || en - st,
          title: lb ? lb.title : FOCUS.subject || FOCUS.type || "Focus",
        },
        pm,
      );
    } else if (fd === prev && now > d0) {
      const en = clamp(1, 1440, mnMin(now, d0));
      mnPush(
        out,
        {
          kind: "carry",
          live: true,
          b: null,
          cb: lb,
          from: prev,
          start: 0,
          end: en,
          mins: en,
          title: lb ? lb.title : FOCUS.subject || FOCUS.type || "Focus",
        },
        mnPauseMins(mnLivePauses(), d0),
      );
    }
  }
  return out.sort((a, b) => a.start - b.start);
};

/* the pauses drawn on a day: every session that overlaps it, and the one running now */
function mnPauses(date) {
  const d0 = parseD(date).getTime(),
    d1 = d0 + 86400000,
    out = [];
  const add = (list, live) => {
    for (const [a, b] of mnPauseMins(list, d0)) {
      const x = Math.max(0, a),
        y = Math.min(1440, b);
      if (y - x >= 1)
        out.push({
          start: x,
          end: y,
          mins: Math.round(b - a),
          live: live && b >= (Date.now() - d0) / 60000 - 0.1,
        });
    }
  };
  for (const s of S.focusSessions)
    if (
      Array.isArray(s.pauses) &&
      s.pauses.length &&
      +s.startedAt < d1 &&
      (+s.endedAt || +s.startedAt) > d0
    )
      add(s.pauses, false);
  if (typeof FOCUS !== "undefined" && FOCUS && FOCUS.startedAt < d1)
    add(mnLivePauses(), true);
  return out;
}
/* minutes a block's sessions on a day spent paused */
function pvaPausedFor(b, date) {
  let m = 0;
  for (const s of S.focusSessions)
    if (s.blockId === b.id && mnDay(s) === date && Array.isArray(s.pauses))
      for (const q of s.pauses) {
        const p = pausePair(q);
        if (p) m += (p[1] - p[0]) / 60000;
      }
  if (
    typeof FOCUS !== "undefined" &&
    FOCUS &&
    FOCUS.link &&
    FOCUS.link.blockId === b.id &&
    dayKey(new Date(FOCUS.startedAt)) === date
  )
    for (const p of mnLivePauses()) m += Math.max(0, (+p[1] - +p[0]) / 60000);
  return Math.round(m);
}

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
    const pauses = mnPauses(date).map((p) => {
      const top = (p.start / 60) * HOUR_H,
        hh = Math.max(3, ((p.end - p.start) / 60) * HOUR_H - 2);
      const label = `Paused ${pvaDur(p.mins)}`;
      return `<div class="tl-pause${p.live ? " is-live" : ""}${hh < 18 ? " is-thin" : ""}" style="left:${g.al};right:${g.ar};top:${top}px;height:${hh}px" title="${esc(`${label}, ${pvaRange(p.start, p.end)}`)}" role="img" aria-label="${esc(label)}"><span class="tl-pause-l">${typeof FX_ICO !== "undefined" && FX_ICO.pause ? FX_ICO.pause : ""}${label}</span></div>`;
    });
    const extra = ghosts.concat(pauses);
    return extra.length ? h + extra.join("") : h;
  };
}
Actions["mn-prev"] = (el, ds) => {
  if (!ds.v) return;
  setPlanDate(ds.v);
  PL_SEL = null;
  plannerMode = "day";
  render();
};
