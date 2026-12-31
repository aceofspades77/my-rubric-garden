/* Rubric Garden on Lovable.
   The page in this folder was written for claude.ai, where it asks the platform for its services with window.claude.use(name).
   This file gives it the same services here, so the page itself stays exactly as it is and a newer version of it can simply be copied over this one.
   The signed-in app around this frame does the talking: it puts window.__garden there (src/lib/garden-host.ts) before the frame opens.
     db         documents of the signed-in person (table garden_docs), in the path data/users/<id>/<document>
     sample     questions to the AI account that pays, through /api/ask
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
    const send = () => host.ask({ messages, images, json, search: !!o.webSearch, effort: ['low', 'medium', 'high'].includes(o.effort) ? o.effort : 'high', pay: payer() }, { signal: ctl.signal, onText: delta => { text += delta; if (o.onText) o.onText({ text, delta }); } });
    let r; try { r = await send(); } catch (e) { if (!e || e.code !== 'claude_again' || Date.now() - AI.linked > 15000) throw e; await wait(10000); if (ctl.signal.aborted) throw e; r = await send(); }   // a new link can take about 10 seconds to work
    spent(r.paid); const out = { text: r.text, truncated: !!r.truncated, modelApplied: r.model }; if (o.webSearch) out.sources = (r.sources || []).map(s => ({ url: String(s.url), title: String(s.title || '') }));
    if (!out.text.trim() && !out.truncated) throw fail('empty_completion', 'The AI sent back nothing.'); if (key) SEEN.set(key, { at: Date.now(), r: out }); return out;
  } catch (e) {
    if (e && e.paid) spent(e.paid); if (signal && signal.aborted) throw fail('cancelled', 'Stopped.', { text });
    if (e && PAY[e.code]) { if (e.code === 'claude_again' || (e.code === 'bad_key' && (chosen() || {}).provider === 'claude')) { AI.again = true; paint(); } calm(); notice(...PAY[e.code](String(e.message || '')), /ai|key|claude/.test(e.code)); throw fail('rate_limited', e.message, { text }); }   // the page has no words for these, so the line above it says what to do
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
const GG = { ready: false, email: null, pick: false, busy: false, err: '', known: null, stop: null };
const ownOnly = () => 'This site can only open Google files that you chose for it. ' + (GG.pick ? 'Press Choose in Google below, or download the file and add it here from your computer' : 'Download the file from Google as PDF, Word or Excel, and add it here from your computer');
const look = () => (GG.known = host.google ? host.google.status().then(s => { GG.ready = !!s.ready; GG.email = s.email || null; GG.pick = !!s.pick; shows(); return true; }, () => { GG.known = null; return false; }) : Promise.resolve(false));
const shows = () => { document.documentElement.classList.toggle('lvGoogle', GG.ready); paint(); fromGoogle(); };
/* the page keeps what it gets here, so it gets nothing until it is known that this site can reach Google at all */
async function google() { await (GG.known || look()); return GG.ready ? MCP : null; }
const ownSheet = id => { try { return Object.values(S.projects).some(p => p.gd && p.gd.sheet === id) || Object.values(DOCS).some(d => d && d.doc === id); } catch (e) { return true; } };
/* ---------- a project in a Sheet of the person's own ----------
   The page names its tabs "Project", "Rubric" and so on, and the person's Sheet may have tabs with these names. So here every tab of the garden is called
   "Garden ..." in Google: the word is put in front on the way there and taken off on the way back, the page is shown no other tab, and nothing that names a
   tab of the person's leaves this file. Such a project has p.gd.folder = OWN in place of a folder, which every device sees, because it is saved with the project. */
