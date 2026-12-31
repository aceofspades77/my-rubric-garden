/* Rubric Garden on Lovable.
   The page in this folder was written for claude.ai, where it asks the platform for its services with window.claude.use(name).
   This file gives it the same services here, so the page itself stays exactly as it is and a newer version of it can simply be copied over this one.
   The signed-in app around this frame does the talking: it puts window.__garden there (src/lib/garden-host.ts) before the frame opens.
     db         documents of the signed-in person (table garden_docs), in the path data/users/<id>/<document>
     sample     questions to Claude, through /api/ask
     assets     pictures and short videos for graders (private bucket garden-files), shown at /_blob/<id>
     user, downloads
     mcp        the Google connection: not here yet, so the page says that it cannot reach it
   index.html loads this file first of all. That line is the only change to the page. */
(function () {
'use strict';
let host = null; try { host = window.parent.__garden || null; } catch (e) { /* somebody else's site is around this frame */ }
if (!host) {   // opened by its own address: nothing here works without a sign-in, so go to the app and run nothing of the page
  let framed = true; try { framed = window.parent !== window && !!window.parent.location.href; } catch (e) { framed = false; }
  document.write(framed ? '<p style="font:18px/1.5 system-ui;padding:2rem">Rubric Garden did not open. Reload the page.</p><plaintext hidden>' : '<plaintext hidden>');
  if (!framed) location.replace('/garden' + location.hash); return;
}

const fail = (code, message, more) => Object.assign(new Error(message || code), { code }, more);
/* an answer of the app around the frame comes from another window, so its errors are made anew here */
const tell = p => p.catch(e => { throw fail((e && e.code) || 'upstream_error', String((e && e.message) || e || ''), e && e.text != null ? { text: e.text } : undefined); });
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ================= db ================= */
const MAX = 262144, ID = /^[A-Za-z0-9_\-.~:@+]{1,200}$/, HOME = 'data/users/' + host.userId;
const size = s => new TextEncoder().encode(s).length;
const freeze = v => { if (v && typeof v === 'object') { for (const x of Object.values(v)) freeze(x); Object.freeze(v); } return v; };
const META = Object.freeze({ fromCache: false, hasPendingWrites: false });
function snap(id, json) { const has = json != null; let d, read = false; return Object.freeze({ id, exists: has, metadata: META, data() { if (has && !read) { d = freeze(JSON.parse(json)); read = true; } return d; } }); }
function parts(path, even) {
  const q = String(path).split('/'); if ((q.length % 2 === 0) !== even || q.some(x => !ID.test(x) || x === '.' || x === '..')) throw new TypeError('This is not a path of a ' + (even ? 'document' : 'collection') + ': ' + path);
  return q;
}
/* the only place there is: the documents of the person who is signed in */
const mine = path => { const q = parts(path, true); if (q.length !== 4 || q.slice(0, 3).join('/') !== HOME) throw fail('permission_denied', 'Only your own documents are kept here.'); return q[3]; };

/* who listens to which document. A change made in this window is told at once. One made on another device is seen within a quarter of a minute, or as soon as this window is looked at again */
const subs = new Map(), GONE = 'gone';
const told = (id, json, at) => { for (const s of [...(subs.get(id) || [])]) if (s.at !== at) { s.at = at; s.next(snap(id, json)); } };
let checking = null;
const check = () => checking || (checking = (async () => {
  const ids = [...subs.keys()]; if (!ids.length) return; const now = await host.stamps(ids);
  for (const id of ids) { const at = now[id] || GONE; if ([...(subs.get(id) || [])].every(s => s.at === at || s.at === null)) continue; const d = await host.get(id); told(id, d ? d.json : null, d ? d.at : GONE); }
})().catch(() => { /* no connection: the next look brings it */ }).finally(() => { checking = null; }));
setInterval(() => { if (document.visibilityState === 'visible') check(); }, host.every || 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); }); window.addEventListener('online', () => check()); window.addEventListener('focus', () => check());

