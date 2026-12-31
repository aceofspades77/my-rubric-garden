/* Rubric Garden: "Customize Claude". Boxes the author fills in, in their own words, that say how Claude should think and write in this garden.
   - 2 layers: "In every project" (G.f) and "Only in this project" (G.p[project id]). Both belong to the person and are kept by this file alone:
     in this browser under their sign-in ('rubric-garden-custom-v1') and in their account as one document of its own ("custom"). Nothing of it
     is kept inside a project, because a copy of the page from before this file existed rewrites a project's entries from its own memory and
     would wipe what it does not know. A backup file carries the project's boxes (pack, adopted). A box is { t: text, u: when it was last changed }.
     2 copies are joined box by box and the newer one wins, so 2 devices can each fill in a box.
   - door() wraps the page's link to Claude: every request from any tab, also one added later, gets the filled boxes in front. side() gives the
     quick question chat the every-project boxes (it knows nothing of projects), and wrap() puts them in a request that is copied by hand.
   - Empty boxes add nothing. With nothing filled in, a request leaves the page exactly as it did before this file existed.
   - The model is not a choice here: brain.js asks for Claude Fable 5.2 at high effort, the most a page may ask for.
   If this file fails to load, the page asks Claude as before. Loaded by index.html before its own script. */
(function () {
'use strict';
const KEY = 'rubric-garden-custom-v1', DOC = 'custom', MAX = 2000, LIMIT = 262144, SPARE = 12000, MARK = 'HOW THE AUTHOR WANTS YOU TO WORK.';
/* k: the name it is saved under. t, q, eg: what the person reads. head: what Claude reads above their text */
const BOXES = [
  { k: 'role', t: 'Field and expertise', get q() { return AIN('Which field is this work in, and what kind of specialist should the AI reason as?'); }, eg: 'Hydrology and flood risk. Reason as a senior hydrologist who reviews consultancy reports for a water authority.', head: 'FIELD AND EXPERTISE TO REASON WITH' },
  { k: 'who', t: 'Who the result is for', get q() { return AIN('Who reads or uses what the AI writes, and what do they already know?'); }, eg: 'Graders are contractors with no training in the field. They must reach the same verdict from the row alone.', head: 'WHO THE RESULT IS FOR' },
  { k: 'how', t: 'How to reason', get q() { return AIN('Methods, standards and steps the AI should follow before it answers.'); }, eg: 'Check every number against the input files before using it. Work in SI units. Go by the 2024 edition of the standard, not an earlier one.', head: 'HOW TO REASON' },
  { k: 'focus', t: 'Pay special attention to', q: 'What matters most here, or is easy to miss.', eg: 'Millimetres mixed up with metres. Stations with gaps in their record. Whether the output states its assumptions.', head: 'PAY SPECIAL ATTENTION TO' },
  { k: 'avoid', t: 'Avoid', get q() { return AIN('What the AI should leave out or never do.'); }, eg: 'No rows about spelling or page layout. Never assume the reader knows GIS software.', head: 'AVOID' },
  { k: 'tone', t: 'Tone and wording', get q() { return AIN('How the AI\u2019s own explanations and answers should sound. Rubric rows keep to the House rules tab.'); }, eg: 'Plain British English and short sentences. Explain a technical term the first time it comes up.', head: 'TONE AND WORDING OF YOUR OWN WRITING' },
  { k: 'more', t: 'Anything else', get q() { return AIN('Whatever else the AI should know or do every time.'); }, eg: '', head: 'ALSO' }
];
const KEYS = BOXES.map(b => b.k);
const TAIL = 'The author\u2019s text changes how you reason, what you look for and how your own explanations sound. It does not change the output format this request asks for, which holds exactly. Where this request gives house rules for rubric rows, they still decide how a row is worded. Do not mention this text in your reply unless you are asked about it.';
const NO_ROOM_HERE = 'Not saved: this browser is full';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
/* the button sits under the page's name, inside the height the picture beside it has anyway, so the top row is no larger for it */
.brand{display:grid;grid-template-columns:auto minmax(0,auto);justify-content:start;align-items:center;align-content:center;row-gap:0} .brand>svg{grid-row:1/span 2} .brand>span{line-height:1.18;align-self:end}
#cuBtn{grid-column:2;align-self:start;justify-self:start;position:relative;display:block;margin:0;padding:.06rem .55rem .06rem .4rem;border-radius:99px;border:1px solid rgba(255,255,255,.9);background:rgba(255,255,255,.55);color:var(--accent-deep);font-family:var(--body);font-size:min(.74rem,3.7vw);font-weight:700;line-height:1.15;letter-spacing:0;white-space:nowrap;cursor:pointer;box-shadow:var(--lift)}
#cuBtn:hover{background:#fff} #cuBtn i{display:inline-block;width:.5rem;height:.5rem;border-radius:50%;background:#c9b6cf;margin-right:.3rem;vertical-align:.02rem} #cuBtn.on i{background:var(--ta)}
/* the place to press is at least 24 px high at every text size, without making the row taller */
#cuBtn::after{content:'';position:absolute;left:0;right:0;top:50%;height:max(100%,24px);transform:translateY(-50%)}
/* the link in the quick question chat gives way before the button that closes it does */
#fcBox header h2{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} #fcCustom{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cuBox h2{margin:0 0 .3rem} #cuBox>.hint{margin:.2rem 0 .6rem} #cuBox p,#cuBox label,#cuBox summary{overflow-wrap:anywhere}
.cuScope{display:flex;flex-wrap:wrap;gap:.5rem;margin:.8rem 0 .3rem} .cuScope .btn{min-width:0;max-width:100%;white-space:nowrap} .cuScope .btn .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}
.cuScope .btn[aria-pressed=true]{box-shadow:var(--lift)} .cuScope .n{font-size:.78rem;font-weight:700;border-radius:99px;padding:0 .5rem;background:rgba(255,255,255,.85);color:#3b2a3f;margin-left:.15rem;flex:none;min-width:1.5rem;text-align:center}   /* a fixed dark colour: the page's ink is light in its dark look, and the count sits on white in every look */
.cuF{margin-top:.9rem} .cuF .dlab{display:block;font-family:var(--display);font-weight:600;font-size:1.02rem;color:var(--accent-deep)} .cuF .hint{margin:.1rem 0 .35rem}
.cuF textarea{width:100%;min-height:4.4rem;resize:vertical;overflow:auto} .cuF textarea[readonly]{opacity:.6} .cuF .cuN{margin:.2rem 0 0;font-variant-numeric:tabular-nums} .cuF .cuN:empty{display:none}
.cuF .cuAlso{margin:.3rem 0 0;padding:.3rem .65rem;border-radius:10px;background:var(--im-bg);color:var(--im-ink);overflow-wrap:anywhere;max-width:none}
#cuBox .cuEnd{align-items:center;margin-top:1rem} #cuBox .cuEnd .grow{flex:1 1 auto} #cuSave:focus{outline:none}
.cuSee{margin-top:1rem;border:1px solid rgba(170,100,110,.28);border-radius:14px;padding:.5rem .8rem;background:rgba(255,255,255,.5)} .cuSee summary{cursor:pointer;font-weight:700}
.cuSee pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:.86rem;line-height:1.45;margin:.5rem 0 .2rem;max-height:22rem;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
` }));

const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const sync = () => window.__sync, who = () => window.__who;
const me = () => { const w = who(), a = w ? w.as() : null; return a == null ? '' : String(a); };
const named = () => { const w = who(), a = w ? w.me() : null; return a == null ? null : String(a); };   // who the platform has named in this visit, or null
const col = () => (typeof DBX !== 'undefined' && DBX.col) || null;
const dead = pid => typeof DBX !== 'undefined' && Array.isArray(DBX.deleted) && DBX.deleted.includes(pid);
const size = s => new Blob([String(s)]).size;
const copy = o => JSON.parse(JSON.stringify(o));
/* at most n places of a text, never ending on half of a character that takes 2 places */
const whole = (s, n) => { s = String(s); if (s.length > n) s = s.slice(0, n); return /[\ud800-\udbff]$/.test(s) ? s.slice(0, -1) : s; };
/* boxes in the shape the page expects. A box this copy has no place for yet (one a later version added) is kept and handed on, never sent. Whatever has another shape is left out */
const NAME = /^[a-z][A-Za-z0-9]{0,23}$/, PID = /^[A-Za-z0-9_-]{1,80}$/;
/* the lists are made without the names every object is born with, so that no name in a file or in the browser's storage can stand for one of those. A time is a plain number of milliseconds. One that cannot be a time (junk in a file) counts as the oldest there is, on every device alike */
const bare = () => Object.create(null), SAFE = k => typeof k === 'string' && !(k in Object.prototype);
const when = u => { u = +u; return Number.isFinite(u) && u > 0 && u < 1e14 ? Math.floor(u) : 0; };
function sound(o) { const r = bare(); let n = 0; if (isObj(o)) for (const k of Object.keys(o)) { const x = o[k]; if (n < 40 && NAME.test(k) && SAFE(k) && isObj(x) && typeof x.t === 'string') { r[k] = { t: whole(x.t, MAX), u: when(x.u) }; n++; } } return r; }
function soundAll(o) { const r = { f: bare(), p: bare(), seen: false }; if (!isObj(o)) return r; r.f = sound(o.f); r.seen = o.seen === true; if (isObj(o.p)) for (const pid of Object.keys(o.p).slice(0, 3000)) { if (!PID.test(pid) || pid === 'example') continue; const s = sound(o.p[pid]); if (Object.keys(s).length) r.p[pid] = s; } return r; }
const txt = (set, k) => { const x = isObj(set) ? set[k] : null; return isObj(x) && typeof x.t === 'string' ? x.t.trim() : ''; };
const raw = (set, k) => { const x = isObj(set) ? set[k] : null; return isObj(x) && typeof x.t === 'string' ? x.t : ''; };
const count = set => KEYS.filter(k => txt(set, k)).length;
/* is y the copy of a box that counts, over x? The one changed last. At the same moment the same one wins on every device, so 2 devices cannot send their own back and forth */
const newer = (y, x) => (y.u || 0) > (x.u || 0) || ((y.u || 0) === (x.u || 0) && y.t > x.t);
/* b is joined into a, box by box. Says whether a changed, and whether a holds something b does not have yet */
function join(a, b) {
  let changed = false, ahead = false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k], y = b[k]; if (!y) { if (x) ahead = true; continue; } if (!x || newer(y, x)) { a[k] = { t: y.t, u: y.u }; changed = true; } else if (newer(x, y)) ahead = true; }
  return { changed, ahead };
}
/* the same for everything a person has: A and B are { f, p }. The boxes of a deleted project are not taken in */
function joinAll(A, B) {
  const j = join(A.f, B.f);
  for (const pid of Object.keys(B.p)) { if (dead(pid)) continue; const mine = A.p[pid] || bare(), x = join(mine, B.p[pid]); if (Object.keys(mine).length) A.p[pid] = mine; if (x.changed) j.changed = true; if (x.ahead) j.ahead = true; }
  for (const pid of Object.keys(A.p)) if (!B.p[pid] && Object.keys(A.p[pid]).length) j.ahead = true;
  return j;
}

/* ============ keeping the boxes: this browser and the account ============ */
/* who: the person these boxes are loaded for. sure: the platform has named that person in this visit. fresh: what was typed before it did, with what was there before, so that
   it can go with the person who is really here. kept: the browser took the last entry. force: write once more although nothing here is newer (a deleted project's boxes are to go) */
const G = { f: bare(), p: bare(), seen: false, again: false, who: '', sure: false, fresh: [], state: '', dirty: false, force: false, timer: 0, keepT: 0, fails: 0, pulling: null, pulled: false, unsub: null, checked: 0, ready: false, kept: true, swept: new Set() };
let firstDone; G.first = new Promise(r => { firstDone = r; });
const ready = () => { if (!G.ready) { G.ready = true; firstDone(); paint(true); } };
setTimeout(ready, 6000);   // neither a request nor the boxes on screen wait longer than this for the account
const stored = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.v === 1 && isObj(o.by) ? o : { v: 1, by: {} }; } catch (e) { return { v: 1, by: {} }; } };
/* While the platform has not said who is here, the page shows what the last person had. What is typed then is not filed with that person: it waits under a name of its own (wait),
   on top of the boxes on screen, and goes to whoever the platform names. So another tab of the last person never takes it for theirs */
const waiting = o => (Array.isArray(o.wait) ? o.wait : []).filter(e => isObj(e) && (e.sc === 'all' || (typeof e.sc === 'string' && PID.test(e.sc) && e.sc !== 'example')) && typeof e.k === 'string' && NAME.test(e.k) && SAFE(e.k) && isObj(e.box) && typeof e.box.t === 'string').slice(0, 400).map(e => ({ sc: e.sc, k: e.k, box: { t: whole(e.box.t, MAX), u: when(e.box.u) } }));
function layer(edits) { let n = 0; for (const e of edits) { const x = (e.sc === 'all' ? G.f : G.p[e.sc] || {})[e.k]; if (x && !newer(e.box, x)) continue; const f = G.fresh.find(y => y.sc === e.sc && y.k === e.k); if (f) f.box = e.box; else G.fresh.push({ sc: e.sc, k: e.k, before: x ? { t: x.t, u: x.u } : null, box: e.box }); setOf(e.sc)[e.k] = e.box; n++; } return n; }
function load() { G.who = me(); const o = stored(), e = soundAll(o.by[G.who]); G.f = e.f; G.p = e.p; G.seen = e.seen; G.fresh = []; if (G.who !== '' && !G.sure) layer(waiting(o)); }
function keep() {
  clearTimeout(G.keepT); let ok = true;
  try { const o = stored(); if (G.sure || G.who === '') { o.by[G.who] = { f: G.f, p: G.p, seen: G.seen }; if (G.sure) delete o.wait; } else o.wait = G.fresh.map(e => ({ sc: e.sc, k: e.k, box: e.box })); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { ok = false; }
  if (ok !== G.kept) { G.kept = ok; state(); }
}
const keepSoon = () => { clearTimeout(G.keepT); G.keepT = setTimeout(keep, 300); };
const hush = () => { if (typeof G.unsub === 'function') { try { G.unsub(); } catch (e) { } } G.unsub = null; };
const setOf = sc => sc === 'all' ? G.f : (G.p[sc] || (G.p[sc] = bare()));
/* boxes that were filled in on this browser while the platform named nobody carry no name, like a project from such a visit. They go to the person who is here */
function adopt() {
  if (G.who === '') return; let o; try { o = stored(); } catch (e) { return; } if (!isObj(o.by[''])) return; const j = joinAll(G, soundAll(o.by['']));
  try { delete o.by['']; o.by[G.who] = { f: G.f, p: G.p, seen: G.seen }; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } if (j.changed) { changed(); paint(); }
}
/* the platform named the person the boxes were loaded for: what was typed so far is theirs */
function settle() { if (G.sure || named() == null || named() !== G.who) return; G.sure = true; G.fresh = []; keep(); adopt(); }
/* the platform named somebody else. Each person has boxes of their own. What was typed in this visit goes with the person who is here, and the other person's boxes are as they were */
function turn() {
  const w = me(); if (w === G.who) { settle(); return false; } const typed = G.sure ? [] : G.fresh.map(e => ({ sc: e.sc, k: e.k, box: e.box }));
  if (G.sure || G.who === '') keep();   /* the boxes of the person who was here stay as they are stored. What waited was never filed with them */
  hush(); clearTimeout(G.timer); G.sure = false; load(); const n = layer(typed);
  Object.assign(G, { sure: named() != null && named() === G.who, dirty: n > 0 || G.fresh.length > 0, force: false, pulled: false, again: false, state: '', fails: 0, swept: new Set() }); if (G.sure) { G.fresh = []; keep(); adopt(); }
  if (UI.open) { UI.was = snap(); UI.undo = { all: null, one: null }; }   /* what the open dialog held back and could put back was the other person's */
  if (col()) pull(); paint(true); return false;
}
function failed(e, again, write) {
  const c = e && e.code;
  /* this view cannot save to an account: the browser keeps the boxes. As in the page's own saving (dbFlush in index.html), only a refused write ends it. A read that was refused is tried again, like any other failure */
  if (write && (['not_granted', 'revoked', 'capability_disabled', 'capability_removed'].includes(c) || (c === 'invalid_argument' && typeof CAP !== 'undefined' && CAP.owner === false))) { G.state = 'off'; return; }
  G.state = 'error'; clearTimeout(G.timer); G.timer = setTimeout(again, c === 'again' && G.fails < 6 ? 200 + Math.random() * 400 : Math.min(60000, 8000 * 2 ** Math.min(G.fails, 3))); G.fails++;
}
/* what the account holds is joined in. The boxes of a project that was deleted go, here and, once in a visit, from the account */
function sweep(R) {
  let gone = false; for (const pid of Object.keys(G.p)) if (dead(pid)) { delete G.p[pid]; gone = true; if (!G.swept.has(pid)) { G.swept.add(pid); G.force = true; } }
  for (const pid of Object.keys((R && R.p) || {})) if (dead(pid) && !G.swept.has(pid)) { G.swept.add(pid); G.force = true; }
  return gone;
}
function took(R) { const gone = sweep(R), j = joinAll(G, R); if (j.changed || gone) { keep(); paint(); } return j; }
/* look at the account. Only an answer from the account itself counts, and nothing is written before it has answered */
function pull() {
  if (G.pulling || !col() || G.state === 'off') return G.pulling; const w = G.who;
  return G.pulling = (async () => {
    try { const o = await sync().getDoc(DOC); if (w !== G.who) return; G.checked = Date.now(); const j = took(soundAll(o)); G.pulled = true; G.fails = 0; if (!G.seen) { G.seen = true; keep(); } if (j.ahead || G.dirty || G.force) changed(); else G.state = 'saved'; hear(); }
    catch (e) { if (w === G.who) failed(e, () => { pull(); }, false); }
    finally { G.pulling = null; ready(); state(); if (G.again && w === G.who) { G.again = false; pull(); } }   /* again: the account changed while it was being read */
  })();
}
function hear() {
  const c = col(); if (G.unsub || !c) return; const w = G.who;
  try { const d = c.doc(DOC); if (typeof d.onSnapshot !== 'function') return;
    G.unsub = d.onSnapshot(s => { if (w !== G.who || (s.metadata && (s.metadata.fromCache || s.metadata.hasPendingWrites))) return; const o = s.exists ? s.data() : null; if (o && o.__parts) { if (G.pulling) G.again = true; else pull(); return; }   /* a large document is kept in parts: read it whole */
      const j = took(soundAll(o)); if ((j.ahead || G.force) && !G.dirty && G.state !== 'saving') changed(); }, () => { G.unsub = null; }) || true; } catch (e) { G.unsub = null; }
}
/* something here is not in the account yet */
function changed() { G.dirty = true; if (!col() || G.state === 'off') { state(); return; } G.state = 'pending'; clearTimeout(G.timer); G.timer = setTimeout(flush, 1500); state(); }
function flush() {
  clearTimeout(G.timer); if (!col() || !G.dirty || G.state === 'off') return Promise.resolve(); const w = G.who;
  return sync().inTurn(G, async () => {
    if (!col() || !G.dirty || w !== G.who) return; G.state = 'saving'; state(); let forced = G.force;
    try {
      await sync().locked(async gen => {
        const o = await sync().getDoc(DOC); if (w !== G.who) return; G.checked = Date.now(); const j = took(soundAll(o)), must = j.ahead || G.force; forced = forced || G.force; G.dirty = false; G.force = false;   // what is typed from here on is new again
        if (must) await sync().putDoc(DOC, { v: 1, f: copy(G.f), p: copy(G.p), at: Date.now() }, gen);
      });
      if (w !== G.who) return; G.pulled = true; G.fails = 0; if (G.dirty) changed(); else G.state = 'saved'; hear();
    } catch (e) { if (w !== G.who) return; G.dirty = true; if (forced) G.force = true; failed(e, flush, true); }
    ready(); state();
  });
}
/* index.html calls this when it knows whether there is an account */
function start() { if (me() !== G.who) turn(); else settle(); if (col()) { if (!G.pulled && G.state !== 'error') pull(); } else if (typeof CAP !== 'undefined' && CAP.dbKnown) { ready(); state(); } }
/* for the save line in the top row: '' all is well, 'saving', 'error' (the account did not take the boxes yet), 'full' (nor did this browser) */
const unsaved = () => { const acct = !!col() && G.state !== 'off'; return !acct ? (G.kept ? '' : 'full') : G.state === 'error' ? 'error' : G.dirty || G.state === 'saving' || G.state === 'pending' ? 'saving' : ''; };
const retry = () => { if (!col() || G.state === 'off') return; G.fails = 0; clearTimeout(G.timer); if (G.dirty) flush(); else pull(); };

/* ============ a backup file carries the project's own boxes ============ */
const pack = p => { const s = p && p.id !== 'example' ? G.p[p.id] : null; return s && Object.keys(s).length ? Object.assign({}, p, { custom: copy(s) }) : p; };
function adopted(pid, boxes) { const s = sound(boxes), now = Date.now(); if (!pid || pid === 'example' || !PID.test(pid) || !Object.keys(s).length) return false; for (const k of Object.keys(s)) s[k].u = now;   /* in a new project they are new: the times in the file mean nothing here */
  G.p[pid] = s; if (!G.sure) for (const k of Object.keys(s)) G.fresh.push({ sc: pid, k, before: null, box: s[k] }); keep(); changed(); paint(); return KEYS.some(k => txt(s, k)); }

/* ============ what Claude is told ============ */
/* words that another part of the page looks for in a request, to see whether it has put its own part in already. A box cannot hold them: they are sent in small letters */
const marks = () => [window.__brain ? window.__brain.MARK || 'HOW TO THINK ABOUT THIS REQUEST.' : '', window.__later ? window.__later.MARK : '', MARK].filter(m => typeof m === 'string' && m.length > 3);
/* the text of a box as it is sent: no half characters, nothing that ends the quote it stands in, none of the page's own marker words */
function sent(s) {
  s = String(s).replace(/\u0000/g, '').replace(/([\ud800-\udbff][\udc00-\udfff])|[\ud800-\udfff]/g, (m, pair) => pair || '').split('"""').join("'''");
  for (const m of marks()) s = s.split(m).join(m.charAt(0) + m.slice(1).toLowerCase()); return s;
}
/* the project a request belongs to: the one it names (none, if that one is gone), else the open one */
const project = o => { if (typeof S === 'undefined') return null; return (o && o.pid ? S.projects[o.pid] : S.projects[S.cur]) || null; };
const own = p => p && p.id !== 'example' && isObj(G.p[p.id]) ? G.p[p.id] : null;
/* p: the project, or null for the every-project boxes alone. cut: no box longer than this, for a request that is nearly full. typed: the text as it stands in the open dialog, for its preview.
   A request gets the boxes as they were when the dialog was opened, until it is closed, so that work under way is never sent half a sentence */
function block(p, cut, typed) {
  const hold = !typed && UI.open && UI.was && !UI.locked ? UI.was : null,   /* while the boxes are still shut nothing can be typed, so a request gets them as they are */ F = hold ? hold.f : G.f, one = hold && p && p.id === hold.pid ? hold.one : own(p), L = [];
  for (const b of BOXES) { const a = txt(F, b.k), z = txt(one, b.k); if (a || z) L.push({ b, a, z }); } if (!L.length) return '';
  const q = s => { s = sent(s); return '"""\n' + (cut && s.length > cut ? whole(s, cut) + ' ... (shortened to fit this request)' : s) + '\n"""'; }, both = L.some(x => x.a) && L.some(x => x.z);
  return [MARK + ' The person using this page wrote the text between triple quotes below, in their own words, to say how you should think and write here. Follow it throughout this request. It comes before any general advice on how to think.' + (both ? ' Text marked "this project" was written for this project alone. Where it differs from text marked "every project", the project text counts.' : ''),
    ...L.flatMap(x => !both ? [x.b.head + ':', q(x.a || x.z)] : [...(x.a ? [x.b.head + ', every project:', q(x.a)] : []), ...(x.z ? [x.b.head + ', this project:', q(x.z)] : [])]), TAIL].join('\n');
}
/* the block for one request, made to fit what the request has left of the size Claude accepts */
let said = '';
function fitted(p, input) {
  const b = block(p); if (!b) return '';
  const used = typeof input === 'string' ? size(input) : (Array.isArray(input) ? input : []).reduce((n, m) => n + size(m && m.content != null ? m.content : ''), 0), room = LIMIT - SPARE - used - 2;
  if (size(b) <= room) { said = ''; return b; } let out = '';
  for (const cut of [1200, 700, 400, 200]) { const s = block(p, cut); if (size(s) <= room) { out = s; break; } }
  const kind = out ? 'short' : 'out'; if (said !== kind && typeof toast === 'function') { said = kind; toast(out ? AIN('This request is close to the size the AI accepts, so your Customize the AI text was shortened for it.') : AIN('This request is at the size the AI accepts, so your Customize the AI text was left out of it.')); }
  return out;
}
function lead(input, b) {
  if (!b) return input;
  if (typeof input === 'string') return b + '\n\n' + input;
  if (Array.isArray(input) && input.length && input[0] && input[0].role === 'user' && typeof input[0].content === 'string') return input.map((m, i) => i ? m : Object.assign({}, m, { content: b + '\n\n' + m.content }));
  return input;
}
function door(s) {
  if (typeof s !== 'function') return s;
  const add = (input, o) => { try { return lead(input, fitted(project(o), input)); } catch (e) { return input; } };
  /* a browser that has not heard from the account yet waits for it a moment, so the first request on a new device has the boxes too. The request keeps the project that was open when it was made */
  const none = () => !count(G.f) && !Object.keys(G.p).some(pid => count(G.p[pid]));
  const first = () => G.ready || (G.seen && none()) ? null : Promise.race([G.first, new Promise(r => setTimeout(r, 2500))]);   /* seen: this browser has read this person's account before and holds no box, so a person who never filled one in never waits */
  const pin = o => { if ((o && o.pid) || typeof S === 'undefined' || !S.projects[S.cur]) return o; return Object.assign({}, o, { pid: S.cur }); };
  const go = (f, input, o) => {
    const t = first(); if (!t) return f(add(input, o), o); const o2 = pin(o), o3 = window.__later ? o2 : o, sig = o && o.signal;   /* files-later.js reads the project's name and takes it off again */
    return new Promise((res, rej) => { let over = false; const stop = () => { if (over) return; over = true; rej({ code: 'cancelled', message: 'stopped while waiting for the account' }); };   /* Stop works during the wait too */
      if (sig && sig.aborted) { stop(); return; } if (sig && typeof sig.addEventListener === 'function') sig.addEventListener('abort', stop, { once: true });
      t.then(() => { if (over) return; over = true; if (sig && typeof sig.removeEventListener === 'function') sig.removeEventListener('abort', stop); res(f(add(input, o2), o3)); }); });
  };
  const w = function (input, o) { return go(s, input, o); };
  w.json = (input, o) => go((i, x) => s.json(i, x), input, o);
  w.limits = () => s.limits();
  return w;
}
const side = () => { let b = ''; try { b = block(null); } catch (e) { } return b ? '\n\n' + b : ''; };
const wrap = (text, p) => { let b = ''; try { b = block(p || null); } catch (e) { } return b ? b + '\n\n' + text : text; };
const used = p => KEYS.filter(k => txt(G.f, k) || txt(own(p), k)).length;   // how many boxes a request in this project carries
const bytesOf = p => { try { const b = block(p || null); return b ? size(b) + 2 : 0; } catch (e) { return 0; } };

/* ============ the boxes on screen ============ */
/* scope: 'all' or 'one'. pid: the project the boxes on screen were drawn for. was: the boxes as they were when the dialog was opened (block). undo: per scope, the text "Empty these boxes" took away */
const UI = { open: false, scope: 'all', pid: '', close: null, was: null, see: false, undo: { all: null, one: null }, typed: 0, tick: 0, t: 0, locked: '', sig: '' };
const known = () => typeof CAP !== 'undefined' && !!CAP.dbKnown;
/* why the boxes are shut, or '': who = the platform has not said yet who is here, so nothing is shown and nobody empties or rewrites another person's text; read = the account has not been read in this visit,
   error = and cannot be reached. Text typed before that could replace a newer text that was never shown, so no clock opens the boxes: only the account's answer does, or the word that there is no account */
const lockNow = () => G.pulled ? '' : !known() ? (G.sure || named() != null ? 'read' : 'who') : col() && G.state !== 'off' ? (G.state === 'error' ? 'error' : 'read') : '';
const snap = () => ({ f: copy(G.f), pid: S.cur, one: copy(own(S.projects[S.cur]) || {}) });
const canOne = () => typeof S !== 'undefined' && S.cur !== 'example' && !!S.projects[S.cur];
const here = sc => UI.locked === 'who' ? {} : sc === 'one' ? (G.p[UI.pid] || {}) : G.f;
/* false: the project these boxes were drawn for is no longer the open one, so nothing was written */
function setBox(sc, k, text) {
  text = whole(text, MAX); const now = Date.now(), key = sc === 'one' ? UI.pid : 'all';
  if (sc === 'one' && (!UI.pid || UI.pid === 'example' || UI.pid !== S.cur || !S.projects[UI.pid])) return false;
  const x = (key === 'all' ? G.f : G.p[key] || {})[k]; if ((x && x.t === text) || (!x && !text)) return true;
  const box = { t: text, u: Math.max(now, ((x && x.u) || 0) + 1) };
  if (!G.sure) { const e = G.fresh.find(e => e.sc === key && e.k === k); if (e) e.box = box; else G.fresh.push({ sc: key, k, before: x ? { t: x.t, u: x.u } : null, box }); }
  setOf(key)[k] = box; keepSoon(); changed(); return true;
}
function saveLine() {
  const known = typeof CAP !== 'undefined' && CAP.dbKnown, acct = !!col() && G.state !== 'off';
  if (!acct) return !G.kept ? ['warn', NO_ROOM_HERE] : known ? ['warn', 'Saved in this browser only'] : ['mute', 'Saved in this browser'];
  return G.state === 'error' ? ['warn', G.dirty ? 'Not saved to your account yet' : 'Your account cannot be reached'] : G.dirty || G.state === 'saving' || G.state === 'pending' ? ['mute', 'Saving\u2026'] : !G.pulled ? ['mute', 'Reading your account\u2026'] : ['ok', 'Saved to your account'];
}
const whereText = (sc, p) => UI.locked === 'who' ? 'Waiting to learn who is signed in\u2026' : UI.locked === 'read' ? 'Getting your boxes from your account\u2026' : UI.locked === 'error' ? 'Your account cannot be reached right now, so the boxes cannot be changed until it can. Requests still carry what this browser holds.'
  : sc === 'one' ? 'Used only for requests in \u201c' + p.name + '\u201d, on top of what you wrote for every project. Where the two differ, the text here counts. A backup of the project takes these boxes along.'
  : 'Used in every project and in the quick question chat. ' + (col() && G.state !== 'off' ? 'Saved under your sign-in, so it follows you to your other devices.' : 'Saved in this browser.') + (canOne() ? '' : ' The made-up example keeps nothing of its own, so it has no boxes for one project.');
const put = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
/* the parts that change while somebody types or while another device does: the counts, the notes, the preview, the save line and the dot on the button.
   A box takes the newer text from elsewhere, except while it is being typed in. No box is drawn again, so the cursor and the size of a box stay as they are */
function live() {
  mark(); const root = document.getElementById('cuBox'); if (!root) return; const p = P(), sc = UI.scope, boxes = here(sc), busy = Date.now() - UI.typed < 3000;
  for (const [id, s] of [['cuAllN', G.f], ['cuOneN', own(p)]]) { const el = document.getElementById(id), n = count(s); if (el) { put(el, n && UI.locked !== 'who' ? String(n) : ''); el.style.visibility = el.textContent ? '' : 'hidden'; } }
  for (const b of BOXES) { const ta = document.getElementById('cu-' + b.k); if (!ta) continue; const want = raw(boxes, b.k);
    if (ta.value !== want && !(document.activeElement === ta && busy)) { const at = document.activeElement === ta ? [ta.selectionStart, ta.selectionEnd] : null; ta.value = want; if (at) { try { ta.setSelectionRange(Math.min(at[0], want.length), Math.min(at[1], want.length)); } catch (e) { } } }
    const n = ta.value.length; put(document.getElementById('cu-' + b.k + '-n'), n >= MAX - 200 ? fmt(n) + ' of ' + fmt(MAX) + ' characters' + (n >= MAX ? '. This box is full.' : '') : '');
    const al = document.getElementById('cu-' + b.k + '-also'), also = sc === 'one' ? txt(G.f, b.k) : ''; if (al) { const t = clip(also, 240); if (al.lastChild.nodeValue !== t) al.lastChild.nodeValue = t; al.hidden = !also; } }
  const pre = document.getElementById('cuPre'), text = UI.locked === 'who' ? '' : block(p, 0, true); if (pre) { put(pre, text); pre.hidden = !text; }
  put(document.getElementById('cuSeeNote'), UI.locked === 'who' ? 'Shown once the page knows who is signed in.' : text ? 'This text goes in front of every request for \u201c' + p.name + '\u201d, word for word.' + (count(own(p)) ? ' The quick question chat gets the every-project part alone.' : '') : AIN('Every box is empty, so nothing is added and the AI works as it did before.'));
  put(document.getElementById('cuWhere'), whereText(sc, p));
  const sv = document.getElementById('cuSave'); if (sv) { const [cls, t] = saveLine(), sig = cls + t; if (sv.dataset.sig !== sig) { const had = sv.contains(document.activeElement); sv.dataset.sig = sig; sv.className = 'save ' + cls; sv.title = t === NO_ROOM_HERE ? 'The storage of this browser has no room left and there is no account to save to, so what you type here is gone when the page is closed.' : '';
    setKids(sv, h('i', { class: 'sdot' }), t, t.startsWith('Not saved to') || t.startsWith('Your account cannot') ? h('button', { class: 'link', type: 'button', onclick: () => { retry(); sv.focus(); } }, 'Try again') : null); if (had && !sv.contains(document.activeElement)) sv.focus(); } }
  const u = UI.undo[sc], can = !!u && (sc === 'all' || u.pid === UI.pid), un = document.getElementById('cuUndo'), cl = document.getElementById('cuClear'); if (un) un.hidden = !can; if (cl) cl.disabled = UI.locked || !KEYS.some(k => raw(boxes, k));
}
function boxEl(b, sc) {
  const id = 'cu-' + b.k;
  return h('div', { class: 'cuF' }, h('label', { class: 'dlab', for: id }, b.t), h('p', { class: 'hint', id: id + '-q' }, b.q),
    h('textarea', { id, class: 'cuT', rows: 2, maxlength: MAX, 'aria-describedby': id + '-q', placeholder: b.eg ? 'For example: ' + b.eg : '', readonly: UI.locked ? true : null, oninput: e => { UI.undo[sc] = null; if (UI.locked || !setBox(sc, b.k, e.target.value)) { if (!moved()) draw(); return; } UI.typed = Date.now(); live(); } }, raw(here(sc), b.k)),
    h('p', { class: 'hint cuN', id: id + '-n', role: 'status' }),
    h('p', { class: 'hint cuAlso', id: id + '-also', hidden: true }, h('b', null, 'Also sent, from every project: '), ''));
}
function empty(sc) {
  const boxes = here(sc), was = {}; for (const k of KEYS) { const t = raw(boxes, k); if (t) was[k] = t; } if (!Object.keys(was).length) return;
  for (const k of Object.keys(was)) setBox(sc, k, ''); UI.undo[sc] = { pid: UI.pid, was }; draw(); const u = document.getElementById('cuUndo'); if (u) u.focus();
}
function undo(sc) { const u = UI.undo[sc]; UI.undo[sc] = null; if (u && (sc === 'all' || (u.pid === S.cur && u.pid === UI.pid))) for (const [k, t] of Object.entries(u.was)) setBox(sc, k, t); draw(); const c = document.getElementById('cuClear'); if (c) c.focus(); }
const sigNow = () => UI.scope + '|' + S.cur + '|' + P().name + '|' + canOne() + '|' + lockNow();
/* the project whose boxes are open was deleted or put away on another device: the dialog ends, so that nothing typed lands in another project's box */
function moved() {
  if (!UI.open || UI.pid === S.cur) return false;
  if (UI.scope !== 'one') { UI.pid = S.cur; UI.undo.one = null; if (UI.was) { UI.was.pid = S.cur; UI.was.one = copy(own(S.projects[S.cur]) || {}); } return false; }   /* the every-project boxes are on screen: they are the same in every project (the page's own projects arrive a moment after a first start) */
  const c = UI.close; shut(); if (c) c(); if (typeof toast === 'function') toast(AIN('The project that was open is no longer the open one, so Customize the AI was closed. Nothing was written into another project.')); return true;
}
function draw() {
  const root = document.getElementById('cuBox'); if (!root) return; if (moved()) return; const p = P(), one = canOne(), was = UI.locked; if (UI.scope === 'one' && !one) UI.scope = 'all'; const sc = UI.scope; UI.locked = lockNow(); if (was && !UI.locked) UI.was = snap();   /* the boxes open: requests under way get what the account held */
  const tab = (id, v, label, name) => h('button', { type: 'button', class: 'btn sm' + (sc === v ? '' : ' ghost'), id, 'aria-pressed': String(sc === v), disabled: v === 'one' && !one, onclick: () => { if (UI.scope === v) return; UI.scope = v; draw(); const el = document.getElementById(id); if (el) el.focus(); } }, label, name ? h('span', { class: 'nm' }, name) : null, h('span', { class: 'n', id: id + 'N', style: 'visibility:hidden' }));
  setKids(root,
    h('h2', { id: 'cuTitle' }, AIN('Customize the AI')),
    h('p', { class: 'hint' }, AIN('Say in your own words how the AI should think and write in this garden. What you fill in goes in front of every request this page sends to the AI: row ideas, checks, reviews and chats. A box you leave empty changes nothing.')),
    h('div', { class: 'cuScope', role: 'group', 'aria-label': 'Where these boxes are used' }, tab('cuAll', 'all', 'In every project'), tab('cuOne', 'one', 'Only in', one ? p.name : 'this project')),
    h('p', { class: 'hint', id: 'cuWhere', role: 'status' }, whereText(sc, p)),
    BOXES.map(b => boxEl(b, sc)),
    h('div', { class: 'row cuEnd' }, h('button', { class: 'btn sm ghost', type: 'button', id: 'cuClear', onclick: () => empty(sc) }, 'Empty these boxes'),
      h('button', { class: 'btn sm ghost', type: 'button', id: 'cuUndo', hidden: true, onclick: () => undo(sc) }, 'Put the text back'), h('span', { class: 'grow' }), h('span', { class: 'save', id: 'cuSave', tabindex: '-1' })),
    h('details', { class: 'cuSee', id: 'cuSee', open: UI.see || null, ontoggle: e => { UI.see = e.target.open; } }, h('summary', null, AIN('What the AI is told')), h('p', { class: 'hint', id: 'cuSeeNote' }), h('pre', { id: 'cuPre', tabindex: '0', 'aria-label': 'The text added to every request' })),
    h('p', { class: 'hint', id: 'cuModel' }, h('b', null, 'The model is not a choice here. '), window.__brain ? window.__brain.line() : 'Every request asks for the most capable AI model this page can ask for.'),
    h('div', { class: 'mrow' }, h('button', { class: 'btn', type: 'button', id: 'cuDone', onclick: () => { const c = UI.close; shut(); if (c) c(); } }, 'Done')));
  UI.sig = sigNow(); live();
}
function shut() {
  if (!UI.open) return; UI.open = false; UI.close = null; UI.was = null; UI.undo = { all: null, one: null }; clearInterval(UI.tick); keep(); if (G.dirty) flush(); mark();
  chip();
}
function show() {
  if (UI.open || typeof modal !== 'function') return; if (UI.scope === 'one' && !canOne()) UI.scope = 'all';
  const root = h('div', { id: 'cuBox' }); UI.pid = S.cur; UI.locked = ''; UI.was = snap(); UI.open = true; UI.close = modal(root, { wide: true, stay: true, label: AIN('Customize the AI'), onClose: shut });
  if (root.parentNode) root.parentNode.style.overscrollBehavior = 'contain';   // the wheel at the end of the boxes does not move the page behind them
  draw(); const f = document.getElementById(UI.scope === 'one' ? 'cuOne' : 'cuAll'); if (f) f.focus();
  /* what another device or tab changed shows up here too, and the boxes open once the account has answered */
  clearInterval(UI.tick); UI.tick = setInterval(() => { if (!document.getElementById('cuBox')) { shut(); return; } if (moved()) return; if (UI.sig !== sigNow()) draw(); else live(); }, 700);
}
/* the dot on the button: lit while a box is filled in for the open project or for every project */
/* the Chat tab lists what Claude sees. Its entry for the boxes is brought up to date in place: drawing the tab again would wipe text that is being pasted or typed there */
function chip() { try { if (typeof S === 'undefined') return; const n = used(S.projects[S.cur]), t = AIN('Customize the AI: ') + (n ? n + ' ' + (n === 1 ? 'box' : 'boxes') : 'empty'); for (const el of document.querySelectorAll('#tab-chat .chchip')) if (el.textContent.startsWith(AIN('Customize the AI: '))) { if (el.textContent !== t) el.textContent = t; el.classList.toggle('has', n > 0); } } catch (e) { } }
function mark() {
  const b = document.getElementById('cuBtn'); if (!b) return; let on = false; try { on = count(G.f) > 0 || count(own(typeof S === 'undefined' ? null : S.projects[S.cur])) > 0; } catch (e) { }
  const says = AIN('Customize the AI'); if (b.lastChild.data !== says) { b.lastChild.data = says; b.title = AIN('Say how the AI should think and write in this garden'); }
  b.classList.toggle('on', on); b.setAttribute('aria-label', AIN('Customize the AI') + (on ? ', in use' : ''));
  if (sweep()) { keep(); if (G.force && !G.dirty) changed(); }   // a project was deleted on this page: its boxes go with it
  chip();
}
/* now: the boxes on screen are drawn again whole (the person changed, or the account answered) */
function paint(now) { mark(); if (!UI.open) return; clearTimeout(UI.t); UI.t = setTimeout(() => { if (!UI.open) return; if (now) draw(); else live(); }, now ? 0 : 150); }
const state = () => { if (UI.open) live(); if (typeof renderSave === 'function') { try { renderSave(); } catch (e) { } } };

/* ============ start ============ */
load();
{ const b = document.createElement('button'); b.type = 'button'; b.id = 'cuBtn'; b.innerHTML = '<i aria-hidden="true"></i> '; b.addEventListener('click', show);
  const brand = document.querySelector('.brand'); if (brand) brand.append(b); mark(); }
if (who()) who().add({ what: ['setting', 'settings'], far: () => 0, turn });
window.addEventListener('storage', e => { if (e.key !== KEY) return; const o = stored(), j = joinAll(G, soundAll(o.by[G.who])), n = !G.sure && G.who !== '' ? layer(waiting(o)) : 0; if (j.changed) changed(); if (j.changed || n) paint(); });   // should the tab that typed it be closed before it sent it, this one does
window.addEventListener('online', () => { if (col()) retry(); });
window.addEventListener('pagehide', () => { keep(); if (G.dirty) flush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { keep(); if (G.dirty) flush(); } else if (col() && Date.now() - G.checked > 20000) pull(); });
window.__custom = { door, side, wrap, bytesOf, used, mine: pid => count(G.p[pid]), block, pack, adopted, start, show, mark, paint, count, unsaved, retry, BOXES, MARK, MAX, state: () => ({ who: G.who, sure: G.sure, f: G.f, p: G.p, state: G.state, dirty: G.dirty, pulled: G.pulled, ready: G.ready, kept: G.kept }) };
})();