const OWN = 'own-sheet', PRE = 'Garden ', TABS = new Map();   // spreadsheet -> the ids of the garden's tabs in it
/* once a Sheet was the person's own in this window, it stays that: a send that is under way goes on with the old Sheet after the project was moved or deleted */
const STICKY = new Set(), VETTED = new Set(), KEY = 'rubric-garden', stick = () => { for (const p of Object.values(S.projects)) if (p.gd && p.gd.sheet && p.gd.folder === OWN) STICKY.add(p.gd.sheet); };
const inOwn = id => { try { stick(); } catch (e) { return true; } return STICKY.has(id); };
/* a tab called "Garden ..." is the garden's only when it is empty or begins with "Garden id". Everything else is somebody's own work */
const theirs = grid => { const g = grid || []; return g.some(r => (r || []).some(v => v != null && String(v) !== '')) && String((g[0] || [])[0]) !== 'Garden id'; };
function vet(id, range, r) { const t = /^'((?:[^']|'')+)'/.exec(range)[1].replace(/''/g, "'"); if (theirs(r.values)) throw fail('tool_error', 'the tab \u201c' + PRE + t + '\u201d is not the garden\u2019s, so nothing was written there. Rename it, and the garden makes one of its own'); VETTED.add(id + '|' + t); return r; }
const marked = r => (r.developerMetadata || []).filter(m => m.metadataKey === KEY).map(m => m.metadataValue);
const named = range => { const m = /^'((?:[^']|'')+)'(!.*)?$/.exec(String(range)); if (!m) throw fail('invalid_argument', 'This does not name a tab of the garden'); return "'" + PRE + m[1] + "'" + (m[2] || ''); };
const idsIn = (v, out) => { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (/sheetId$/i.test(k)) out.push(x); else idsIn(x, out); } return out; };
const tabsOf = (id, r) => { const mine = (r.sheets || []).filter(x => String((x.properties || {}).title || '').startsWith(PRE)); TABS.set(id, new Set(mine.map(x => x.properties.sheetId))); return mine; };
const LOOK = ['properties.title', 'sheets.properties.sheetId', 'sheets.properties.title', 'developerMetadata.metadataKey', 'developerMetadata.metadataValue'];
async function callOwn(tool, input) {
  const id = input.spreadsheetId;
  if (tool === 'get_spreadsheet') { const r = await host.google.tool(tool, { spreadsheetId: id, fields: LOOK }); return { properties: r.properties, sheets: tabsOf(id, r).map(x => ({ properties: { sheetId: x.properties.sheetId, title: x.properties.title.slice(PRE.length) } })) }; }
  if (tool === 'get_values') { const range = named(input.range), r = await host.google.tool(tool, Object.assign({}, input, { range })); return /!A\d*:/.test(range) ? vet(id, input.range, r) : r; }
  if (tool === 'update_values') {
    const range = named(input.range), t = /^'((?:[^']|'')+)'/.exec(input.range)[1]; if (!VETTED.has(id + '|' + t.replace(/''/g, "'"))) vet(id, input.range, await host.google.tool('get_values', { spreadsheetId: id, range: "'" + PRE + t + "'!A:Z" }));
    return host.google.tool(tool, Object.assign({}, input, { range }));
  }
  if (tool !== 'update_spreadsheet') throw fail('invalid_argument', 'This cannot be done in a Sheet of your own');
  if (!TABS.has(id)) tabsOf(id, await host.google.tool('get_spreadsheet', { spreadsheetId: id, fields: LOOK })); const ok = TABS.get(id), made = [];
  const requests = input.requests.map(q => {
    const kind = Object.keys(q)[0], v = q[kind]; if (!['addSheet', 'updateSheetProperties', 'repeatCell', 'updateDimensionProperties', 'appendDimension'].includes(kind)) throw fail('invalid_argument', 'This cannot be done in a Sheet of your own');
    if (kind === 'addSheet') { made.push(v.properties.sheetId); return { addSheet: { properties: Object.assign({}, v.properties, { title: PRE + v.properties.title }) } }; }
    const ids = idsIn(v, []); if (!ids.length || ids.some(x => !ok.has(x) && !made.includes(x))) throw fail('invalid_argument', 'No grid with id: this tab is not one of the garden');
    return kind === 'updateSheetProperties' && v.properties.title != null ? { updateSheetProperties: Object.assign({}, v, { properties: Object.assign({}, v.properties, { title: PRE + v.properties.title }) }) } : q;
  });
  const r = await host.google.tool(tool, { spreadsheetId: id, requests }); made.forEach(x => ok.add(x)); return r;
}
async function callGoogle(tool, input) {
  if (input.spreadsheetId && inOwn(input.spreadsheetId)) return callOwn(tool, input);
  if (tool === 'create_file' && input.parentId === OWN) { if (input.contentMimeType === 'application/vnd.google-apps.spreadsheet') throw fail('tool_error', 'File not found (404)'); input = Object.assign({}, input); delete input.parentId; }   // there is no folder: other files go to the top of the person's Drive
  return host.google.tool(tool, input);
}
const saveGd = (p, gd) => { p.gd = gd; touch('main', p); return doc(HOME + '/sl-gd-' + p.id).set({ v: 1, pid: p.id, folder: (gd && gd.folder) || '', sheet: (gd && gd.sheet) || '', part: 0, at: Date.now() }).catch(() => { }); };
async function takeSheet() {
  const p = openProject(); if (!p) return; let l; try { l = await host.google.pick('sheet', false); } catch (e) { notice(e.message + '. '); return; } const f = l[0]; if (!f || !S.projects[p.id]) return;
  if (Object.values(S.projects).some(q => q.id !== p.id && q.gd && q.gd.sheet === f.id)) { notice('Another project is already kept in this Sheet. Choose a different one. '); return; }
  try {
    const all = await host.google.tool('get_spreadsheet', { spreadsheetId: f.id, fields: LOOK }), me = host.userId + '/' + p.id, was = marked(all);
    if (was.length && !was.includes(me)) { notice('This Sheet already holds another project of a Rubric Garden. Two of them would write over each other, so choose another Sheet. '); return; }
    for (const t of tabsOf(f.id, all)) { const n = t.properties.title, v = await host.google.tool('get_values', { spreadsheetId: f.id, range: "'" + n.replace(/'/g, "''") + "'" }); if (theirs(v.values)) { notice('This Sheet has a tab \u201c' + n + '\u201d of your own, and the garden would need that name. Rename the tab or choose another Sheet. '); return; } }
    if (!was.length) await host.google.tool('update_spreadsheet', { spreadsheetId: f.id, requests: [{ createDeveloperMetadata: { developerMetadata: { metadataKey: KEY, metadataValue: me, location: { spreadsheet: true }, visibility: 'DOCUMENT' } } }] });
  } catch (e) { notice(e.message + '. '); return; }
  const q = S.projects[p.id]; if (!q) return; const home = !q.gd ? null : q.gd.folder === OWN ? q.gd.was : q.gd.sheet && !q.gd.part ? q.gd : null;   // the file it had before, to go back to
  await saveGd(q, Object.assign({ folder: OWN, sheet: f.id, at: Date.now(), part: 0, off: false, no: false }, home ? { was: { folder: home.folder, sheet: home.sheet, at: home.at, all: home.all } } : {})); paint();
}
async function leaveSheet() { const p = openProject(); if (!p) return; const was = p.gd && p.gd.was; await saveGd(p, was ? Object.assign({}, was, { part: 0, off: false, no: false }) : null); delete DOCS[p.id]; paint(); }

/* ---------- files people already have, next to the page's own buttons for files ---------- */
const XML = 'application/vnd.openxmlformats-officedocument.', AS = { 'application/vnd.google-apps.spreadsheet': [XML + 'spreadsheetml.sheet', '.xlsx'], 'application/vnd.google-apps.document': [XML + 'wordprocessingml.document', '.docx'], 'application/vnd.google-apps.presentation': [XML + 'presentationml.presentation', '.pptx'] };
async function fetchChosen(f) {
  const as = AS[f.mime]; if (!as && /google-apps/.test(f.mime)) throw fail('', '\u201c' + f.name + '\u201d is a kind of Google file that cannot be downloaded');
  const r = await host.google.tool('download_file_content', Object.assign({ fileId: f.id }, as ? { exportMimeType: as[0] } : {})), bin = atob(r.content), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  const name = f.name.replace(/[\/\\]/g, '-'); return new File([a], as && !name.toLowerCase().endsWith(as[1]) ? name + as[1] : name, { type: as ? as[0] : f.mime });
}
async function bring(id, kind, many) {
  const pid = S.cur; let files = []; try { const l = await host.google.pick(kind, many); if (!l.length) return; if (window.toast) toast('Fetching ' + (l.length === 1 ? '\u201c' + l[0].name + '\u201d' : l.length + ' files') + ' from Google\u2026'); for (const f of l) files.push(await fetchChosen(f)); } catch (e) { notice(e.message + '. '); return; }
  const box = document.getElementById(id); if (!box || S.cur !== pid) { notice('Another project was opened meanwhile, so nothing was taken in. '); return; } const d = new DataTransfer(); files.forEach(f => d.items.add(f)); box.files = d.files; box.dispatchEvent(new Event('change', { bubbles: true }));
}
const needGoogle = go => () => { if (GG.email) go(); else connect(() => notice('Google is connected. Press the button once more to choose. ')); };   // a second window may only open from a second press
function fromGoogle() {
  const on = GG.ready && GG.pick;
  for (const [id, kind, many] of [['libPick', 'any', true], ['pickFiles', 'any', true], ['pickPrompt', 'doc', false]]) {
    const label = document.querySelector('label[for="' + id + '"]'), old = document.getElementById('lvFrom-' + id); if (!label || !on) { if (old) old.remove(); continue; } if (old && old.parentNode === label.parentNode) continue; if (old) old.remove();
    label.parentNode.append(el('button', { type: 'button', id: 'lvFrom-' + id, className: 'btn ghost', onclick: needGoogle(() => bring(id, kind, many)) }, 'From Google'));
  }
  const desk = document.querySelector('#pmDesk .pmgo'), was = document.getElementById('lvChoose'); if (desk && on && !was) desk.append(el('button', { type: 'button', id: 'lvChoose', className: 'btn sm ghost', title: 'Open the tasking document, rubric sheets and input files to this site', onclick: needGoogle(chooseDesk) }, 'Choose in Google'));
}
async function chooseDesk() {
  let l; try { l = await host.google.pick('any', true); } catch (e) { notice(e.message + '. '); return; } if (!l.length) return;
  const box = document.getElementById('pmLink'), find = document.getElementById('pmFind'); if (!box) return; const typed = box.value.trim(), first = l.find(f => /document|pdf|text\/plain/.test(f.mime) && !/spreadsheet|presentation/.test(f.mime));
  /* the same step as before: the link that was typed, or another look at the document that is read already, or the document that was just chosen */
  if (!typed && find && /again/i.test(find.textContent)) { find.click(); return; }
  if (!l.some(f => typed.includes(f.id)) && first) { box.value = first.mime === 'application/vnd.google-apps.document' ? 'https://docs.google.com/document/d/' + first.id + '/edit' : 'https://drive.google.com/file/d/' + first.id + '/view'; box.dispatchEvent(new Event('input', { bubbles: true })); }
  if (box.value.trim()) box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}
const MCP = Object.freeze({
  async callTool(server, tool, input) {
    try {
      const payload = await callGoogle(tool, input);
      if (tool === 'search_files' && /\b(title|fullText)\b/.test(String(input.query)) && !(payload.files || []).length && !payload.nextPageToken) throw fail('', ownOnly(), { own: true });
      return { payload, content: [], isError: false };
    } catch (e) {
      if (e && e.own) throw e; const code = (e && e.code) || 'server_unavailable', message = String((e && e.message) || '');
      if (code === 'google_none' || code === 'google_again') { GG.email = null; shows(); }
      if (code === 'tool_error') {
        const id = input.spreadsheetId || input.documentId || input.fileId; if (/\((404|403)\)/.test(message) && id && !ownSheet(id) && tool !== 'create_file') throw fail('', ownOnly());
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
    const now = await kept(pid).get(), d = Object.assign({}, now.exists ? now.data() : {}); if (d.folder !== p.gd.folder) {   // the project moved: its earlier Doc is kept in mind, for when it moves back
      const old = Object.assign({}, d.old); if (d.doc && d.folder) old[d.folder] = { doc: d.doc, wrote: d.wrote || '' }; const was = old[p.gd.folder]; delete d.doc; delete d.wrote; if (was) { d.doc = was.doc; if (was.wrote) d.wrote = was.wrote; } d.old = old; d.folder = p.gd.folder;
    }
    if (over === 'new') { delete d.doc; delete d.wrote; }
    if (!p.prompt && !d.doc) { t.done = sig; return; }
    if (!d.doc) { const made = await callGoogle('create_file', { title: 'Prompt - ' + (p.name || 'Project').slice(0, 200), contentMimeType: 'application/vnd.google-apps.document', parentId: p.gd.folder }); d.doc = made.id; d.folder = p.gd.folder; await kept(pid).set(d); }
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
if (host.google) setInterval(() => { try { stick(); } catch (e) { /* the page is still starting */ } docTurn(); }, 2000);
const gdLink = (kind, id, text) => link('https://' + (kind === 'folder' ? 'drive.google.com/drive/folders/' + encodeURIComponent(id) : 'docs.google.com/' + kind + '/d/' + encodeURIComponent(id) + '/edit'), text);
function googlePanel() {
  if (!GG.ready) return null; const p = openProject(), g = inDrive(p) ? p.gd : null, d = (p && DOCS[p.id]) || {}, small = t => el('small', {}, t), press = (text, onclick) => el('button', { type: 'button', className: 'link', onclick }, text), b = (text, onclick) => el('button', { type: 'button', className: 'btn sm ghost', onclick }, text);
  const L = [el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'Your Google account'),
    small(GG.err ? GG.err + '.' : GG.busy && GG.stop ? 'Finish in the Google window. If it is gone, press the button again.' : GG.email ? GG.email + ' is connected. This site sees only the files it makes and the ones you choose.' : 'Connect it, and each project can have a folder in your own Drive, with a Doc for the prompt and a Sheet for the rubric. This site sees only the files it makes and the ones you choose.')),
    GG.email ? b('Disconnect', disconnect) : b(GG.busy && GG.stop ? 'Start again' : 'Connect Google', () => connect()))];
  if (GG.email && g) {
    L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'Files of ' + (p.name || 'this project')), el('small', { className: 'lvLinks' }, g.folder === OWN ? null : gdLink('folder', g.folder, 'Folder'), gdLink('spreadsheets', g.sheet, 'Sheet'), d.doc ? gdLink('document', d.doc, 'Prompt Doc') : null, GG.pick ? press(g.folder === OWN ? 'Use another Sheet' : 'Use a Sheet I have', takeSheet) : null, g.folder === OWN ? press(g.was ? 'Go back to its own file' : 'Use a file of its own', leaveSheet) : null))));
    if (d.state === 'changed') L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'Somebody typed in the prompt Doc'), small('So the garden stopped updating it. Copy over what you want to keep, then write the prompt from here into it again.')), b('Write over it', () => docTurn('over'))));
    if (d.state === 'gone') L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'The prompt Doc is gone'), small('It was deleted, or it is in another Google account.')), b('Make a new one', () => docTurn('new'))));
    if (d.state === 'late') L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, 'The prompt Doc is not up to date'), small((d.why || 'Google did not answer') + '. It is tried again by itself.'))));
  } else if (GG.email && p) L.push(el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, p.name || 'This project'), el('small', { className: 'lvLinks' }, 'No files in Google Drive yet.', GG.pick ? press('Use a Sheet I have', takeSheet) : null)), b('Make its files', () => { const go = document.getElementById('driveGo') || document.getElementById('driveGo2'); if (go) go.click(); else { setTab('sheet'); setTimeout(() => { const x = document.getElementById('driveGo2') || document.querySelector('#tab-sheet .sl-line button.btn'); if (x) x.click(); }, 300); } })));
  return L;
}
/* a few of the page's sentences speak of claude.ai's own connections. Here they would lead to the wrong place */
let FAULT = 0; const calm = () => { FAULT = Date.now(); for (const ms of [0, 150, 500]) setTimeout(() => reword(document.body), ms); };   // the line at the top says what is wrong, so the page's own guess beside it goes
const SAY = [[/The model this page asks for did not answer\. Another one did\./, all => (chosen() && chosen().provider === 'openai_key' ? 'GPT-6.3 Astra answered, as you chose.' : all)], [/(?:The AI|ChatGPT) is busy,? or your (?:usage )?limit was reached\. Wait a little[^.]*\./, all => (Date.now() - FAULT < 2000 ? 'There was no answer. The line at the top of the page says why.' : all)], [/ ?\.? If (?:Claude asks|you are asked), choose Allow(\u2026|\.)?/g, '\u2026'], [/, choose Allow,/g, ',']];
function reword(box) { for (const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); w.nextNode();) { const n = w.currentNode; let t = n.data; for (const [a, z] of SAY) t = t.replace(a, z); t = t.replace(/\u2026{2,}/g, '\u2026'); if (t !== n.data) n.data = t; } }