function doc(path) {
  const id = parts(path, true)[path.split('/').length - 1], at = f => (async () => f(mine(path)))();
  const get = () => tell(at(async id => { const d = await host.get(id); return snap(id, d ? d.json : null); }));
  const set = data => tell(at(async id => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw fail('invalid_argument', 'A document is an object.'); const json = JSON.stringify(data);
    if (size(json) > MAX) throw fail('invalid_argument', 'This document is over 256 KiB.'); told(id, json, await host.set(id, json));
  }));
  return Object.freeze({
    id, path, get, set,
    update: data => tell(at(async id => { const d = await host.get(id); if (!d) throw fail('invalid_argument', 'There is no such document.'); await set(Object.assign(JSON.parse(d.json), data)); })),
    delete: () => tell(at(async id => { await host.remove(id); told(id, null, GONE); })),
    acquire: o => tell(at(async id => {
      const ttl = Math.min(600000, Math.max(1000, (o && o.ttlMs) || 30000)), r = await host.lock(id, String((o && o.holder) || ''), ttl), expiresAt = new Date(Date.now() + r.left).toISOString();
      return r.mine ? { acquired: true, holder: o.holder, version: r.turn, expiresAt } : { acquired: false, expiresAt };
    })),
    onSnapshot(next, fail) {
      const s = { next, at: null }; let stop = false; const list = subs.get(id) || new Set(); list.add(s); subs.set(id, list);
      (async () => {
        for (let go = 0; !stop; go++) {   // the first look goes on until it is answered
          try { const d = await host.get(mine(path)); if (stop) return; const at = d ? d.at : GONE; if (s.at === null) { s.at = at; next(snap(id, d ? d.json : null)); } return; }
          catch (e) { if (e && e.code === 'unavailable') { await wait(Math.min(30000, 1000 * 2 ** go)); continue; } stop = true; list.delete(s); if (fail) fail(e); return; }
        }
      })();
      return () => { stop = true; list.delete(s); if (!list.size && subs.get(id) === list) subs.delete(id); };
    },
    collection: name => collection(path + '/' + name)
  });
}
function collection(path) {
  parts(path, false); const own = path === HOME;
  const get = () => tell((async () => { if (!own) throw fail('permission_denied', 'Only your own documents are kept here.'); const docs = (await host.list()).map(d => snap(d.id, d.json)); return Object.freeze({ docs, size: docs.length, empty: !docs.length, metadata: META }); })());
  return Object.freeze({ path, get, doc: id => doc(path + '/' + (id || crypto.randomUUID())) });
}

