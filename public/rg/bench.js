/* ============ the Rubric Bench: 4 agents judge and write, page code does the math, the author looks at the answer keys ============
   Files   -> 1. Measure Writer, two copies, once per project. Says what each sentence asks for and how careless work goes wrong, and
                 writes each answer as a small recipe (a query), never as a number.
           -> KEYS (code). Runs every recipe on the files. Where fair readings give different answers, the key is not used.
   Click   -> 2. Row Writer. Up to 12 rows for the sentence, data values from the keys only.
           -> GATE (code). Traces every number and every quote. A row that fails is set aside, with the reason.
           -> 3. Blind Critic. Sees the rows, never the writer's reasons. Strikes unfair and easy rows. The author can bring them back.
   Grading -> 4. Failure Miner. Writes rows where the model really failed. They go through the same gate and critic.
   A project with no table the page can read in full uses only 2 and 3, with 6 rows at most.
   Everything the Bench knows is in p.bench, inside the project, so nothing crosses from one project to another.
   This file wraps functions of index.html and changes none of its text. Take the script tag out and the page writes rows as before. */
(function () {
'use strict';
const NUMBLANK = /^(|na|n\/a|nan|null|none|#n\/a|nil|\?|-+|\.)$/i;
const numOf = v => { if (typeof v === 'number') return v; const t = String(v == null ? '' : v).trim(); return NUMBLANK.test(t) || !NUM_RE.test(t) ? NaN : parseFloat(t.replace(/,/g, '')); };
const txt = v => v == null ? '' : typeof v === 'number' ? String(v) : String(v);
const same = v => txt(v).trim().replace(/\s+/g, ' ').toLowerCase();
const err = m => { throw new Error(m); };

/* ================= 1. the recipe engine. A recipe is plain data, so an answer is never run as program text ================= */
function shifted(v, hours) {
  const d = dateKey(txt(v).trim()); if (!d) return null; const [a, b] = d.k.split(' '), [y, m, day] = a.split('-').map(Number), [hh, mm] = (b || '00:00').split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, day, hh, mm) + (hours || 0) * 36e5); return t.toISOString().slice(0, 16).replace('T', ' ');
}
const OPS = {
  '=': (a, b) => { const x = numOf(a), y = numOf(b); return isFinite(x) && isFinite(y) ? x === y : same(a) === same(b); }, '>': (a, b) => cmp(a, b) > 0, '>=': (a, b) => cmp(a, b) >= 0, '<': (a, b) => cmp(a, b) < 0, '<=': (a, b) => cmp(a, b) <= 0,
  contains: (a, b) => same(a).includes(same(b)), starts: (a, b) => same(a).startsWith(same(b)), in: (a, b) => [].concat(b).some(x => OPS['='](a, x)), blank: a => NUMBLANK.test(txt(a).trim()), number: a => isFinite(numOf(a))
};
function cmp(a, b) { const x = numOf(a), y = numOf(b); if (isFinite(x) && isFinite(y)) return x - y; if (isFinite(x) !== isFinite(y) && (NUMBLANK.test(txt(a).trim()))) return NaN; const p = shifted(a), q = shifted(b); if (p && q) return p < q ? -1 : p > q ? 1 : 0; const s = same(a), t = same(b); return s < t ? -1 : s > t ? 1 : 0; }
const FN = {
  sum: a => a.reduce((x, y) => x + y, 0), mean: a => a.reduce((x, y) => x + y, 0) / a.length, max: a => a.reduce((x, y) => y > x ? y : x, -Infinity), min: a => a.reduce((x, y) => y < x ? y : x, Infinity),
  median: a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
};
function colOf(T, name) { const w = same(name); let i = T.f.findIndex(x => x === name); if (i < 0) i = T.f.findIndex(x => same(x) === w); if (i < 0) err('there is no column "' + name + '" in "' + T.name + '"'); return i; }
function agg(T, rows, fn, col) {
  if (fn === 'count') return rows.length; const i = colOf(T, col);
  if (fn === 'distinct') return new Set(rows.map(r => same(r[i])).filter(Boolean)).size;
  if (fn === 'first') return rows.length ? rows[0][i] : err('no rows are left'); if (fn === 'last') return rows.length ? rows[rows.length - 1][i] : err('no rows are left');
  if (!FN[fn]) err('"' + fn + '" is not something this page can work out'); const a = []; for (const r of rows) { const x = numOf(r[i]); if (isFinite(x)) a.push(x); }
  if (!a.length) err('no numbers are left in "' + col + '"'); return FN[fn](a);
}
function tableNamed(tabs, want) {
  const w = same(want).replace(/^.*\//, ''); return tabs.find(t => t.name === want) || tabs.find(t => same(t.name) === same(want)) || tabs.find(t => same(t.name).replace(/^.*\//, '') === w) || tabs.find(t => same(t.name).replace(/^.*\//, '').replace(/\.[a-z0-9]+$/, '') === w.replace(/\.[a-z0-9]+$/, '')) || err('there is no table "' + want + '"');
}
function run(q, tabs) {
  if (!q || typeof q !== 'object' || !q.from) err('the recipe names no table'); const src = tableNamed(tabs, q.from); if (src.partial) err('the page holds only a part of "' + src.name + '"');
  let T = { name: src.name, f: [...src.f], r: src.r }; const own = () => { T.r = T.r.map(r => [...r]); };
  for (const s of (q.steps || []).slice(0, 30)) {
    const k = Object.keys(s).find(x => ['keep', 'drop', 'unique', 'set', 'scale', 'shift', 'day', 'hour', 'join', 'group', 'sort', 'top'].includes(x)); if (!k) err('a step of the recipe is not known: ' + JSON.stringify(s).slice(0, 80)); const a = s[k];
    if (k === 'keep' || k === 'drop') { const op = OPS[a[1]] || err('the test "' + a[1] + '" is not known'), i = colOf(T, a[0]); T.r = T.r.filter(r => op(r[i], a[2]) === (k === 'keep')); }
    else if (k === 'unique') { const ix = a === 'row' ? T.f.map((_, i) => i) : [].concat(a).map(c => colOf(T, c)), seen = new Set(); T.r = T.r.filter(r => { const key = ix.map(i => same(r[i])).join('\u0001'); if (seen.has(key)) return false; seen.add(key); return true; }); }
    else if (k === 'set') { const [nm, x, op, y] = a, get = v => { if (typeof v === 'number') return () => v; const i = T.f.findIndex(f => same(f) === same(v)); if (i >= 0) return r => numOf(r[i]); const n = numOf(v); return isFinite(n) ? () => n : err('there is no column "' + v + '"'); }, gx = get(x), gy = op ? get(y) : null; const f = { '+': (m, n) => m + n, '-': (m, n) => m - n, '*': (m, n) => m * n, '/': (m, n) => m / n, hypot: (m, n) => Math.hypot(m, n) }[op] || (op ? err('the sign "' + op + '" is not known') : null); T.f = [...T.f, String(nm)]; T.r = T.r.map(r => [...r, f ? f(gx(r), gy(r)) : gx(r)]); }
    else if (k === 'scale') { const i = colOf(T, a.col), w = a.when, op = w && (OPS[w[1]] || err('the test "' + w[1] + '" is not known')), j = w ? colOf(T, w[0]) : -1; own(); for (const r of T.r) if (!w || op(r[j], w[2])) { const x = numOf(r[i]); if (isFinite(x)) r[i] = x * +a.by + (+a.add || 0); } }
    else if (k === 'shift') { const i = colOf(T, a[0]); own(); for (const r of T.r) { const x = shifted(r[i], +a[1]); if (x) r[i] = x; } }
    else if (k === 'day' || k === 'hour') { const i = colOf(T, a[1]); T.f = [...T.f, String(a[0])]; T.r = T.r.map(r => { const x = shifted(r[i], 0); return [...r, x ? (k === 'day' ? x.slice(0, 10) : +x.slice(11, 13)) : '']; }); }
    else if (k === 'join') { const B = tableNamed(tabs, a[0]), l = colOf(T, a[1]), rr = colOf({ name: B.name, f: B.f }, a[2]), m = new Map(); if (B.partial) err('the page holds only a part of "' + B.name + '"'); for (const r of B.r) { const key = same(r[rr]); if (!m.has(key)) m.set(key, r); } const nf = B.f.map(f => T.f.some(x => same(x) === same(f)) ? f + '_2' : f); T.f = [...T.f, ...nf]; T.r = T.r.filter(r => m.has(same(r[l]))).map(r => [...r, ...m.get(same(r[l]))]); }
    else if (k === 'group') { const by = [].concat(a.by).map(c => colOf(T, c)), make = Object.entries(a.make || {}), g = new Map(); for (const r of T.r) { const key = by.map(i => same(r[i])).join('\u0001'); (g.get(key) || g.set(key, []).get(key)).push(r); } const names = by.map(i => T.f[i]); const out = []; for (const rows of g.values()) { const vals = []; let bad = false; for (const [, [fn, col]] of make) { try { vals.push(agg(T, rows, fn, col)); } catch (e) { if (/no numbers/.test(e.message)) { vals.push(''); } else throw e; } } if (!bad) out.push([...by.map(i => txt(rows[0][i]).trim().replace(/\s+/g, ' ')), ...vals]); } T = { name: T.name, f: [...names, ...make.map(m => m[0])], r: out }; }
    else if (k === 'sort') { const i = colOf(T, a[0]), dir = /^d/i.test(a[1] || '') ? -1 : 1; T.r = [...T.r].sort((x, y) => (cmp(x[i], y[i]) || 0) * dir); }
    else if (k === 'top') T.r = T.r.slice(0, +a || 1);
  }
  const o = q.out || {}; if (!T.r.length && o.fn !== 'count') err('no rows are left after the steps'); let v, ties = 0;
  if (o.at) { const i = colOf(T, o.col), g = colOf(T, o.give), best = agg(T, T.r, o.at === 'min' ? 'min' : 'max', o.col), hit = [...new Set(T.r.filter(r => numOf(r[i]) === best).map(r => txt(r[g]).trim()))]; ties = hit.length; v = hit.length > 6 ? err(hit.length + ' rows tie for that place') : hit.join(' | '); }
  else if (o.list) { const i = colOf(T, o.list); if (T.r.length > 12) err('the list has ' + T.r.length + ' entries, too many for one key'); v = T.r.map(r => typeof r[i] === 'number' ? String(+r[i].toFixed(q.round == null ? 2 : q.round)) : txt(r[i]).trim()).join(' | '); }
  else v = agg(T, T.r, o.fn || 'count', o.col);
  const n = numOf(v), isN = typeof v === 'number' || (isFinite(n) && !/\|/.test(txt(v))); if (typeof v === 'number' && !isFinite(v)) err('the answer is not a number');
  return { v: isN ? n : txt(v), num: isN, rows: T.r.length, ties };
}
const show = (r, d) => r.num ? String(+(+r.v).toFixed(d == null ? (Math.abs(r.v) >= 100 || Number.isInteger(r.v) ? 1 : 2) : d)) : String(r.v);
const near = (a, b, tol) => a.num !== b.num ? false : a.num ? Math.abs(a.v - b.v) <= (tol != null ? tol : Math.max(1e-9, Math.abs(a.v) * 0.002)) : same(a.v).split(' | ').sort().join('|') === same(b.v).split(' | ').sort().join('|');

/* the tables this page holds in full. Grids of up to 600,000 cells are laid out as a table too: one line for each cell that has data */
function tablesOf(pid) {
  const out = []; for (const F of FILES[pid] || []) { for (const t of F.tables || []) if (t.fields && t.fields.length && t.nrows) out.push({ name: t.name, f: t.fields, r: t.rows, n: t.nrows, partial: t.rows.length < t.nrows }); if (F.gridTable) out.push(F.gridTable); } return out;
}
async function gridTable(blob, name) {
  const I = window.__iterate; if (!I || !I.ncOpen || blob.size > 40e6) return null; const G = await I.ncOpen(blob);
  try {
    const co = {}, data = []; for (const v of G.vars) (v.shape.length === 1 ? (co[v.k] = v) : v.shape.length > 1 && /[fiu]/.test(v.dtype) && !/bound|bnds/i.test(v.k) ? data.push(v) : 0); if (!data.length) return null;
    const S = data[0].shape, cells = S.reduce((a, b) => a * b, 1), vars = data.filter(v => v.shape.join() === S.join()).slice(0, 8); if (cells > 600000) return null; const used = new Set();
    const ax = S.map(n => { const k = Object.keys(co).find(c => !used.has(c) && co[c].shape[0] === n); if (!k) return null; used.add(k); const vals = Array.from(co[k].all(), Number), u = co[k].at.units || '', m = String(u).match(/^\s*(second|minute|hour|day)s?\s+since\s+(.+)$/i); return { k, vals: m ? vals.map(x => shifted(m[2].replace(/(\d{2}:\d{2}(:\d{2})?).*$/, '$1').trim(), x * { second: 1 / 3600, minute: 1 / 60, hour: 1, day: 24 }[m[1].toLowerCase()])) : vals.map(x => +x.toPrecision(9)), u: m ? 'UTC' : u }; }); if (ax.some(a => !a)) return null;
    const arr = vars.map(v => { const fill = [v.at._FillValue, v.at.missing_value].flat().filter(x => typeof x === 'number'); return { a: v.all(), fill, sc: typeof v.at.scale_factor === 'number' ? v.at.scale_factor : 1, off: typeof v.at.add_offset === 'number' ? v.at.add_offset : 0 }; }), r = [];
    for (let c = 0; c < cells; c++) { const vals = arr.map(q => { const x = Number(q.a[c]); return !isFinite(x) || Math.abs(x) >= 1e14 || q.fill.includes(x) ? '' : x * q.sc + q.off; }); if (vals.every(x => x === '')) continue; let rest = c; const ix = []; for (let d = S.length - 1; d >= 0; d--) { ix[d] = rest % S[d]; rest = Math.floor(rest / S[d]); } r.push([...ix.map((j, d) => ax[d].vals[j]), ...vals]); }
    return { name, f: [...ax.map(a => a.k), ...vars.map(v => v.k)], r, n: r.length, partial: false, grid: true, note: 'grid laid out as a table, one line for each cell with data; ' + ax.map(a => a.k + (a.u ? ' in ' + a.u : '')).join(', ') + '; ' + vars.map(v => v.k + (v.at.units ? ' in ' + v.at.units : '')).join(', ') };
  } finally { G.close(); }
}
const readBefore = readEntry; readEntry = async function (en) { const F = await readBefore(en); if (/\.(nc|nc4|cdf|netcdf|h5|he5)$/i.test(en.name || '') && en.blob && !F.error) { try { const g = await gridTable(en.blob, en.name); if (g) F.gridTable = g; } catch (e) { } } return F; };

/* ================= 2. answer keys: every recipe is run, and fair readings must agree ================= */
const sigOf = q => { const o = q.out || {}; return [same(q.from), o.at || o.fn || 'list', same(o.col || o.list || ''), same(o.give || ''), (q.steps || []).filter(s => s.keep && s.keep[1] === '=' && !isFinite(numOf(s.keep[2]))).map(s => same(s.keep[2])).sort().join(','), (q.steps || []).filter(s => s.group).map(s => [].concat(s.group.by).map(same).join('+')).join(',')].join('|'); };
function makeKeys(measures, tabs) {
  const keys = [];
  for (const m of measures) {
    const k = m.key; if (!k || !Array.isArray(k.readings) || !k.readings.length) continue; const K = { says: asciiClean(k.says || ''), unit: asciiClean(k.unit || ''), quote: m.quote || '', asks: m.asks || '', bad: asciiClean(m.careless || ''), look: m.look || '', by: [m.by || 'A'], round: k.round, status: 'ok', why: '', value: '', slip: '', sig: '' };
    const got = [], fail = []; for (const q of k.readings.slice(0, 5)) { try { got.push(run(q, tabs)); } catch (e) { fail.push(e.message); } } try { K.sig = sigOf(k.readings[0]); } catch (e) { }
    const tol = typeof k.tol === 'number' ? k.tol : null; K.tol = tol; K.recipe = k.readings; K.n = got.length;
    if (!got.length) { K.status = 'unread'; K.why = 'The page could not work it out: ' + fail[0] + '.'; }
    else if (fail.length) { K.status = 'unread'; K.why = 'One of the readings could not be worked out: ' + fail[0] + '.'; K.value = show(got[0], k.round); }
    else if (got.some(g => !near(g, got[0], tol))) { K.status = 'split'; K.value = [...new Set(got.map(g => show(g, k.round)))].join(' or '); K.why = 'Fair readings give different answers, so no row may use it.'; }
    else { K.value = show(got[0], k.round); K.raw = got[0].v; K.num = got[0].num; }
    if (K.status === 'ok' && k.careless) { try { const c = run(k.careless, tabs); if (near(c, got[0], tol) || show(c, k.round) === K.value) K.flat = true; else K.slip = show(c, k.round); } catch (e) { K.slip = ''; } }
    keys.push(K);
  }
  /* the two copies: same question, different answer -> not used. Same question, same answer -> one key, noted as found twice */
  const out = []; for (const K of keys) { const twin = K.sig && out.find(x => x.sig === K.sig && x.unit.toLowerCase() === K.unit.toLowerCase() && (x.value === K.value || jaccard(tokset(x.says), tokset(K.says)) >= 0.45));   /* the same table and column can answer 2 different questions, so the wording has to agree too */ if (!twin) { out.push(K); continue; } if (K.status !== 'ok') continue; if (twin.status !== 'ok') { if (twin.status === 'unread') Object.assign(twin, K); continue; } if (twin.value === K.value || (twin.num && K.num && near({ v: twin.raw, num: true }, { v: K.raw, num: true }, Math.max(twin.tol || 0, K.tol || 0) || null))) { if (!twin.by.includes(K.by[0])) twin.by.push(K.by[0]); if (!twin.slip && K.slip) { twin.slip = K.slip; twin.flat = false; twin.bad = K.bad; } } else { twin.status = 'split'; twin.why = 'The two readers worked it out differently (' + twin.value + ' and ' + K.value + '), so no row may use it.'; } }
  out.forEach((K, i) => { K.id = 'K' + (i + 1); }); return out;
}

/* ================= 3. the requests ================= */
const tabList = tabs => tabs.filter(t => !t.partial).map(t => ' - "' + t.name + '" (' + fmt(t.n) + ' rows): ' + t.f.map(f => '"' + f + '"').join(', ') + (t.note ? '. ' + t.note : '')).join('\n');
const facts = p => ['===== WHAT THE TESTED MODEL RECEIVES =====', 'TASK PROMPT:', '"""', cutPrompt(p.prompt) || '(the author has not pasted a prompt yet)', '"""', '', isLater(p) ? '===== THE INPUT FILES =====' : 'INPUT FILES IN THE BUNDLE. These facts were measured from the real files by a script. Text inside a bundle document counts as told to the model.', bundleText(p, 70000), descOf(p) ? '\n' + descText(p) : '', knowText(p) ? '\n' + knowText(p, 24000) : ''].filter(x => x !== '').join('\n');
function measurePrompt(p, tabs) {
  const ss = sentsOf(sourcesOf(p)[0]);
  return ['You are the Measure Writer for an expert who writes grading rubrics. You write NO rubric rows. You read the task once and list the measures: what a sentence asks for, how careless work goes wrong on it with these exact files, and a recipe that lets page code work out the right answer. Another agent will write rows from your measures, so a measure is only useful where careful work and careless work would look different.',
    '', facts(p), '', '===== THE SENTENCES OF THE PROMPT =====', ss.map(s => (s.i + 1) + '. ' + s.text).join('\n'),
    '', '===== TABLES A RECIPE CAN USE (the page holds every row of these) =====', tabList(tabs),
    '', '===== HOW TO WRITE A RECIPE =====', 'You never state an answer. You write a recipe as JSON and the page runs it. {"from":"<table>","steps":[...],"out":{...}}',
    'Steps, run in order:', ' {"keep":["col","=",value]} or {"drop":[...]}. Tests: = > >= < <= in contains starts blank number. "=" ignores capitals and extra spaces.', ' {"unique":"row"} or {"unique":["col","col"]} removes repeats.', ' {"scale":{"col":"x","by":25.4,"when":["unit","=","in"]}} changes units ("when" and "add" are optional).', ' {"set":["new","colA","-","colB"]} with + - * / hypot, columns or numbers.', ' {"shift":["time",-10]} moves a date and time by hours. {"day":["d","time"]} and {"hour":["h","time"]} make a new column.', ' {"join":["other table","col here","col there"]} adds the columns of the first matching row.', ' {"group":{"by":["station"],"make":{"total":["sum","rain"],"n":["count","rain"]}}}. {"sort":["total","desc"]}. {"top":3}.',
    'Out: {"fn":"sum|mean|median|min|max|count|distinct|first|last","col":"x"}, or {"at":"max","col":"total","give":"station"} for which one, or {"list":"station"} for an ordered list.',
    'Numbers skip blank cells by themselves. They do NOT skip stand-in values such as -999, so drop those yourself.',
    '"readings": 1 to 4 recipes, one for each FAIR way a careful specialist could read the question (another defensible way to treat repeats, units, time zones, ties, missing hours, inclusive or exclusive ends). If the page finds that they disagree, it throws the measure away, which is what you want. Never hide a fair reading to save a measure. If only one reading is fair, give one.',
    '"careless": 1 recipe for the most likely careless answer (files taken at face value). null if careless work would get the same answer.',
    '"tol": how far off an answer may be and still be right, in the unit of the answer. "round": decimals to show.',
    '', '===== WHAT TO WRITE =====', 'Up to 24 measures. Spend them where the files or the prompt set a trap: stand-in values, repeats, spelling, units, time zones, ties, totals that change with how a problem is handled. Then the other answers a grader needs. Also add up to 8 measures with "key":null for what the prompt asks for that no table can answer (a page, a map, a picture, a document), where careless work would visibly differ. Quote the prompt character for character, typos included.',
    '', '===== OUTPUT =====', 'One JSON object per line. No list brackets, no code fence, no other text. Each line:',
    '{"s":<sentence number>,"quote":"<3 to 15 words copied from that sentence>","asks":"<what it asks for, max 20 words>","careless":"<how careless work goes wrong here, max 25 words>","look":"<where in the output it shows>","key":{"says":"<what the answer is, max 16 words, no answer in it>","unit":"<unit or empty>","readings":[<recipe>],"careless":<recipe or null>,"tol":0.05,"round":1}}'].join('\n');
}
const REMEMBER = ['Write a row only where careful and careless work would look different.', 'State the right answer in the row, taken from an answer key.', 'Leave out any number that a fair second reading would change.', 'Name one place to look and one thing to check.', 'Point to the prompt words or the answer key behind the row.', 'Write fewer rows when the good ones run out.'];
const useKeys = p => ((p.bench && p.bench.keys) || []).filter(k => k.status === 'ok' && !k.off);
const keyLine = k => ' ' + k.id + '. ' + k.says + ' = ' + k.value + (k.unit ? ' ' + k.unit : '') + (k.tol ? ' (right within ' + k.tol + ')' : '') + (k.slip ? '. Careless work gets ' + k.slip + (k.bad ? ': ' + k.bad : '') : k.flat ? '. Careless work gets the same answer, so on its own it does not tell good from bad' : k.bad ? '. Goes wrong when: ' + k.bad : '');
const rowOut = '{"criterion":"<the row text>","type":"Explicit|Implicit|Taste","negative":false,"points":2,"keys":["K1"],"quote":"<the prompt or document words behind the row, copied exactly, or empty>","why":"<1 or 2 short plain sentences for the author: what this row catches>","check":"<where a grader looks and what they compare, max 20 words>","ref":null}';
const typeText = ['Explicit: the task prompt, or a document in the bundle, states the requirement in so many words. It needs a quote.', 'Implicit: not written anywhere, yet a capable specialist does it unprompted, because the input data or a basic standard of the field forces it.', 'Taste: expert judgement past what was asked and past what the data forces.'];
function rowPrompt(p, sel, mode, n, redo) {
  const sents = sentsOf(sel.src), many = sel.n > 1, apart = sel.runs.length > 1, at = new Set(sel.runs.flat().map(i => i + 1)), K = useKeys(p), M = ((p.bench && p.bench.measures) || []).filter(m => !m.key && at.has(m.s) && sel.src.id === 'prompt');
  const mine = p.rows.filter(r => (r.sk || []).some(k => sel.osks.includes(k))), again = new Set((redo || []).map(i => i.id)), shown = ideasOf(p, sel).filter(i => !again.has(i.id) && !i.aside && !i.hidden).map(i => i.text), taken = [...new Set([...mine.map(r => r.text), ...shown])];
  let ot = ''; for (const r of p.rows.filter(r => !mine.includes(r)).slice(-220)) { if (ot.length > 16000) break; ot += ' - ' + r.text + '\n'; }
  return ['You are the Row Writer for an expert rubric author. She has a task that an AI model will be tested on. Write grading rows for ' + (many ? sel.n + ' sentences of the task text that she chose to work on together' : 'ONE sentence of the task text') + '. She keeps the good ones.',
    '', facts(p), picsText(p) ? '\n' + picsText(p) : '',
    '', '===== THE ' + (many ? sel.n + ' SENTENCES' : 'SENTENCE') + ' TO WORK ON (from "' + sel.src.name + '") =====', apart ? 'She picked these from different places in the text. Treat them as one.' : '',
    ...sel.runs.flatMap((q, k) => { const prev = sents[q[0] - 1], next = sents[q[q.length - 1] + 1], it = apart ? 'piece ' + (k + 1) : many ? 'them' : 'it'; return [apart ? 'Piece ' + (k + 1) + ':' : '', '"""', sel.parts[k], '"""', prev ? 'The sentence before ' + it + ': "' + clip(prev.text, 400) + '"' : '', next ? 'The sentence after ' + it + ': "' + clip(next.text, 400) + '"' : '']; }),
    '', '===== ANSWER KEYS. Worked out from the files by page code, and checked by the author =====', K.length ? K.map(keyLine).join('\n') : '(none for this project)',
    'Any value about the data in a row (a number, a date, a time, a name, a count, a ranking) must come from one of these keys, written as the key gives it, and the row must list that key. The measured facts above hold raw values that can be wrong answers, so never take a data value from them. Where no key fits, write the row without a data value.',
    M.length ? '\nWHAT ANOTHER READER SAID ABOUT THIS SENTENCE:\n' + M.map(m => ' - asks for: ' + m.asks + '. Goes wrong when: ' + m.careless).join('\n') : '',
    '', '===== THE 3 ROW TYPES =====', ...typeText, '', '===== HOUSE RULES FOR EVERY ROW =====', p.rules,
    p.samples.trim() ? '\n===== ROWS SHE WROTE HERSELF. Match their length, rhythm and word choice, but do not reuse their content =====\n' + p.samples.trim().slice(0, 6000) : '',
    taken.length ? '\n===== ALREADY ON HER LIST FOR THIS SENTENCE. Do not repeat or reword any of these =====\n' + taken.map(t => ' - ' + t).join('\n') : '', ot ? '\n===== ROWS IN HER RUBRIC FROM OTHER SENTENCES. Do not duplicate what these already check =====\n' + ot : '', fbText(p, sel, redo),
    '', '===== REMEMBER =====', REMEMBER.map(x => ' - ' + x).join('\n'),
    '', '===== WHAT TO WRITE =====', 'Write up to ' + n + ' rows' + (mode === 'mix' ? '' : mode === 'neg' ? ', all of them negative rows' : ', all of type ' + mode) + '. ' + n + ' is a ceiling, not a target. Stop when the next row would be weak.' + (p.negs || mode === 'neg' ? ' A negative row is worth writing only for a failure that careless work is likely to show.' : ' No negative rows.'),
    (many ? 'Every row must come from these sentences: what they ask for, or what doing them well with these files requires.' : 'Every row must come from this sentence: what it asks for, or what doing it well with these files requires.') + ' Do not ask for anything the prompt neither says nor needs, however nice it would be. A row a grader cannot settle from the delivered files is no use. A row that nearly every output would pass is no use. No two rows may check the same thing, and no two rows may punish the same mistake.',
    'A row with a data value reads best as: what is stated, where, and the answer. For example "The summary gives the busiest park\'s June visits as 412."',
    '', '===== OUTPUT =====', 'One JSON object per line. No list brackets, no code fence, no other text. Each line:', rowOut, refGuide(p)].filter(x => x !== '').join('\n');
}
function criticPrompt(p, rows, about) {
  const used = new Set(rows.flatMap(r => r.keys || [])), K = useKeys(p).filter(k => used.has(k.id));
  return ['You are the Blind Critic. Somebody wrote the rubric rows below for a task that an AI model will be tested on. You do not know who wrote them or why. A strict quality reviewer will read them after you and strike every row the task does not support. Find those rows first.',
    '', facts(p), about ? '\nTHE SENTENCE THE ROWS WERE WRITTEN FOR:\n"' + clip(about, 900) + '"' : '',
    K.length ? '\nANSWERS WORKED OUT FROM THE FILES BY SCRIPT, used in the rows. Take them as right, also where the measured facts show another raw value:\n' + K.map(k => ' - ' + k.says + ' = ' + k.value + (k.unit ? ' ' + k.unit : '')).join('\n') : '',
    '', '===== THE ROWS =====', rows.map((r, i) => (i + 1) + '. [' + r.type + ', ' + r.pts + '] ' + r.text).join('\n'),
    '', '===== HOW TO JUDGE =====', 'Strike a row when any of these is true:',
    ' - unfair: neither the prompt nor the files call for it, so a good output could fail it. Ask: could the model say "you never asked for that", and would a specialist side with the model? A Taste row may go past the prompt only as far as most specialists in the field would agree.',
    ' - not checkable: a grader who has only the delivered files could not settle it, or two graders could read it differently.', ' - easy: nearly every output would pass it, or a bare mention would pass it with nothing done right.', ' - two checks: it joins two things that could come out differently.', ' - wrong: it contradicts the prompt, the files or a script answer above.', ' - repeat: another row above it already checks or punishes the same thing.',
    'Otherwise keep it. Do not strike a row only because it is hard. Then guess, for a strong and careful AI model working on this task, the chance (0 to 1) that it earns the row. For a row with minus points, guess the chance that the failure shows up.',
    '', '===== OUTPUT =====', 'One JSON object per line, one line for every row, in order. No other text. Each line:', '{"n":1,"verdict":"keep|strike","reason":"unfair|not checkable|easy|two checks|wrong|repeat|","why":"<max 25 words>","p":0.6}'].filter(x => x !== '').join('\n');
}
function minerPrompt(p, L) {
  const K = useKeys(p); return ['You are the Failure Miner for an expert rubric author. A graded round is in. Look at the rows the model LOST, work out what it really did wrong, and write new rows that catch the same weakness in other places of this same task, where the task supports it.',
    '', facts(p), '', '===== ANSWER KEYS. Worked out from the files by page code =====', K.length ? K.map(keyLine).join('\n') : '(none)', 'Any value about the data in a row must come from one of these keys, written as the key gives it, and the row must list that key.',
    '', '===== ROWS THE MODEL LOST, FULLY OR PARTLY =====', L.lost.map(r => ' - [' + r.type + ', ' + r.pts + ' pts, ' + r.hit + '] ' + r.text + (r.note ? ' (grader: ' + clip(r.note, 240) + ')' : '')).join('\n'), '', '===== ROWS THE MODEL EARNED. It is good at these, so do not write more like them =====', L.won.map(r => ' - ' + clip(r.text, 160)).join('\n') || '(none)',
    '', '===== THE 3 ROW TYPES =====', ...typeText, '', '===== HOUSE RULES FOR EVERY ROW =====', p.rules, '', '===== REMEMBER =====', REMEMBER.map(x => ' - ' + x).join('\n'),
    '', '===== WHAT TO WRITE =====', 'Up to 8 rows. First set apart the lost rows that were lost because the row was unfair or could not be checked: those say nothing about the model, so do not build on them. From the rest, name the weakness to yourself and write rows only where the prompt or the files call for the thing. Do not reword a lost row, and do not punish the same mistake a second time. Every row needs a quote from the prompt or a bundle document, or an answer key.', p.negs ? '' : 'No negative rows.',
    '', '===== OUTPUT =====', 'One JSON object per line. No list brackets, no code fence, no other text. Each line:', rowOut, '"ref": always null.'].filter(x => x !== '').join('\n');
}
function lines(t) { const out = []; for (const line of String(t || '').split('\n')) { const s = line.trim().replace(/,$/, ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) continue; try { const o = JSON.parse(s.slice(a, b + 1)); if (o && typeof o === 'object') out.push(o); } catch (e) { } } if (!out.length) { try { const t2 = String(t), a = t2.indexOf('['), b = t2.lastIndexOf(']'); const L = JSON.parse(t2.slice(a, b + 1)); if (Array.isArray(L)) out.push(...L.filter(x => x && typeof x === 'object')); } catch (e) { } } return out; }

/* ================= 4. the gate: every number and every quote is traced ================= */
const flatText = s => asciiClean(s).toLowerCase().replace(/[^a-z0-9%.,:\-+]+/g, ' ').trim();
const NUMS = /(?<![A-Za-z0-9_.])[-+]?\d[\d,]*(?:\.\d+)?(?:(?=[^\dA-Za-z_]|$)|(?=(?:kt|mm|in|cm|m|km|hpa|mph|mb|hours?|h|am|pm|st|nd|rd|th|x|%|deg|c|f)\b))/gi;
const DATES = /\b\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?\b|\b\d{1,2}:\d{2}\b/g;
const MON = 'january february march april may june july august september october november december'.split(' ');
/* the ways one key value can be written: 2020-03-05 18:00 is also Mar 5, 18:00, 6 PM */
function forms(k) {
  const S = new Set(); for (const part of String(k.value).split(' | ')) { const v = part.trim(); S.add(v.toLowerCase()); const d = shifted(v, 0); if (d && /\d{4}-\d{2}-\d{2}|\/|[A-Za-z]{3}/.test(v)) { const [a, b] = d.split(' '), [y, m, dd] = a.split('-').map(Number), [hh, mm] = b.split(':'); for (const x of [a, y, dd, m, b, hh, +hh, +hh % 12 || 12, mm, +mm]) S.add(String(x)); } for (const n of v.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) || []) S.add(n.replace(/,/g, '').replace(/^\+/, '')); } return S;
}
function gate(rows, p, before) {
  const K = new Map(useKeys(p).map(k => [k.id, k])), docs = [p.prompt, ...p.sources.map(s => s.text)], told = flatText(docs.join(' \n ')), names = [...p.digest.map(d => d.name), ...(p.bench && p.bench.names || [])], ok = [], out = [], seen = [...(before || [])].map(t => tokset(t));
  const toldNums = new Set((docs.join(' ').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, ''))); const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }; for (const [w, n] of Object.entries(words)) if (new RegExp('\\b' + w + '\\b', 'i').test(docs.join(' '))) toldNums.add(String(n));
  for (const r of rows) {
    const bad = []; const ks = (r.keys || []).map(x => String(x).trim()), miss = ks.filter(x => !K.has(x)); if (miss.length) bad.push('it leans on ' + miss.join(', ') + ', which is not an answer key you can use'); const mine = ks.filter(x => K.has(x)).map(x => K.get(x));
    const allow = new Set(); for (const k of mine) { for (const x of forms(k)) allow.add(x); for (const n of (k.says + ' ' + k.unit).match(/\d[\d,]*(?:\.\d+)?/g) || []) allow.add(n.replace(/,/g, '')); if (k.tol) allow.add(String(k.tol)); if (r.neg && k.slip) for (const x of forms({ value: k.slip })) allow.add(x); }   /* a minus row may name the careless answer of the key it leans on */
    let t = r.text; for (const n of [...names].sort((a, b) => b.length - a.length)) if (n) { t = t.split(n).join(' '); const b = n.replace(/^.*[\\/]/, ''); if (b) t = t.split(b).join(' '); } t = t.replace(/'[^']*\.[a-z0-9]{2,5}'/gi, ' ').replace(/\bEPSG:\d+\b/gi, m => told.includes(m.toLowerCase()) ? ' ' : m);
    const loose = []; t = t.replace(DATES, m => { const d = m.toLowerCase().replace('t', ' ').slice(0, 16); if (allow.has(m.toLowerCase()) || [...allow].some(a => a.startsWith(d) || d.startsWith(a) && a.length > 9) || told.includes(m.toLowerCase())) return ' '; if (/^\d{1,2}:\d{2}$/.test(m) && [...allow].some(a => a.includes(m) || a.includes('0' + m) || a === String(+m.split(':')[0]))) return ' '; loose.push(m); return ' '; });
    for (const m of t.matchAll(NUMS)) { const raw = m[0].replace(/,/g, '').replace(/^\+/, ''), x = parseFloat(raw), head = t.slice(Math.max(0, m.index - 22), m.index); if (/(within|\+\/-|plus or minus|nearest|give or take)\s*$/i.test(head)) continue; if (allow.has(raw) || allow.has(raw.replace(/^-/, '')) || allow.has('-' + raw)) continue; if (toldNums.has(raw.replace(/^-/, ''))) continue; if (mine.some(k => k.num && Math.abs(Math.abs(k.raw) - Math.abs(x)) <= Math.max(k.tol || 0, 0.5 * Math.pow(10, -(raw.split('.')[1] || '').length)))) continue; if (Number.isInteger(x) && x >= 0 && x <= 2 && !/^\s*(kt|mm|in|inch|hpa|mph|m\/s|%|percent|hour)/i.test(t.slice(m.index + m[0].length, m.index + m[0].length + 9))) continue; loose.push(m[0]); }
    if (loose.length) bad.push('the number ' + [...new Set(loose)].slice(0, 3).join(', ') + ' is in no answer key it names and not in the prompt');
    let q = String(r.quote || '').trim(); if (q && !told.includes(flatText(q))) { bad.push('the words it quotes are not in the prompt'); q = ''; } r.loose = !q && !mine.length;   /* it came from the sentence but names no words of its own: the critic decides, and the card says so */
    for (const w of lintRow(r.text)) if (/judgement word|how to score/.test(w)) bad.push('it breaks a house rule: ' + w); const ts = tokset(r.text); if (seen.some(s => jaccard(s, ts) >= 0.72)) bad.push('it repeats another row');
    if (r.type === 'Explicit' && !q) r.type = 'Implicit';
    r.quote = q; if (bad.length) { r.aside2 = 'Gate: ' + bad.join('; ') + '.'; out.push(r); } else { seen.push(ts); ok.push(r); }
  }
  return { ok, out };
}
/* what the forecast is: the critic's guesses, added up by code. It is a guess about the rows, never a grade */
function forecast(rows) { let pos = 0, got = 0; for (const r of rows) { const c = typeof r.p === 'number' ? Math.min(1, Math.max(0, r.p)) : 0.6; if (r.pts > 0) { pos += r.pts; got += c * r.pts; } else got += c * r.pts; } return pos ? Math.max(0, got) / pos : null; }
const take = (o, batch) => { const i = normIdea(o); if (!i) return null; i.batch = batch; i.bench = 1; i.keys = [].concat(o.keys || []).map(String).slice(0, 6); i.quote = String(o.quote || ''); return i; };
function judge(rows, ans) { const by = new Map(ans.map((o, k) => [+o.n || k + 1, o])); const ok = [], out = []; rows.forEach((r, i) => { const v = by.get(i + 1); if (v && typeof v.p === 'number') r.p = v.p; if (v && /strike/i.test(v.verdict)) { r.aside2 = 'Critic: ' + (v.reason ? v.reason + '. ' : '') + asciiClean(v.why || ''); out.push(r); } else ok.push(r); }); return { ok, out }; }