/* ================= what only exists here: the account, and who pays for the answers ================= */
const LOVABLE = 'https://lovable.dev/settings/', el = (tag, props, ...kids) => { const { role, label, ...rest } = props || {}, e = Object.assign(document.createElement(tag), rest); if (role) e.setAttribute('role', role); if (label) e.setAttribute('aria-label', label); e.append(...kids.filter(k => k != null)); return e; };
const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text), read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* the browser's storage is full: only this note is lost */ } };
const PAYER = 'rubric-garden-lovable-payer', USED = 'rubric-garden-lovable-used'; let ownKey = null;   // null: not known yet
const AI = { known: null, ready: false, claude: false, role: 'guest', links: [], err: '', open: '', busy: false, stop: null, again: false, linked: 0 }, chosen = () => AI.links.find(l => l.active) || null, owner = () => AI.role === 'owner';
/* the page's words name the AI in use when it is not the one the page was made for (ai-name.js) */
const aiName = () => (payer() === 'auto' && (chosen() || {}).provider === 'openai_key' ? 'ChatGPT' : ''); window.__aiHost = aiName; let NAMED = '';
const rename = () => { const n = aiName(); if (n === NAMED) return; NAMED = n; try { renderAll(); } catch (e) { /* the page is still starting, and asks for the name itself */ } };
const payer = () => ((owner() || !AI.known) && read(PAYER) === 'lovable' ? 'lovable' : 'auto');   // while the accounts are not known yet, the choice kept in this browser counts. The server refuses it to a guest
/* a running count for this month, in this browser: what Lovable took from the credits, and what went to the Anthropic account */
const month = () => new Date().toISOString().slice(0, 7), used = () => { let o = null; try { o = JSON.parse(read(USED) || 'null'); } catch (e) { /* not ours */ } return o && o.m === month() ? o : { m: month(), lovable: [0, 0], key: [0, 0] }; };
function spent(p) { if (!p || !(p.amount > 0)) return; const o = used(), c = o[p.by === 'lovable' ? 'lovable' : 'key']; c[0]++; c[1] = Math.round((c[1] + p.amount) * 10000) / 10000; write(USED, JSON.stringify(o)); paint(); }
const count = () => { const o = used(), many = n => n + (n === 1 ? ' answer' : ' answers'), L = []; if (o.lovable[0]) L.push(many(o.lovable[0]) + ' for about ' + (o.lovable[1] < 10 ? o.lovable[1].toFixed(1) : Math.round(o.lovable[1])) + ' credits'); if (o.key[0]) L.push(many(o.key[0]) + ' for about $' + o.key[1].toFixed(2) + ' on your own account'); return L.length ? 'This month in this browser: ' + L.join(', ') + '.' : 'No answers yet this month in this browser.'; };
const arrow = () => { const a = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) a.setAttribute(k, v); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M6 9l6 6 6-6'); a.append(p); return a; };
const NAMES = { claude: 'Your Claude organization', anthropic_key: 'Your Claude API key', openai_key: 'Your OpenAI API key' };
const learn = r => { AI.ready = !!r.ready; AI.claude = !!r.claude; AI.role = r.role || 'guest'; AI.links = r.links || []; AI.err = ''; const bar = document.getElementById('lvBar'); if (bar && bar.dataset.ai && (chosen() || owner())) bar.remove(); paint(); };
const lookAi = () => (AI.known = host.ai ? host.ai.list().then(r => { learn(r); if (owner() && host.people) lookPeople(); else if (!owner() && !chosen()) noAi(); }, () => { AI.known = null; clearTimeout(AI.later); AI.later = setTimeout(() => { if (!AI.known) lookAi(); }, 10000); }) : Promise.resolve());   // no answer: asked again until there is one
const noAi = () => { if (AI.ready) notice('Connect a Claude or OpenAI account, so that your questions get answers. ', [toAi, 'Choose one'], true); };
const toAi = () => { setTab('more'); setTimeout(() => { const x = document.getElementById('lvAi'); if (x) { x.scrollIntoView({ block: 'center' }); const b = x.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }, 60); };
async function doAi(work) { AI.busy = true; AI.err = ''; paint(); try { learn(await work()); AI.open = ''; return true; } catch (e) { AI.err = String((e && e.message) || 'It did not work'); return false; } finally { AI.busy = false; paint(); } }
const useAi = p => () => doAi(async () => { const r = await host.ai.use(p); write(PAYER, 'auto'); return r; });
async function linkClaude() {   // straight from a click, because it opens a window
  if (AI.stop) AI.stop.abort(); const ctl = AI.stop = new AbortController(); AI.err = ''; const asked = host.ai.connectClaude(ctl.signal); paint(); const t = await asked; if (AI.stop !== ctl) return; AI.stop = null;
  if (t.ok) { write(PAYER, 'auto'); AI.again = false; AI.linked = Date.now(); await doAi(() => host.ai.list()); } else { AI.err = t.message; paint(); }
}
/* what is typed into a box stays there when the panel is drawn anew */
const typedIn = id => { const x = document.getElementById(id); return x ? x.value : ''; };
function aiRow(p) {
  const l = AI.links.find(x => x.provider === p), on = !!(l && l.active && payer() === 'auto'), broken = !!l && p === 'claude' && (!l.hint || AI.again), id = 'lvKey-' + p, open = AI.open === p;
  const say = p === 'claude' ? (broken ? 'The link has ended. Link it again, or choose another account.' : l ? 'Linked. Anthropic bills it at its own rates, up to the cap you set there.' : AI.stop ? 'Finish in the Claude window. If it is gone, press the button again.' : 'Sign in to the Claude Console. Anthropic then bills your organization there. A Pro or Max plan cannot be used on other sites.')
    : l ? (p === 'openai_key' ? 'GPT-6.3 Astra, ' : 'Claude Fable 5.2, ') + 'with the key that ends in ' + l.hint : p === 'openai_key' ? 'GPT-6.3 Astra answers, and OpenAI bills you' : 'Claude Fable 5.2 answers, and Anthropic bills you';
  const small = (text, onclick, cls) => el('button', { type: 'button', className: 'btn sm ghost' + (cls ? ' ' + cls : ''), disabled: AI.busy, onclick }, text), acts = el('span', { className: 'lvActs' }, on && !broken ? el('span', { className: 'lvOnNow' }, 'Answers now') : l && !broken ? small('Use', useAi(p), 'lvUse') : null,
    p === 'claude' ? (l && !broken ? null : small('Link your Claude organization', linkClaude)) : null, l ? small(p === 'claude' ? 'Unlink' : 'Remove', () => doAi(() => host.ai.remove(p))) : null);
  const row = el('div', { className: 'lkrow lvPay lvWho' + (on ? ' on' : '') }, el('span', { className: 'lkt' }, p === 'claude' ? el('b', {}, NAMES[p]) : el('button', { type: 'button', className: 'lvOpen', ariaExpanded: String(open), onclick: () => { AI.open = open ? '' : p; AI.err = ''; paint(); const x = document.getElementById(id); if (x) x.focus({ preventScroll: true }); } }, NAMES[p]), el('small', {}, say + (say.endsWith('.') ? '' : '.'))), acts); row.dataset.p = p;
  if (p === 'claude' || !open) return [row];
  const box = el('input', { type: 'password', id, className: 'inp', autocomplete: 'off', spellcheck: false, value: typedIn(id), placeholder: p === 'openai_key' ? 'sk-\u2026' : 'sk-ant-\u2026', label: NAMES[p] }); box.setAttribute('autocomplete', 'off');
  const form = el('form', { className: 'lvForm', onsubmit: e => { e.preventDefault(); const v = box.value.trim(); if (v) doAi(async () => { const r = await host.ai.saveKey(p, v); write(PAYER, 'auto'); const x = document.getElementById(id); if (x) x.value = ''; return r; }); } }, box, el('button', { type: 'submit', className: 'btn sm', disabled: AI.busy }, AI.busy ? 'Checking\u2026' : 'Save'), el('small', {}, 'Make one in the ', link(p === 'openai_key' ? 'https://platform.openai.com/api-keys' : 'https://platform.claude.com/settings/keys', p === 'openai_key' ? 'OpenAI platform' : 'Claude Console'), '. It is kept encrypted, and nobody can read it here again.'));
  return [row, form];
}
function aiPanel() {
  if (!host.ai || !AI.role || !AI.known) return null; const L = [], site = owner() && ownKey === true, credits = owner() && (payer() === 'lovable' || (!chosen() && !site));
  if (owner()) { const r = el('div', { className: 'lkrow lvPay lvWho' + (credits ? ' on' : '') }, el('span', { className: 'lkt' }, el('b', {}, 'Your Lovable credits'), el('small', {}, 'Claude Fable 5.2 answers. Only you can use them.')), el('span', { className: 'lvActs' }, credits ? el('span', { className: 'lvOnNow' }, 'Answers now') : el('button', { type: 'button', className: 'btn sm ghost lvUse', onclick: () => { write(PAYER, 'lovable'); paint(); } }, 'Use'))); r.dataset.p = 'lovable'; L.push(r); }
  if (site && !chosen()) { const on = payer() === 'auto', r = el('div', { className: 'lkrow lvPay lvWho' + (on ? ' on' : '') }, el('span', { className: 'lkt' }, el('b', {}, 'The Claude API key of this site'), el('small', {}, 'It stands in Secrets in Lovable. Only your questions use it.')), el('span', { className: 'lvActs' }, on ? el('span', { className: 'lvOnNow' }, 'Answers now') : el('button', { type: 'button', className: 'btn sm ghost lvUse', onclick: () => { write(PAYER, 'auto'); paint(); } }, 'Use'))); r.dataset.p = 'site'; L.push(r); }
  if (AI.ready) for (const p of ['claude', 'anthropic_key', 'openai_key']) if (p !== 'claude' || AI.claude || AI.links.some(l => l.provider === p)) L.push(...aiRow(p));
  return el('section', { className: 'lkpanel', id: 'lvAi' }, el('h2', {}, 'Who answers your questions'), ...L, AI.err ? el('p', { className: 'lvErr', role: 'alert' }, AI.err + '.') : null, AI.ready || owner() ? el('small', { className: 'lvCount' }, count()) : el('small', { className: 'lvCount' }, 'This site cannot keep accounts yet. Ask its owner.'));
}
/* ---------- the owner's list of who may sign in ---------- */
const WHO = { list: null, err: '', busy: false }, lookPeople = () => host.people.list().then(l => { WHO.list = l; paint(); }, () => { /* no answer: the panel stays away */ });
async function doPeople(work, done) { WHO.busy = true; WHO.err = ''; paint(); try { WHO.list = await work(); if (done) done(); } catch (e) { WHO.err = String((e && e.message) || 'It did not work'); } WHO.busy = false; paint(); }
function peoplePanel() {
  if (!owner() || !WHO.list) return null; const box = el('input', { type: 'email', id: 'lvEmail', className: 'inp', value: typedIn('lvEmail'), placeholder: 'name@example.com', label: 'Email address of somebody who may sign in' });
  return el('section', { className: 'lkpanel', id: 'lvPeople' }, el('h2', {}, 'People who can sign in'),
    ...WHO.list.map(p => el('div', { className: 'lkrow lvPay' }, el('span', { className: 'lkt' }, el('b', {}, p.email), el('small', {}, p.role === 'owner' ? 'Owner' : 'Has projects and an AI account of their own')), p.role === 'owner' ? null : el('button', { type: 'button', className: 'btn sm ghost', disabled: WHO.busy, label: 'Remove ' + p.email, onclick: () => doPeople(() => host.people.remove(p.email)) }, 'Remove'))),
    el('form', { className: 'lvForm', onsubmit: e => { e.preventDefault(); const v = box.value.trim(); if (v) doPeople(() => host.people.add(v), () => { const x = document.getElementById('lvEmail'); if (x) x.value = ''; }); } }, box, el('button', { type: 'submit', className: 'btn sm', disabled: WHO.busy }, 'Let in'), el('small', {}, 'Tell them the address of this site. They sign in with Google, or make a password. They see none of your projects, and somebody you remove is refused at once.')), WHO.err ? el('p', { className: 'lvErr', role: 'alert' }, WHO.err + '.') : null);
}
function panel() { return el('section', { className: 'lkpanel', id: 'lvPanel' }, el('h2', {}, 'Your account'), ...(googlePanel() || []), el('button', { type: 'button', className: 'lkrow', onclick: () => host.signOut() }, el('span', { className: 'lkt' }, el('b', {}, 'Sign out'), el('small', {}, 'Your projects stay saved in your account')))); }
/* a line above the page, for what the page itself has no words for */
const BILL = { claude: ['https://platform.claude.com/spending/billing', 'Open billing'], anthropic_key: ['https://platform.claude.com/settings/billing', 'Open billing'], openai_key: ['https://platform.openai.com/settings/organization/billing', 'Open billing'] };
const PAY = {
  no_credits: () => ['Your Lovable credits are used up, so nothing can answer. Your work is safe. ', [LOVABLE + 'billing', 'Add credits']],
  no_ai: () => ['Connect a Claude or OpenAI account, so that your questions get answers. ', [toAi, 'Choose one']],
  bad_key: m => [m + ' ', [toAi, 'Choose another account']], claude_again: m => [m + ' ', [toAi, 'Open accounts']],
  key_empty: m => [m + ' ', BILL[(chosen() || {}).provider] || BILL.anthropic_key], claude_empty: m => [m + ' ', ['https://platform.claude.com/spending/billing', 'Open billing']]
};
function notice(text, to, ai) { const old = document.getElementById('lvBar'); if (old) old.remove(); const main = document.querySelector('main'), bar = el('div', { id: 'lvBar', className: 'tip', role: 'alert' }, text, !to ? null : typeof to[0] === 'function' ? el('button', { type: 'button', className: 'btn sm ghost', onclick: () => { bar.remove(); to[0](); } }, to[1]) : link(to[0], to[1]), ' ', el('button', { type: 'button', className: 'btn sm ghost', onclick: () => bar.remove() }, 'Close')); if (ai) bar.dataset.ai = '1'; if (main) main.prepend(bar); }
function paint() {
  rename();
  const box = document.querySelector('#tab-more .lkmore'); if (!box) return;
  for (const [id, make] of [['lvAi', aiPanel], ['lvPanel', panel], ['lvPeople', peoplePanel]]) {
    const old = document.getElementById(id), now = make(); if (!now) { if (old) old.remove(); continue; } if (!old) { box.append(now); continue; }
    const a = document.activeElement, inside = old.contains(a), what = 'button,input,a', at = inside ? [...old.querySelectorAll(what)].indexOf(a) : -1, key = inside ? a.id : ''; old.replaceWith(now);
    if (inside) { const n = (key && document.getElementById(key)) || now.querySelectorAll(what)[at]; if (n) n.focus({ preventScroll: true }); }
  }
}
document.head.append(el('style', { textContent: `
#lvBar a{color:inherit;text-decoration:underline;text-underline-offset:3px}
#lvBar{position:sticky;top:.6rem;z-index:60;margin-bottom:1rem;padding:.7rem 1.1rem;border:0;border-radius:22px;background:#06373f!important;color:#fff!important;box-shadow:0 12px 26px -8px rgba(5,34,38,.6)} #lvBar .btn{color:#fff;margin-left:.4rem} html:not(.lvGoogle) #driveBar{display:none!important}   /* until this site has a Google client, the page does not offer one */
#driveBar a[href^="https://claude.ai"],#pmErr a[href^="https://claude.ai"]{display:none} #lvPanel .lvLinks{display:flex!important;flex-wrap:wrap;gap:.2rem 1rem} .lvPay .lkt{min-width:0;overflow-wrap:anywhere} .lvLinks a{color:inherit;text-decoration:underline;text-underline-offset:3px} .lvPay>.btn{flex:none;margin-left:auto}
.lvPay{cursor:default} .lvActs{display:flex;flex-wrap:wrap;gap:.4rem;justify-content:flex-end;align-items:center;margin-left:auto} #lvAi .lvWho,#lvPanel .lvPay{flex-wrap:wrap;gap:.5rem .8rem} #lvAi .lvWho .lkt,#lvPanel .lvPay .lkt{flex:1 1 13rem} .lvOnNow{padding:.3rem .8rem;border-radius:99px;background:var(--btn);color:var(--btn-ink);font-weight:600;font-size:.85rem;white-space:nowrap}
.lvOpen,.lvLinks .link{background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;text-decoration:underline;text-underline-offset:3px} .lvOpen{font-weight:600} .lvForm{display:flex;flex-wrap:wrap;gap:.5rem;padding:.3rem .8rem .8rem} .lvForm .inp{flex:1 1 11rem;min-width:0} .lvForm small{flex:1 0 100%} .lvForm small a{color:inherit} .lvErr{margin:.2rem .8rem .6rem;font-weight:600} .lvCount{display:block;padding:.2rem .8rem .5rem}
#tab-sheet .sl-line:has(a[href$="/own-sheet"]){display:none}` }));
document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver(() => { if (!document.getElementById('lvPanel')) paint(); fromGoogle(); }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true }); paint();
  for (const id of ['driveBar', 'tab-sheet', 'toast']) { const box = document.getElementById(id); if (box) new MutationObserver(() => reword(box)).observe(box, { childList: true, subtree: true, characterData: true }); }
  if (host.ai) lookAi();
  if (host.google) { look(); window.addEventListener('focus', () => { if (!GG.known || GG.busy) look(); }); }
  if (host.claude) host.hasOwnKey().then(k => { ownKey = !!k; paint(); }, () => { /* no answer: the panel leaves the key out */ });
});
})();
