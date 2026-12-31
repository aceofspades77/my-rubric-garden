/* Rubric Garden: the Sheet link. Added on 3 Dec 2026 for "Rubric Garden v4 final_working".
   Loaded by index.html after the page's own script. Remove its script tag and the page is as it was.
   It only READS the page's data (S.projects, LIB.items, the Iteration Lab's tasks). It changes no saved record and no existing
   function, with one exception: it wraps renderAll() so that its own tab, "Sheet", can be shown.
   What it does:
   1. Builds plain tables from the project that is open, and from nothing else: its rubric, and its own library rubrics and Lab tasks,
      except the ones unticked under "What goes in the sheet". Open another project and the sheet is that project's.
   2. Shows them in the Sheet tab, with Copy and Download Excel.
   3. Saves them as small documents beside your saved work, one set per project: "sl-<project id>-<table>-<part>", listed in
      "sl-<project id>-meta". So Claude can read them without opening the big saved pieces. "sl-meta" names the open project and
      keeps the settings. Documents without a project id in their name are from before 21 Dec 2026 and are left alone.
   4. Through your "Google Sheets" connection, keeps tabs named "LIVE <project> - ..." in one Google Sheet up to date. Each project
      is connected on its own, by a press of the button, and has its own tabs, so two projects never share a tab. It writes only its own
      columns of those tabs and finds each line by the "Garden id" column. So sorting the sheet, or typing in the two yellow
      columns on the right, is safe. It reads those two columns back and shows them here.
   What Google does with typed text, found by test on 3 Dec 2026: it reads a cell the way a person's typing is read, so "=1+1"
   becomes 2 and "007" becomes 7. Every text cell is therefore sent with a leading apostrophe, which Google hides and which
   keeps the text as written. */