/* ================= 5. running it in the page ================= */
const RUNNING = {}; const stampOf = p => hash(p.prompt + '\u0001' + p.digest.map(d => d.name + d.size).join('|'));
const benchOf = p => p.bench || (p.bench = { on: false, sig: '', measures: [], keys: [], names: [], log: [] });
const isOn = p => !!p.bench && p.bench.on === true;   /* off until it is switched on in that project */ const note = (p, t) => { const b = benchOf(p); b.log = [...(b.log || []), { at: Date.now(), t }].slice(-60); };
const askText = async (text, p, ctl) => { const r = await CAP.sample(text, { signal: ctl.signal, cache: false, pid: p.id }); return (r && r.text) || ''; };
function parseMeasures(a, by) { return lines(a).filter(m => m.quote || m.asks).slice(0, 34).map(m => ({ s: +m.s || 0, quote: String(m.quote || ''), asks: asciiClean(m.asks || ''), careless: asciiClean(m.careless || ''), look: asciiClean(m.look || ''), key: m.key && typeof m.key === 'object' ? m.key : null, by })); }
function setMeasures(p, A, B) { const tabs = tablesOf(p.id), b = benchOf(p), M = [...parseMeasures(A, 'A'), ...parseMeasures(B, 'B')], off = new Set((b.keys || []).filter(k => k.off).map(k => k.sig)); b.keys = makeKeys(M, tabs); for (const k of b.keys) if (off.has(k.sig)) k.off = true; b.measures = M.filter(m => !m.key).map(m => ({ s: m.s, quote: m.quote, asks: m.asks, careless: m.careless })); b.names = tabs.map(t => t.name); b.sig = stampOf(p); note(p, b.keys.filter(k => k.status === 'ok').length + ' answer keys worked out, ' + b.keys.filter(k => k.status === 'split').length + ' dropped because fair readings disagree, ' + b.keys.filter(k => k.status === 'unread').length + ' could not be worked out'); touch('main', p); }
async function measureNow(p, ctl) { const tabs = tablesOf(p.id).filter(t => !t.partial); if (!tabs.length) return false; const q = measurePrompt(p, tabs); const [A, B] = await Promise.all([askText(q, p, ctl), askText(q + '\n\n(You are the second reader. Work on your own.)', p, ctl)]); setMeasures(p, A, B); return true; }
async function finish(p, raw, before, about, say, ctl, cap) {
  const batch = Date.now(), rows = raw.map(o => take(o, batch)).filter(Boolean).slice(0, cap), g = gate(rows, p, before); let c = { ok: g.ok, out: [] };
  if (g.ok.length) { say('The Blind Critic is reading ' + g.ok.length + ' rows'); c = judge(g.ok, lines(await askText(criticPrompt(p, g.ok, about), p, ctl))); }
  note(p, rows.length + ' rows written, ' + g.out.length + ' stopped at the gate, ' + c.out.length + ' struck by the critic, ' + c.ok.length + ' shown'); return { ok: c.ok, out: [...g.out, ...c.out] };
}
const askBefore = askIdeas;
askIdeas = async function (mode, redo) {
  const p = P(), sel = curSel(); if (!sel || !isOn(p) || p.id === 'example' || !CAP.sample) return askBefore(mode, redo);
  if (GEN.ctl) GEN.ctl.abort(); chooseEnd(); const want = perAsk(p), ctl = new AbortController(), say = m => { if (GEN.ctl === ctl) { GEN.msg = m; const t = $('#genTxt'); if (t) t.textContent = m; } }; Object.assign(GEN, { ctl, key: sel.key, got: 0, err: '', msg: 'Rubric Bench: starting.' }); const list = p.ideas[sel.key] || (p.ideas[sel.key] = []); renderIdeas();
  try {
    const full = tablesOf(p.id).some(t => !t.partial); if (full && benchOf(p).sig !== stampOf(p)) { say('Two Measure Writers are reading the whole task. This happens once per project'); await measureNow(p, ctl); if (S.tab === 'draft') renderIdeas(); }
    const cap = full || useKeys(p).length ? Math.min(12, want) : Math.min(6, want); say('The Row Writer is working on this sentence'); const raw = lines(await askText(rowPrompt(p, sel, mode, cap, redo), p, ctl)), before = [...p.rows.map(r => r.text), ...ideasOf(p, sel).filter(i => !i.hidden && !(redo || []).includes(i)).map(i => i.text)];
    if (!raw.length) GEN.err = ERR_COPY.invalid_json; else { const r = await finish(p, raw, before, sel.text, say, ctl, cap); for (const i of r.ok) list.push(i); for (const i of r.out) { i.hidden = true; i.set2 = true; list.push(i); } GEN.got = r.ok.length; if (!r.ok.length) GEN.err = 'No row came through the checks for this sentence. The ones that were set aside are listed below.'; if (redo && r.ok.length) for (const i of redo) if (!i.added && !i.hidden) { i.hidden = true; i.aside = true; } }
  } catch (e) { if (!e || e.code !== 'cancelled') GEN.err = e && e.code ? errCopy(e) : 'Something went wrong in the Bench: ' + ((e && e.message) || e); }
  if (GEN.ctl === ctl) { GEN.ctl = null; GEN.msg = ''; } touch('main', p); saveLocal(); if (S.tab === 'draft') { renderIdeas(); renderSentences(); }
};
/* the graded rows of this project's newest Lab task */
function gradedOf(p) { const I = window.__iterate; if (!I || !I.IT) return null; const T = Object.values(I.IT.tasks || {}).filter(t => I.owner(t) === p.id && t.rows.some(r => r.res)).sort((a, b) => (b.updated || 0) - (a.updated || 0))[0]; if (!T) return null; const rows = T.rows.filter(r => r.res && !r.gone).map(r => ({ text: r.text, type: r.type || 'Implicit', pts: +r.pts || 0, hit: r.res.hit, got: +r.res.got || 0, note: r.why || r.reason || '' })); return { title: T.title, won: rows.filter(r => r.pts > 0 && r.got >= r.pts), lost: rows.filter(r => r.pts > 0 ? r.got < r.pts : r.got < 0) }; }
async function mine() {
  const p = P(), L = gradedOf(p); if (!L || !L.lost.length || GEN.ctl) return; const ctl = new AbortController(), say = m => { RUNNING[p.id] = m; const e = $('#bnMine'); if (e) e.textContent = m; }; GEN.ctl = ctl; GEN.key = '';
  try { say('The Failure Miner is reading the graded round'); const raw = lines(await askText(minerPrompt(p, L), p, ctl)), r = await finish(p, raw, p.rows.map(x => x.text), '', say, ctl, 8); place(p, r); toast(r.ok.length + ' new rows from the graded round. They sit under the sentences they quote.'); } catch (e) { if (!e || e.code !== 'cancelled') toast(errCopy(e)); }
  if (GEN.ctl === ctl) GEN.ctl = null; delete RUNNING[p.id]; touch('main', p); saveLocal(); renderAll();
}
/* a mined row goes under the sentence its quote comes from, or under the sentence of its answer key */
function place(p, r) { const src = sourcesOf(p)[0], ss = sentsOf(src), K = new Map(useKeys(p).map(k => [k.id, k])); for (const i of [...r.ok, ...r.out]) { const q = flatText(i.quote || (i.keys.map(k => K.get(k)).filter(Boolean)[0] || {}).quote || ''); const s = (q && ss.find(x => flatText(x.text).includes(q))) || ss[0]; if (!s) continue; const key = src.id + ':' + hash(s.text); if (r.out.includes(i)) { i.hidden = true; i.set2 = true; } i.mined = 1; (p.ideas[key] || (p.ideas[key] = [])).push(i); } }

