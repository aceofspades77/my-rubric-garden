/* Rubric Garden: keeping work safe when the page is open in more than one place (two devices, two tabs, or no connection for a while).

   The rule: nobody writes a whole copy over what somebody else saved. Before anything is written, what is stored is read and joined with what is
   here, and the result is written. Joining gives the same answer in any order, because every piece carries the time it was last changed:
   - a project (projectJoin): each field of its main document has a time in p.fu, each row has r.u, a deleted row stays in p.gone. Newest wins,
     piece by piece. What is newer here than in the store is sent again, so a write that got lost repairs itself;
   - a library rubric, a Lab task, a submission (list): one item is one piece. Changed in 2 places since the 2 last agreed: both versions are kept;
   - things are joined into the objects already in memory, never swapped for new ones, because the boxes on screen write into those objects.
   Times are noted by stamp(), which compares the fields with how they were a moment ago. So no code that changes a project has to know about this,
   and a field added to mainDoc() later is covered by itself.
   Around that:
   - hold() is a short lease in the account ("lock"), so 2 devices do not save in the same second. If it cannot be had, saving goes on without it;
   - a document too large for the store (256 KiB) is kept in parts (putDoc, getDoc), so nothing is cut off;
   - watch() listens, so a change made on another device shows up here by itself. paint() redraws, but waits while someone is typing.
   Loaded by index.html before its own script, which supplies S, DBX, mainDoc, joinKb and the rest. The chats (chat.js) join by message on their own. */
/* ---------- whose work this browser shows ----------
   Everything the page keeps in this browser sits under fixed names, so two people who sign in on one browser would see, and upload, each other's work.
   Nearly everyone uses the page alone, and hiding somebody's own work is far worse than showing them a stranger's. So nothing is moved or renamed.
   Beside each project, library rubric, Lab task and submission the browser notes who it belongs to (own: id -> person), and only on proof: it was made
   here by a person the platform named, or it came out of that person's account. Work from before this existed carries no name and is shown to
   everybody, as it always was. Only work that carries somebody else's name is kept back: it stays where it is in the storage, it is not sent to this
   person's account, and a line on the page says so, with a button that shows it. Work found in this person's own account is theirs whatever the note says.
   'rubric-garden-who' holds who was here last. The page starts as that person, because who is here now is only known a moment later, and without a
   sign-in never. Until then the page is out of sight for a moment (html.whoWait), so a second person does not type into the first one's project. */