(function () {
'use strict';
if (window.__sheetLink || typeof S === 'undefined' || typeof h !== 'function' || typeof renderAll !== 'function') return;

const LSK = 'rubric-garden-sheetlink-v1';
const GS = { id: '',   /* put your own Google Sheet's id here: the long part of its address between /d/ and /edit */
   server: 'Google Sheets', pre: 'LIVE ', tools: ['get_spreadsheet', 'get_values', 'update_values', 'update_spreadsheet'] };
const REV = ['Reviewer comment', 'Suggested change'];   // the two columns in each LIVE tab that belong to the sheet, never written here
const G_DEFAULT = ['project', 'rubric', 'labrubric', 'labprompt', 'holes', 'notes', 'rounds', 'changes', 'activity'];
const LONG = /^(Row|Sentence|Text|Note|My note|Why|Where to check|Detail|Paragraph|Idea|Before|After|Item|Found|Next step|Value|Original row|Your call|Reviewer comment|Suggested change)$/;
const MID = /^(Task|Rubric|Source|Where|Sheet|What|Who|Reference|Heads-up|Blocks|Tags|Name|Label)$/;
const SLAB = { Have: 'Have', Check: 'To check', Missing: 'Missing', Decide: 'To decide' };

const ST = { scope: { proj: null, lib: {}, tasks: {} }, gtabs: {}, log: [], seq: 0, g: { on: false, id: GS.id, links: {} }, fs: {}, view: 'rubric', q: '', ids: false };
let hadLocal = false;
function loadLocal() { try { const o = JSON.parse(localStorage.getItem(LSK) || 'null'); if (o && o.v === 1) { hadLocal = true; adopt(o); } } catch (e) { } }
function adopt(o) { Object.assign(ST.scope, o.scope || {}); ST.gtabs = o.gtabs || ST.gtabs; ST.log = Array.isArray(o.log) ? o.log : ST.log; ST.seq = o.seq || ST.seq; Object.assign(ST.g, o.g || {}); if (!ST.g.links || typeof ST.g.links !== 'object') ST.g.links = {}; delete ST.g.sigs; ST.fs = o.fs && Object.values(o.fs).every(x => x && typeof x === 'object') ? o.fs : {}; if (o.view) ST.view = o.view; }
const pack = () => ({ v: 1, scope: ST.scope, gtabs: ST.gtabs, log: ST.log.slice(-300).map(e => ({ n: e.n, d: e.d, at: e.at, tab: e.tab, key: e.key, id: e.id, what: e.what, detail: e.detail, pid: e.pid })), seq: ST.seq, g: ST.g, fs: ST.fs, view: ST.view });
let lsT = 0; function saveLocal() { clearTimeout(lsT); lsT = setTimeout(() => { try { localStorage.setItem(LSK, JSON.stringify(pack())); } catch (e) { } }, 300); }
loadLocal();

/* ---------- small helpers ---------- */
const use = n => (window.claude && typeof window.claude.use === 'function') ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const two = n => String(n).padStart(2, '0');
const stamp = t => { if (!t) return ''; const d = new Date(t); return isNaN(d) ? '' : d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
const clock = t => t ? new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
const num = v => (v === '' || v == null) ? '' : (typeof v === 'number' ? v : (String(v).trim() !== '' && isFinite(+v)) ? +v : String(v));
const txt = v => { if (v == null) return ''; if (typeof v === 'number') return isFinite(v) ? Math.round(v * 1000) / 1000 : ''; const s = String(v).replace(/\r\n?/g, '\n'); return s.length > 5000 ? s.slice(0, 4999) + '\u2026' : s; };
const short = (s, n) => clip(String(s == null ? '' : s).replace(/\s+/g, ' '), n);
const colName = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };
const who = b => b === 'claude' ? 'AI' : 'You';

/* ---------- what is in scope ---------- */
function theProject() { const p = S.projects[S.cur]; return p && p.id !== 'example' ? p : null; }   // always the open project
const libs = () => theProject() ? libMine() : [];
const inLib = R => ST.scope.lib[R.id] !== false;
const labTasks = () => { const I = window.__iterate; return I && theProject() ? (I.IT.order || []).map(id => I.IT.tasks[id]).filter(t => t && I.owner(t) === S.cur) : []; };
const inTask = t => ST.scope.tasks[t.id] !== false;
const link = () => theProject() ? ST.g.links[S.cur] || null : null;   // the open project's own connection to the Google Sheet: { pre: how its tabs start, sigs: what was last sent }
/* a project with its own file in Drive (p.gd) sends everything but the plain list of sentences; the older one-sheet-for-all link keeps its own set */
const toGoogle = k => ST.gtabs[k] != null ? !!ST.gtabs[k] : (link() && link().id) ? k !== 'sentences' : G_DEFAULT.includes(k);
const sheetOf = L => (L && L.id) || ST.g.id;   // always taken from the link a job began with, never from the project on screen, so a switch in the middle cannot send one project's lines to another's file

/* Is what this browser holds for a table all there is? Before the account has been read, the project here can be an older copy. Lab tasks and library rubrics are
   read from the account on their own, the Lab's only once its tab was opened. Until then a table is neither sent to Google nor saved for Claude: "not loaded yet"
   must never go out as "all removed" */
const LABK = new Set(['labrubric', 'labprompt', 'holes', 'datamap', 'notes', 'rounds', 'changes']);
const known = k => { if (typeof CAP === 'undefined' || typeof DBX === 'undefined') return true; if (!DBX.col) return !!CAP.dbKnown; return !!DBX.ready && (k === 'chats' ? !chatStore() || !!chatStore().ready : /^sub(missions|prompts|rubrics)$/.test(k) ? !window.__intake || !!window.__intake.IN.ready : k === 'library' ? typeof LIB === 'undefined' || !!LIB.ready : LABK.has(k) ? !window.__iterate || !!window.__iterate.IT.ready : true); };
/* tables that wait for that go from dirty to held, and back once they are known */
let BUILT = {};   // was a table's work all read when the table was built? Work can arrive between 2 looks: the older, emptier table must then not go out, or its lines are marked as removed
const whole = k => known(k) && BUILT[k] !== false;
function hold(Q) { for (const k of [...Q.dirty]) if (!whole(k)) { Q.dirty.delete(k); Q.held.add(k); } }
function unhold() { let g = 0, f = 0; for (const k of [...GL.held]) if (whole(k)) { GL.held.delete(k); if (link() && link().sigs[k] !== SIGS[k]) { GL.dirty.add(k); g++; } } for (const k of [...FEED.held]) if (whole(k)) { FEED.held.delete(k); if ((ST.fs[S.cur] || {})[k] !== SIGS[k]) { FEED.dirty.add(k); f++; } } if (f) feedSoon(); if (g) gSoon(); }

/* ---------- the tables. Column 1 is always "Garden id", the page's own id for the line ---------- */
/* Expert submissions, chats and the list of grader pictures. They name other people and hold verdicts, so they are only in the sheet of a project that says so:
   p.gd.all is set when a project gets its Google file (the bar says what goes in), by "Add them" on the Sheet tab, or under "What goes in the sheet". A file that
   was connected before 31 Dec 2026 may have been shared already, so nothing of this is sent there until the person asks for it.
   They have documents of their own in the account, so they are left out of the saved copy for Claude and out of the Activity tab */
const MORE = new Set(['submissions', 'subprompts', 'subrubrics', 'chats', 'pictures']), moreOn = p => !!(p && p.gd && p.gd.all);
const long = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n').match(/[\s\S]{1,4900}/g) || [];   // a cell holds 5,000 characters: a longer text goes on in the next line, whole
const subsHere = () => { const N = window.__intake; return N && theProject() ? N.IN.order.map(id => N.IN.subs[id]).filter(s => s && N.owner(s) === S.cur) : []; };
const chatStore = () => window.__chat && theProject() ? window.__chat.store(S.cur) : null;
let WOKE = 0;
function wake() {   // both are read from the account only when their own tab is opened, so the sheet asks for them itself
  if (!moreOn(theProject()) || Date.now() - WOKE < 15000 || (known('submissions') && known('chats'))) return; WOKE = Date.now();
  try { if (window.__intake && !window.__intake.IN.ready) Promise.resolve(window.__intake.sync()).catch(() => { }); if (window.__chat && !known('chats')) Promise.resolve(window.__chat.sync(S.cur)).catch(() => { }); } catch (e) { }
}
function buildMore(p, add) {
  const V = { ok: 'Approved', changes: 'Changes requested' }, L = subsHere(), name = s => s.title || 'Untitled submission';
  add('submissions', 'Submissions', ['Submission', 'Specialist', 'State', 'Prompt verdict', 'Prompt note', 'Rubric verdict', 'Rubric note', 'Rows', 'Updated'],
    L.map(s => [s.id, name(s), s.expert || '', window.__intake.status(s)[0], V[s.pVerdict] || '', s.pNotes || '', V[s.rVerdict] || '', s.rNotes || '', (s.rows || []).length, stamp(s.updated)]));
  add('subprompts', 'Submitted prompts', ['Submission', 'Specialist', '#', 'Text'], L.flatMap(s => long(s.prompt).map((x, i) => [s.id + ':p' + (i + 1), name(s), s.expert || '', i + 1, x])));
  add('subrubrics', 'Submitted rubrics', ['Submission', 'Specialist', '#', 'Row', 'Type', 'Pts'], L.flatMap(s => (s.rows || []).map((r, i) => [s.id + ':' + r.id, name(s), s.expert || '', i + 1, r.text, r.type || '', num(r.pts)])));
  const C = chatStore(), chats = C ? Object.values(C.chats).sort((a, b) => (a.created || 0) - (b.created || 0) || (a.id < b.id ? -1 : 1)) : [];
  add('chats', 'Chats', ['Name', 'Who', 'Text', 'When'], chats.flatMap(c => (c.msgs || []).flatMap(m => long(m.t).map((x, i) => [c.id + ':' + m.id + (i ? ':' + (i + 1) : ''), c.title || 'New chat', m.who === 'me' ? 'You' : m.ai || 'AI', x, stamp(m.at)]))));
  add('pictures', 'Grader pictures', ['Name', 'What to check', 'Detail', 'File', 'Kind'], (window.__pics ? window.__pics.list(p) : []).map(m => [m.id, m.t || '', m.c || '', m.d || '', m.n || '', m.v ? 'Video' : 'Picture']));
}
function build() {
  const out = [], add = (key, name, cols, rows) => out.push({ key, name, cols: ['Garden id'].concat(cols), rows: rows.map(r => r.map(txt)) });
  const p = theProject();
  if (p) {
    const idx = new Map(), sents = []; let n = 0;
    for (const src of sourcesOf(p)) for (const s of sentsOf(src)) { idx.set(src.id + ':' + s.key, n); if (s.was && !idx.has(src.id + ':' + s.was)) idx.set(src.id + ':' + s.was, n); n++; sents.push([src, s]); }
    const pos = r => { let b = Infinity; for (const k of (r.sk || [])) if (idx.has(k)) b = Math.min(b, idx.get(k)); return b; };
    const rows = p.rows.slice().sort((a, b) => { const x = pos(a), y = pos(b); return x === y ? (a.t || 0) - (b.t || 0) : x - y; });
    const cov = coverage(p);
    const cnt = k => p.rows.filter(r => r.type === k).length, plus = p.rows.reduce((a, r) => a + (+r.pts > 0 ? +r.pts : 0), 0), minus = p.rows.reduce((a, r) => a + (+r.pts < 0 ? +r.pts : 0), 0);
    add('project', 'Project', ['Item', 'Value'], [['name', 'Project', p.name], ['goal', 'Goal (rows)', num(p.goal)], ['rows', 'Rows kept', p.rows.length], ['plus', 'Points on the table', plus], ['minus', 'Points that can be lost', minus],
      ['explicit', 'Explicit rows', cnt('Explicit')], ['implicit', 'Implicit rows', cnt('Implicit')], ['taste', 'Taste rows', cnt('Taste')], ['negative', 'Negative rows', p.rows.filter(r => r.neg || +r.pts < 0).length],
      ['sentences', 'Sentences in all', sents.length], ['covered', 'Sentences with rows', sents.filter(([src, s]) => cov.get(src.id + ':' + s.key)).length], ['chars', 'Prompt characters', String(p.prompt || '').length],
      ['files', 'Input files', isLater(p) ? 'To be put in later' : (p.digest || []).map(d => d && d.name).filter(Boolean).join('; ')], ['changed', 'Last change', stamp(p.updated)]]);
    add('rubric', 'My rubric', ['#', 'Row', 'Type', 'Pts', 'Negative', 'Source', 'Sentence', 'Why', 'Where to check', 'Reference', 'Heads-up', 'Updated'],
      rows.map((r, i) => [r.id, i + 1, r.text, r.type || '', num(r.pts), r.neg ? 'Yes' : 'No', r.src || '', r.sent || '', r.why || '', r.check || '', r.ref ? (r.ref.kind === 'picture' ? 'picture: ' + r.ref.file : 'preview: ' + r.ref.chart + ' of ' + r.ref.file) : '', lintRow(r.text).join(' \u00b7 '), stamp(r.u || r.t)]));
    add('sentences', 'Sentences', ['#', 'Source', 'Sentence', 'Rows kept'], sents.map(([src, s], i) => [src.id + ':' + s.key, i + 1, src.name, s.text, cov.get(src.id + ':' + s.key) || 0]));
    const ideas = []; for (const [k, list] of Object.entries(p.ideas || {})) (Array.isArray(list) ? list : []).forEach((it, i) => { if (it && it.text) ideas.push([k + '#' + (i + 1), k, it.text, it.type || '', num(it.pts), it.why || '', it.added ? 'Kept' : it.hidden ? 'Hidden' : 'Waiting']); });
    add('ideas', 'Ideas', ['Sentence key', 'Idea', 'Type', 'Pts', 'Why', 'State'], ideas);
    add('prompt', 'Prompt', ['#', 'Paragraph'], String(p.prompt || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).flatMap(x => x.match(/[\s\S]{1,4900}/g)).map((x, i) => ['para-' + (i + 1), i + 1, x]));
  }
  if (p) {
    add('knowledge', 'Knowledge', ['Name', 'Question', 'Text', 'Written by'], (p.kb || []).filter(s => String(s.x || '').trim()).map(s => [s.id, s.t || '', s.h || '', s.x, s.by === 'claude' ? 'AI, not confirmed yet' : 'You']));
    add('houserules', 'House rules', ['#', 'Text'], String(p.rules || '').split('\n').map(x => x.trim()).filter(Boolean).concat(String(p.samples || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => 'My own row: ' + x)).map((x, i) => ['rule-' + (i + 1), i + 1, x]));
    add('comments', 'Comments for the AI', ['Text', 'When'], (p.fb || []).map(c => [c.id, c.t, stamp(c.at)]));
    add('needed', 'Files needed', ['Name', 'Needed', 'Format', 'Detail', 'Why'], ((p.needs && p.needs.items) || []).map((x, i) => ['need-' + (i + 1), x.name, x.must ? 'Yes' : 'Helpful', x.format || '', x.holds || '', x.why || '']));
  }
  const lr = []; for (const R of libs()) if (inLib(R)) (R.rows || []).forEach((r, i) => lr.push([R.id + ':' + r.id, R.name, i + 1, r.text, r.type || '', num(r.pts), (r.extra && r.extra.tags) || '', R.version ? 'v' + R.version : '']));
  add('library', 'Library', ['Rubric', '#', 'Row', 'Type', 'Pts', 'Tags', 'Final version'], lr);
  const L = { rub: [], pr: [], holes: [], map: [], notes: [], rounds: [], ch: [] }, score = window.__iterate && window.__iterate.lastScore;
  for (const t of labTasks()) {
    if (!inTask(t)) continue; const T = t.title || 'Untitled task', rn = (t.notes && t.notes.rows) || {};
    (t.rows || []).forEach((r, i) => { const st = r.gone ? 'Removed' : !r.o ? 'Added' : (r.text === r.o.text && +r.pts === +r.o.pts && r.type === r.o.type) ? 'Original' : 'Edited'; const nt = rn[r.id];
      L.rub.push([r.id, T, i + 1, r.text, r.type || '', num(r.pts), r.tags || '', st, who(r.by), r.res ? (r.res.hit || '') : '', r.res ? num(r.res.got) : '', typeof nt === 'string' ? nt : (nt && (nt.text || nt.note)) || '', st === 'Edited' && r.o.text !== r.text ? r.o.text : '']); });
    (t.segs || []).forEach((s, i) => L.pr.push([s.id, T, i + 1, s.text, s.gone ? 'Removed' : s.o == null ? 'Added' : s.o === s.text ? 'Original' : 'Edited', who(s.by)]));
    (Array.isArray(t.holes) ? t.holes : []).forEach(x => L.holes.push([x.id, T, num(x.n), x.part || '', x.item || '', SLAB[x.status] || x.status || '', x.found || '', x.next || '', x.block || '', x.call || '', (x.codes || []).join(', '), who(x.by)]));
    ((t.dmap && Array.isArray(t.dmap.items)) ? t.dmap.items : []).forEach(x => L.map.push([t.id + ':' + x.code, T, x.code, x.group || '', x.name || '', x.detail || '', x.kind || '', x.pick ? 'Yes' : 'No', x.note || '']));
    for (const [k, lab, v] of [['all', 'Whole task', t.notes && t.notes.all], ['outs', 'Model outputs', t.outNotes], ['focus', 'Focus', t.focus]]) if (typeof v === 'string' && v.trim()) L.notes.push([t.id + ':n:' + k, T, 'Note', lab, v]);
    (t.rounds || []).forEach(r => L.rounds.push([t.id + ':r' + r.n, T, r.n, r.label || '', stamp(r.at), num(r.score), num(r.got), num(r.pos), num(r.changes)]));
    let ls = null; try { ls = score ? score(t) : null; } catch (e) { }
    L.rounds.push([t.id + ':now', T, t.round, ((t.roundLabel || '') + ' (open)').trim(), stamp(t.updated), t.score !== '' && t.score != null ? num(t.score) : (ls && ls.s != null ? ls.s : ''), ls ? num(ls.got) : '', ls ? num(ls.pos) : '', (t.log || []).filter(e => e.round === t.round && !e.undone).length]);
    (t.log || []).forEach(e => L.ch.push([e.id, T, e.round, stamp(e.at), e.who === 'me' ? 'You' : e.who === 'both' ? 'AI, edited by you' : 'AI, accepted by you', e.scope || '', e.kind || '', e.ref == null ? '' : String(e.ref), e.before || '', e.after || '', e.undone ? 'Undone' : '']));
  }
  add('labrubric', 'Lab rubric', ['Task', '#', 'Row', 'Type', 'Pts', 'Tags', 'State', 'Written by', 'Result', 'Points got', 'My note', 'Original row'], L.rub);
  add('labprompt', 'Lab prompt', ['Task', '#', 'Text', 'State', 'Written by'], L.pr);
  add('holes', 'Holes', ['Task', '#', 'Part', 'Item', 'Status', 'Found', 'Next step', 'Blocks', 'Your call', 'Map codes', 'Written by'], L.holes);
  add('datamap', 'Data map', ['Task', 'Code', 'Group', 'Name', 'Detail', 'Kind', 'Picked', 'Note'], L.map);
  add('notes', 'Notes', ['Task', 'Kind', 'Where', 'Note'], L.notes);
  add('rounds', 'Rounds', ['Task', 'Round', 'Label', 'Date', 'Score', 'Points got', 'Points possible', 'Changes'], L.rounds);
  add('changes', 'Change log', ['Task', 'Round', 'When', 'Who', 'Part', 'What', 'Where', 'Before', 'After', 'State'], L.ch);
  if (moreOn(p)) buildMore(p, add);
  return out;
}
const activityTable = () => ({ key: 'activity', name: 'Activity', cols: ['Garden id', 'When', 'Sheet', 'What', 'Detail'], rows: ST.log.filter(e => e.pid === S.cur).reverse().map(e => ['a' + (e.d ? e.d + '-' : '') + e.n, stamp(e.at), e.tab, e.what, txt(e.detail)]) });

/* ---------- the activity log: what changed between two looks at the tables ---------- */
const NOLOG = new Set(['project', 'sentences', 'changes', 'activity', ...MORE]);
let PREV = null;
function label(t, r) { const i = t.cols.findIndex(c => LONG.test(c) || c === 'Code'); const n = t.cols.indexOf('#'); return (n > 0 && r[n] !== '' ? t.name + ' ' + r[n] + ': ' : '') + short(r[i > 0 ? i : 1], 70); }
function diff(tabs) {
  const now = new Map(tabs.map(t => [t.key, new Map(t.rows.map(r => [r[0], r]))]));
  if (PREV) for (const t of tabs) {
    if (NOLOG.has(t.key)) continue; const a = PREV.get(t.key), b = now.get(t.key); if (!a || !a.size) continue; const ev = [];   // a sheet that was empty and fills (saved work arriving, a Lab task loading) is a start, not something you did
    for (const [id, r] of b) { if (String(id).endsWith(':now')) continue; const o = a.get(id); if (!o) { ev.push({ id, what: 'Added', detail: label(t, r) }); continue; }
      const ch = []; for (let i = 1; i < r.length; i++) if (r[i] !== o[i] && t.cols[i] !== 'Updated' && t.cols[i] !== '#') ch.push(i); if (ch.length) ev.push({ id, what: 'Changed', r, o, ch }); }
    for (const [id, o] of a) if (!b.has(id) && !String(id).endsWith(':now')) ev.push({ id, what: 'Removed', detail: label(t, o) });
    if (ev.length > 12) { const c = w => ev.filter(e => e.what === w).length; logAdd(t, '', 'Many lines', [c('Added') && c('Added') + ' added', c('Changed') && c('Changed') + ' changed', c('Removed') && c('Removed') + ' removed'].filter(Boolean).join(', ')); continue; }
    for (const e of ev) { if (e.what !== 'Changed') { logAdd(t, e.id, e.what, e.detail); continue; }
      const last = ST.log[ST.log.length - 1], merge = last && last.pid === S.cur && last.what === 'Changed' && last.key === t.key && last.id === e.id && Date.now() - last.at < 90000 && last.b;
      const before = merge ? last.b : {}; for (const i of e.ch) if (!(i in before)) before[i] = e.o[i];
      const parts = Object.keys(before).map(Number).filter(i => before[i] !== e.r[i]).map(i => { const x = before[i] === '' ? '(empty)' : short(before[i], 60), y = e.r[i] === '' ? '(empty)' : short(e.r[i], 60); return t.cols[i] + ': ' + (x === y ? 'wording changed' : x + ' \u2192 ' + y); });
      const detail = label(t, e.r) + (parts.length ? ' | ' + parts.slice(0, 3).join(' | ') : '');
      if (merge) { last.at = Date.now(); last.detail = detail; } else { logAdd(t, e.id, 'Changed', detail); ST.log[ST.log.length - 1].b = before; } }
  }
  PREV = now;
}
/* each browser counts its own lines. d tells this visit from every other, so a line never takes the place of another device's line in the Google Sheet. Lines from before have no d and keep their id */
const DEV = Math.random().toString(36).slice(2, 7);
function logAdd(t, id, what, detail) { ST.log.push({ n: ++ST.seq, d: DEV, at: Date.now(), tab: t.name, key: t.key, id, what, detail, pid: S.cur }); if (ST.log.length > 300) ST.log.splice(0, ST.log.length - 300); }

/* ---------- the loop: look every 2 seconds, act only on what changed ---------- */
let TABLES = [], SIGS = {}, BUILD_ERR = '', OPEN = '';
const FEED = { dirty: new Set(), held: new Set(), t: 0, at: 0, err: '', busy: false };
const GL = { dirty: new Set(), held: new Set(), t: 0, at: 0, state: 'off', err: '', busy: false, mcp: null, tabs: null, rev: {}, step: '', pace: 10000, rest: 1500, end: 0, now: false };
function tick(force, quiet) {   // quiet: the choice of what is in the sheet changed, so start the comparison again without logging
  if (!force && document.visibilityState === 'hidden') return; if (quiet) PREV = null;
  if (OPEN !== S.cur) { OPEN = S.cur; PREV = null; GL.dirty.clear(); FEED.dirty.clear(); GL.held.clear(); FEED.held.clear(); FEED.err = ''; SIGS = {}; WOKE = 0; GL.rev = {}; GL.err = ''; gResume(); }   // another project was opened: start its comparison afresh, and use its own Google connection or none
  /* what another device did to the connection counts here at once: stopped there is stopped here, connected there is connected here */
  { const gp = theProject(), g = gp && gp.gd, l = link(); if (l && l.id && (!g || g.off || g.sheet !== l.id) && !GDB.busy) { if (g && g.sheet && !g.off && !g.part) gResume(); else { delete ST.g.links[gp.id]; GL.state = 'off'; GL.err = ''; clearTimeout(GL.t); saveLocal(); if (S.tab === 'sheet') paintStatus(); } }
    else if (gp && TWIN[gp.id] === true && !(g && g.sheet && twins(gp).length)) { delete TWIN[gp.id]; offer(); if (S.tab === 'sheet') paintStatus(); }   // settled, here or on another device
    else if (l && g && TWIN[gp.id] == null && twins(gp).length) gResume();   // the other project that names this file arrived from the account only now
    else if (!l && g && g.sheet && !g.off && !g.part && !GDB.busy && GL.state !== 'busy' && LOST[gp.id] !== g.sheet && TWIN[gp.id] !== 'asking' && TWIN[gp.id] !== true) gResume(); }
  wake(); let tabs; try { tabs = build(); BUILD_ERR = ''; } catch (e) { BUILD_ERR = String((e && e.message) || e); return; }
  diff(tabs); tabs.push(activityTable());
  const changed = []; for (const t of tabs) { const s = hash(JSON.stringify([t.cols, t.rows])); if (SIGS[t.key] !== s) { SIGS[t.key] = s; changed.push(t.key); } }
  TABLES = tabs; BUILT = Object.fromEntries(tabs.map(t => [t.key, known(t.key)])); if (GL.held.size || FEED.held.size) unhold();
  if (!changed.length) return;
  for (const k of changed) { if (!MORE.has(k) && (ST.fs[S.cur] || {})[k] !== SIGS[k]) FEED.dirty.add(k); if (link() && link().sigs[k] !== SIGS[k]) GL.dirty.add(k); }
  saveLocal(); if (FEED.dirty.size) feedSoon(); if (GL.dirty.size) gSoon();
  if (S.tab === 'sheet') paintAll();
}

/* ---------- the saved copy for Claude: small documents beside the saved work ---------- */
function feedSoon() { clearTimeout(FEED.t); FEED.t = setTimeout(feedFlush, 3000); }
function chunks(rows) { const out = [[]]; let n = 0; for (const r of rows) { const l = JSON.stringify(r).length + 1; if (n + l > 150000 && out[out.length - 1].length) { out.push([]); n = 0; } out[out.length - 1].push(r); n += l; } return out; }
const META = {};   // per project: the tables saved so far. Read from the account before it is first written in a visit, so the list stays whole
const ALLK = ['project', 'rubric', 'sentences', 'ideas', 'prompt', 'knowledge', 'houserules', 'comments', 'needed', 'library', 'labrubric', 'labprompt', 'holes', 'datamap', 'notes', 'rounds', 'changes', 'activity'];
/* the settings as they go to the account: without the activity and the links of projects that carry somebody else's name (the top of sync.js) */
const packMine = () => { const o = pack(), mine = m => Object.fromEntries(Object.entries(m || {}).filter(([pid]) => !farProject(pid))); return Object.assign(o, { log: o.log.filter(e => !farProject(e.pid)), fs: mine(o.fs), g: Object.assign({}, o.g, { links: mine(o.g.links) }) }); };
const metaDoc = () => ({ v: 2, at: Date.now(), page: document.title, pid: S.cur, project: (theProject() || {}).name || '', copies: 'sl-<pid>-<table>-<part>, listed in sl-<pid>-meta', tables: META[S.cur] || {}, state: JSON.stringify(packMine()), google: { id: ST.g.id, on: !!link(), at: GL.at || 0, state: GL.state, err: GL.err || '' } });
async function feedFlush() {
  if (typeof DBX === 'undefined' || !DBX.col || !theProject() || farProject(S.cur)) return; if (OPEN !== S.cur) { tick(true); return; } if (FEED.busy) { feedSoon(); return; } hold(FEED); if (!FEED.dirty.size) { if (S.tab === 'sheet') paintStatus(); return; }
  FEED.busy = true; const keys = [...FEED.dirty], pid = S.cur, name = theProject().name, tabs = TABLES, sigs = Object.assign({}, SIGS), fs = ST.fs[pid] || (ST.fs[pid] = {}); FEED.dirty.clear();   // everything is noted now, so opening another project meanwhile changes nothing here
  try {
    let M = META[pid]; if (!M) { const d = await DBX.col.doc('sl-' + pid + '-meta').get(), old = d && d.exists ? d.data().tables || {} : {}; M = {}; for (const [k, m] of Object.entries(old)) if (m && typeof m === 'object') M[k] = { name: m.name, rows: m.rows, parts: m.parts, sig: m.sig };
      for (const t of tabs) if (!M[t.key] && fs[t.key] && fs[t.key] === sigs[t.key]) M[t.key] = { name: t.name, rows: t.rows.length, parts: chunks(t.rows).length, sig: sigs[t.key] }; META[pid] = M; }   // saved in an earlier visit and unchanged since: listed again
    for (const k of keys) { const t = tabs.find(x => x.key === k); if (!t) continue; if (!S.projects[pid]) { FEED.busy = false; return; } /* deleted meanwhile */ const parts = chunks(t.rows), sig = sigs[k];
      for (let i = 0; i < parts.length; i++) await DBX.col.doc('sl-' + pid + '-' + k + '-' + i).set({ v: 1, at: Date.now(), pid, key: k, name: t.name, part: i, parts: parts.length, cols: t.cols, rows: JSON.stringify(parts[i]) });
      M[k] = { name: t.name, rows: t.rows.length, parts: parts.length, sig }; fs[k] = sig; }
    if (!S.projects[pid]) { FEED.busy = false; return; } await DBX.col.doc('sl-' + pid + '-meta').set({ v: 2, at: Date.now(), pid, project: name, tables: M }); await DBX.col.doc('sl-meta').set(metaDoc()); FEED.at = Date.now(); FEED.err = ''; saveLocal();
  } catch (e) { if (S.cur === pid) keys.forEach(k => FEED.dirty.add(k)); FEED.err = String((e && (e.code || e.message)) || 'error'); }
  FEED.busy = false; if (S.tab === 'sheet') paintStatus(); if (FEED.dirty.size && !FEED.err) feedSoon();
}

/* ---------- the Google Sheet ---------- */
const DENIED = ['not_in_manifest', 'approval_required', 'consent_required', 'needs_reauth', 'server_not_connected', 'selection_required', 'server_not_found', 'blocked_by_policy', 'self_only', 'not_granted', 'capability_disabled', 'capability_removed', 'user_changed'];
function errText(e, conn) { return errText0(e, conn).split('Google Sheets').join((e && e.server) || 'Google Sheets'); }
function errText0(e, conn) {   // conn: while connecting. There is no "Send now" then, and nothing is tried again by itself
  const c = e && e.code, m = short((e && e.message) || '', 200);
  if (c === 'server_not_connected' || c === 'server_not_found') return 'Google Sheets is not connected to your account. Add it in your connector settings, then press Connect again.';
  if (c === 'needs_reauth') return 'Google Sheets needs you to sign in again. Do that in your connector settings, then press Connect again.';
  if (c === 'selection_required') return 'You have more than one Google Sheets connection. You are asked to choose one. Choose, then press Connect again.';
  if (c === 'not_in_manifest' || c === 'approval_required' || c === 'consent_required') return 'This page has not been allowed to use Google Sheets. Press Connect and choose Allow.';
  if (c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') return 'This view cannot reach your connections. Open the page from its original link.';
  if (c === 'blocked_by_policy' || c === 'self_only') return 'Your organization or this platform does not allow this page to use Google Sheets.';
  if (c === 'tool_error') return 'Google Sheets answered with an error: ' + (m || 'no detail given') + '.';
  if (c === 'server_unavailable' || c === 'rate_limited') return 'Google Sheets did not answer in time. ' + (conn ? 'Press Try again.' : 'It is tried again at your next change, or press Send now.');
  if (c === 'unreadable') return m;
  return 'Google Sheets could not be reached' + (c ? ' (' + c + ')' : '') + (m ? ': ' + m : '') + '.';
}
async function gCall(tool, input) { const r = await GL.mcp.callTool(GS.server, tool, input, { cache: false }); if (r && r.isError) throw { code: 'tool_error', message: (Array.isArray(r.content) ? r.content : []).map(c => c && typeof c.text === 'string' ? c.text : '').filter(Boolean).join(' ') || (typeof r.payload === 'string' ? r.payload : '') }; let p = r && r.payload; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { } } return p; }
const deep = (v, f, d) => { d = d || 0; if (v == null || d > 6) return undefined; const r = f(v); if (r !== undefined) return r; if (typeof v === 'object') for (const k of Object.keys(v)) { const x = deep(v[k], f, d + 1); if (x !== undefined) return x; } return undefined; };
async function gTabs(force, id) {
  id = id || sheetOf(link()); if (GL.tabs && GL.tabsOf === id && !force) return GL.tabs;
  const p = await gCall('get_spreadsheet', { spreadsheetId: id, fields: ['properties.title', 'sheets.properties.sheetId', 'sheets.properties.title'] });
  const sh = deep(p, v => (v && Array.isArray(v.sheets)) ? v.sheets : undefined); if (!sh) throw { code: 'unreadable', message: 'The list of tabs in the Google Sheet came back in a form this page cannot read' };
  GL.title = deep(p, v => (v && v.properties && typeof v.properties.title === 'string' && !('sheetId' in v.properties)) ? v.properties.title : undefined) || '';
  GL.tabsOf = id; GL.tabs = new Map(sh.filter(s => s && s.properties).map(s => [String(s.properties.title), s.properties.sheetId])); return GL.tabs;
}
async function gEnsure(name, ncols, id) {
  const tabs = await gTabs(false, id); if (tabs.has(name)) return tabs.get(name);
  const sid = 1000000 + Math.floor(Math.random() * 900000000);
  await gCall('update_spreadsheet', { spreadsheetId: id, requests: [{ addSheet: { properties: { title: name, sheetId: sid, gridProperties: { rowCount: 1000, columnCount: ncols, frozenRowCount: 1 }, tabColorStyle: { rgbColor: { red: 0.12, green: 0.62, blue: 0.47 } } } } }] });
  tabs.set(name, sid); return sid;
}
function fmtReq(sid, cols) {
  const W = cols.length, N = W + REV.length, rgb = (r, g, b) => ({ rgbColor: { red: r, green: g, blue: b } });
  const head = (c0, c1, col) => ({ repeatCell: { range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColorStyle: col, wrapStrategy: 'WRAP' } }, fields: 'userEnteredFormat.textFormat.bold,userEnteredFormat.backgroundColorStyle,userEnteredFormat.wrapStrategy' } });
  const width = (i, px) => ({ updateDimensionProperties: { range: { sheetId: sid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } });
  const all = cols.concat(REV);
  return [{ updateSheetProperties: { properties: { sheetId: sid, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } }, head(0, W, rgb(0.86, 0.95, 0.91)), head(W, N, rgb(1, 0.95, 0.77)),
    { repeatCell: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: N }, cell: { userEnteredFormat: { wrapStrategy: 'WRAP' } }, fields: 'userEnteredFormat.wrapStrategy' } }]
    .concat(all.map((c, i) => width(i, i === 0 ? 120 : LONG.test(c) ? 360 : MID.test(c) ? 180 : 100)));
}
const cellOut = v => typeof v === 'number' ? v : v === '' ? '' : "'" + v;   // the apostrophe keeps text as text; Google hides it
/* the list of tabs is kept between sends. Another device may have added a tab since, or somebody deleted or renamed one in Google: then the list is read again, once */
async function gPush(t, L) { try { return await gPush1(t, L); } catch (e) { if (!e || !/already exists|unable to parse range|no grid with id|invalid sheet ?id/i.test(e.message || '')) throw e; await gTabs(true, sheetOf(L)); return gPush1(t, L); } }
/* a table that was renamed keeps its old tab in a Google file that already has one, with the comments people left there. Needs the file's list of tabs (gTabs) */
const WAS = { comments: 'Comments for Claude' };
const tabName = (t, L) => { const now = L.pre + t.name, old = WAS[t.key] && L.pre + WAS[t.key]; return old && GL.tabs && GL.tabsOf === sheetOf(L) && GL.tabs.has(old) && !GL.tabs.has(now) ? old : now; };
async function gPush1(t, L) {
  const id = sheetOf(L); await gTabs(false, id); const name = tabName(t, L), cols = t.cols.concat('In Garden'), W = cols.length, N = W + REV.length;
  const sid = await gEnsure(name, N, id);
  const p = await gCall('get_values', { spreadsheetId: id, range: "'" + name + "'!A:" + colName(N) });
  if (!p || typeof p !== 'object') throw { code: 'unreadable', message: 'The tab "' + name + '" came back in a form this page cannot read' };
  const grid = deep(p, v => (v && Array.isArray(v.values)) ? v.values : undefined) || [];
  const cur = grid.map(r => { const x = []; for (let i = 0; i < N; i++) x.push(r == null || r[i] == null ? '' : String(r[i]).replace(/\r\n?/g, '\n')); return x; });
  const fresh = !cur.length || cur[0].slice(0, W).every(v => v === '');
  const want = new Map(t.rows.map(r => [String(r[0]), r])), seen = new Set(), write = [cols.map(cellOut)], rev = {}; let changed = 0;
  if (fresh || cols.some((c, j) => cur[0][j] !== c)) changed++;
  for (let i = 1; i < cur.length; i++) {
    const id = cur[i][0], row = Array(W).fill(null);
    if (id && want.has(id) && !seen.has(id)) { seen.add(id); const vals = want.get(id).concat('Yes'); if (vals.some((v, j) => String(v) !== cur[i][j])) changed++; write.push(vals.map(cellOut)); if (cur[i].slice(W).some(Boolean)) rev[id] = cur[i].slice(W); continue; }
    if (id && !(t.key === 'activity' && !seen.has(id))) { const mark = seen.has(id) ? 'Repeat' : 'No (removed)'; if (cur[i][W - 1] !== mark) { changed++; row[W - 1] = cellOut(mark); } }   // the Activity tab keeps every line, the garden only its last 300
    write.push(row);
  }
  for (const r of t.rows) if (!seen.has(String(r[0]))) { changed++; write.push(r.concat('Yes').map(cellOut)); }
  if (link() === L) GL.rev[t.key] = rev;   // not when another project was opened meanwhile: its lines have the same ids
  if (changed) {
    const send = () => gCall('update_values', { spreadsheetId: id, range: "'" + name + "'!A1:" + colName(W) + write.length, values: write });
    try { await send(); } catch (e) { if (!/grid limits/i.test((e && e.message) || '')) throw e; await gCall('update_spreadsheet', { spreadsheetId: id, requests: [{ appendDimension: { sheetId: sid, dimension: 'ROWS', length: write.length + 200 } }] }); await send(); }
  }
  if (fresh) { try { await gCall('update_values', { spreadsheetId: id, range: "'" + name + "'!" + colName(W + 1) + '1:' + colName(N) + '1', values: [REV.map(cellOut)] }); await gCall('update_spreadsheet', { spreadsheetId: id, requests: fmtReq(sid, cols) }); } catch (e) { } await new Promise(r => setTimeout(r, GL.rest)); }   // a new file gets many tabs at once: the pause keeps inside Google's limit per minute
  return changed;
}
function gSoon(ms) { clearTimeout(GL.t); if (GL.state === 'on') GL.t = setTimeout(gFlush, ms || 5000); }   // after 5 quiet seconds
async function gFlush() {
  if (OPEN !== S.cur) { tick(true); return; }   // another project was opened and its tables are not built yet: never send the old ones
  const L = link(), pid = S.cur; if (GL.state !== 'on' || !GL.mcp || !L) return; if (GL.busy) { gSoon(); return; }
  const wait = GL.pace - (Date.now() - (GL.end || 0)); if (wait > 0 && !GL.now) { gSoon(wait + 50); return; } GL.now = false;   // never more often than every 10 seconds, to stay inside Google's limits
  hold(GL); const keys = [...GL.dirty].filter(toGoogle); for (const k of [...GL.dirty]) if (!toGoogle(k)) GL.dirty.delete(k);
  if (!keys.length) { if (S.tab === 'sheet') paintStatus(); return; } GL.busy = true; let i = 0, later = 0, bad = null; offer();
  try {
    for (const k of keys) { if (S.cur !== pid || OPEN !== pid || GL.state !== 'on' || ST.g.links[pid] !== L) break; /* also when sending was stopped meanwhile */ const t = TABLES.find(x => x.key === k), sig = SIGS[k]; GL.step = 'Sending ' + (++i) + ' of ' + keys.length + (t ? ': ' + t.name : ''); if (S.tab === 'sheet') paintStatus();
      try { if (t && (t.rows.length || (GL.tabs && GL.tabsOf === sheetOf(L) && GL.tabs.has(tabName(t, L))) || L.sigs[k])) await gPush(t, L); }
      catch (e) { if (!e || e.code !== 'tool_error' || /quota|rate limit|429|not found/i.test(e.message || '')) throw e; bad = bad || e; continue; }   // one tab that fails does not hold up the others
      L.sigs[k] = sig; if (S.cur === pid && SIGS[k] === sig) GL.dirty.delete(k); }   // changed again while it was sent: it stays in line
    if (bad) throw bad; GL.at = Date.now(); GL.err = '';
  } catch (e) { GL.err = S.cur === pid ? errText(e) : ''; if (S.cur === pid && L.id && e && e.code === 'tool_error' && /not found|404/i.test(e.message || '')) { LOST[pid] = L.id; GL.err = 'The Google file of this project cannot be found any more. It may have been deleted. Press Stop sending, then Make a new file.'; } if (S.cur === pid && e && DENIED.includes(e.code)) GL.state = 'err'; if (/quota|rate limit|429/i.test((e && e.message) || '')) { GL.err = 'Google asked for a short pause. Sending goes on by itself in about a minute.'; later = 65000; } }
  GL.busy = false; GL.step = ''; GL.end = Date.now(); if (later) gSoon(later); offer(); saveLocal(); if (S.tab === 'sheet') paintAll(); if (GL.state === 'on' && !GL.err && [...GL.dirty].some(toGoogle)) gSoon(1500);
  if (typeof DBX !== 'undefined' && DBX.col && !farProject(S.cur)) DBX.col.doc('sl-meta').set(metaDoc()).catch(() => { });
}
async function gConnect() {   // only ever from a press of the button, and only for the project that is open: the first call asks you to allow it
  const p = theProject(); if (!p) { toast('Open a project first.'); return; } if (!ST.g.id) { toast('No Google Sheet is set up yet. Put its id in sheet-link.js first.'); return; }
  GL.state = 'busy'; GL.err = ''; GL.step = 'Asking Google Sheets'; paintStatus();
  try {
    GL.mcp = GL.mcp || await use('mcp'); if (!GL.mcp) throw { code: 'not_granted' };
    await gTabs(true); if (S.cur !== p.id) { GL.state = link() ? 'on' : 'off'; paintStatus(); return; } ST.g.links[p.id] = { pre: GS.pre + short(p.name, 40).replace(/[:\\\/?*\[\]']/g, ' ') + ' - ', sigs: {} }; GL.state = 'on'; ST.g.on = true; saveLocal();
    for (const t of TABLES) if (toGoogle(t.key)) GL.dirty.add(t.key);
    toast('Google Sheet connected' + (GL.title ? ': ' + GL.title : '') + '.'); GL.now = true; gSoon(200);
  } catch (e) { GL.state = 'err'; GL.err = errText(e, true); }
  GL.step = ''; paintStatus();
}
async function gRead() {   // read the two yellow columns again, write nothing
  const L = link(); if (GL.state !== 'on' || GL.busy || !L) return; GL.busy = true; GL.step = 'Reading comments'; paintStatus();
  try { const tabs = await gTabs(true, sheetOf(L)); for (const t of TABLES) { if (link() !== L) break; /* another project was opened: its lines have the same ids */ const name = tabName(t, L); if (!toGoogle(t.key) || !tabs.has(name)) continue; const W = t.cols.length + 1, N = W + REV.length;
      const p = await gCall('get_values', { spreadsheetId: sheetOf(L), range: "'" + name + "'!A:" + colName(N) }); const grid = deep(p, v => (v && Array.isArray(v.values)) ? v.values : undefined) || [], rev = {};
      for (let i = 1; i < grid.length; i++) { const r = grid[i] || [], id = r[0] == null ? '' : String(r[0]); const rc = [r[W] == null ? '' : String(r[W]), r[W + 1] == null ? '' : String(r[W + 1])]; if (id && rc.some(Boolean)) rev[id] = rc; }
      if (link() !== L) break; GL.rev[t.key] = rev; }
    if (link() === L) { GL.err = ''; toast('Comments read from the Google Sheet.'); }
  } catch (e) { if (link() === L) GL.err = errText(e); }
  GL.busy = false; GL.step = ''; paintAll();
}
function gStop() { delete ST.g.links[S.cur]; const gp = theProject(); if (gp && gp.gd && gp.gd.sheet) { gp.gd = Object.assign({}, gp.gd, { off: true }); touch('main', gp); } GL.state = 'off'; GL.err = ''; clearTimeout(GL.t); saveLocal(); paintStatus(); }
async function gResume() { const gp = theProject(); if (gp && gp.gd && gp.gd.off) delete ST.g.links[gp.id]; /* stopped on any device means stopped on all */
  if (gp && link() && link().id && !(gp.gd && gp.gd.sheet === link().id)) delete ST.g.links[gp.id];   // a link to a file the project no longer names
  if (gp && gp.gd && gp.gd.sheet && TWIN[gp.id] == null && twins(gp).length) {
    const pid = gp.id; TWIN[pid] = 'asking'; if (S.cur === pid) { GL.state = 'off'; clearTimeout(GL.t); } let is = true; try { is = await twin(gp); } catch (e) { } if (TWIN[pid] !== 'asking') return; TWIN[pid] = !!is;
    if (is === 'unread') setTimeout(() => { if (TWIN[pid] === true) delete TWIN[pid]; }, 20000);   // the account did not answer: asked again later
    offer(); if (S.cur === pid) gResume(); return; }
  if (gp && TWIN[gp.id] === 'asking') return;
  if (gp && TWIN[gp.id] === true) { if (link()) { delete ST.g.links[gp.id]; saveLocal(); } GL.state = 'off'; GL.err = ''; clearTimeout(GL.t); if (S.tab === 'sheet') paintStatus(); return; }   // it waits for the person's answer. Nothing kept with the project is changed
  if (gp && gp.gd && gp.gd.sheet && !gp.gd.off && !gp.gd.part && (!link() || link().id !== gp.gd.sheet)) { ST.g.links[gp.id] = { pre: '', id: gp.gd.sheet, sigs: {} }; if (OPEN === gp.id) for (const t of TABLES) if (toGoogle(t.key)) GL.dirty.add(t.key); }   // nothing is known to be in the file from here, so all of it is sent
  if (!link()) { GL.state = 'off'; if (S.tab === 'sheet') paintStatus(); return; } const pid = S.cur; GL.mcp = GL.mcp || await use('mcp'); if (S.cur !== pid) return; if (!GL.mcp) { GL.state = 'err'; GL.err = errText({ code: 'not_granted' }, true); return; } GL.state = 'on'; if ([...GL.dirty].some(toGoogle)) gSoon(1500); if (S.tab === 'sheet') paintStatus(); }

/* ---------- a file of its own in Google Drive for each project ----------
   Offered in a bar under the top row until the person answers. "Connect" makes a folder "Rubric Garden - <project>" with a spreadsheet in it,
   and from then on the tables above keep that spreadsheet up to date. What was made is kept with the project: p.gd = { folder, sheet, at, off, no }.
   Nothing in Drive is made without a press of a button, and nothing there is ever deleted. */
const DRIVE = 'Google Drive', GDB = { busy: '', err: '', pid: '' };
const LOST = {};   // project id -> the id of its file, when Google no longer finds that file. The next press of Connect makes a new one
/* Only one project writes into a Google file. A project opened from a backup by an earlier version of this page still names the file of the project it was copied
   from. Which of the 2 made the file cannot be known for sure: the note in the account (sl-gd-<project id>) may be missing or unread, the copy may have been connected
   again, and a name can be changed. So nothing kept with a project is changed on such a guess. The one that looks like the copy stops writing for this visit, and
   the person is asked on the page (twinAsk). TWIN: project id -> 'asking' | true (it waits for the answer) | false (it writes) */
const TWIN = {};
const twins = p => p && p.gd && p.gd.sheet ? Object.values(S.projects).filter(q => q !== p && q.id !== p.id && q.id !== 'example' && q.gd && q.gd.sheet === p.gd.sheet) : [];
async function twin(p) {   // -> true or 'unread' when p should wait
  const O = twins(p), sheet = p.gd.sheet, copy = q => / \(from backup\)$/.test(q.name); if (!O.length) return false;
  if (!copy(p) && O.every(copy)) return false; if (copy(p) && !O.every(copy)) return true;
  const has = async q => { const d = await window.__sync.fresh('sl-gd-' + q.id, true); return !!(d.exists && d.data().sheet === sheet); };   // throws when it cannot be read
  if (!DBX.col) return true; let mine, theirs; try { mine = await has(p); theirs = (await Promise.all(O.map(has))).some(Boolean); } catch (e) { return 'unread'; }
  return !(mine && !theirs);
}
const gdBlank = pid => { if (DBX.col) withTimeout(gdDoc(pid).set({ v: 1, pid, folder: '', sheet: '', part: 0, at: Date.now() }), 8000).catch(() => { }); };
function twinKeep() {   // the person says: this project is the one that writes into the file
  const p = theProject(); if (!p || !p.gd || !p.gd.sheet) return; const O = twins(p);
  for (const q of O) { q.gd = null; touch('main', q); delete ST.g.links[q.id]; delete TWIN[q.id]; gdBlank(q.id); }
  TWIN[p.id] = false; saveLocal(); gdNote(p.id); toast('\u201c' + clip(p.name, 50) + '\u201d keeps the Google file. ' + (O.length === 1 ? '\u201c' + clip(O[0].name, 50) + '\u201d no longer names it. Connect that project' : 'The other ' + O.length + ' projects no longer name it. Connect one') + ', and it gets a file of its own.'); offer(); gResume();
}
function twinOwn() {   // the person says: this project is the copy
  const p = theProject(); if (!p || !p.gd) return; for (const q of twins(p)) delete TWIN[q.id];
  p.gd = null; touch('main', p); delete ST.g.links[p.id]; delete TWIN[p.id]; gdBlank(p.id); GL.state = 'off'; GL.err = ''; saveLocal(); toast('This project no longer names that Google file. Connect it, and it gets a file of its own.'); offer(); paintStatus();
}
function twinAsk(p) {
  const O = twins(p), names = O.slice(0, 3).map(q => '\u201c' + clip(q.name, 50) + '\u201d').join(', ') + (O.length > 3 ? ' and ' + (O.length - 3) + ' more' : '');
  return [h('span', null, h('b', null, 'One Google file, ' + (O.length + 1) + ' projects. '), 'This project and ' + names + ' name the same Google file, which happens when a project was opened from a backup. Only one of them can write into it. This one is not sending anything until you choose. Nothing has been changed.'),
    h('span', { class: 'row', style: 'margin:0' }, h('button', { class: 'btn sm', type: 'button', onclick: twinKeep }, 'This project keeps the file'), h('button', { class: 'btn sm ghost', type: 'button', onclick: twinOwn }, 'This one is the copy'))];
}
const driveUrl = id => 'https://drive.google.com/drive/folders/' + encodeURIComponent(id), sheetUrl = id => 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(id) + '/edit';
async function driveMake(input) {
  let r; try { r = await GL.mcp.callTool(DRIVE, 'create_file', input, { cache: false }); } catch (e) { throw Object.assign({ server: DRIVE, made: ['server_unavailable', 'upstream_error', 'cancelled', 'response_too_large'].includes(e && e.code) }, { code: e && e.code, message: e && e.message }); }
  let p = r && r.payload; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { } } const id = deep(p, v => (v && typeof v.id === 'string' && v.id) ? v.id : undefined); if (!id) throw { code: 'unreadable', made: true, message: 'Google Drive answered in a form this page cannot read' }; return id;
}
const now = pid => S.projects[pid] || {};   // an account sync can put a new object in place of the old one while Google answers, so it is looked up each time
const setGd = (pid, o) => { const p = S.projects[pid]; if (!p) return; p.gd = Object.assign({}, p.gd, o); touch('main', p); };
/* 2 devices of one person can press Connect in the same second. A lease in the account lets one go first; what it made is noted in a small document of its own
   (sl-gd-<pid>), so the other finds it there and makes nothing. This is apart from how the project itself is saved. With no account, or no lease to be had, it goes on as before */
const GD_ME = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), gdDoc = pid => DBX.col.doc('sl-gd-' + pid);
async function gdRead(pid) { if (!DBX.col) return null; try { const d = await window.__sync.fresh('sl-gd-' + pid, true); return d.exists ? d.data() : null; } catch (e) { return null; } }
async function gdNote(pid) { const g = now(pid).gd; if (!DBX.col || !g || farProject(pid)) return; try { await withTimeout(gdDoc(pid).set({ v: 1, pid, folder: g.folder || '', sheet: g.sheet || '', part: g.part ? 1 : 0, at: Date.now() }), 8000); } catch (e) { } }
async function gdFind(pid) { const g = now(pid).gd || {}; if (g.folder && g.sheet) return; const d = await gdRead(pid); if (!d || !d.folder || (g.folder && g.folder !== d.folder) || (d.sheet && d.sheet === LOST[pid]) || (d.sheet && Object.values(S.projects).some(q => q.id !== pid && q.gd && q.gd.sheet === d.sheet))) return; setGd(pid, Object.assign({ folder: d.folder }, d.sheet ? { sheet: d.sheet, part: d.part ? 1 : 0, at: d.at } : {})); }
async function gdTurn(pid, waiting, fn) {
  if (!DBX.col) return fn(); const ask = ttlMs => withTimeout(DBX.col.doc('sl-gdlock-' + pid).acquire({ holder: GD_ME, ttlMs }), 8000);
  for (const end = Date.now() + 120000; ;) {
    let a; try { a = await ask(90000); } catch (e) { return fn(); } if (!a || a.acquired) break;
    if (Date.now() > end) throw { code: 'elsewhere' }; waiting(); await new Promise(r => setTimeout(r, 1200 + Math.random() * 600)); if (!S.projects[pid]) throw { code: 'unreadable', message: 'The project was deleted meanwhile' };
  }
  const beat = setInterval(() => ask(90000).catch(() => { }), 20000);   // held while Claude asks for permission, however long that takes
  try { return await fn(); } finally { clearInterval(beat); ask(1000).catch(() => { }); }
}
async function driveConnect() {   // only ever from a press of the button
  const p = theProject(); if (!p || GDB.busy) return; Object.assign(GDB, { pid: p.id, err: '', busy: 'Asking Google Drive. If you are asked, choose Allow' }); offer(); paintStatus();
  try {
    GL.mcp = GL.mcp || await use('mcp'); if (!GL.mcp) throw { code: 'not_granted' }; const name = 'Rubric Garden - ' + (short(p.name, 100) || 'Project'); let made = false;
    if (LOST[p.id] && (now(p.id).gd || {}).sheet === LOST[p.id]) { delete ST.g.links[p.id]; setGd(p.id, { sheet: '', part: 0 }); await gdNote(p.id); }   // the old file is gone: forget it, and make a new one below
    const id = await gdTurn(p.id, () => { GDB.busy = 'Another device of yours is connecting this project. Waiting for it'; offer(); }, async () => {
    await gdFind(p.id); GDB.busy = 'Asking Google Drive. If you are asked, choose Allow'; offer();
    if (!(now(p.id).gd && now(p.id).gd.folder)) { setGd(p.id, { folder: await driveMake({ title: name, contentMimeType: 'application/vnd.google-apps.folder' }) }); await gdNote(p.id); }
    GDB.busy = 'Making the project file'; offer();
    if (!now(p.id).gd) throw { code: 'unreadable', message: 'The project was deleted meanwhile' };
    if (!now(p.id).gd.sheet) { const mk = () => driveMake({ title: name, contentMimeType: 'application/vnd.google-apps.spreadsheet', parentId: now(p.id).gd.folder }); let sid;
      try { sid = await mk(); } catch (e) { if (!e || e.made || e.code !== 'tool_error' || !/not found|404/i.test(e.message || '') || !now(p.id).gd) throw e; setGd(p.id, { folder: await driveMake({ title: name, contentMimeType: 'application/vnd.google-apps.folder' }) }); await gdNote(p.id); sid = await mk(); }   // the folder is gone too: a new one
      if (!now(p.id).gd) throw { code: 'unreadable', message: 'The project was deleted meanwhile' }; setGd(p.id, { sheet: sid, at: Date.now(), part: 1, all: now(p.id).gd.all == null ? true : now(p.id).gd.all }); await gdNote(p.id); delete LOST[p.id]; } made = !!now(p.id).gd.part;   // part: the file is there, but it was never filled
    GDB.busy = 'Opening it in Google Sheets. If you are asked, choose Allow'; offer(); const id = (now(p.id).gd || {}).sheet; if (!id) throw { code: 'unreadable', message: 'The project was deleted meanwhile' };
    if (S.cur === p.id) GL.state = 'busy'; let tabs; try { tabs = await gTabs(true, id); } catch (e) { if (e && e.code === 'tool_error' && /not found|404/i.test(e.message || '')) { LOST[p.id] = id; throw { code: 'lost' }; } throw e; }
    /* the blank first tab of a new file becomes the Project tab */
    if (made && tabs.size === 1) { const [[old, sid]] = [...tabs]; if (old !== 'Project') { await gCall('update_spreadsheet', { spreadsheetId: id, requests: [{ updateSheetProperties: { properties: { sheetId: sid, title: 'Project' }, fields: 'title' } }] }); tabs.delete(old); tabs.set('Project', sid); } }
    setGd(p.id, { off: false, no: false, part: 0 }); await gdNote(p.id); return id; });
    ST.g.links[p.id] = { pre: '', id, sigs: {} }; saveLocal();
    if (S.cur === p.id) { GL.state = 'on'; GL.err = ''; tick(true, true); for (const t of TABLES) if (toGoogle(t.key)) GL.dirty.add(t.key); GL.now = true; gSoon(200); }
    toast('This project now has its own file in Google Drive.');
  } catch (e) { GDB.err = e && e.code === 'elsewhere' ? 'Another device of yours is still connecting this project. Finish it there, or try again in 2 minutes.' : e && e.code === 'lost' ? 'The Google file of this project cannot be found any more. It may have been deleted, or your connected Google account cannot see it. Press Make a new file, and this project gets a new one. Nothing in Google is deleted.' : errText(e, true) + (e && e.made ? ' The file may have been made all the same, so look in your Drive before you try again.' : ''); if (S.cur === p.id) GL.state = link() ? 'on' : 'off'; }
  GDB.busy = ''; offer(); paintStatus();
}
async function driveBackup() {
  const p = theProject(); if (!p || !p.gd || !p.gd.folder || GDB.busy) return; const text = JSON.stringify({ app: 'rubric-garden', v: 1, project: window.__custom ? window.__custom.pack(p) : p });   /* with the project's own Customize Claude boxes (custom.js) */
  if (bytes(text) > 950000) { toast('This backup is too large to send to Drive from here. Use Download backup on My rubric.'); return; }
  Object.assign(GDB, { pid: p.id, err: '', busy: 'Saving a backup' }); offer(); paintStatus();
  try { GL.mcp = GL.mcp || await use('mcp'); if (!GL.mcp) throw { code: 'not_granted' }; await driveMake({ title: fileStem(p) + '-backup-' + stamp(Date.now()).replace(/[ :]/g, '-') + '.json', textContent: text, contentMimeType: 'application/json', disableConversionToGoogleType: true, parentId: p.gd.folder }); toast('Backup saved in the project\u2019s Drive folder.'); }
  catch (e) { GDB.err = errText(e); toast('The backup was not confirmed. ' + GDB.err); }
  GDB.busy = ''; offer(); paintStatus();
}
function offer() {
  const el = document.getElementById('driveBar'); if (!el) return; const p = theProject(), g = (p && p.gd) || {}, mine = p && GDB.pid === p.id;
  if (g.sheet && !g.off && !g.part && link() && link().id !== g.sheet && !GDB.busy) gResume();   // another device made the file that counts
  const held = !!(p && TWIN[p.id] === true && twins(p).length), ask = p && (g.part || (!g.sheet && !link())) && !g.no, show = p && ((mine && (GDB.busy || GDB.err)) || ask || held);
  const key = JSON.stringify([show, S.cur, mine && GDB.busy, mine && GDB.err, p && LOST[p.id] === g.sheet, held && twins(p).map(q => q.name)]); if (el.dataset.k === key) return; el.dataset.k = key;
  el.hidden = !show; if (!show) { el.replaceChildren(); return; }
  if (mine && GDB.busy) { setKids(el, h('span', { role: 'status' }, GDB.busy + '\u2026')); return; }
  if (held) { setKids(el, twinAsk(p)); return; }
  setKids(el, h('span', null, h('b', null, 'Keep this project in Google Drive? '), mine && GDB.err ? h('span', { role: 'alert' }, GDB.err) : g.part ? 'The file is made, but Google Sheets has not been connected yet, so nothing is in it. Finish connecting to fill it.' : 'Connect Google Drive and Sheets, and the page makes a file for this project and keeps the prompt, rubric, change log, notes, expert submissions and chats in it up to date.'),
    h('span', { class: 'row', style: 'margin:0' }, h('button', { class: 'btn sm', type: 'button', id: 'driveGo', onclick: driveConnect }, LOST[p.id] && (!g.sheet || LOST[p.id] === g.sheet) ? 'Make a new file' : mine && GDB.err ? 'Try again' : 'Connect Google'), mine && GDB.err ? h('a', { href: 'https://claude.ai/customize/connectors', target: '_blank', rel: 'noopener' }, 'Open my connectors') : null, h('button', { class: 'link', type: 'button', id: 'driveNo', onclick: () => { GDB.err = ''; if (!g.sheet || g.part) { setGd(p.id, { no: true }); toast(window.__land && window.__land.role() === 'manager' ? 'Fine. You can connect later from this page.' : 'Fine. You can connect later on the Sheet tab.'); if (S.tab === 'intake' && typeof renderIntake === 'function') renderIntake(); } offer(); } }, 'Not now')));
}

/* ---------- the Sheet tab ---------- */
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#driveBar{margin:.9rem clamp(16px,2.4vw,34px) 0;background:rgba(222,238,255,.72);border:1px solid rgba(255,255,255,.9);border-radius:var(--r);padding:.55rem 1rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem 1rem;color:#1e466b}
#tab-sheet .sl-status{display:grid;gap:.3rem;margin:.7rem 0 0;font-size:.95rem}
.sl-line{display:flex;flex-wrap:wrap;gap:.3rem .6rem;align-items:center}
.sl-dot{display:inline-block;width:.7rem;height:.7rem;border-radius:50%;background:#b9a8bd;flex:none}
.sl-dot.ok{background:#1f9d78}.sl-dot.warn{background:#d98a00}.sl-dot.busy{background:#6f63d2}
.sl-tabs{display:flex;flex-wrap:wrap;gap:.35rem;margin:.9rem 0 .2rem}
.sl-tabs button{border:1.5px solid var(--line);background:#fff;color:var(--ink);border-radius:99px;padding:.2rem .75rem;cursor:pointer;font:inherit;font-size:.92rem}
.sl-tabs button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.sl-tabs button:focus-visible,.sl-pick input:focus-visible{outline:3px solid var(--accent-deep,#b02a66);outline-offset:2px}
.sl-n{margin-left:.4rem;opacity:.75;font-size:.82rem}
.sl-g{margin-left:.3rem;font-size:.78rem;opacity:.8}
.sl-wrap{overflow:auto;max-height:70vh;border:2px solid var(--line);border-radius:14px;background:#fff;margin-top:.5rem}
table.sl{border-collapse:collapse;width:max-content;min-width:100%;font-size:.92rem;color:#3b2a3f}
table.sl th{position:sticky;top:0;background:#fbeaf2;text-align:left;padding:.4rem .55rem;border-bottom:2px solid #f3d3e2;white-space:nowrap;z-index:1}
table.sl th.rv,table.sl td.rv{background:#fff7d6}
table.sl td{padding:.35rem .55rem;border-bottom:1px solid #f3d3e2;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap;max-width:14rem}
table.sl td.long{min-width:19rem;max-width:32rem}
table.sl td.mid{min-width:9rem;max-width:18rem}
table.sl td.when{white-space:nowrap;max-width:none}
table.sl td.num{text-align:right;white-space:nowrap}
.sl-empty{padding:1rem;color:var(--ink2)}
.sl-pick{display:flex;gap:.5rem;align-items:flex-start;margin:.25rem 0}
.sl-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:.2rem 1rem}
` }));
const sec = h('section', { id: 'tab-sheet', hidden: true, 'aria-label': 'Sheet' });
(document.querySelector('main') || document.body).append(sec);
const navBtn = h('button', { type: 'button', 'data-tab': 'sheet', title: 'Everything in one sheet, kept up to date by itself', onclick: () => setTab('sheet') }, 'Sheet');
{ const nav = $('#tabs'), after = nav && nav.querySelector('button[data-tab="library"]'); if (after) after.after(navBtn); else if (nav) nav.append(navBtn); }
let statusEl, tabsEl, findEl, countEl, gridEl, mounted = false;
function mount() {
  if (mounted) return; mounted = true;
  statusEl = h('div', { class: 'sl-status', 'aria-live': 'polite' }); tabsEl = h('nav', { class: 'sl-tabs', 'aria-label': 'Sheets' }); countEl = h('span', { class: 'hint in' }); gridEl = h('div', { class: 'sl-wrap', tabindex: '0', 'aria-label': 'Sheet contents' });
  findEl = h('input', { class: 'inp', type: 'search', placeholder: 'Find in this sheet', 'aria-label': 'Find in this sheet', style: 'max-width:22rem', oninput: e => { ST.q = e.target.value; paintGrid(); } });
  setKids(sec,
    h('section', { class: 'card' }, h('h2', null, 'Sheet'),
      h('p', { class: 'hint' }, 'The project that is open, laid out as sheets. Nothing from another project is in here. It follows what you do within a few seconds. Nothing is typed here: to change a line, change it on its own tab and it changes here. Sheets marked G also go to the Google Sheet.'),
      statusEl,
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: downloadXlsx }, 'Download Excel'), h('button', { class: 'btn sm ghost', onclick: copyTable }, 'Copy this sheet'), h('button', { class: 'btn sm ghost', onclick: openScope }, 'What goes in the sheet'),
        h('label', { class: 'hint in', style: 'flex:0 1 auto' }, h('input', { type: 'checkbox', checked: ST.ids, onchange: e => { ST.ids = e.target.checked; paintGrid(); } }), ' Show Garden ids'))),
    tabsEl, h('div', { class: 'row' }, findEl, countEl), gridEl);
}
const fresh = () => h('span', { class: 'sl-dot ok' });
function paintStatus() {
  if (!mounted) return; const L = [];
  L.push(h('div', { class: 'sl-line' }, BUILD_ERR ? h('span', { class: 'sl-dot warn' }) : fresh(), BUILD_ERR ? 'This tab could not be built: ' + BUILD_ERR : 'This tab: up to date.'));
  const db = typeof DBX !== 'undefined' && DBX.col;
  L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot ' + (!db ? '' : FEED.err ? 'warn' : FEED.dirty.size || FEED.busy ? 'busy' : 'ok') }),
    !db ? 'Saved copy for the AI: off. This view saves in this browser only.' : FEED.err ? 'Saved copy for the AI: not saved yet (' + FEED.err + ').' : FEED.dirty.size || FEED.busy ? 'Saved copy for the AI: saving\u2026' : 'Saved copy for the AI: saved' + (FEED.at ? ' at ' + clock(FEED.at) : '') + '.'));
  const gp = theProject(), gd = (gp && gp.gd) || {}, sheetId = gd.sheet || sheetOf(link()), open = sheetId ? h('a', { href: sheetUrl(sheetId), target: '_blank', rel: 'noopener' }, 'Open the Google Sheet') : null;
  const waiting = [...GL.dirty].filter(toGoogle).length, unread = [...GL.held].some(k => toGoogle(k) && !known('project'));
  if (GL.state === 'on') L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot ' + (GL.err ? 'warn' : GL.busy || waiting ? 'busy' : 'ok') }),
    GL.err ? 'Google Sheet: ' + GL.err : GL.busy ? 'Google Sheet: ' + (GL.step || 'sending') + '\u2026' : waiting ? 'Google Sheet: ' + waiting + ' sheet' + (waiting === 1 ? '' : 's') + ' waiting to be sent.' : unread ? 'Google Sheet: waiting until your saved work has been read from your account, so that an older copy is never sent.' : 'Google Sheet: up to date' + (GL.at ? ', sent at ' + clock(GL.at) : '') + '.',
    open, h('button', { class: 'link', onclick: () => { for (const t of TABLES) if (toGoogle(t.key)) GL.dirty.add(t.key); GL.err = ''; GL.now = true; gSoon(100); paintStatus(); } }, 'Send now'), h('button', { class: 'link', onclick: gRead }, 'Read comments'), h('button', { class: 'link', onclick: gStop }, 'Stop sending')));
  else if (GL.state === 'busy') L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot busy' }), 'Google Sheet: ' + (GL.step || 'connecting') + '\u2026 If you are asked, choose Allow.'));
  else if (gp && TWIN[gp.id] === true && twins(gp).length) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot warn' }), twinAsk(gp)));
  else if (gd.sheet) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot ' + (GL.err ? 'warn' : '') }), GL.err ? 'Google Drive: ' + GL.err : 'Google Drive: not being updated.', h('button', { class: 'btn sm', disabled: !!GDB.busy, onclick: driveConnect }, LOST[S.cur] === gd.sheet ? 'Make a new file' : 'Connect again'), LOST[S.cur] === gd.sheet ? null : open));
  else if (!ST.g.id) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot' }), 'Google Drive: this project has no file there yet.', gp ? h('button', { class: 'btn sm', id: 'driveGo2', disabled: !!GDB.busy, onclick: driveConnect }, 'Connect Google Drive and Sheets') : null));
  else L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot ' + (GL.err ? 'warn' : '') }), GL.err ? 'Google Sheet: ' + GL.err : 'Google Sheet: not connected for this project. Press Connect, choose Allow, and this project gets its own LIVE tabs that follow your work.',
    h('button', { class: 'btn sm', onclick: gConnect }, 'Connect Google Sheet'), open));
  if (gd.folder) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot ok' }), 'Drive folder of this project.', h('a', { href: driveUrl(gd.folder), target: '_blank', rel: 'noopener' }, 'Open the folder'), h('button', { class: 'link', disabled: !!GDB.busy, onclick: driveBackup }, 'Save a backup there')));
  if (GL.state === 'on' && gd.sheet && gd.all == null) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot' }), 'Expert submissions, chats and the list of grader pictures are not in this file yet. Anyone you shared it with would see them.', h('button', { class: 'btn sm', id: 'slMore', onclick: () => setMore(true) }, 'Add them'), h('button', { class: 'link', onclick: () => setMore(false) }, 'Leave them out')));
  if (GDB.pid === S.cur && (GDB.busy || GDB.err)) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot ' + (GDB.busy ? 'busy' : 'warn') }), GDB.busy ? GDB.busy + '\u2026' : GDB.err));
  if (!theProject()) L.push(h('div', { class: 'sl-line' }, h('span', { class: 'sl-dot warn' }), 'This is the made-up example. Open one of your projects at the top to see its sheet.'));
  setKids(statusEl, L);
}
function paintTabs() {
  if (!mounted) return; if (!TABLES.some(t => t.key === ST.view) && TABLES.length) ST.view = TABLES[0].key;
  setKids(tabsEl, TABLES.map(t => h('button', { type: 'button', class: t.key === ST.view ? 'on' : '', 'aria-pressed': String(t.key === ST.view), title: toGoogle(t.key) ? 'Also sent to the Google Sheet' : 'Shown here and in the Excel file only', onclick: () => { ST.view = t.key; ST.q = ''; if (findEl) findEl.value = ''; saveLocal(); paintTabs(); paintGrid(); } }, t.name, h('span', { class: 'sl-n' }, t.rows.length), toGoogle(t.key) ? h('span', { class: 'sl-g', 'aria-hidden': 'true' }, 'G') : null)));
}
function paintGrid() {
  if (!mounted) return; const t = TABLES.find(x => x.key === ST.view); if (!t) { setKids(gridEl, h('p', { class: 'sl-empty' }, 'Nothing to show yet.')); countEl.textContent = ''; return; }
  const q = ST.q.trim().toLowerCase(), rows = q ? t.rows.filter(r => r.some(v => String(v).toLowerCase().includes(q))) : t.rows, show = rows.slice(0, 600), rev = GL.rev[t.key] || {}, hasRev = Object.keys(rev).length > 0, c0 = ST.ids ? 0 : 1;
  countEl.textContent = (q ? rows.length + ' of ' : '') + t.rows.length + ' line' + (t.rows.length === 1 ? '' : 's') + (rows.length > show.length ? '. Showing the first ' + show.length + '. The Excel file has them all.' : '');
  if (!t.rows.length) { setKids(gridEl, h('p', { class: 'sl-empty' }, t.key === 'activity' ? 'What you do from now on is listed here, newest first.' : 'No lines yet. This sheet fills as you work.' + (/^(lab|holes|datamap|notes|rounds|changes)/.test(t.key) ? ' Lab tasks show after the Iteration Lab has been opened once in this browser.' : ''))); return; }
  const cls = t.cols.slice(c0).map(c => LONG.test(c) ? 'long' : MID.test(c) ? 'mid' : /^(Updated|When|Date)$/.test(c) ? 'when' : '');
  setKids(gridEl, h('table', { class: 'sl', 'aria-label': t.name },
    h('thead', null, h('tr', null, t.cols.slice(c0).map(c => h('th', { scope: 'col' }, c)), hasRev ? REV.map(c => h('th', { scope: 'col', class: 'rv' }, c + ' (from the Google Sheet)')) : null)),
    h('tbody', null, show.map(r => h('tr', null, r.slice(c0).map((v, j) => h('td', { class: typeof v === 'number' ? 'num' : cls[j] }, String(v))), hasRev ? REV.map((c, i) => h('td', { class: 'rv long' }, (rev[r[0]] || [])[i] || '')) : null)))));
}
function paintAll() { if (S.tab !== 'sheet') return; mount(); paintStatus(); paintTabs(); paintGrid(); }

function setMore(on) { const p = theProject(); if (!p) return; setGd(p.id, { all: !!on }); WOKE = 0; tick(true, true); paintAll(); }
function openScope() {
  let close; const again = () => { saveLocal(); tick(true, true); paintAll(); };
  const box = (on, text, fn) => h('label', { class: 'sl-pick' }, h('input', { type: 'checkbox', checked: on, onchange: e => { fn(e.target.checked); again(); } }), h('span', null, text));
  const cur = theProject(), ls = libs(), ts = labTasks(); if (!cur) { toast('Open a project first.'); return; }
  close = modal(h('div', null, h('h2', null, 'What goes in the sheet'),
    h('p', { class: 'hint' }, 'The sheet always shows the project that is open, now ' + cur.name + '. Its library rubrics and Lab tasks are ticked to start with. Untick one to leave it out.'),
    box(moreOn(cur), 'Expert submissions, chats and the list of grader pictures. Anyone you share the sheet with can read them.', v => setMore(v)),
    h('h3', null, 'Library rubrics'), ls.length ? ls.map(R => box(inLib(R), R.name + ' (' + (R.rows || []).length + ' rows)', v => { ST.scope.lib[R.id] = v; })) : h('p', { class: 'hint' }, 'None.'),
    h('h3', null, 'Iteration Lab tasks'), ts.length ? ts.map(t => box(inTask(t), (t.title || 'Untitled task') + ' (' + (t.rows || []).length + ' rows)', v => { ST.scope.tasks[t.id] = v; })) : h('p', { class: 'hint' }, 'None yet. Tasks show here after the Iteration Lab has been opened once in this browser.'),
    h('h3', null, 'Sheets sent to Google'), h('div', { class: 'sl-cols' }, TABLES.map(t => box(toGoogle(t.key), t.name, v => { ST.gtabs[t.key] = v; if (v) GL.dirty.add(t.key); if (GL.state === 'on') gSoon(800); }))),
    h('p', { class: 'hint' }, 'Unticking a sheet stops it being sent. The tab already in Google stays as it is.'),
    h('div', { class: 'mrow' }, h('button', { class: 'btn', onclick: () => close() }, 'Done'))), { wide: true });
}
async function copyTable() { const t = TABLES.find(x => x.key === ST.view); if (!t) return; const cell = v => sheetCell(v, '\t'); copyText([t.cols.slice(1).map(cell).join('\t')].concat(t.rows.map(r => r.slice(1).map(cell).join('\t'))).join('\n'), 'Copied ' + t.rows.length + ' lines. Paste into Excel, Google Sheets or Feather.'); }
async function downloadXlsx() {
  try { await lib('xlsx'); const wb = XLSX.utils.book_new();
    for (const t of TABLES) { if (!t.rows.length) continue; const ws = XLSX.utils.aoa_to_sheet([t.cols].concat(t.rows)); ws['!cols'] = t.cols.map((c, i) => ({ wch: i === 0 ? 18 : LONG.test(c) ? 60 : MID.test(c) ? 28 : 12 })); XLSX.utils.book_append_sheet(wb, ws, t.name.slice(0, 31)); }
    if (!wb.SheetNames.length) { toast('There is nothing to put in the file yet.'); return; }
    const d = new Date(), name = 'rubric-garden-sheet-' + d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + '-' + two(d.getHours()) + two(d.getMinutes()) + '.xlsx';
    await saveFile(name, new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Excel file saved.');
  } catch (e) { toast('The Excel file could not be made: ' + ((e && e.message) || e)); }
}

/* ---------- its own tab: wrap renderAll, which is the one change to an existing function ---------- */
const baseRenderAll = window.renderAll;
window.renderAll = function () {
  if (S.tab !== 'sheet') { sec.hidden = true; return baseRenderAll.apply(this, arguments); }
  renderTop(); for (const el of document.querySelectorAll('main > section[id^="tab-"]')) el.hidden = el !== sec;
  mount(); tick(true); paintAll();
};
window.addEventListener('hashchange', () => { if (location.hash === '#sheet' && S.tab !== 'sheet') setTab('sheet'); });
window.addEventListener('pagehide', () => { try { localStorage.setItem(LSK, JSON.stringify(pack())); } catch (e) { } });

/* ---------- start ---------- */
async function start() {
  /* on a browser that has no settings of its own yet, take them from the saved copy, so the choices follow you between devices */
  for (let i = 0; i < 20 && !(typeof DBX !== 'undefined' && DBX.col) && !(typeof CAP !== 'undefined' && CAP.dbKnown); i++) await new Promise(r => setTimeout(r, 500));
  if (!hadLocal && typeof DBX !== 'undefined' && DBX.col) { try { const snap = await DBX.col.doc('sl-meta').get(); const d = snap && snap.exists ? snap.data() : null; if (d && typeof d.state === 'string') { const o = JSON.parse(d.state); if (o && o.v === 1) { adopt(o); for (const l of Object.values(ST.g.links)) l.sigs = {}; } } } catch (e) { } }
  tick(true); setInterval(tick, 2000); gResume(); offer();
  if (location.hash === '#sheet') setTab('sheet');
}
start();
/* a deleted project takes its saved copy and its Google link with it. Its tabs in the Google Sheet stay: only you delete those */
async function drop(pid) {
  delete ST.g.links[pid]; delete ST.fs[pid]; delete META[pid]; ST.log = ST.log.filter(e => e.pid !== pid); saveLocal(); if (typeof DBX === 'undefined' || !DBX.col) return;
  for (const k of ['sl-gd-', 'sl-gdlock-']) DBX.col.doc(k + pid).delete().catch(() => { });
  for (let i = 0; i < 40 && FEED.busy; i++) await new Promise(r => setTimeout(r, 250));   // a save that is under way ends first, so it cannot put a document back
  /* every table there can be, not only the listed ones: the list of an earlier version of this page named only what changed in the last visit */
  try { let listed = {}; const d = await DBX.col.doc('sl-' + pid + '-meta').get(); if (d.exists) listed = d.data().tables || {};
    for (const k of new Set([...ALLK, ...Object.keys(listed)])) { if (!/^[A-Za-z0-9_]{1,40}$/.test(k)) continue; const n = +(listed[k] || {}).parts || 0; for (let i = 0; i < 80; i++) { const ref = DBX.col.doc('sl-' + pid + '-' + k + '-' + i); if (i >= n && !(await ref.get()).exists) break; await ref.delete(); } }
    await DBX.col.doc('sl-' + pid + '-meta').delete(); } catch (e) { }
}
window.__sheetLink = { offer, driveConnect, driveBackup, drop, ST, GL, FEED, build, tick, gPush, gConnect, tables: () => TABLES, cellOut, colName };
})();
