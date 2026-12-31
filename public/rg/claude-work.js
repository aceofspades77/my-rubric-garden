/* ============ a progress bar wherever the page is waiting on Claude ============
   Every request to Claude leaves the page through one door (CAP.sample and CAP.sample.json). wrap() stands at that door and
   counts what is out, so every feature is covered, also one added later.
   Two places show it:
   - one bar on the bottom edge of the top bar, in every tab, with a small label (what Claude is doing, time so far, usual time);
   - a bar under every line that already says Claude is thinking or working (the .working marks), with the time so far under it.
     The style sheet draws both, so no feature had to change. While such a line is in view the label at the top stays away.
   How far along: nobody knows how long an answer will take, so the bar goes by the time this kind of request usually takes in
   this browser (kept in localStorage, never sent anywhere). It stops short of the end until the answer is in. Where the page
   counts its own steps beside the work ("60 of 130", "rows 31 to 60 of 277", "part 2 of 3") the bar follows that count instead.
   Nothing here changes what is asked or what comes back. If this file fails to load, the page asks Claude as before. */
(function () {
  const root = document.documentElement, KEY = 'rg-claude-times-v1';
  const style = document.createElement('style');
  style.textContent = [
    '#cwTop{position:absolute;left:0;right:0;bottom:-4px;height:7px;pointer-events:none;overflow:hidden;background:rgba(111,99,210,.18);opacity:0;transition:opacity .2s}',
    'html.cw-on #cwTop,html.cw-done #cwTop{opacity:1}',
    '#cwTop .cwfill{display:block;height:100%;width:calc(var(--cw,0)*100%);border-radius:0 99px 99px 0;background:linear-gradient(90deg,#b3a9f5,var(--im,#6f63d2));transition:width .25s linear}',
    /* longer than usual: the filled part gets moving stripes, so it is plain that Claude is still at it */
    'html.cw-slow #cwTop .cwfill{background-image:linear-gradient(45deg,rgba(255,255,255,.36) 25%,rgba(255,255,255,0) 25%,rgba(255,255,255,0) 50%,rgba(255,255,255,.36) 50%,rgba(255,255,255,.36) 75%,rgba(255,255,255,0) 75%),linear-gradient(90deg,#b3a9f5,var(--im,#6f63d2));background-size:20px 20px,100% 100%;animation:cwStripes .9s linear infinite}',
    '@keyframes cwStripes{to{background-position:20px 0,0 0}}',
    'html.cw-done #cwTop .cwfill{background:linear-gradient(90deg,#8fdcbb,#1f9d78)}',
    '#cwChip{position:absolute;right:clamp(16px,2.4vw,34px);top:calc(100% + .55rem);pointer-events:none;max-width:min(92vw,34rem);padding:.22rem .8rem;border-radius:99px;font-size:.84rem;font-weight:700;line-height:1.35;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--im-ink,#3f3396);background:#f4f1ff;border:1px solid rgba(111,99,210,.38);box-shadow:0 8px 20px -12px rgba(63,51,150,.55);opacity:0;transition:opacity .2s}',
    'html.cw-on #cwChip,html.cw-done #cwChip{opacity:1}',
    'html.cw-done #cwChip{color:#14694f;background:#e6f7ef;border-color:rgba(31,157,120,.4)}',
    /* the bar under each line that says Claude is at work: only while a request is out */
    'html.cw-on .working{position:relative;padding-bottom:1.9rem;min-width:min(100%,13rem)}',
    'html.cw-on .working::after{content:"";position:absolute;left:0;right:0;bottom:1.12rem;height:.55rem;box-sizing:border-box;border-radius:99px;border:1px solid rgba(111,99,210,.3);background:linear-gradient(90deg,#b3a9f5,var(--im,#6f63d2)) no-repeat left center/calc(var(--cw,0)*100%) 100%,var(--im-bg,#ebe7ff);transition:background-size .25s linear}',
    'html.cw-on .working::before{content:var(--cw-time,"");position:absolute;left:0;bottom:0;white-space:nowrap;font-size:.8rem;font-weight:500;line-height:1rem;color:var(--ink2,#775a5e);font-variant-numeric:tabular-nums}',
    'html.cw-view #cwChip{display:none}',
    '@media (max-width:600px){#cwChip{font-size:.76rem;right:8px;padding:.16rem .6rem}}'
  ].join('\n');
  document.head.appendChild(style);

  const live = new Map();                 /* requests that are out: id -> { id, kind, t0, usual, streams, writing } */
  let seq = 0, timer = null, settleT = null, hideT = null, lastOk = true, lastEnd = 0;
  let lastP = 0, jobT0 = 0, jobSeen = -1, jobStep = 0;       /* one piece of work, which can be several requests in a row */
  let top = null, fill = null, chip = null;

  let times = {};
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (o && typeof o === 'object') times = o; } catch (e) { times = {}; }
  function learn(kind, ms) {
    if (!(ms >= 1500)) return;             /* an answer that came back at once (a saved one) says nothing about the usual wait */
    const t = times[kind]; times[kind] = { ms: Math.round(t && t.n ? t.ms * 0.6 + ms * 0.4 : ms), n: Math.min(99, ((t && t.n) || 0) + 1), at: Date.now() };
    const keys = Object.keys(times); if (keys.length > 80) for (const k of keys.sort((a, b) => (times[a].at || 0) - (times[b].at || 0)).slice(0, keys.length - 80)) delete times[k];
    try { localStorage.setItem(KEY, JSON.stringify(times)); } catch (e) { }
  }
  /* which kind of request this is: the opening words of what is asked are the same every time a feature asks, numbers aside */
  function kindOf(input, opts, json) {
    const first = Array.isArray(input) ? (input[0] && input[0].content) : input;
    const s = String(first == null ? '' : first).slice(0, 400).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 80);
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return (json ? 'j' : 's') + (opts && opts.images && opts.images.length ? 'i' : '') + h.toString(36);
  }

  /* the count a line of the page shows beside the work, or null. done: steps finished. step: the size of the step under way, 0 if the words do not say */
  function count(text) {
    const s = String(text || ''); let m = s.match(/(\d+)\s+to\s+(\d+)\s+of\s+(\d+)/);
    if (m) { const a = +m[1], b = +m[2], z = +m[3]; return a >= 1 && a <= b && b <= z ? { done: a - 1, total: z, step: b - a + 1 } : null; }
    m = s.match(/\bpart\s+(\d+)\s+of\s+(\d+)/i);
    if (m) { const x = +m[1], y = +m[2]; return x >= 1 && x <= y ? { done: x - 1, total: y, step: 1 } : null; }
    m = s.match(/\((\d+)\s+of\s+(\d+)\)/);
    if (m) { const x = +m[1], y = +m[2]; return y > 0 && x <= y ? { done: x, total: y, step: 0 } : null; }
    return null;
  }
  function pageCount() {
    let best = null;
    for (const el of document.querySelectorAll('.working, button:disabled')) {
      const c = count(el.textContent); if (!c || c.done >= c.total) continue;
      const mark = el.classList.contains('working'); if (!best || mark) best = c; if (mark) break;
    }
    return best;
  }

  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const about = ms => ms < 20000 ? Math.max(1000, Math.round(ms / 1000) * 1000) : Math.round(ms / 5000) * 5000;
  /* how far one request is, 0 to under 1, by the clock alone */
  function est(e, now) {
    const t = Math.max(0, now - e.t0);
    if (e.usual) { const T = Math.max(1500, e.usual); return t <= T ? 0.9 * t / T : 0.9 + 0.08 * (1 - Math.exp(-(t - T) / T)); }
    return 0.9 * (1 - Math.exp(-t / 30000));
  }

  function mount() {
    if (top) return true; const hd = document.querySelector('header.top'); if (!hd) return false;
    top = document.createElement('div'); top.id = 'cwTop'; top.hidden = true;
    for (const [k, v] of [['role', 'progressbar'], ['aria-label', AIN('The AI is working')], ['aria-valuemin', '0'], ['aria-valuemax', '100'], ['aria-valuenow', '0']]) top.setAttribute(k, v);
    fill = document.createElement('span'); fill.className = 'cwfill'; top.appendChild(fill);
    chip = document.createElement('div'); chip.id = 'cwChip'; chip.hidden = true; chip.setAttribute('aria-hidden', 'true');   /* the bar itself carries the words for a screen reader */
    hd.appendChild(top); hd.appendChild(chip); return true;
  }
  /* is a line that says Claude is at work on screen right now? Then the bar and the time are already beside it */
  function inView() {
    const H = window.innerHeight || root.clientHeight, W = window.innerWidth || root.clientWidth;
    for (const el of document.querySelectorAll('.working')) { const r = el.getClientRects()[0]; if (r && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W) return true; }
    return false;
  }
  function paint(p, text, slow, time) {
    root.style.setProperty('--cw', p.toFixed(4)); root.style.setProperty('--cw-time', JSON.stringify(time || '')); root.classList.toggle('cw-slow', !!slow); root.classList.toggle('cw-view', inView());
    if (!top) return; const pc = String(Math.min(99, Math.floor(p * 100)));
    if (top.getAttribute('aria-valuenow') !== pc) top.setAttribute('aria-valuenow', pc);
    if (chip.textContent !== text) { chip.textContent = text; top.setAttribute('aria-valuetext', text.replace(/^\S+\s/, '')); }
  }
  function tick() {
    const now = Date.now(); let f = live.size ? 1 : 0, slow = false, one = null;
    for (const e of [...live.values()]) {
      if (now - e.t0 > 15 * 60000) { live.delete(e.id); continue; }      /* a request the page stopped waiting for long ago */
      f = Math.min(f, est(e, now)); if (e.usual && now - e.t0 > e.usual * 1.3 + 3000) slow = true; one = e;
    }
    if (!live.size && !settleT) { stop(false); return; }
    const c = pageCount(); let p = f, tail = '';
    if (c) {
      if (jobSeen >= 0 && c.done > jobSeen) jobStep = c.done - jobSeen; jobSeen = c.done;
      const step = Math.min(c.total - c.done, c.step || jobStep || Math.max(1, Math.ceil(c.total / 8)));
      p = (c.done + f * step) / c.total; tail = ' \u00b7 ' + c.done + ' of ' + c.total + ' done'; slow = false;
    }
    p = Math.max(lastP, Math.min(p, 0.985)); lastP = p;
    const n = live.size, say = n > 1 ? AIN('The AI is working on ') + n + ' things' : one && one.streams ? (one.writing ? AIN('The AI is writing') : AIN('The AI is thinking')) : AIN('The AI is working');
    let time = mmss(now - jobT0);
    if (!c && n === 1 && one.usual) time += slow ? ', longer than usual' : now - one.t0 <= one.usual ? ' of about ' + mmss(about(one.usual)) : '';
    paint(p, '\u2726 ' + say + ' \u00b7 ' + time + tail, slow, time);
  }
  function hide() {
    clearTimeout(hideT); hideT = null; root.classList.remove('cw-on', 'cw-slow', 'cw-done', 'cw-view'); root.style.setProperty('--cw', '0'); root.style.removeProperty('--cw-time');
    if (top) { top.hidden = true; chip.hidden = true; chip.textContent = ''; top.setAttribute('aria-valuenow', '0'); top.removeAttribute('aria-valuetext'); }
    lastP = 0; jobSeen = -1; jobStep = 0;
  }
  /* the work is over. ok: the last request came back, so the bar may run to the end before it goes. Otherwise it just goes */
  function stop(ok) {
    clearInterval(timer); timer = null; clearTimeout(settleT); settleT = null; root.classList.remove('cw-on', 'cw-slow', 'cw-view');
    if (!ok || !top) { hide(); return; }
    root.classList.add('cw-done'); root.style.setProperty('--cw', '1'); top.setAttribute('aria-valuenow', '100'); top.setAttribute('aria-valuetext', AIN('The AI is done')); chip.textContent = AIN('\u2726 The AI is done');
    clearTimeout(hideT); hideT = setTimeout(hide, 900);
  }
  /* nothing is out any more. A job in parts asks again within a moment, so wait that moment before calling it over */
  function settle() {
    settleT = null; if (live.size) return;
    if (lastOk && Date.now() - lastEnd < 6000) { const c = pageCount(); if (c && c.done + c.step < c.total) { settleT = setTimeout(settle, 300); return; } }
    stop(lastOk);
  }
  function begin(input, opts, json) {
    const k = kindOf(input, opts, json), u = times[k], e = { id: ++seq, kind: k, t0: Date.now(), usual: u && u.n ? u.ms : 0, streams: false, writing: false };
    if (!live.size && !settleT) { hide(); jobT0 = e.t0; }               /* a new piece of work starts from nothing */
    clearTimeout(settleT); settleT = null; live.set(e.id, e);
    if (mount()) { top.hidden = false; chip.hidden = false; }
    root.classList.add('cw-on'); if (!timer) timer = setInterval(tick, 200); tick(); return e;
  }
  function finish(e, ok) {
    if (!live.delete(e.id)) return; lastOk = !!ok; lastEnd = Date.now(); if (ok) learn(e.kind, lastEnd - e.t0);
    if (!live.size) { clearTimeout(settleT); settleT = setTimeout(settle, 150); }
  }

  function track(s, json) {
    return function (input, opts) {
      const rest = Array.prototype.slice.call(arguments, 2), e = begin(input, opts, json); let o = opts;
      if (opts && typeof opts.onText === 'function') {
        const theirs = opts.onText; e.streams = true;
        o = Object.assign({}, opts, { onText: function (x) { if (x && (x.text || x.delta) && !e.writing) { e.writing = true; if (live.has(e.id)) tick(); } return theirs.apply(this, arguments); } });
      }
      let r; try { r = Reflect.apply(json ? s.json : s, json ? s : this, [input, o].concat(rest)); } catch (err) { finish(e, false); throw err; }
      if (!r || typeof r.then !== 'function') { finish(e, true); return r; }
      return r.then(v => { finish(e, true); return v; }, err => { finish(e, false); throw err; });
    };
  }
  /* the page's link to Claude, with the counting added. The link itself is a frozen function, so it is not changed and not
     put behind a Proxy (a Proxy may not answer for a frozen property). The page gets a plain function that asks through the
     link, and everything else the link offers (json, limits and the rest) is on it under the same names */
  function wrap(s) {
    if (typeof s !== 'function' || s.__claudeWork) return s;
    const w = track(s, false), seen = new Set(['length', 'name', 'prototype', 'caller', 'arguments', 'call', 'apply', 'bind']);
    try {
      for (let o = s; o && o !== Function.prototype && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
        for (const k of Reflect.ownKeys(o)) {
          if (seen.has(k)) continue; seen.add(k); const v = s[k];
          Object.defineProperty(w, k, { enumerable: true, configurable: true, writable: true,
            value: v === s ? w : k === 'json' && typeof v === 'function' ? track(s, true) : typeof v === 'function' ? function () { return Reflect.apply(v, s, arguments); } : v });
        }
      }
      Object.defineProperty(w, '__claudeWork', { value: true });
    } catch (e) { return s; }
    return w;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.claudeWork = { wrap, count, state: () => ({ out: live.size, p: lastP, on: root.classList.contains('cw-on') }) };
})();