(function () {
  const WHO = 'rubric-garden-who', root = document.documentElement, stores = [];
  let cur = null, me = null, open = false, waiting = false;
  try { const o = JSON.parse(localStorage.getItem(WHO) || 'null'); if (o && typeof o.cur === 'string' && o.cur) cur = o.cur; } catch (e) { }
  const as = () => me != null ? me : cur;
  /* far: this work carries the name of somebody who is not the person here. back: and it is out of sight */
  const far = o => typeof o === 'string' && o !== '' && as() != null && o !== as(), back = o => !open && far(o);
  const show = () => { if (!waiting) return; waiting = false; root.classList.remove('whoWait'); const el = document.getElementById('whoWaitNote'); if (el) el.remove(); };
  const words = (n, w) => n + ' ' + (n === 1 ? w[0] : w[1]), ORDER = ['project', 'library rubric', 'Lab task', 'submission', 'starting point'];
  /* the line on the page. Drawn again whenever what is kept back changes */
  function bar() {
    const main = document.querySelector('main'); if (!main) return; const parts = stores.map(s => [s.far(), s.what]).filter(x => x[0] > 0).sort((x, y) => ORDER.indexOf(x[1][0]) - ORDER.indexOf(y[1][0])).map(x => words(x[0], x[1])); let el = document.getElementById('whoBar');
    if (!parts.length) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 'whoBar'; el.className = 'tip'; el.setAttribute('role', 'status'); el.style.marginBottom = '1rem'; main.prepend(el); }
    const sig = parts.join() + open; if (el.dataset.sig === sig) return; el.dataset.sig = sig; el.textContent = '';
    const b = document.createElement('b'); b.textContent = open ? 'Shown from another sign-in: ' : 'Kept back: '; el.append(b, parts.join(', ') + (open ? '. This work was saved in this browser under another sign-in. It stays in this browser and is not sent to your account.' : ' saved in this browser under another sign-in. This work is not shown here and not sent to your account. '));
    if (!open) { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn sm'; btn.id = 'whoShow'; btn.textContent = 'Show this work'; btn.addEventListener('click', () => { open = true; turn(); }); el.append(btn); }
  }
  /* every store sorts its work again: what is whose has changed */
  function turn() { let changed = false; for (const s of stores) { try { if (s.turn()) changed = true; } catch (e) { setTimeout(() => { throw e; }); } } bar(); if (changed && typeof window.renderAll === 'function') { try { window.renderAll(); } catch (e) { setTimeout(() => { throw e; }); } } }
  /* the platform has said who is here (id), or that it will not say (null) */
  function set(id) {
    if (id != null && id !== '') { id = String(id); const was = as(); me = id; if (cur !== id) { cur = id; try { localStorage.setItem(WHO, JSON.stringify({ cur: id })); } catch (e) { } } if (was !== id) turn(); }
    show(); bar();
  }
  /* out of sight only where somebody was named here before and a sign-in can still answer. After 6 seconds without an answer the page shows what the last person had */
  if (cur != null && window.claude && typeof window.claude.use === 'function') {
    waiting = true; root.classList.add('whoWait'); document.head.append(Object.assign(document.createElement('style'), { textContent: 'html.whoWait body>*:not(#landing):not(#whoWaitNote){visibility:hidden!important}' }));
    setTimeout(() => { if (!waiting || !document.body || document.body.classList.contains('landing')) return; const el = document.createElement('p'); el.id = 'whoWaitNote'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:0;right:0;top:30vh;margin:0 auto;max-width:34rem;padding:1.2rem;text-align:center;font-size:1.1rem'; el.textContent = 'Waiting to learn who is signed in, so that the right work is shown.'; document.body.append(el); }, 1500);
    setTimeout(show, 6000);
  }
  /* the notes of one store (key: its name in the browser storage). own: id -> person. legacy: ids that were found without a note, which stay without one.
     All notes sit together under one name of their own ('rubric-garden-own-v1'), so a copy of the page from before this existed leaves them alone when it stores the work */
  const NOTES = 'rubric-garden-own-v1', stored = () => { try { const o = JSON.parse(localStorage.getItem(NOTES) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const book = key => { const B = { own: {}, legacy: new Set(), sh: new Set(),
    /* ids: the pieces that are in the storage now. Two different names on one piece: it is shown to both, like work without a name */
    read(ids) { const o = stored()[key] || {}; for (const id of ids) { const n = typeof o[id] === 'string' ? o[id] : ''; if (!n) { if (!B.own[id]) B.legacy.add(id); } else if (!B.own[id]) { if (!B.sh.has(id)) { B.own[id] = n; B.legacy.delete(id); } } else if (B.own[id] !== n) B.share(id); } },
    share(id) { delete B.own[id]; B.legacy.add(id); B.sh.add(id); },
    /* before storing: work that is here without a note, and was not found without one, was made here or came from this person's account. gone: ids of deleted pieces */
    save(ids, gone) {
      if (me != null) for (const id of ids) if (!B.own[id] && !B.legacy.has(id)) B.own[id] = me;
      try { const all = stored(), was = all[key] && typeof all[key] === 'object' ? all[key] : {}, m = Object.assign({}, was); for (const [id, n] of Object.entries(B.own)) { if (typeof m[id] === 'string' && m[id] && m[id] !== n) B.share(id); else m[id] = n; }
        for (const id of B.sh) delete m[id]; for (const id of gone || []) { delete m[id]; delete B.own[id]; } if (JSON.stringify(m) !== JSON.stringify(was)) { all[key] = m; localStorage.setItem(NOTES, JSON.stringify(all)); } } catch (e) { }
    },
    far: id => far(B.own[id]), back: id => back(B.own[id]) }; return B; };
  window.__who = { as, far, back, set, bar, book, add: s => { stores.push(s); }, me: () => me, isOpen: () => open };
})();

(function () {
'use strict';
const J = JSON.stringify, wait = ms => new Promise(r => setTimeout(r, ms));
const TAB = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const T = { pause: 1800, lease: 8000, again: 8000 };   // ms: quiet time before saving, length of the lease, first wait after a failure
const isObj = v => !!v && typeof v === 'object';
const col = () => { if (!DBX.col) throw { code: 'revoked', message: 'no account store' }; return DBX.col; };

/* ---------- small tools ---------- */
/* makes t the same as s, but keeps t itself and every object inside it that s still has. Lists are matched by id */
function into(t, s) {
  if (Array.isArray(t)) {
    const by = new Map(); for (const x of t) if (isObj(x) && x.id != null) by.set(x.id, x);
    const out = s.map((x, i) => { if (!isObj(x)) return x; const o = x.id != null ? by.get(x.id) : isObj(t[i]) && t[i].id == null ? t[i] : null; return o && Array.isArray(o) === Array.isArray(x) ? into(o, x) : x; });
    t.length = 0; for (const x of out) t.push(x); return t;
  }
  for (const k of Object.keys(t)) if (!(k in s)) delete t[k];
  for (const [k, v] of Object.entries(s)) t[k] = isObj(v) && isObj(t[k]) && Array.isArray(v) === Array.isArray(t[k]) ? into(t[k], v) : v;
  return t;
}
/* the same text for the same content, whatever the order of the keys */
const flat = v => Array.isArray(v) ? '[' + v.map(flat).join() + ']' : isObj(v) ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => J(k) + ':' + flat(v[k])).join() + '}' : v === undefined ? 'null' : J(v);
const sig = v => { const s = typeof v === 'string' ? v : flat(v); return s.length + ':' + hash(s); };
/* never through the middle of a character that takes 2 places */
function cut(s, n = 60000) { const out = []; let i = 0; while (i < s.length) { let j = Math.min(s.length, i + n); if (j < s.length && (s.charCodeAt(j) & 0xFC00) === 0xDC00) j--; out.push(s.slice(i, j)); i = j; } return out.length ? out : ['']; }
/* one thing at a time for each store */
const inTurn = (st, fn) => st.turn = (st.turn || Promise.resolve()).then(fn, fn);

/* ---------- reading and writing the account ---------- */
/* only an answer from the store itself counts. A copy kept from an earlier visit can be older than what another device saved */
let doubt = 0;   // when an older copy last had to do, because nothing better came. For a while after that no list is written without reading it once more
async function fresh(id, soft) {   // soft: "nothing there" is good enough from an older copy too
  for (let go = 0; ; go++) {
    let d = null, err = null; try { d = await withTimeout(col().doc(id).get(), 12000); } catch (e) { err = e; }
    if (d && !(d.metadata && d.metadata.fromCache)) return d; if (err && err.code !== 'unavailable') throw err;
    if (go >= 2) { if (d && (d.exists || soft)) { doubt = Date.now(); return d; } throw err || { code: 'unavailable', message: 'the store did not answer' }; } await wait(400 + Math.random() * 600);
  }
}
/* gen: which lease the reading before this was done under. If that lease ran out on the way, what was read is no longer certain, and the whole save starts over */
async function put(id, data, gen) {
  for (let go = 0; ; go++) {
    await hold(); if (gen != null && LOCK.gen !== gen) throw { code: 'again', message: 'the lease ran out on the way' };
    try { await col().doc(id).set(data); return; } catch (e) { if (go || !e || e.code !== 'unavailable') throw e; await wait(700 + Math.random() * 900); }
  }
}
const del = id => col().doc(id).delete();

/* the lease. The other device waits its turn. It is given back by asking for the shortest one, since there is no other way. LOCK.gen goes up each time it is had anew */
const LOCK = { n: 0, until: 0, off: false, ending: null, gen: 0, ttl: T.lease };   // ttl: how long a lease is asked for. It grows on a slow connection, where the reads between 2 writes take longer than the usual lease, so a save would start over for ever
async function hold() {
  if (!LOCK.n || LOCK.off || LOCK.until - Date.now() > LOCK.ttl * 0.4) return; if (LOCK.ending) await LOCK.ending; let misses = 0;
  for (const end = Date.now() + 25000; ;) {
    const t0 = Date.now(); let a; try { a = await withTimeout(col().doc('lock').acquire({ holder: TAB, ttlMs: LOCK.ttl }), 8000); }
    catch (e) { if (!e || !['unavailable', 'resource_exhausted'].includes(e.code)) { LOCK.off = true; return; } if (misses++) return; await wait(500); continue; }
    if (a && a.acquired) { if (LOCK.until <= Date.now()) LOCK.gen++; const had = LOCK.ttl; LOCK.until = t0 + had; LOCK.ttl = Math.min(30000, Math.max(T.lease, (Date.now() - t0) * 12)); if (LOCK.ttl > had * 1.5 && Date.now() < end) continue; return; } if (Date.now() > end) return;
    const left = Date.parse((a && a.expiresAt) || '') - Date.now(); await wait(Math.min(3000, Math.max(200, left || 0)) + Math.random() * 200);
  }
}
/* is the lease held right now? Where it is not, a list is read once more right before it is written */
const leased = () => LOCK.n > 0 && LOCK.until > Date.now() + 300 && Date.now() - doubt > 15000;
/* runs fn(gen) while no other device is saving */
async function locked(fn) {
  LOCK.n++; try { await hold(); return await fn(LOCK.gen); }
  finally { if (!--LOCK.n && LOCK.until > Date.now()) { LOCK.until = 0; try { LOCK.ending = col().doc('lock').acquire({ holder: TAB, ttlMs: 1000 }).then(() => { }, () => { }).then(() => { LOCK.ending = null; }); } catch (e) { } } }
}

/* a document of any size. A small one is stored as it is, as it always was. A large one goes in parts, and the document itself says which.
   Every save makes parts of its own (rev), which nobody else ever writes to, and only then points to them. The parts of the version before stay until
   the save after, for a device that is still reading them. So a device that is closed half-way through leaves everything whole */
const rev = () => Math.random().toString(36).slice(2, 8);
const PARTS = {};   // id -> { r, n: the parts in use; p, pn: those of the version before }, as far as known
const partsOf = o => o && o.__parts ? { r: o.r, n: o.__parts, p: o.p || '', pn: o.pn || 0 } : { r: '', n: 0, p: '', pn: 0 };
const dropParts = async (id, q, n) => { for (let k = 0; q && k < n; k++) await del(id + '~' + q + '-' + k); };
const partsKnown = async id => PARTS[id] || (PARTS[id] = partsOf(await fresh(id, true).then(d => d.exists ? d.data() : null)));
async function putDoc(id, obj, gen) {
  const was = await partsKnown(id);
  if (bytes(obj) < 200000) { await put(id, obj, gen); PARTS[id] = partsOf(null); await dropParts(id, was.r, was.n); await dropParts(id, was.p, was.pn); return; }
  const s = J(obj), p = cut(s), q = rev(); for (let k = 0; k < p.length; k++) await put(id + '~' + q + '-' + k, { s: p[k] }, gen);
  await put(id, { v: 1, __parts: p.length, h: hash(s), r: q, p: was.r, pn: was.n }, gen); PARTS[id] = { r: q, n: p.length, p: was.r, pn: was.n }; await dropParts(id, was.p, was.pn);
}
async function getDoc(id) {
  for (let go = 0; ; go++) {
    const d = await fresh(id), o = d.exists ? clone(d.data()) : null; PARTS[id] = partsOf(o); if (!o || !o.__parts) return o;
    const s = (await Promise.all([...Array(o.__parts)].map((_, k) => fresh(id + '~' + o.r + '-' + k)))).map(x => x.exists ? x.data().s || '' : '').join(''); if (hash(s) === o.h) return JSON.parse(s);
    if (go >= 4) throw { code: 'unavailable', message: 'another device is still writing' }; await wait(400 + Math.random() * 500);
  }
}
async function delDoc(id) { const was = await partsKnown(id); await dropParts(id, was.r, was.n); await dropParts(id, was.p, was.pn); await del(id); delete PARTS[id]; }

/* ---------- a project: the time of each field ---------- */
const SIGS = new Map(), STALE = new Set();   // project id -> how its fields were when last looked at; projects touched since then
const DIGEST = '@digest', GUARD = '@guard';   // two fields that live in documents of their own, next to the main one
function fields(p) { const d = mainDoc(p); delete d.v; delete d.fu; d[DIGEST] = p.digest || []; d[GUARD] = p.guard || ''; return d; }
const sigs = p => { const f = fields(p), o = {}; for (const k of Object.keys(f)) o[k] = sig(f[k]); return o; };
/* from here on a change counts from how the project is now */
function base(p) { if (!p.fu) p.fu = {}; SIGS.set(p.id, sigs(p)); STALE.delete(p.id); }
function stamp(p) {
  const was = SIGS.get(p.id); if (!was) { base(p); return; } STALE.delete(p.id);
  const now = sigs(p), t = Date.now(); p.fu = p.fu || {}; for (const k of Object.keys(now)) if (now[k] !== was[k]) p.fu[k] = Math.max(t, (p.fu[k] || 0) + 1); SIGS.set(p.id, now);
}
const stampAll = () => { for (const id of [...STALE]) { const p = S.projects[id]; if (p) stamp(p); else STALE.delete(id); } };
/* a project from before fields had times: if it holds changes the account has not seen, they count from its last change */
const adopt = p => { if (!p.fu) p.fu = { '*': (p.updated || 0) > (p.syncedAt || 0) ? p.updated || 0 : 0 }; base(p); };
const timeOf = (p, k) => (p.fu && (p.fu[k] || p.fu['*'])) || 0;
const sorted = a => Array.isArray(a) ? [...a].sort((x, y) => String(x.id) < String(y.id) ? -1 : 1) : null;
const kbSig = p => flat([sorted(p.kb), sorted(p.gp), [...(p.kgone || [])].sort(), p.inst || '']);

/* joins R into L. Says whether L changed, and which parts of L the other side does not have yet. near: R comes from this browser and may be a shortened copy */
function projectJoin(L, R, near) {
  stamp(L); const ahead = new Set(); let changed = false; const A = fields(L), B = fields(R), fbL = (L.fb || []).slice(), fbGone = [...new Set([...(L.fbGone || []), ...(R.fbGone || [])])].sort().slice(-300);   // sorted, so that 2 devices write the same list
  /* file notes that were cut short in a full browser (cut: true): where the other copy has the whole notes on that file, they are put back after the join. They are sent on only when the account is the one without them */
  let heal = null; const whole = (w, c) => typeof w.text === 'string' && w.text.startsWith(String(c.text || '')) && flat([w.facts, w.size]) === flat([c.facts, c.size]);   // the same reading of the same file, not an older one under the same name
  if (!(near && R.thin)) { const cutOf = l => new Map((l || []).filter(d => d && d.cut).map(d => [d.name, d])), cl = cutOf(A[DIGEST]), cr = cutOf(B[DIGEST]);
    if (cl.size || cr.size) { heal = new Map(); for (const d of B[DIGEST] || []) if (d && !d.cut && cl.has(d.name) && whole(d, cl.get(d.name))) heal.set(d.name, [clone(d), false]); for (const d of A[DIGEST] || []) if (d && !d.cut && cr.has(d.name) && !heal.has(d.name) && whole(d, cr.get(d.name))) heal.set(d.name, [clone(d), true]); } }
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (near && k === DIGEST && R.thin) continue; const x = timeOf(L, k), y = timeOf(R, k);
    if (sig(A[k]) === sig(B[k])) { if (y > x) L.fu[k] = y; continue; }
    if (y > x || (y === x && !(x === 0 && (L.updated || 0) > (R.updated || 0)))) { const q = k === DIGEST ? 'digest' : k === GUARD ? 'guard' : k, v = R[q]; L[q] = isObj(v) && isObj(L[q]) && Array.isArray(v) === Array.isArray(L[q]) ? into(L[q], v) : v; L.fu[k] = y; changed = true; }
    else ahead.add(k === DIGEST ? 'digest' : k === GUARD ? 'kb' : 'main');
  }
  if (heal && heal.size) (L.digest || []).forEach((d, i) => { const w = d && d.cut && heal.get(d.name); if (!w || !whole(w[0], d)) return; L.digest[i] = w[0]; changed = true; if (w[1]) { ahead.add('digest'); L.fu[DIGEST] = Math.max(Date.now(), timeOf(L, DIGEST) + 1); } });
  /* her comments for Claude: both lists become one, so 2 devices can each add one. A comment removed on either stays removed */
  { const m = new Map([...fbL, ...(R.fb || [])].map(c => [c.id, c])), all = [...m.values()].filter(c => !fbGone.includes(c.id)).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-60); if (sig(all) !== sig(L.fb || [])) L.fb = all; if (sig(fbGone) !== sig(L.fbGone || [])) L.fbGone = fbGone; if (sig(all) !== sig(fbL)) changed = true; if (sig(all) !== sig(R.fb || []) || sig(fbGone) !== sig(R.fbGone || [])) ahead.add('main'); }
  /* rows */
  const mineGone = new Set(L.gone || []), gone = new Set([...mineGone, ...(R.gone || [])]), had = L.rows.length, by = new Map(L.rows.map(r => [r.id, r])), seen = new Set(); let added = false;
  L.rows = L.rows.filter(r => !gone.has(r.id)); if (L.rows.length !== had) changed = true;
  for (const r of R.rows) {
    seen.add(r.id); if (gone.has(r.id)) { if (mineGone.has(r.id)) ahead.add('c:' + (r.c || 0)); continue; }
    const o = by.get(r.id); if (!o) { L.rows.push(r); changed = added = true; } else if ((r.u || 0) > (o.u || 0)) { if (flat(o) !== flat(r)) { into(o, r); changed = true; } } else if (flat(o) !== flat(r)) { if ((o.u || 0) > (r.u || 0)) ahead.add('c:' + (o.c || 0)); else { into(o, r); changed = true; } }
  }
  for (const r of L.rows) if (!seen.has(r.id)) ahead.add('c:' + (r.c || 0));
  if (added) L.rows.sort((a, b) => (a.t || 0) - (b.t || 0)); L.gone = [...gone]; L.nchunk = Math.max(L.nchunk || 1, R.nchunk || 1);
  /* knowledge, grader pictures, chat instructions */
  const was = kbSig(L), k = joinKb(L, R); for (const q of ['kb', 'gp']) L[q] = Array.isArray(k[q]) && Array.isArray(L[q]) ? into(L[q], k[q]) : k[q]; L.kgone = k.kgone; L.inst = k.inst; L.instAt = k.instAt;
  const is = kbSig(L); if (is !== was) changed = true; if (is !== kbSig(R)) ahead.add('kb');
  /* ideas are not in the account. From another tab come the ideas this one does not have, sentence by sentence: an idea both have stays as it is here, and one cleared away in either tab (igone) stays away */
  if (near) {
    const ig = [...new Set([...(L.igone || []), ...(R.igone || [])])].slice(-3000), away = new Set(ig); if (ig.length !== (L.igone || []).length) L.igone = ig; L.ideas = L.ideas || {};
    for (const list of Object.values(L.ideas)) if (Array.isArray(list)) for (let i = list.length - 1; i >= 0; i--) if (list[i] && away.has(list[i].id) && !list[i].added) { list.splice(i, 1); changed = true; }
    for (const [q, list] of Object.entries(R.ideas || {})) { if (!Array.isArray(list)) continue; const mine = L.ideas[q] || (L.ideas[q] = []), has = new Set(mine.map(i => i && i.id)); for (const i of list) if (i && !has.has(i.id) && !away.has(i.id)) { mine.push(i); changed = true; } }
  }
  L.updated = Math.max(L.updated || 0, R.updated || 0, ahead.size && !near ? Math.max(Date.now(), (R.updated || 0) + 1) : 0); base(L); return { changed, ahead };
}

/* ---------- several tabs of one browser share its storage: a small mark beside each entry says which tab wrote it last ---------- */
const MARK = {}; let marks = 0;
const markOf = key => { try { return localStorage.getItem(key + '-by'); } catch (e) { return null; } };
const theirs = key => { const m = markOf(key); return m !== null && m !== MARK[key]; };
const took = key => { MARK[key] = markOf(key); };
const wrote = key => { const m = TAB + ':' + (++marks); localStorage.setItem(key + '-by', m); MARK[key] = m; };

/* ---------- lists: library rubrics, Lab tasks, submissions ----------
   o: st (the module's own state: items under st[o.map], order, deleted, dirty, n), key (browser storage), idx and pre (names in the account),
      name(x), rename(x, s), meta(x), more() and take(o) for anything kept beside the items, gone(id), show(), note(), after() */
const LISTS = [], WHO = window.__who, WHAT = { items: ['library rubric', 'library rubrics'], tasks: ['Lab task', 'Lab tasks'], subs: ['submission', 'submissions'] };
function list(o) {
  const st = o.st; Object.assign(st, { seen: st.seen || {}, loose: [], skip: {}, err: '', full: false, ixDirty: false, fails: 0, timer: 0 }); const all = () => st[o.map];
  /* work that carries somebody else's name (the top of this file): aside holds it as it was stored, and it is stored again unchanged. Nothing of it goes to the account */
  const bk = WHO.book(o.key), aside = st.aside = {}; let asideSeen = {}, asideOrder = []; { const add = st.dirty.add.bind(st.dirty); st.dirty.add = id => { if (!bk.far(id)) add(id); return st.dirty; }; }
  function sortOut() {
    let ch = false; for (const id of Object.keys(all())) if (bk.back(id)) { aside[id] = all()[id]; if (st.seen[id] != null) asideSeen[id] = st.seen[id]; delete all()[id]; st.dirty.delete(id); if (o.gone) o.gone(id); ch = true; }
    for (const [id, x] of Object.entries(aside)) { if (bk.back(id)) continue; if (all()[id] || st.deleted.includes(id)) { delete aside[id]; continue; } if (o.ok && !o.ok(x)) continue; delete aside[id]; all()[id] = x; if (asideSeen[id] != null) st.seen[id] = asideSeen[id]; ch = true; }
    for (const id of [...st.dirty]) if (bk.far(id)) st.dirty.delete(id); if (ch) tidy(); return ch;
  }
  const plain = x => { const c = Object.assign({}, x); delete c.updated; return flat(c); };
  const forget = id => { if (!all()[id]) return false; delete all()[id]; st.dirty.delete(id); if (o.gone) o.gone(id); return true; };
  const tidy = () => { st.order = st.order.filter((id, i, a) => all()[id] && a.indexOf(id) === i); for (const id of Object.keys(all())) if (!st.order.includes(id)) st.order.push(id); };

  /* --- this browser --- */
  function takeLocal() {   // what another tab stored since this one last looked
    if (st.loaded && !theirs(o.key)) return false; let d = null, changed = false, ahead = false; try { d = JSON.parse(localStorage.getItem(o.key) || 'null'); } catch (e) { } took(o.key); const start = !st.loaded; st.loaded = true; if (!d || d.v !== 1) return false; if (start && Array.isArray(d.loose)) st.loose = d.loose;
    st.deleted = [...new Set([...(d.deleted || []), ...st.deleted])]; const del = new Set(st.deleted), them = d[o.map] || {}; for (const id of del) if (forget(id)) changed = true;
    bk.read(Object.keys(them)); const was = Object.assign({}, aside); for (const id of Object.keys(aside)) delete aside[id]; asideOrder = (d.order || []).slice();   // one set aside in this tab that the storage does not have yet, or has an older one of, stays
    for (const [id, x] of Object.entries(was)) if (!them[id] && !del.has(id) && bk.back(id)) aside[id] = x;
    for (const [id, x] of Object.entries(them)) { if (!isObj(x) || del.has(id)) continue; const L = all()[id]; if (!L && bk.back(id)) { const mine = was[id] && (was[id].updated || 0) > (x.updated || 0); aside[id] = mine ? was[id] : x; if (!mine) { delete asideSeen[id]; if (d.seen && d.seen[id] != null) asideSeen[id] = d.seen[id]; } continue; } if (!L) { if (o.ok && !o.ok(x)) continue; all()[id] = x; changed = true; if (d.seen && d.seen[id] != null) st.seen[id] = d.seen[id]; } else if ((x.updated || 0) > (L.updated || 0)) { into(L, x); if (d.seen && d.seen[id] != null) st.seen[id] = d.seen[id]; changed = true; } else if ((L.updated || 0) > (x.updated || 0)) ahead = true; }
    if (sortOut()) changed = true; for (const id of Object.keys(all())) if (!them[id]) ahead = true; st.order = [...(d.order || []).filter(id => all()[id]), ...st.order]; tidy(); if (o.take) o.take(d); if (ahead) saveSoon();
    /* the other tab sends its changes to the account itself. Should it be closed before that, this one does it */
    if (changed && st.ready) { clearTimeout(st.lag); st.lag = setTimeout(sync, 20000); } return changed;
  }
  function store() {
    clearTimeout(st.lsT); if (takeLocal()) paint(); const was = st.full;
    bk.save(Object.keys(all()), st.deleted); const held = Object.keys(aside).length > 0;
    try { localStorage.setItem(o.key, J(Object.assign({ v: 1, [o.map]: held ? Object.assign({}, aside, all()) : all(), order: held ? [...st.order, ...asideOrder.filter(id => aside[id])] : st.order, deleted: st.deleted.slice(-3000), seen: held ? Object.assign({}, asideSeen, st.seen) : st.seen, loose: st.loose.slice(-200) }, o.more ? o.more() : {}))); wrote(o.key); st.full = false; } catch (e) { st.full = true; } WHO.bar();
    if (st.full !== was) o.note(); return !st.full;
  }
  const saveSoon = () => { clearTimeout(st.lsT); st.lsT = setTimeout(store, 350); };

  /* --- the account --- */
  /* like a large document, each save of an item has parts of its own: m.r names them, m.p those of the version before. Items from before that have one set without a name */
  const part = (id, q, k) => o.pre + id + '-' + (q ? q + '-' : '') + k, wipe = async (id, q, n) => { for (let k = 0; k < n; k++) await del(part(id, q, k)); };
  async function read(id, m) {   // null: there is something, but it cannot be used
    const s = (await Promise.all([...Array(Math.max(1, m.n || 1))].map((_, k) => fresh(part(id, m.r, k))))).map(d => d.exists ? d.data().s || '' : '').join(''); if (m.h && hash(s) !== m.h) throw { code: 'again', message: 'the list changed while it was read' };
    try { const x = JSON.parse(s); return isObj(x) && (!o.ok || o.ok(x)) ? x : null; } catch (e) { return null; }
  }
  async function pull() {   // takes in what the account holds, and notes what it does not have yet
    const d = await fresh(o.idx), ix = d.exists ? clone(d.data()) : { v: 1, items: {}, deleted: [] }; ix.items = ix.items || {}; let changed = false; const has = new Set(ix.deleted || []);
    for (const id of st.deleted.slice(-3000)) if (!has.has(id) || ix.items[id]) st.ixDirty = true; st.deleted = [...new Set([...has, ...st.deleted])]; const del = new Set(st.deleted); for (const id of del) if (forget(id)) changed = true;
    { let sh = false; for (const id of Object.keys(ix.items)) if (bk.far(id)) { bk.share(id); sh = true; } if (sh && sortOut()) changed = true; }   // in this person's own account: theirs too, whatever the note says
    if (o.take && o.take(ix)) changed = true;
    for (const [id, m] of Object.entries(ix.items)) {
      if (!isObj(m) || del.has(id)) continue; let L = all()[id]; st.n[id] = m.n || 1;
      /* a time before the one seen here is no news: the list was overwritten with an older one, so what is here is sent again */
      const known = () => st.seen[id] != null, away = !L || (m.updated || 0) > (known() ? st.seen[id] : L.updated || 0), here = () => known() ? L.updated !== st.seen[id] : (L.updated || 0) > (m.updated || 0);
      if (!away) { if (here() || (known() && (m.updated || 0) < st.seen[id])) st.dirty.add(id); else st.seen[id] = m.updated; continue; }
      const R = await read(id, m); if (!R) { st.skip[id] = m.updated; if (L) st.dirty.add(id); continue; }   // listed, but its content is gone or damaged: not looked for again and again
      L = all()[id]; if (st.deleted.includes(id)) continue;
      if (!L) { all()[id] = R; st.seen[id] = m.updated; changed = true; continue; }
      if (!here()) { into(L, R); L.updated = m.updated; st.seen[id] = m.updated; changed = true; continue; }
      if (plain(L) === plain(R)) { st.seen[id] = m.updated; if (L.updated !== m.updated) st.dirty.add(id); continue; }
      /* changed here and there: the newer one stays, the other becomes a rubric, task or submission of its own */
      const newer = (L.updated || 0) >= (R.updated || 0), other = clone(newer ? R : L), what = o.name(L); other.id = o.id(); other.updated = Date.now(); o.rename(other, what + ' (other copy)'); all()[other.id] = other; st.order.push(other.id); st.dirty.add(other.id);
      if (newer) st.dirty.add(id); else into(L, R); st.seen[id] = m.updated; changed = true; toast('"' + clip(what, 60) + '" was changed on 2 devices at once. Both versions are kept: the other one is called "' + clip(o.name(other), 70) + '".');
    }
    for (const id of Object.keys(all())) if (!isObj(ix.items[id])) st.dirty.add(id);
    st.order = [...st.order.filter(id => !(ix.order || []).includes(id)), ...(ix.order || [])]; tidy(); st.remote = ix; st.ready = true; return changed;
  }
  const differs = () => { const ix = st.heard; return !!ix && (Object.entries(ix.items || {}).some(([id, m]) => isObj(m) && !st.deleted.includes(id) && m.updated !== st.seen[id] && m.updated !== st.skip[id]) || (ix.deleted || []).some(id => all()[id])); };
  function fail(e, ids) { for (const id of ids || []) st.dirty.add(id); clearTimeout(st.timer); if (e && e.code === 'again' && st.fails++ < 6) { st.timer = setTimeout(flush, 150 + Math.random() * 400); return; } st.err = (e && e.code) || 'error'; st.timer = setTimeout(flush, Math.min(60000, T.again * 2 ** st.fails++)); }
  /* only looks. Resolves to true when something new came in */
  const sync = () => { if (!DBX.col) return Promise.resolve(false); return inTurn(st, async () => { let changed = false; st.syncing = true; try { changed = await pull(); st.err = ''; st.fails = 0; } catch (e) { fail(e); } st.syncing = false; if (changed) { store(); paint(); } o.note(); if (st.ready) hear(); if (o.after && await o.after()) paint(); if (st.dirty.size || st.ixDirty) soon(100); return changed; }); };
  function flush() {
    clearTimeout(st.timer); if (!DBX.col || st.waiting) return st.turn; st.waiting = true;
    return inTurn(st, async () => {
      st.waiting = false; if (!DBX.col) return; st.busy = true; o.note(); let ids = [], changed = false;
      try {
        await locked(async gen => {
          changed = await pull(); if (!st.dirty.size && !st.ixDirty) return; let ix = st.remote; const done = [], news = {}; ids = [...st.dirty]; st.dirty.clear(); st.ixDirty = false;
          for (const [id, q, n] of st.loose.splice(0)) { const m = ix.items[id] || {}; if (m.r !== q && m.p !== q) await wipe(id, q, n); }   // parts of a save that was broken off
          for (const id of ids) {
            const x = all()[id]; if (!x) continue; const at = x.updated, s = J(x), parts = cut(s), q = rev(); st.loose.push([id, q, parts.length]);
            for (let k = 0; k < parts.length; k++) await put(part(id, q, k), { s: parts[k] }, gen); news[id] = Object.assign(o.meta ? o.meta(x) : {}, { updated: at, n: parts.length, h: hash(s), r: q }); done.push([id, at]);
          }
          if (!leased()) { const d = await fresh(o.idx), was = ix; if (d.exists) { ix = clone(d.data()); ix.items = ix.items || {}; for (const id of Object.keys(news)) if ((ix.items[id] || {}).r !== (was.items[id] || {}).r || (ix.items[id] || {}).updated !== (was.items[id] || {}).updated) { delete news[id]; st.dirty.add(id); } } }   // somebody else wrote this one meanwhile: next time round
          const old = {}; for (const id of Object.keys(news)) { const m = old[id] = ix.items[id] || {}; if (m.r) Object.assign(news[id], { p: m.r, pn: m.n || 1 }); ix.items[id] = news[id]; st.n[id] = news[id].n; } st.remote = ix;
          const swept = st.deleted.filter(id => ix.items[id]); Object.assign(ix, { v: 1, order: st.order.filter(id => ix.items[id] && !swept.includes(id)), deleted: [...new Set([...(ix.deleted || []), ...st.deleted])].slice(-3000) }, o.more ? o.more() : {}); await put(o.idx, ix, gen);
          for (const [id, at] of done) if (news[id]) st.seen[id] = at; ids = []; st.loose = st.loose.filter(([id, q]) => !(news[id] && news[id].r === q));
          for (const id of Object.keys(news)) { const m = old[id]; if (m.p) await wipe(id, m.p, m.pn || 1); else if (!m.r && m.n) await wipe(id, '', m.n); }
          if (swept.length) { try { for (const id of swept) { const m = ix.items[id]; if (m.p) await wipe(id, m.p, m.pn || 1); await wipe(id, m.r, m.n || 1); delete ix.items[id]; delete st.seen[id]; } } finally { await put(o.idx, ix, gen); } }
        }); st.err = ''; st.fails = 0;
      } catch (e) { fail(e, ids); }
      st.busy = false; store(); if (changed) paint(); o.note(); if (!st.err && (st.dirty.size || differs())) soon();
    });
  }
  const soon = ms => { clearTimeout(st.timer); st.timer = setTimeout(flush, ms == null ? T.pause : ms); };
  const touch = x => { x.updated = Math.max(Date.now(), (x.updated || 0) + 1); saveSoon(); if (DBX.col) { st.dirty.add(x.id); st.fails = 0; soon(); } o.note(); };
  function drop(ids) { ids = ids.filter(id => all()[id] || st.n[id]); if (!ids.length) return; for (const id of ids) { forget(id); if (!st.deleted.includes(id)) st.deleted.push(id); } st.ixDirty = true; tidy(); store(); o.note(); if (DBX.col) soon(50); }
  function hear() { if (st.hearing || !DBX.col || typeof DBX.col.doc(o.idx).onSnapshot !== 'function') return; st.hearing = true; try { DBX.col.doc(o.idx).onSnapshot(d => { if (d.metadata && (d.metadata.fromCache || d.metadata.hasPendingWrites)) return; st.heard = d.exists ? d.data() : null; if (st.ready && !st.busy && !st.syncing && differs()) sync(); }, () => { st.hearing = false; }); } catch (e) { st.hearing = false; } }
  const me = { st, key: o.key, load: takeLocal, takeLocal, store, saveSoon, sync, flush, touch, drop, hear, state: () => st.full && !DBX.col ? 'full' : !DBX.col ? 'here' : st.err ? 'error' : !st.ready ? 'wait' : st.dirty.size || st.busy || st.ixDirty ? 'busy' : 'ok' };
  WHO.add({ what: WHAT[o.map] || ['saved piece', 'saved pieces'], far: () => Object.keys(aside).length + Object.keys(all()).filter(bk.far).length, turn: () => { const ch = sortOut(); if (ch) store(); return ch; } });
  LISTS.push(me); return me;
}

/* ---------- drawing: not under somebody's fingers ---------- */
let paintT = 0, typed = 0, atFocus = null;
document.addEventListener('focusin', e => { const a = e.target; atFocus = a && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName) && a.closest('main') ? { a, v: a.value, at: Date.now() } : null; });
document.addEventListener('input', () => { typed = Date.now(); }, true);
/* true while a box in the page is being filled in: typed in within the last 3 seconds, or holding text that is only taken over when it is left */
const typing = () => { const a = document.activeElement; if (!a || !/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName) || !a.closest('main') || a.type === 'checkbox') return false; return Date.now() - typed < 3000 || !!(atFocus && atFocus.a === a && (atFocus.v !== a.value || (a.tagName === 'SELECT' && Date.now() - atFocus.at < 12000))); };   // a list that was just opened may still be open
function paint() { clearTimeout(paintT); paintT = setTimeout(() => { if (typing() || document.querySelector('#modal.on')) { paint(); return; }   /* tried again until the box is left */ try { window.renderAll(); } catch (e) { setTimeout(() => { throw e; }); } }, 300); }

/* ---------- all of it together ---------- */
/* back after a pause (the page was hidden, or the connection was gone): look at everything again, and send what waits */
function wake() { if (!DBX.col) return; dbSync(false).then(() => { if (DBX.dirty.size || DBX.ixDirty) dbFlush(); }); for (const l of LISTS) if (l.st.ready || l.st.err || l.st.dirty.size) l.sync(); }
/* listen for other devices */
function watch() {
  for (const l of LISTS) if (l.st.ready) l.hear(); if (DBX.hearing || !DBX.col || typeof DBX.col.doc('index').onSnapshot !== 'function') return; DBX.hearing = true;
  try { DBX.col.doc('index').onSnapshot(d => { if (d.metadata && (d.metadata.fromCache || d.metadata.hasPendingWrites)) return; DBX.heard = d.exists ? d.data() : null; if (!DBX.busy && news()) dbSync(false); }, () => { DBX.hearing = false; }); } catch (e) { DBX.hearing = false; }
}
/* does the account hold something about the projects that this page has not taken in? */
const news = () => { const ix = DBX.heard; return !!ix && (Object.entries(ix.projects || {}).some(([id, m]) => isObj(m) && !DBX.deleted.includes(id) && m.updated !== DBX.skip[id] && (!S.projects[id] || m.updated !== S.projects[id].syncedAt)) || (ix.deleted || []).some(id => S.projects[id] && S.projects[id].syncedAt)); };
window.addEventListener('online', wake);
window.addEventListener('storage', e => { if (!e.key || !e.key.endsWith('-by')) return; const k = e.key.slice(0, -3); if (typeof LS_KEY !== 'undefined' && k === LS_KEY) { if (lsTake()) paint(); } for (const l of LISTS) if (l.key === k && l.takeLocal()) paint(); });
window.__sync = { T, into, flat, sig, cut, inTurn, fresh, put, del, locked, leased, putDoc, getDoc, delDoc, base, stamp, stampAll, adopt, stale: id => STALE.add(id), forget: id => { SIGS.delete(id); STALE.delete(id); }, projectJoin, theirs, took, wrote, list, lists: LISTS, paint, typing, wake, watch, news, DIGEST, GUARD };
})();