/* ================= 6. what she sees ================= */
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#benchBox{margin:.8rem 0} #benchBox h3{margin:0;font-size:1.05rem} #benchBox p{margin:.35rem 0 0} #benchBox .row{gap:.5rem;flex-wrap:wrap}
#benchBox details{margin-top:.5rem} #benchBox summary{cursor:pointer;font-weight:700;color:var(--accent-deep)}
.bk{list-style:none;margin:.5rem 0 0;padding:0;display:grid;gap:.45rem}
.bk li{background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:.5rem .7rem;overflow-wrap:anywhere}
.bk li.off>:not(label){opacity:.8} .bk b.v{font-size:1.08rem} .bk .ks{display:block;font-size:.88rem;color:var(--ink2);margin-top:.15rem}
.bk .bad{font-weight:600} .bchip{display:inline-block;font-size:.8rem;font-weight:700;border-radius:99px;padding:.05rem .6rem;background:var(--soft-hi);color:var(--ink);margin:.2rem .3rem 0 0}
.idea .bline{font-size:.86rem;margin:.3rem 0 0;color:var(--ink2)}` }));
/* a time such as 2020-03-05T18:00:00Z reads as 2020-03-05 18:00 on the page. The key itself keeps the file's own form */
const nice = v => String(v).replace(/T(\d{2}:\d{2})(:\d{2})?(Z|[+-]\d{2}:\d{2})?/g, ' $1').replace(/ \| /g, ' / ');
const li = (k, p) => h('li', { class: k.status !== 'ok' || k.off ? 'off' : '' }, h('span', null, k.id + '. ' + k.says + ': '), h('b', { class: 'v' }, k.status === 'unread' ? 'not worked out' : nice(k.value) + (k.unit ? ' ' + k.unit : '')),
  k.status === 'ok' && k.slip ? h('span', { class: 'ks' }, 'Careless work gets ', h('b', { class: 'bad' }, nice(k.slip)), k.bad ? '. ' + k.bad : '') : null, k.why ? h('span', { class: 'ks bad' }, k.why) : null, h('span', { class: 'ks' }, 'From: ' + clip(k.quote, 120) + (k.by.length > 1 ? ' \u00b7 both readers found it' : '')),
  k.status === 'ok' ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !k.off, onchange: e => { k.off = !e.target.checked; touch('main', p); renderIdeas(); } }), 'use this key') : null);
function panel(p, sel) {
  const on = isOn(p), b = p.bench || {}, K = b.keys || [], good = K.filter(k => k.status === 'ok'), rest = K.filter(k => k.status !== 'ok'), full = tablesOf(p.id).some(t => !t.partial), stale = b.sig && b.sig !== stampOf(p), L = gradedOf(p), list = sel ? (p.ideas[sel.key] || []) : [], shown = list.filter(i => i.bench && !i.hidden), aside = list.filter(i => i.set2 && i.hidden), f = forecast(shown);
  return h('section', { class: 'card bn', id: 'benchBox', 'aria-label': 'Rubric Bench' },
    h('div', { class: 'row', style: 'margin:0' }, h('h3', null, 'Rubric Bench'), h('span', { class: 'segc', role: 'group', 'aria-label': 'Who writes the rows' }, [[true, 'Bench'], [false, "Today's writer"]].map(([v, t]) => h('button', { class: on === v ? 'on' : '', 'aria-pressed': on === v, onclick: () => { benchOf(p).on = v; touch('main', p); renderIdeas(); } }, t)))),
    on ? h('p', { class: 'hint' }, full || good.length ? 'Page code works out the answers from your files. Rows may only use those answers, and a second agent strikes the unfair ones. At most 12 rows per ask.' : 'No table is loaded in full, so the Bench writes 6 rows at most, with no answer keys. Add the input files on the Load tab.') : h('p', { class: 'hint' }, 'The Bench is off. Rows are written the usual way: 1 request, no answer keys, no critic.'),
    on && f != null ? h('p', null, h('b', null, 'Score forecast for these ' + shown.length + ' rows: ' + f.toFixed(2)), ' (a guess by the AI, added up by code, not a grade)') : null,
    on && K.length ? h('details', { open: !!b.look }, h('summary', { onclick: () => { b.look = !b.look; } }, 'Check the ' + good.length + ' answer keys' + (rest.length ? ' (' + rest.length + ' more were not used)' : '')), stale ? h('p', { class: 'bad' }, 'The prompt or the files changed since. The keys are worked out again the next time you ask.') : null, h('ul', { class: 'bk' }, [...good, ...rest].map(k => li(k, p)))) : null,
    on && aside.length ? h('details', null, h('summary', null, aside.length + ' row' + (aside.length > 1 ? 's were' : ' was') + ' set aside'), h('ul', { class: 'bk' }, aside.map(i => h('li', null, i.text, h('span', { class: 'ks bad' }, i.aside2 || ''), h('button', { class: 'link', type: 'button', onclick: () => { i.hidden = false; i.set2 = false; saveLocal(); renderIdeas(); } }, 'Bring it back'))))) : null,
    on && L && L.lost.length ? h('div', { class: 'row' }, h('button', { class: 'btn sm', id: 'bnMineBtn', disabled: !!GEN.ctl, onclick: mine }, 'Write rows from the graded round (' + L.lost.length + ' lost rows)'), h('span', { class: 'hint in', id: 'bnMine' }, RUNNING[p.id] || '')) : null);
}
const ideasBefore = renderIdeas;
renderIdeas = function () { ideasBefore(); const pane = $('#paneR'), p = P(); if (!pane || !p || p.id === 'example' || isManual()) return; const sel = curSel(), bar = pane.querySelector('.askbar'), old = $('#benchBox'); if (old) old.remove(); const box = panel(p, sel); if (bar) bar.after(box); else pane.prepend(box); };
const cardBefore = appendIdea;
appendIdea = function (i, sel, quiet) { cardBefore(i, sel, quiet); if (!i.bench) return; const c = [...document.querySelectorAll('#paneR .idea')].find(x => x.dataset.id === i.id); if (!c) return; const K = new Map(((P().bench || {}).keys || []).map(k => [k.id, k])), ks = (i.keys || []).map(x => K.get(x)).filter(Boolean), at = c.querySelector('.itext'); at.after(h('p', { class: 'bline' }, ks.map(k => h('span', { class: 'bchip', title: k.says }, 'Key ' + k.id + ': ' + nice(k.value) + (k.unit ? ' ' + k.unit : ''))), i.quote ? h('span', null, 'Prompt words: \u201c' + clip(i.quote, 110) + '\u201d') : null, i.loose ? h('span', null, 'Names no exact prompt words, so check that it is fair.') : null, i.mined ? h('span', { class: 'bchip' }, 'from the graded round') : null)); };
/* the Bench is kept with the project, in its own field, and joined between devices like every other field */
const mainBefore = mainDoc; mainDoc = p => Object.assign(mainBefore(p), { bench: p.bench || null });
window.__bench = { run, makeKeys, gate, judge, forecast, lines, take, measurePrompt, rowPrompt, criticPrompt, minerPrompt, setMeasures, tablesOf, useKeys, gridTable, gradedOf, stampOf, show, benchOf };
})();
if (typeof renderAll === 'function') renderAll();