/* ================= sample ================= */
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^[^,]*,/, '')); r.onerror = () => no(fail('image_rejected', 'This picture could not be read.')); r.readAsDataURL(blob); });
const PICS = { maxCount: 6, maxBytes: 5 * 1024 * 1024 }, KINDS = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const SEEN = new Map();   // the same question within 5 minutes gets the same answer, unless the page says cache: false
async function ask(input, opts, json) {
  const o = opts || {}, signal = o.signal; if (signal && signal.aborted) throw fail('cancelled', 'Stopped.');
  const messages = (typeof input === 'string' ? [{ role: 'user', content: input }] : Array.from(input || [])).map(m => ({ role: m && m.role === 'assistant' ? 'assistant' : 'user', content: String((m && m.content) || '') }));
  if (!messages.length || messages[messages.length - 1].role !== 'user' || !messages[messages.length - 1].content.trim()) throw fail('invalid_argument', 'The last message has to be a question.');
  const pics = Array.from(o.images || []); if (pics.length > PICS.maxCount) throw fail('image_rejected', 'That is more than ' + PICS.maxCount + ' pictures at once.');
  const images = []; for (const p of pics) { if (!p || !KINDS.includes(p.type) || p.size > PICS.maxBytes) throw fail('image_rejected', 'This picture is too large, or of a kind that cannot be sent.'); images.push({ type: p.type, data: await b64(p) }); }
  const key = o.cache === false || images.length ? '' : JSON.stringify([messages, json, !!o.webSearch, o.effort || '']), old = key && SEEN.get(key);
  if (old && Date.now() - old.at < 300000) { if (o.onText && old.r.text) o.onText({ text: old.r.text, delta: old.r.text }); return old.r; }
  const ctl = new AbortController(), stop = () => ctl.abort(); if (signal) signal.addEventListener('abort', stop, { once: true });
  let text = '';
  try {
    const r = await host.ask({ messages, images, json, search: !!o.webSearch, effort: ['low', 'medium', 'high'].includes(o.effort) ? o.effort : 'high', pay: payer() }, { signal: ctl.signal, onText: delta => { text += delta; if (o.onText) o.onText({ text, delta }); } });
    spent(r.paid); const out = { text: r.text, truncated: !!r.truncated, modelApplied: r.model }; if (o.webSearch) out.sources = (r.sources || []).map(s => ({ url: String(s.url), title: String(s.title || '') }));
    if (!out.text.trim() && !out.truncated) throw fail('empty_completion', 'Claude sent back nothing.'); if (key) SEEN.set(key, { at: Date.now(), r: out }); return out;
  } catch (e) {
    if (e && e.paid) spent(e.paid); if (signal && signal.aborted) throw fail('cancelled', 'Stopped.', { text });
    if (e && PAY[e.code]) { notice(...PAY[e.code]); throw fail('rate_limited', e.message, { text }); }   // the page has no words for these, so the line above it says what to do
    throw fail((e && e.code) || 'upstream_error', String((e && e.message) || 'The connection dropped.'), { text });
  } finally { if (signal) signal.removeEventListener('abort', stop); }
}
/* the value in an answer that should be JSON only, but may carry a fence or a few words around it */
function value(text) {
  const t = String(text).trim(), tries = [t, t.replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, '')];
  for (const [a, b] of [['{', '}'], ['[', ']']]) { const i = t.indexOf(a), j = t.lastIndexOf(b); if (i >= 0 && j > i) tries.push(t.slice(i, j + 1)); }
  if (t.indexOf('[') >= 0 && (t.indexOf('{') < 0 || t.indexOf('[') < t.indexOf('{'))) tries.splice(2, 0, tries.pop());   // whichever begins first is the outer one
  for (const x of tries) { try { return JSON.parse(x); } catch (e) { /* the next one */ } } throw fail('invalid_json', 'The answer was not JSON.', { text });
}
const sample = (input, opts) => ask(input, opts, false);
sample.json = async (input, opts) => { const r = await ask(input, opts, true); try { return value(r.text); } catch (e) { throw r.truncated ? fail('invalid_json', 'The answer was cut short.', { text: r.text }) : e; } };
sample.limits = async () => ({ images: { ...PICS }, webSearch: true });

