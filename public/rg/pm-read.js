/* Rubric Garden: reading a tasking document, for the project manager's workflow (pm.js).
   A tasking document is one brief per task: title, DRI, specialists, dates, apps, inputs, then one block per specialist (name and domain, timer ID, required
   inputs, proposed prompt text, rubric tab), then the final submission. Text in [square brackets] is guidance of the template: that part is not filled in yet.
   This file has no buttons. It turns a document into lines, { t: text, u: [links] }, whatever it came as (Google Doc, PDF, Word, plain text), and
   reads the template from them. Nothing is ever retyped: what ends up in the form is copied from these lines.
   Loaded by index.html. Uses lib, xmlText and JSZip of the page. */
(function () {
'use strict';

/* ---------- the headings of the template ---------- */
const TASK = [['title', /^title\s*:\s*/i], ['dri', /^task\s+DRI\s*:\s*/i], ['people', /^specialists\s+and\s+domains\s*:?\s*/i], ['avail', /^team\s+availability\s*:?\s*/i], ['target', /^first\s+submission\s+to\s+execution(\s+target)?(\s+date)?\s*:?\s*/i], ['apps', /^apps\s*:\s*/i],
  ['brain', /^(\[optional\]\s*)?brainstorm\s*:?\s*/i], ['inputs', /^initial\s+project\s+inputs\s*:?\s*/i], ['blocks', /^specialist\s+contribution\s+tasks\s*:?\s*/i], ['check', /^DRI\s+readiness\s+check\s*:?\s*/i], ['finalNote', /^final\s+integrated\s+submission\s*:\s*/i],
  ['finalInputs', /^integrated\s+inputs\s*:\s*/i], ['finalPrompt', /^final\s+integrated\s+prompt\s*:\s*/i], ['finalRubric', /^final\s+integrated\s+rubric\s*:\s*/i]];
const PERSON = [['who', /^specialist\s*(\[number\]|\[?\d+\]?)?\s*\/\s*name\s*\/\s*domain\s*:?\s*/i], ['timer', /^specialist\s+timer(\s+feather)?\s+ID\s*:?\s*/i], ['inputs', /^required\s+inputs(\s*\(beyond\s+shared\s+inputs\))?\s*:?\s*/i], ['prompt', /^proposed\s+prompt\s+text\s*:?\s*/i], ['rubric', /^specialist[-\s]+specific\s+rubric\s+criteria\s*:?\s*/i]];
const headOf = t => { for (const [k, re] of PERSON) { const m = t.match(re); if (m) return ['p', k, t.slice(m[0].length)]; } for (const [k, re] of TASK) { const m = t.match(re); if (m) return ['t', k, t.slice(m[0].length)]; } return null; };
const EXPLAIN = /^template\s+explanation/i;

/* ---------- guidance of the template: what is left when it is taken out is what somebody filled in ---------- */
/* the template's own sentences, by how they start: taken out wherever they stand */
const EXACT = ['short task title', 'dri name', 'name the system analysis or artifact', 'name the single person accountable', 'list each specialist their domain', 'record each team member', 'enter the agreed date', 'list each app or key library', 'for each handoff identify', 'ensure that the final app list', 'dri define the overall objective', 'estimate duration team size', 'distinguish elapsed time from', 'link each starting file or folder', 'state what the model must research', 'specify key constraints units operating', 'important remember the model does not have', 'enter the specialist name domain', 'copy this specialist s assigned timer', 'list exact filenames or links references', 'write the task this specialist team', 'create a proposed specialist task', 'google sheet tab link', 'for reference only ensure that', 'dri combine the client brief', 'list the full input bundle', 'write one complete self contained prompt', 'once each specialist has delivered', 'add starting files and their purposes', 'do not edit this tab'];
/* "[number]" or "[optional]" in the middle of somebody's sentence is theirs. A part that holds only such a bracket is still empty, by GUIDE below */
const exact = m => { const t = m.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return EXACT.some(x => t.startsWith(x)); };
/* another wording of it counts only when a part holds nothing but brackets: "[Important: use metric units]" inside a prompt belongs to the prompt */
const GUIDE = /^\s*\[\s*(?:optional\b|name\b|list\b|record\b|enter\b|ensure\b|DRI\b|estimate\b|state\b|specify\b|copy\b|write\b|create\b|google\b|link\b|add\b|insert\b|paste\b|replace\b|fill\b|your\b|number\b|TB[ADC]\b|to be\b|\.\.\.)/i;
/* the one piece of guidance the template itself forgets to close, and explanations that stand there without brackets */
const LOOSE = [/\[Ensure that the final app list[\s\S]*?same solve OS\.?\s*\]?/gi, /Copy the entire block from ["\u201c]Specialist[\s\S]*?to the DRI for integration\.?/gi, /Template explanation:[\s\S]*?Replace blue\s+bracketed guidance with your response\.?/gi, /Duplicate this tab once per task and rename it[\s\S]*?Replace blue\s+bracketed guidance with your response\.?/gi];
function clean(s) {
  s = String(s || ''); for (const re of LOOSE) s = s.replace(re, '');
  s = s.replace(/\[[^\[\]]*\]/g, m => exact(m) ? '' : m); if (GUIDE.test(s) && /^(?:[\s\-\u2022*]*\[[^\[\]]*\])+[\s.]*$/.test(s)) s = '';
  return s.replace(/[ \t]+$/gm, '').replace(/^[ \t]*[-\u2022\u25cf*]\s*$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}
const filled = s => /[\p{L}\p{N}]/u.test(clean(s));

/* ---------- names: "Alex M." is "Alex Moore", "Brian" is "Brian Lo." ---------- */
const TITLES = /^(?:dr|prof|mr|mrs|ms|mx|miss|sir|eng|ing)$/;
const words = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const nameWords = s => { const w = words(s), x = w.filter(y => !TITLES.test(y)); return x.length ? x : w; };
function far(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9; let o = null, p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (o && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], o[j - 2] + 1); } o = p; p = q; } return p[n]; }   // 2 letters swapped count as one slip
/* the same word, a short form of it, or one letter off in a longer one. "Jane" and "Jack", "Mark" and "Mary" are different people */
const near = (f, g) => f === g || (Math.min(f.length, g.length) >= 3 && (f.startsWith(g) || g.startsWith(f))) || (f.length > 4 && g.length > 4 && f[0] === g[0] && far(f, g) <= 1);
function sameName(x, y) {
  const a = nameWords(x), b = nameWords(y); if (!a.length || !b.length) return false; if (!near(a[0], b[0])) return false; if (a.length < 2 || b.length < 2) return true;
  const l = a[a.length - 1], m = b[b.length - 1]; return l === m || (l[0] === m[0] && (l.length < 3 || m.length < 3 || near(l, m)));
}
/* who in A is who in B: equal names first, then a likeness, but only when it can be nobody else. ok(a, b) may refuse a pair */
function pair(A, B, ok) {
  const M = new Map(), left = new Set(B), key = x => nameWords(x.name).join(' '); for (const a of A) { const b = [...left].find(b => key(a) && key(b) === key(a)); if (b) { M.set(a, b); left.delete(b); } }
  const rest = A.filter(a => !M.has(a)), can = (a, b) => sameName(a.name, b.name) && (!ok || ok(a, b)); for (const a of rest) { const c = [...left].filter(b => can(a, b)); if (c.length === 1 && rest.filter(x => can(x, c[0])).length === 1) M.set(a, c[0]); } return M;
}

/* ---------- numbered lists: an item keeps its number, because a prompt may say "repeat step 2" ---------- */
const roman = n => { let s = ''; for (const [v, r] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= v) { s += r; n -= v; } return s; };
const alpha = n => { let s = ''; while (n > 0) { s = String.fromCharCode(97 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
/* k: the kind of number, as Google Docs or Word names it. '' for a list with plain bullets */
const numOf = (n, k) => { k = String(k || ''); return /^decimal$/i.test(k) ? String(n) : /^(zero_decimal|decimalZero)$/i.test(k) ? String(n).padStart(2, '0') : /^(ALPHA|lowerLetter)$/.test(k) ? alpha(n) : /^(UPPER_ALPHA|upperLetter)$/.test(k) ? alpha(n).toUpperCase() : /^(ROMAN|lowerRoman)$/.test(k) ? roman(n) : /^(UPPER_ROMAN|upperRoman)$/.test(k) ? roman(n).toUpperCase() : ''; };
/* the numbers of an item and of the levels above it. A deeper level starts again after each item above it */
const count = (C, id, lv, start) => { const c = C[id] || (C[id] = []); c[lv] = (c[lv] == null || c.length <= lv ? (start || 1) - 1 : c[lv]) + 1; c.length = lv + 1; return c; };

/* ---------- links ---------- */
const URLS = /https?:\/\/[^\s<>"'\u201c\u201d)\]]+/g;
const linksIn = t => (String(t || '').match(URLS) || []).map(u => u.replace(/[.,;:]+$/, ''));
/* what a Google link points to: { k: 'gdoc' | 'gsheet' | 'folder' | 'drive', id, gid } */
function google(u) {
  const s = String(u || '').trim(); let m;
  if ((m = s.match(/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]{15,})/))) return { k: 'gdoc', id: m[1] };
  if ((m = s.match(/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{15,})/))) { const g = s.match(/[#?&]gid=(\d+)/); return { k: 'gsheet', id: m[1], gid: g ? +g[1] : null }; }
  if ((m = s.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]{15,})/))) return { k: 'folder', id: m[1] };
  if ((m = s.match(/(?:drive|docs)\.google\.com\/(?:file\/(?:u\/\d+\/)?d\/|open\?id=|uc\?(?:export=\w+&)?id=|presentation\/d\/)([\w-]{15,})/))) return { k: 'drive', id: m[1] };
  return null;
}
/* t: the words as they stand. k: the same without markup, only for finding the headings */
const line = (t, u, k) => { const s = String(t).replace(/\u00a0/g, ' ').replace(/[ \t]+$/, ''); return { t: s, k: k == null ? s : k, u: [...new Set([...(u || []).filter(Boolean), ...linksIn(s)])] }; };

/* ---------- a Google Doc, as the Google Docs connection returns it: tabs, paragraphs, links ---------- */
function fromGoogleDoc(doc, name) {
  const D = { name: doc.title || name || 'Google Doc', lines: [], tabs: [] }, C = {}; let lists = doc.lists || {};
  const para = p => {
    let t = ''; const u = []; for (const e of p.elements || []) {
      if (e.textRun) { if ((e.textRun.suggestedDeletionIds || []).length) continue; t += e.textRun.content || ''; const l = e.textRun.textStyle && e.textRun.textStyle.link; if (l && l.url) u.push(l.url); }
      else if (e.richLink) { const r = e.richLink.richLinkProperties || {}; t += r.title || r.uri || ''; if (r.uri) u.push(r.uri); } else if (e.person) { const r = e.person.personProperties || {}; t += r.name || r.email || ''; } else if (e.dateElement) { const r = e.dateElement.dateElementProperties || {}; t += r.displayText || (r.timestamp || '').slice(0, 10); }
    }
    let pre = ''; if (p.bullet) { const lv = p.bullet.nestingLevel || 0, nl = (((lists[p.bullet.listId] || {}).listProperties || {}).nestingLevels) || [], k = nl[lv] || {}; pre = '  '.repeat(lv) + '- ';
      if (numOf(1, k.glyphType)) { const c = count(C, p.bullet.listId, lv, k.startNumber), f = /%\d/.test(k.glyphFormat || '') ? String(k.glyphFormat) : '%' + lv + '.'; pre = '  '.repeat(lv) + f.replace(/%(\d)/g, (_, i) => numOf(c[i] || 1, (nl[i] || {}).glyphType) || String(c[i] || 1)) + ' '; } }
    t.replace(/\n$/, '').split(/[\n\u000b]/).forEach((x, i) => D.lines.push(line((i ? '' : x.trim() ? pre : '') + x, i ? [] : u)));
  };
  /* all: a row of a table with its empty cells too, so that each cell keeps its column. one: an empty line in a cell is no second line */
  const walk = c => { for (const x of c || []) { if (x.paragraph) para(x.paragraph); else if (x.table) { let grid = false; /* a row of this table was written with its columns: a later row with one filled cell keeps its column too */ for (const r of x.table.tableRows || []) { const u = [], all = (r.tableCells || []).map(q => { const keep = D.lines; D.lines = []; walk(q.content); const got = D.lines; D.lines = keep; got.forEach(g => u.push(...g.u)); return got.map(g => g.t); }), cells = all.filter(c => c.some(x => x.trim())), one = c => c.filter(x => x.trim()); if (cells.length === 1) { if (grid && all.length > 1 && one(cells[0]).length === 1 && !headOf(one(cells[0])[0].trim() + ': ')) D.lines.push(line(all.map(c => (one(c)[0] || '').trim()).join('\t'), u)); else cells[0].forEach((x, i) => D.lines.push(line(x, i ? [] : u))); } else if (cells.length) { const n = Math.max(...cells.map(c => one(c).length)); if (headOf(cells[0].join(' ').trim() + (/:\s*$/.test(cells[0].join(' ')) ? ' ' : ': '))) { D.lines.push(line(cells[0].join(' ').replace(/:?\s*$/, ': ') + (cells[1][0] || ''), u)); cells.slice(1).forEach((c, q) => c.slice(q ? 0 : 1).forEach(x => D.lines.push(line(x)))); } else if (n === 1) { grid = true; D.lines.push(line(all.map(c => (one(c)[0] || '').trim()).join('\t'), u)); } else cells.forEach((c, i) => c.forEach((x, j) => D.lines.push(line(x, i || j ? [] : u)))); } } } else if (x.tableOfContents) continue; } };
  const tab = t => { const from = D.lines.length; lists = (t.documentTab && t.documentTab.lists) || doc.lists || {}; walk(t.documentTab && t.documentTab.body && t.documentTab.body.content); D.tabs.push({ title: (t.tabProperties && t.tabProperties.title) || '', from, to: D.lines.length }); (t.childTabs || []).forEach(tab); };
  if (Array.isArray(doc.tabs)) doc.tabs.forEach(tab); else walk(doc.body && doc.body.content); return D;
}

/* ---------- plain text, and the Markdown Google exports ---------- */
function fromText(text, name) {
  const D = { name: name || 'Text', lines: [], tabs: [] };
  for (let t of String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n')) { const u = [], raw = t; t = t.replace(/\[([^\]]*)\]\((https?:[^)\s]+)\)/g, (m, a, b) => { u.push(b); return a; }).replace(/\\([\\`*_{}\[\]()#+\-.!|>~&=<])/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^#{1,6}\s+/, ''); D.lines.push(line(raw, u, t)); }
  return D;
}

/* ---------- Word ---------- */
async function fromDocx(blob, name) {
  const z = await JSZip.loadAsync(blob), f = z.file('word/document.xml'); if (!f) throw new Error('no document text inside'); const xml = await f.async('string'), rel = z.file('word/_rels/document.xml.rels'), to = {}, D = { name: name || 'Word document', lines: [], tabs: [] };
  const nf = z.file('word/numbering.xml'), nums = {}, C = {}, attr = (x, tag) => (x.match(new RegExp('<w:' + tag + '\\b[^>]*w:val="([^"]*)"')) || [])[1];
  if (nf) { const nx = await nf.async('string'), abs = {}; for (const a of nx.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[\s\S]*?<\/w:abstractNum>/g)) { const L = abs[a[1]] = {}; for (const l of a[0].matchAll(/<w:lvl\b[^>]*w:ilvl="(\d+)"[\s\S]*?<\/w:lvl>/g)) L[l[1]] = { k: attr(l[0], 'numFmt') || '', f: attr(l[0], 'lvlText') || '', s: +attr(l[0], 'start') || 1 }; }
    for (const n of nx.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[\s\S]*?<\/w:num>/g)) { const a = attr(n[0], 'abstractNumId'); if (abs[a]) nums[n[1]] = abs[a]; } }
  if (rel) for (const m of (await rel.async('string')).matchAll(/<Relationship\b[^>]*>/g)) { const id = (m[0].match(/\bId="([^"]+)"/) || [])[1], t = (m[0].match(/\bTarget="([^"]+)"/) || [])[1]; if (id && t && /^https?:/.test(t)) to[id] = xmlText(t); }
  for (const m of xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)) {
    const p = m[0], u = [...p.matchAll(/<w:hyperlink\b[^>]*r:id="([^"]+)"/g)].map(x => to[x[1]]).filter(Boolean); let t = '';
    for (const r of p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\b[^>]*\/>/g)) t += r[1] != null ? xmlText(r[1]) : r[0] === '<w:tab/>' ? '\t' : '\n';
    let pre = ''; const np = (p.match(/<w:numPr>[\s\S]*?<\/w:numPr>/) || [''])[0]; if (np) { const id = attr(np, 'numId'), lv = +attr(np, 'ilvl') || 0, L = nums[id] || {}, k = L[lv] || {}; pre = '- ';
      if (numOf(1, k.k)) { const c = count(C, id, lv, k.s); pre = (/%\d/.test(k.f) ? k.f : '%' + (lv + 1) + '.').replace(/%(\d)/g, (_, i) => numOf(c[i - 1] || 1, (L[i - 1] || {}).k) || String(c[i - 1] || 1)) + ' '; } }
    (pre && t.trim() ? pre + t : t).split('\n').forEach((x, i) => D.lines.push(line(x, i ? [] : u)));
  }
  return D;
}

/* ---------- PDF: lines as they are printed, joined again where a paragraph was only broken by the edge of the page ---------- */
async function fromPdf(blob, name) {
  await lib('pdf'); await lib('pdfw'); try { pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdfw; } catch (e) { }
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise, L = [];
  for (let i = 1; i <= Math.min(doc.numPages, 200); i++) {
    const page = await doc.getPage(i), tc = await page.getTextContent(), an = (await page.getAnnotations().catch(() => [])).filter(a => a.url && a.rect); let cur = null; const mine = [];
    for (const it of tc.items) { if (it.str == null) continue; if (!cur) cur = { t: '', x0: it.transform[4], x1: it.transform[4], y: it.transform[5], h: it.height || 10, page: i, u: [] }; if (it.str) { cur.t += it.str; cur.x1 = Math.max(cur.x1, it.transform[4] + it.width); if (it.height) { cur.h = Math.max(cur.h, it.height); cur.y = it.transform[5]; } } if (it.hasEOL) { mine.push(cur); cur = null; } }
    if (cur) mine.push(cur);
    for (const a of an) { const mid = (a.rect[1] + a.rect[3]) / 2, hit = mine.filter(l => l.t.trim() && l.y >= a.rect[1] - 3 && l.y <= a.rect[3] + 1 && l.x1 >= a.rect[0] - 2 && l.x0 <= a.rect[2] + 2).sort((p, q) => Math.abs(p.y - mid) - Math.abs(q.y - mid))[0]; if (hit && !hit.u.includes(a.url)) hit.u.push(a.url); }
    L.push(...mine);
  }
  const edge = Math.max(0, ...L.map(l => l.x1)), out = []; let last = null;
  for (const l of L) {
    const t = l.t.replace(/\s+/g, ' ').trim(); if (!t) { if (last && last.page === l.page) last = null; continue; }
    const first = t.split(' ')[0], one = last ? (last.x1 - last.x0) / Math.max(1, last.n) : 0, wraps = last && last.x1 + one * (first.length + 1) > edge - 4, near = last && (last.page !== l.page || Math.abs(last.y - l.y) < 1.9 * Math.max(last.h, l.h));
    const cutUrl = last && /https?:\/\/\S*[-\/_=&?]$/.test(out[out.length - 1].t) && /^[\w\-\/?=&#%.]{6,}$/.test(first) && /[\d_\-]/.test(first);   // a link broken over 2 lines
    if (last && (wraps || cutUrl) && near && !headOf(t) && !/^([\u2022\u25cf\u25e6*-]|\d{1,2}[.)])\s/.test(t)) { const o = out[out.length - 1], glue = /https?:\/\/\S*[-\/_=&?.]$/.test(o.t) && /^[\w\-\/?=&#%.]+/.test(t); o.t += (glue ? '' : ' ') + t; o.u.push(...l.u); }
    else out.push({ t, u: [...l.u] });
    last = { x0: l.x0, x1: l.x1, y: l.y, h: l.h, page: l.page, n: t.length };
  }
  return { name: name || 'PDF', lines: out.map(l => line(l.t.replace(/^[\u2022\u25cf\u25e6]\s*/, '- '), l.u)), tabs: [] };
}

/* ---------- the template, read by plain rules ---------- */
function read(D) {
  const tasks = []; let task = null, man = null, slot = null; const start = (tab, i) => { task = { tab: tab || '', from: i, to: i, f: {}, u: {}, people: [] }; tasks.push(task); man = null; slot = null; }, at = new Map(D.tabs.map(t => [t.from, t.title]));
  const put = (o, k, i, t, u) => { (o.f[k] = o.f[k] || []).push([i, t]); (o.u[k] = o.u[k] || []).push(...u); };
  /* a prompt may hold lines such as "Apps: QGIS", "Title: ..." or "Required inputs: ...". A heading counts where the template can have one: each once, a new title only when
     its DRI follows, and inside a specialist's block only what closes the block */
  const dri = i => D.lines.slice(i + 1, i + 14).some(x => /^task\s+DRI\s*:/i.test((x.k || x.t).replace(/\s+/g, ' ').trim()));
  const opens = (H, i) => { if (!task) return true; if (H[1] === 'title' && H[0] === 't') return !task.f.title ? !man : dri(i); if (H[0] === 'p') return H[1] === 'who' || !man || !man.f[H[1]]; if (man && !['blocks', 'check', 'finalNote', 'finalInputs', 'finalPrompt', 'finalRubric'].includes(H[1])) return false; return !task.f[H[1]]; };
  D.lines.forEach((l, i) => {
    if (at.has(i)) start(at.get(i), i); const t = l.t.trim(); let H = headOf(t) || headOf(l.k.trim()); if (H && !opens(H, i)) H = null; if (EXPLAIN.test(t)) { if (!at.size && task && Object.keys(task.f).length) { task = null; man = null; } slot = null; return; }
    if (!H) { if (task && slot) { put(slot[0], slot[1], i, l.t, l.u); task.to = i; if (man && slot[0] === man) man.to = i; } return; }
    if (H[0] === 't' && H[1] === 'title') { if (!task || task.f.title) start(task && at.size ? task.tab : '', i); } if (!task) start('', i);
    if (H[0] === 'p') { if (H[1] === 'who' || !man) { man = { from: i, to: i, f: {}, u: {} }; task.people.push(man); } slot = [man, H[1]]; } else { man = null; slot = [task, H[1]]; }
    slot[0].f[slot[1]] = slot[0].f[slot[1]] || []; put(slot[0], slot[1], i, H[2], l.u); task.to = i; if (man) man.to = i;
  });
  return tasks.map(t => form(t)).filter(Boolean);
}
const raw = (o, k) => (o.f[k] || []).map(x => x[1]).join('\n'), val = (o, k) => clean(raw(o, k)), range = (o, k) => { const L = (o.f[k] || []).filter(x => filled(x[1])).map(x => x[0]); return L.length ? [L[0], L[L.length - 1]] : null; };
const ID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
/* "Specialist 3 / Robin M. / 3d video", "Alex M. - Coastal GIS", "Kim L." */
function whoIs(s) {
  const L = clean(s).split('\n').map(x => x.trim()).filter(Boolean); if (!L.length) return { name: '', domain: '' }; const a = L[0].replace(/^specialist\s*(\d+|\[number\])?\s*[\/:]\s*/i, ''), m = a.match(/\s*(?:[\/\uff0f]|\u2014|\u2013|\s-\s|[:\uff1a]\s|\uff1a)\s*/) || (words(a.split(',')[0]).length > 1 && !/^\s*(?:jr|sr|ph\.?d|m\.?d|p\.?e|m\.?sc|esq)\b/i.test(a.split(',')[1] || '') ? a.match(/\s*,\s*/) : null);
  return { name: (m ? a.slice(0, m.index) : a).trim(), domain: [m ? a.slice(m.index + m[0].length).trim() : '', ...L.slice(1)].filter(Boolean).join('\n') };
}
/* "to be confirmed", "to confirm", "need to decide which layers": still open, wherever it stands. Only where the words before say what something is for
   ("tides.csv, used to determine mean high water") is it taken as filled in. In doubt it counts as open, so that the page never says all is in when it is not */
const UNSURE = /\bto be (?:confirmed|decided|determined)\b|(?<!\b(?:used|uses?|using|needed|required|necessary|enough|order|able|how|helps?|serves?|allows? us|lets? us) )\bto (?:confirm|decide|determine)\b|\bTB[ADC]\b|\?\?\?|\bneed to ask\b|\bnot sure\b/i;
function form(t) {
  const listed = clean(raw(t, 'people')).split('\n').map(x => x.replace(/^[-\s]+/, '').replace(/^\(?(?:\d{1,3}|[a-z])[.)]\s+/, '').trim()).filter(Boolean), names = []; let domain = '', parent = '';
  for (const l of listed) {
    let m; if ((m = l.match(/^(?:over-?arching|overall)\s+domain\s*:\s*(.*)$/i))) { domain = m[1].trim(); continue; } if (/^parent\b/i.test(l)) { parent = linksIn(l)[0] || parent; continue; } if (/^https?:/i.test(l)) continue;
    const w = whoIs(l.replace(URLS, '').replace(/\b(?:timer|feather)\b[^\u2014\u2013]*$/i, '').replace(/[\s\u2014\u2013,.;-]+$/, x => /\./.test(x) ? '.' : '')); if (!w.name || w.name.length > 60 || words(w.name).length > 5) continue; names.push({ name: w.name, domain: w.domain, timer: (l.match(ID) || [''])[0] });
  }
  if (!parent) { for (const k of ['title', 'people']) { const l = (t.f[k] || []).find(x => /^\s*parent\b/i.test(x[1])); if (l) parent = linksIn(l[1])[0] || parent; } }
  const people = t.people.map(m => { const w = whoIs(raw(m, 'who')), id = val(m, 'timer'); return { name: w.name, domain: w.domain, timer: (id.match(ID) || [id.split(/\s*[\u2014\u2013]\s*/)[0] || ''])[0], inputs: val(m, 'inputs'), prompt: val(m, 'prompt'), rubric: val(m, 'rubric'), rubricUrl: (m.u.rubric || []).find(u => (google(u) || {}).k === 'gsheet') || '', at: { all: [m.from, m.to], inputs: range(m, 'inputs'), prompt: range(m, 'prompt'), rubric: range(m, 'rubric') } }; });
  const who = pair(names, people); for (const n of names) { const p = who.get(n) || (names.length === people.length ? null : people.find(x => x.name && nameWords(x.name).join() === nameWords(n.name).join())); if (!p) people.push({ name: n.name, domain: n.domain, timer: n.timer, inputs: '', prompt: '', rubric: '', rubricUrl: '', none: true, at: {} }); else { if (!p.domain || UNSURE.test(p.domain)) p.domain = n.domain && !UNSURE.test(n.domain) ? n.domain : p.domain; if (!p.timer) p.timer = n.timer; } }
  const f = { tab: t.tab, at: [t.from, t.to], title: val(t, 'title').split('\n').filter(x => !/^parent\b/i.test(x.trim()))[0] || '', dri: val(t, 'dri'), parent, domain, avail: val(t, 'avail'), target: val(t, 'target'), apps: val(t, 'apps'), brain: val(t, 'brain'), inputs: val(t, 'inputs'), folder: [...(t.u.inputs || []), ...linksIn(raw(t, 'inputs'))].find(u => (google(u) || {}).k === 'folder') || '', finalInputs: val(t, 'finalInputs'), finalPrompt: val(t, 'finalPrompt'), finalRubric: val(t, 'finalRubric'), finalRubricUrl: (t.u.finalRubric || []).find(u => (google(u) || {}).k === 'gsheet') || '', people: people.filter(p => p.name || p.prompt || p.inputs || p.timer) };
  return f.title || f.dri || f.people.length ? f : null;   // nothing filled in at all: the template itself
}
/* file names in a list of inputs: "visits.csv", also "Villa plans.zip" */
const filesIn = s => [...new Set((String(s || '').replace(URLS, ' ').match(/[\p{L}\p{N}_][\p{L}\p{N}_\-.()&+ ]{0,80}?\.(?:csv|tsv|xlsx?|xlsm|ods|pdf|docx?|pptx?|txt|md|json|geojson|xml|ya?ml|zip|7z|tar|gz|rar|png|jpe?g|gif|webp|tiff?|bmp|svg|heic|mp4|mov|avi|mkv|mp3|wav|m4a|stp|step|stl|iges|igs|fcstd|sldprt|sldasm|dwg|dxf|blend|obj|fbx|gltf|glb|3mf|skp|ifc|rvt|shp|gpkg|kml|kmz|nc|h5|hdf5|mat|py|r|do|dta|sav|ipynb|sql|qgz|qgs|las|laz|parquet|db|sqlite)\b/giu) || []).map(x => x.trim()))];

window.__pmRead = { read, clean, filled, sameName, google, linksIn, filesIn, fromGoogleDoc, fromText, fromDocx, fromPdf, words, nameWords, pair, UNSURE };
})();
