/* Rubric Garden on Lovable.
   The page in this folder was written for claude.ai, where it asks the platform for its services with window.claude.use(name).
   This file gives it the same services here, so the page itself stays exactly as it is and a newer version of it can simply be copied over this one.
   The signed-in app around this frame does the talking: it puts window.__garden there (src/lib/garden-host.ts) before the frame opens.
     db         documents of the signed-in person (table garden_docs), in the path data/users/<id>/<document>
     sample     questions to Claude, through /api/ask
     assets     pictures and short videos for graders (private bucket garden-files), shown at /_blob/<id>
     user, downloads
     mcp        the Google tools the page knows from claude.ai, on the person's own Google account, through /api/google
   It also keeps a Google Doc with the prompt in the project's Drive folder, beside the Sheet that the page itself keeps there.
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

const SERVICES = { db: host.get ? Object.freeze({ doc, collection }) : null, sample: host.claude ? Object.freeze(sample) : null, assets: host.upload ? assets : null, downloads, user, mcp: null };
window.claude = Object.freeze({ use: async name => (name === 'mcp' ? google() : Object.hasOwn(SERVICES, name) ? SERVICES[name] : null) });

/* ================= Google: each person's own account ================= */
const GG = { ready: false, email: null, busy: false, err: '', known: null, stop: null }, OWN_ONLY = 'This site can only open Google files that it made itself. Download the file from Google as PDF, Word or Excel, and add it here from your computer';
const look = () => (GG.known = host.google ? host.google.status().then(s => { GG.ready = !!s.ready; GG.email = s.email || null; shows(); return true; }, () => { GG.known = null; return false; }) : Promise.resolve(false));
const shows = () => { document.documentElement.classList.toggle('lvGoogle', GG.ready); paint(); };
/* the page keeps what it gets here, so it gets nothing until it is known that this site can reach Google at all */
async function google() { await (GG.known || look()); return GG.ready ? MCP : null; }
const ownSheet = id => { try { return Object.values(S.projects).some(p => p.gd && p.gd.sheet === id) || Object.values(DOCS).some(d => d && d.doc === id); } catch (e) { return true; } };
const MCP = Object.freeze({
  async callTool(server, tool, input) {
    try {
      const payload = await host.google.tool(tool, input);
      if (tool === 'search_files' && /\b(title|fullText)\b/.test(String(input.query)) && !(payload.files || []).length && !payload.nextPageToken) throw fail('', OWN_ONLY, { own: true });
      return { payload, content: [], isError: false };
    } catch (e) {
      if (e && e.own) throw e; const code = (e && e.code) || 'server_unavailable', message = String((e && e.message) || '');
      if (code === 'google_none' || code === 'google_again') { GG.email = null; shows(); }
      if (code === 'tool_error') {
        const id = input.spreadsheetId || input.documentId || input.fileId; if (/\((404|403)\)/.test(message) && id && !ownSheet(id) && tool !== 'create_file') throw fail('', OWN_ONLY);
        return { payload: message, content: [{ type: 'text', text: message }], isError: true };
      }
      throw fail(['server_unavailable', 'rate_limited', 'response_too_large'].includes(code) ? code : '', message);   // without a code, the page shows the sentence itself
    }
  }
});
async function connect(then) {   // straight from a click, because it opens a window
  if (GG.stop) GG.stop.abort(); const ctl = GG.stop = new AbortController(); GG.busy = true; GG.err = ''; const asked = host.google.connect(ctl.signal); paint();
  const t = await asked; if (GG.stop !== ctl) return; GG.stop = null; GG.busy = false;
  if (t.ok) { GG.email = t.email; GG.ready = true; GG.known = Promise.resolve(true); shows(); if (then) then(); } else { GG.err = t.message; paint(); if (then && t.message) notice(t.message + '. '); }
}
async function disconnect() { GG.busy = true; GG.err = ''; paint(); try { await host.google.disconnect(); GG.email = null; } catch (e) { GG.err = String((e && e.message) || 'It did not work'); } GG.busy = false; paint(); }
/* the page's own Connect buttons: without a Google account yet, that comes first, and then the button does what it always does */
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('#driveGo,#driveGo2,#tab-sheet .sl-line button.btn'); if (!b || !GG.ready || GG.email) return;
  e.preventDefault(); e.stopImmediatePropagation(); const pid = S.cur; connect(() => { if (S.cur !== pid) return; const n = document.getElementById(b.id || 'driveGo') || [...document.querySelectorAll('#tab-sheet .sl-line button.btn')].find(x => x.textContent === b.textContent); if (n) n.click(); });
}, true);