/* ================= assets, downloads, user ================= */
const assets = Object.freeze({
  upload: (blob, o) => tell((async () => { const type = String((o && o.type) || blob.type || ''), id = await host.upload(new Uint8Array(await blob.arrayBuffer()), type); return { id, url: '/_blob/' + id, sizeBytes: blob.size, contentType: type }; })()),
  list: () => tell((async () => { const l = await host.files(); return { assets: l.map(f => ({ id: f.id, url: '/_blob/' + f.id, sizeBytes: f.size, contentType: f.type })), usage: { bytes: l.reduce((a, f) => a + f.size, 0) } }; })()),
  delete: id => tell((async () => { if (!ID.test(String(id))) throw fail('invalid_argument', 'This is not a file id.'); await host.drop(String(id)); })())
});
const MIME = { csv: 'text/csv', json: 'application/json', html: 'text/html', md: 'text/markdown', txt: 'text/plain', svg: 'image/svg+xml' };
const downloads = Object.freeze({
  async save(o) {
    const name = String((o && o.filename) || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-'), d = o && o.data, kind = MIME[(name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
    const u = URL.createObjectURL(d instanceof Blob ? d : new Blob([d == null ? '' : d], { type: kind + (typeof d === 'string' ? ';charset=utf-8' : '') })), a = document.createElement('a'); a.href = u; a.download = name; a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { ok: true };
  }
});
const user = Object.freeze({ id: async () => host.userId, me: async () => ({ id: host.userId }), isOwner: async () => true, canEdit: async () => true, can: async () => true, profiles: async () => ({}) });

const SERVICES = { db: host.get ? Object.freeze({ doc, collection }) : null, sample: host.claude ? Object.freeze(sample) : null, assets: host.upload ? assets : null, downloads, user, mcp: host.mcp || null };
window.claude = Object.freeze({ use: async name => (Object.hasOwn(SERVICES, name) ? SERVICES[name] : null) });

/* ================= what only exists here: the account, and who pays for Claude's answers ================= */
const LOVABLE = 'https://lovable.dev/settings/', el = (tag, props, ...kids) => { const { role, label, ...rest } = props || {}, e = Object.assign(document.createElement(tag), rest); if (role) e.setAttribute('role', role); if (label) e.setAttribute('aria-label', label); e.append(...kids.filter(k => k != null)); return e; };
const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text), read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* the browser's storage is full: only this note is lost */ } };
const PAYER = 'rubric-garden-lovable-payer', USED = 'rubric-garden-lovable-used'; let ownKey = null;   // null: not known yet
const payer = () => (read(PAYER) === 'lovable' ? 'lovable' : 'auto'), byKey = () => ownKey === true && payer() === 'auto';
/* a running count for this month, in this browser: what Lovable took from the credits, and what went to the Anthropic account */
const month = () => new Date().toISOString().slice(0, 7), used = () => { let o = null; try { o = JSON.parse(read(USED) || 'null'); } catch (e) { /* not ours */ } return o && o.m === month() ? o : { m: month(), lovable: [0, 0], key: [0, 0] }; };
function spent(p) { if (!p || !(p.amount > 0)) return; const o = used(), c = o[p.by === 'key' ? 'key' : 'lovable']; c[0]++; c[1] = Math.round((c[1] + p.amount) * 10000) / 10000; write(USED, JSON.stringify(o)); paint(); }
const count = () => { const o = used(), many = n => n + (n === 1 ? ' answer' : ' answers'), L = []; if (o.lovable[0]) L.push(many(o.lovable[0]) + ' for about ' + (o.lovable[1] < 10 ? o.lovable[1].toFixed(1) : Math.round(o.lovable[1])) + ' credits'); if (o.key[0]) L.push(many(o.key[0]) + ' for about $' + o.key[1].toFixed(2) + ' on your key'); return L.length ? 'This month in this browser: ' + L.join(', ') + '.' : 'No answers yet this month in this browser.'; };
const arrow = () => { const a = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) a.setAttribute(k, v); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M6 9l6 6 6-6'); a.append(p); return a; };
function panel() {
  const key = byKey(), pick = v => { write(PAYER, v); paint(); }, choice = (on, text, v) => el('button', { type: 'button', className: on ? 'lvOn' : '', ariaPressed: String(on), onclick: () => pick(v) }, text);
  const pay = host.claude ? el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, key ? 'Claude\u2019s answers use your Claude API key' : 'Claude\u2019s answers use your Lovable credits'), el('small', {}, count())), ownKey ? el('span', { className: 'fsb', role: 'group', label: 'Who pays for Claude\u2019s answers' }, choice(!key, 'Credits', 'lovable'), choice(key, 'My key', 'auto')) : null) : null;
  const how = host.claude && ownKey === false ? el('details', { className: 'lvHow' }, el('summary', { className: 'lkrow' }, el('span', { className: 'lkt' }, el('b', {}, 'Use your own Claude API key'), el('small', {}, 'Answers are then billed by Anthropic, not from your credits')), arrow()),
    el('ol', {}, el('li', {}, 'Make a key in the ', link('https://platform.claude.com/settings/keys', 'Claude Console'), '. It has its own billing, apart from a Claude plan.'), el('li', {}, 'Open ', link(host.keyPlace.editor, 'this app in Lovable'), ', then More, Secrets, Add secret. The name is ', el('code', {}, host.keyPlace.name), ' and the value is your key.'), el('li', {}, 'Press Publish there, so that the live site gets the key. Then reload this page.'))) : null;
  return el('section', { className: 'lkpanel', id: 'lvPanel' }, el('h2', {}, 'Lovable'), pay, how, el('button', { type: 'button', className: 'lkrow', onclick: () => host.signOut() }, el('span', { className: 'lkt' }, el('b', {}, 'Sign out'), el('small', {}, 'Your projects stay saved in your account'))));
}
/* a line above the page, for what the page itself has no words for */
const PAY = {
  no_credits: ['Your Lovable credits are used up, so Claude cannot answer. Your work is safe. ', [LOVABLE + 'billing', 'Add credits']],
  key_empty: ['Your Anthropic account has no credit left, so Claude cannot answer with your key. Add some there, or choose Credits under More. ', ['https://platform.claude.com/settings/billing', 'Open billing']],
  bad_key: ['Your Claude API key was not accepted. Put a new one into Secrets in Lovable, or choose Credits under More. ', [host.keyPlace ? host.keyPlace.editor : '', 'Open Lovable']]
};
function notice(text, [href, name]) { const old = document.getElementById('lvBar'); if (old) old.remove(); const main = document.querySelector('main'), bar = el('div', { id: 'lvBar', className: 'tip', role: 'alert' }, text, link(href, name), ' ', el('button', { type: 'button', className: 'btn sm ghost', onclick: () => bar.remove() }, 'Close')); if (main) main.prepend(bar); }
function paint() { const box = document.querySelector('#tab-more .lkmore'), old = document.getElementById('lvPanel'); if (!box) return; if (!old) return box.append(panel()); const open = old.querySelector('details[open]'), at = old.contains(document.activeElement) ? [...old.querySelectorAll('button')].indexOf(document.activeElement) : -1, now = panel(); old.replaceWith(now); if (open && now.querySelector('details')) now.querySelector('details').open = true; if (at >= 0) { const b = now.querySelectorAll('button')[at]; if (b) b.focus({ preventScroll: true }); } }
document.head.append(el('style', { textContent: `
.lvHow>summary{list-style:none;cursor:pointer} .lvHow>summary::-webkit-details-marker{display:none} .lvHow>summary>svg{flex:none;margin-left:auto;transition:transform .2s} .lvHow[open]>summary>svg{transform:rotate(180deg)} .lvHow ol{margin:.2rem 0 .8rem;padding:0 1.2rem 0 2.4rem;display:grid;gap:.45rem;font-size:.95rem} .lvHow a,#lvBar a{color:inherit;text-decoration:underline;text-underline-offset:3px} .lvHow code{padding:.1rem .4rem;border-radius:6px;background:rgba(3,25,28,.5);user-select:all}
#lvBar{position:sticky;top:.6rem;z-index:60;margin-bottom:1rem;padding:.7rem 1.1rem;border:0;border-radius:22px;background:#06373f!important;color:#fff!important;box-shadow:0 12px 26px -8px rgba(5,34,38,.6)} #lvBar .btn{color:#fff;margin-left:.4rem}${host.mcp ? '' : ' #driveBar{display:none!important}'}   /* no Google connection here yet, so the page does not offer one */
.lvPay{cursor:default} .lvPay .fsb button.lvOn{background:var(--btn);color:var(--btn-ink)}` }));
document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver(() => { if (!document.getElementById('lvPanel')) paint(); }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true }); paint();
  if (host.claude) host.hasOwnKey().then(k => { ownKey = !!k; paint(); }, () => { /* no answer: the panel leaves the key out */ });
});
})();