/* the Doc with the prompt. Kept in the document sl-gdoc-<project>: { doc, folder, wrote: what was written last, by the server's name for it } */
const DOCS = {}, DOC_ME = 'd' + Math.random().toString(36).slice(2), DOC = { t: {}, busy: false, rest: 0 }, kept = pid => doc(HOME + '/sl-gdoc-' + pid);
const openProject = () => { try { const p = S.projects[S.cur]; return p && p.id !== 'example' && CAP.dbKnown && (!DBX.col || DBX.ready) && !farProject(p.id) ? p : null; } catch (e) { return null; } };
const inDrive = p => p && p.gd && p.gd.folder && p.gd.sheet && !p.gd.off && !p.gd.part;
const sigOf = p => JSON.stringify([p.gd.folder, p.name, p.prompt || '']);
async function docTurn(over) {
  const p = openProject(); if (!p || !GG.email || !inDrive(p) || DOC.busy || document.visibilityState === 'hidden' || (!over && Date.now() < DOC.rest)) return;
  const pid = p.id, sig = sigOf(p), t = DOC.t[pid] || (DOC.t[pid] = { sig: '', since: 0, done: '' });
  if (!over) { if (t.sig !== sig) { t.sig = sig; t.since = Date.now(); return; } if (Date.now() - t.since < 4000 || t.done === sig || (DOCS[pid] || {}).state === 'gone') return; }   // 4 quiet seconds first
  DOC.busy = true; let lease = null;
  try {
    lease = kept(pid + '-lock'); if (!(await lease.acquire({ holder: DOC_ME, ttlMs: 90000 })).acquired) { lease = null; DOC.rest = Date.now() + 5000; return; }   // another device is at it
    const now = await kept(pid).get(), d = Object.assign({}, now.exists ? now.data() : {}); if (d.folder !== p.gd.folder || over === 'new') { delete d.doc; delete d.wrote; }
    if (!p.prompt && !d.doc) { t.done = sig; return; }
    if (!d.doc) { const made = await host.google.tool('create_file', { title: 'Prompt - ' + (p.name || 'Project').slice(0, 200), contentMimeType: 'application/vnd.google-apps.document', parentId: p.gd.folder }); d.doc = made.id; d.folder = p.gd.folder; await kept(pid).set(d); }
    const r = await host.google.tool('write_prompt_doc', Object.assign({ documentId: d.doc, title: p.name || 'Project', prompt: p.prompt || '' }, d.wrote ? { wrote: d.wrote } : {}, over ? { over: true } : {}));
    if (r.later) { DOC.rest = Date.now() + 3000; return; }
    if (r.wrote && r.wrote !== d.wrote) { d.wrote = r.wrote; await kept(pid).set(d); }
    t.done = sig; DOCS[pid] = { doc: d.doc, state: r.changed ? 'changed' : 'ok' }; paint();
  } catch (e) {
    const code = (e && e.code) || '', m = String((e && e.message) || ''); DOC.rest = Date.now() + 65000;
    if (code === 'google_none' || code === 'google_again') { GG.email = null; } else if (/\(404\)/.test(m)) DOCS[pid] = Object.assign({}, DOCS[pid], { state: 'gone' }); else DOCS[pid] = Object.assign({}, DOCS[pid], { state: 'late', why: m });
    paint();
  } finally { if (lease) lease.acquire({ holder: DOC_ME, ttlMs: 1000 }).catch(() => { }); DOC.busy = false; }
}
if (host.google) setInterval(() => docTurn(), 2000);
const gdLink = (kind, id, text) => link('https://' + (kind === 'folder' ? 'drive.google.com/drive/folders/' + encodeURIComponent(id) : 'docs.google.com/' + kind + '/d/' + encodeURIComponent(id) + '/edit'), text);
function googlePanel() {
  if (!GG.ready) return null; const p = openProject(), g = inDrive(p) ? p.gd : null, d = (p && DOCS[p.id]) || {}, small = t => el('small', {}, t), b = (text, onclick) => el('button', { type: 'button', className: 'btn sm ghost', onclick }, text);
  const L = [el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'Your Google account'),
    small(GG.err ? GG.err + '.' : GG.busy && GG.stop ? 'Finish in the Google window. If it is gone, press the button again.' : GG.email ? GG.email + ' is connected. This site sees only the files it makes there.' : 'Connect it, and each project can have a folder in your own Drive, with a Doc for the prompt and a Sheet for the rubric. This site sees only the files it makes.')),
    GG.email ? b('Disconnect', disconnect) : b(GG.busy && GG.stop ? 'Start again' : 'Connect Google', () => connect()))];
  if (GG.email && g) {
    L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'Files of ' + (p.name || 'this project')), el('small', { className: 'lvLinks' }, gdLink('folder', g.folder, 'Folder'), gdLink('spreadsheets', g.sheet, 'Sheet'), d.doc ? gdLink('document', d.doc, 'Prompt Doc') : null))));
    if (d.state === 'changed') L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'Somebody typed in the prompt Doc'), small('So the garden stopped updating it. Copy over what you want to keep, then write the prompt from here into it again.')), b('Write over it', () => docTurn('over'))));
    if (d.state === 'gone') L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'The prompt Doc is gone'), small('It was deleted, or it is in another Google account.')), b('Make a new one', () => docTurn('new'))));
    if (d.state === 'late') L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'The prompt Doc is not up to date'), small((d.why || 'Google did not answer') + '. It is tried again by itself.'))));
  } else if (GG.email && p) L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, p.name || 'This project'), small('No files in Google Drive yet.')), b('Make its files', () => { const go = document.getElementById('driveGo') || document.getElementById('driveGo2'); if (go) go.click(); else { setTab('sheet'); setTimeout(() => { const x = document.getElementById('driveGo2') || document.querySelector('#tab-sheet .sl-line button.btn'); if (x) x.click(); }, 300); } })));
  return L;
}
/* a few of the page's sentences speak of claude.ai's own connections. Here they would lead to the wrong place */
const SAY = [[/ ?\.? If Claude asks, choose Allow(\u2026|\.)?/g, '\u2026'], [/, choose Allow,/g, ',']];
function reword(box) { for (const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); w.nextNode();) { const n = w.currentNode; let t = n.data; for (const [a, z] of SAY) t = t.replace(a, z); t = t.replace(/\u2026{2,}/g, '\u2026'); if (t !== n.data) n.data = t; } }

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
  return el('section', { className: 'lkpanel', id: 'lvPanel' }, el('h2', {}, 'Lovable'), ...(googlePanel() || []), pay, how, el('button', { type: 'button', className: 'lkrow', onclick: () => host.signOut() }, el('span', { className: 'lkt' }, el('b', {}, 'Sign out'), el('small', {}, 'Your projects stay saved in your account'))));
}
/* a line above the page, for what the page itself has no words for */
const PAY = {
  no_credits: ['Your Lovable credits are used up, so Claude cannot answer. Your work is safe. ', [LOVABLE + 'billing', 'Add credits']],
  key_empty: ['Your Anthropic account has no credit left, so Claude cannot answer with your key. Add some there, or choose Credits under More. ', ['https://platform.claude.com/settings/billing', 'Open billing']],
  bad_key: ['Your Claude API key was not accepted. Put a new one into Secrets in Lovable, or choose Credits under More. ', [host.keyPlace ? host.keyPlace.editor : '', 'Open Lovable']]
};
function notice(text, to) { const old = document.getElementById('lvBar'); if (old) old.remove(); const main = document.querySelector('main'), bar = el('div', { id: 'lvBar', className: 'tip', role: 'alert' }, text, to ? link(to[0], to[1]) : null, ' ', el('button', { type: 'button', className: 'btn sm ghost', onclick: () => bar.remove() }, 'Close')); if (main) main.prepend(bar); }
function paint() { const box = document.querySelector('#tab-more .lkmore'), old = document.getElementById('lvPanel'); if (!box) return; if (!old) return box.append(panel()); const open = old.querySelector('details[open]'), at = old.contains(document.activeElement) ? [...old.querySelectorAll('button')].indexOf(document.activeElement) : -1, now = panel(); old.replaceWith(now); if (open && now.querySelector('details')) now.querySelector('details').open = true; if (at >= 0) { const b = now.querySelectorAll('button')[at]; if (b) b.focus({ preventScroll: true }); } }
document.head.append(el('style', { textContent: `
.lvHow>summary{list-style:none;cursor:pointer} .lvHow>summary::-webkit-details-marker{display:none} .lvHow>summary>svg{flex:none;margin-left:auto;transition:transform .2s} .lvHow[open]>summary>svg{transform:rotate(180deg)} .lvHow ol{margin:.2rem 0 .8rem;padding:0 1.2rem 0 2.4rem;display:grid;gap:.45rem;font-size:.95rem} .lvHow a,#lvBar a{color:inherit;text-decoration:underline;text-underline-offset:3px} .lvHow code{padding:.1rem .4rem;border-radius:6px;background:rgba(3,25,28,.5);user-select:all}
#lvBar{position:sticky;top:.6rem;z-index:60;margin-bottom:1rem;padding:.7rem 1.1rem;border:0;border-radius:22px;background:#06373f!important;color:#fff!important;box-shadow:0 12px 26px -8px rgba(5,34,38,.6)} #lvBar .btn{color:#fff;margin-left:.4rem} html:not(.lvGoogle) #driveBar{display:none!important}   /* until this site has a Google client, the page does not offer one */
#driveBar a[href^="https://claude.ai"],#pmErr a[href^="https://claude.ai"]{display:none} #lvPanel .lvLinks{display:flex!important;flex-wrap:wrap;gap:.2rem 1rem} .lvPay .lkt{min-width:0;overflow-wrap:anywhere} .lvLinks a{color:inherit;text-decoration:underline;text-underline-offset:3px} .lvPay>.btn{flex:none;margin-left:auto}
.lvPay{cursor:default} .lvPay .fsb button.lvOn{background:var(--btn);color:var(--btn-ink)}` }));
document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver(() => { if (!document.getElementById('lvPanel')) paint(); }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true }); paint();
  for (const id of ['driveBar', 'tab-sheet']) { const box = document.getElementById(id); if (box) new MutationObserver(() => reword(box)).observe(box, { childList: true, subtree: true, characterData: true }); }
  if (host.google) { look(); window.addEventListener('focus', () => { if (!GG.known || GG.busy) look(); }); }
  if (host.claude) host.hasOwnKey().then(k => { ownKey = !!k; paint(); }, () => { /* no answer: the panel leaves the key out */ });
});
})();
