/* Rubric Garden: the Iteration Lab tab. Loaded by index.html, which supplies Claude (CAP), the account store (DBX) and the word diff it uses.
   One rule runs through this file: text the user wrote is only ever changed by the user, or by a Claude suggestion the user accepted. Every change is logged. */
(function () {
'use strict';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#tab-iterate>.card,#tab-iterate>.grid2{margin-bottom:1rem} #tab-iterate .card{border-color:rgba(181,230,208,.95)}
.itband{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem .9rem;margin-bottom:1rem;padding:.7rem 1.1rem;border-radius:20px;color:#fff;background:linear-gradient(120deg,#14614a,#1f9d78 55%,#55b896);border:1px solid rgba(255,255,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 14px 30px -16px rgba(20,97,74,.75)} .itband b{font-family:var(--display);font-size:1.2rem;letter-spacing:-.01em} .itband span{font-size:.9rem;opacity:.97}
.tsteps{display:flex;gap:.3rem;overflow-x:auto;padding:.2rem;margin-bottom:1rem}
.tsteps button{flex:none;display:flex;align-items:center;gap:.45rem;border:1px solid transparent;background:none;border-radius:99px;padding:.4rem .95rem;cursor:pointer;font-family:var(--display);font-weight:500;color:var(--ink2);white-space:nowrap;transition:background .25s}
.tsteps button:hover{background:rgba(255,255,255,.5)} .tsteps button.on{background:var(--glass-hi);border-color:rgba(255,255,255,.92);color:var(--ta-ink);box-shadow:var(--lift)}
.tnum{display:inline-grid;place-items:center;min-width:1.5rem;height:1.5rem;border-radius:99px;background:rgba(31,157,120,.18);font-size:.82rem;font-weight:700;padding:0 .3rem} .on .tnum{background:linear-gradient(135deg,#55b896,#1f9d78);color:#fff} .tnum.cl{background:var(--im-bg);color:var(--im-ink);border:1px dashed var(--im)}
.tstep>.card,.tstep>.grid2{margin-bottom:1rem} .tstep.in{animation:tabIn .35s cubic-bezier(.22,.8,.3,1) backwards}
.ttiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr));gap:.6rem;margin:.6rem 0}
.ttile{background:rgba(255,255,255,.56);border:1px solid rgba(255,255,255,.85);border-radius:16px;padding:.5rem .7rem} .ttile b{display:block;font-family:var(--display);font-size:1.45rem;line-height:1.15;font-variant-numeric:tabular-nums} .ttile span{font-size:.82rem;color:var(--ink2)}
.ttile.warn{background:var(--ng-bg)} .ttile.warn b{color:var(--ng-ink)} .ttile.good{background:var(--ta-bg)} .ttile.good b{color:var(--ta-ink)}
.tcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(18rem,1fr));gap:.7rem;margin-top:.8rem}
.tcard{display:flex;flex-direction:column;align-items:flex-start;gap:.3rem;text-align:left;border:1px solid rgba(255,255,255,.85);background:rgba(255,255,255,.56);border-radius:20px;padding:.75rem .9rem;cursor:pointer;box-shadow:var(--lift)} .tcard:hover{background:rgba(255,255,255,.85)} .tcard b{font-family:var(--display);font-size:1.05rem;overflow-wrap:anywhere} .tcard .f{font-size:.84rem;color:var(--ink2)}
.tfl{font-size:.88rem;color:var(--ink2);display:grid;gap:.2rem}
/* who wrote it. Yours: rose, solid edge. Claude: lilac, dashed edge, a spark and the word Claude. Never colour alone. */
.who{display:inline-flex;align-items:center;gap:.25rem;font-size:.74rem;font-weight:700;border-radius:99px;padding:.06rem .6rem;white-space:nowrap;vertical-align:middle}
.who.me{background:var(--accent-soft);color:var(--accent-deep);border:1px solid rgba(173,89,103,.4)} .who.cl,.who.bo{background:var(--im-bg);color:var(--im-ink);border:1px dashed var(--im)} .who.mute{background:rgba(255,255,255,.6);color:var(--ink2);border:1px solid rgba(170,100,110,.22)}
.wholeg{display:flex;flex-wrap:wrap;gap:.4rem 1rem;align-items:center;font-size:.86rem;color:var(--ink2);margin:.5rem 0}
.sg{display:grid;grid-template-columns:2.6rem minmax(0,1fr) auto;gap:.2rem .6rem;align-items:start;padding:.45rem .6rem;margin:.3rem 0;border-radius:12px;background:rgba(255,255,255,.55);border:1px solid rgba(255,255,255,.85);border-left:5px solid #c9828a}
.sg.cl{border-left:5px dashed var(--im)} .sg.para{margin-top:1.1rem} .sg.gone{opacity:.75} .sg.gone .stx{text-decoration:line-through;color:var(--ink2)}
.sg .sn{font-size:.8rem;color:var(--ink2);font-variant-numeric:tabular-nums;font-weight:700;padding-top:.15rem} .stx{overflow-wrap:anywhere;white-space:pre-wrap} .stx.cl{text-decoration:underline dotted var(--im) 2px;text-underline-offset:5px}
.sacts{display:flex;gap:.15rem;flex-wrap:wrap;justify-content:flex-end} .sacts .link{font-size:.8rem;font-weight:700}
.smeta{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:.3rem .5rem;align-items:center;font-size:.82rem;color:var(--ink2)}
.sug{margin:.3rem 0 .6rem 2.6rem;background:var(--im-bg);border:1.5px dashed var(--im);border-radius:14px;padding:.55rem .75rem;color:var(--im-ink)}
.sug .sh{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;font-weight:700;font-size:.88rem} .sug .sb{background:rgba(255,255,255,.85);border-radius:10px;padding:.4rem .6rem;margin:.35rem 0;color:var(--ink);overflow-wrap:anywhere;white-space:pre-wrap} .sug .sw{font-size:.88rem;margin:.15rem 0}
.sug .btn.sm{padding:.18rem .75rem} .card>.sug{margin-left:0} .sug.done{opacity:.6;border-style:dotted}
.clbox{background:var(--im-bg);border:1.5px dashed var(--im);border-radius:14px;padding:.6rem .8rem;color:var(--im-ink);margin-top:.5rem;overflow-wrap:anywhere} .clbox pre{white-space:pre-wrap;font-family:var(--body);margin:.3rem 0 0;color:var(--ink)} .clbox .ch{font-weight:700;font-size:.88rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}
.btn.clb{background:var(--im-bg);color:var(--im-ink);border:1px dashed var(--im);text-shadow:none;box-shadow:var(--lift)} .btn.clb:hover{background:#f3f0ff;filter:none}
.btn.yes{background:var(--ta-bg);color:var(--ta-ink);border-color:#9fdcc3;text-shadow:none;box-shadow:var(--lift)} .btn.no{background:var(--ng-bg);color:var(--ng-ink);border-color:#f3c39b;text-shadow:none;box-shadow:var(--lift)} .btn.yes.on{background:#1f9d78;color:#fff} .btn.no.on{background:#c9641c;color:#fff}
.ttw{overflow-x:auto;border-radius:18px;background:var(--glass-hi);border:var(--edge);margin-top:.6rem}
.ttw table{border-collapse:collapse;width:100%;min-width:46rem} .ttw th{text-align:left;font-family:var(--display);font-weight:500;font-size:.86rem;color:var(--ink2);padding:.5rem .55rem;border-bottom:1px solid var(--line);white-space:nowrap}
.ttw td{padding:.4rem .55rem;border-bottom:1px solid rgba(170,100,110,.14);vertical-align:top} .ttw td.num{color:var(--ink2);font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:700;font-size:.85rem} .ttw td.c{text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}
.ttw tr.gone td .rt{text-decoration:line-through;color:var(--ink2)} .ttw tr.new td.num{color:var(--im-ink)}
.ttw td textarea{min-height:2.2rem;border-color:transparent;background:transparent;padding:.15rem .35rem;resize:none;overflow:hidden;field-sizing:content;box-shadow:none} .ttw td textarea:hover,.ttw td textarea:focus{border-color:var(--line);background:#fff}
.ttw td select,.ttw td .inp{padding:.15rem 1.7rem .15rem .5rem;font-size:.86rem;background-position:right .5rem center} .ttw td input.inp{padding:.15rem .4rem;width:4rem;text-align:center} .ttw td .sug{margin:.35rem 0 .2rem}
.hit{display:inline-block;font-size:.76rem;font-weight:700;border-radius:99px;padding:.06rem .6rem;white-space:nowrap} .hit.yes{background:var(--ta-bg);color:var(--ta-ink)} .hit.no{background:var(--ng-bg);color:var(--ng-ink)} .hit.partial{background:var(--butter);color:var(--butter-ink)} .hit.none{background:rgba(255,255,255,.7);color:var(--ink2)}
select.byc{border:1px dashed var(--im);background-color:var(--im-bg);color:var(--im-ink)}
.qn{background:rgba(255,255,255,.56);border:1px solid rgba(255,255,255,.85);border-left:6px solid #9a8aa0;border-radius:14px;padding:.55rem .75rem;margin-top:.5rem;overflow-wrap:anywhere} .qn.Major{border-left-color:#c9641c} .qn .qe{font-size:.9rem;color:var(--ta-ink);margin-top:.25rem}
.clog{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.2rem .7rem;align-items:start;padding:.5rem .1rem;border-bottom:1px solid rgba(170,100,110,.14)} .clog.undone{opacity:.55} .clog .lt{font-size:.8rem;color:var(--ink2);white-space:nowrap} .clog .lb{overflow-wrap:anywhere;font-size:.95rem}
.ofile{display:flex;gap:.6rem;align-items:baseline;padding:.25rem 0;border-bottom:1px solid rgba(170,100,110,.12);font-size:.9rem;overflow-wrap:anywhere} .ofile .sz{color:var(--ink2);font-size:.8rem;white-space:nowrap;margin-left:auto}
.spark{display:flex;align-items:flex-end;gap:.3rem;height:3.2rem;position:relative;padding:0 .2rem} .spark i{display:block;width:1.3rem;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,#c9828a,#ad5967)} .spark i.ok{background:linear-gradient(180deg,#55b896,#1f9d78)} .spark .tg{position:absolute;left:0;right:0;border-top:2px dashed var(--ta);font-size:.68rem;color:var(--ta-ink)}
.qrows{cursor:pointer;font-family:inherit} .qrows:hover{filter:brightness(.96)}
#itPop{position:fixed;z-index:45;width:min(32rem,calc(100vw - 24px));max-height:min(70vh,34rem);overflow:auto;background:linear-gradient(135deg,rgba(255,255,255,.97),rgba(255,255,255,.9));-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);border:var(--edge);border-radius:18px;padding:.7rem .85rem;box-shadow:var(--shadow),0 24px 60px -24px rgba(74,40,46,.6)}
#itPop h3{font-size:1rem;margin-bottom:.2rem} #itPop .prow{border-top:1px solid rgba(170,100,110,.18);padding:.45rem 0} #itPop .prow .ph{display:flex;flex-wrap:wrap;gap:.3rem .5rem;align-items:center;font-size:.85rem} #itPop .prow .pt{margin:.2rem 0;overflow-wrap:anywhere;border-left:4px solid #c9828a;padding-left:.5rem} #itPop .prow .pt.cl{border-left:4px dashed var(--im)} #itPop .prow .pt.gone{text-decoration:line-through;color:var(--ink2)} #itPop .link{font-size:.84rem}
.ttw tr.flash td{background:var(--butter);transition:background .4s}
.dprompt{line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;background:rgba(255,255,255,.6);border-radius:14px;padding:.7rem .9rem;max-height:60vh;overflow:auto}
/* this track has its own backdrop, mint, so it reads as a different place from the lilac Integration Garden. Lilac stays reserved for Claude's words. */
body.itmode::before{background:radial-gradient(60rem 40rem at 8% -6%,#c9f0de 0,transparent 60%),radial-gradient(50rem 36rem at 96% 4%,#f6dfe6 0,transparent 60%),radial-gradient(56rem 40rem at 72% 104%,#d6eef7 0,transparent 62%),linear-gradient(160deg,#eefaf4,#e0f3ea 52%,#f6efe9)}
body.itmode .brand span{background:linear-gradient(120deg,#14614a,#1f9d78 55%,#55b896);-webkit-background-clip:text;background-clip:text;color:transparent}
#tabs button.wf.it{margin-left:.4rem;background:linear-gradient(135deg,rgba(217,245,232,.95),rgba(174,229,205,.65));border:1px solid rgba(31,157,120,.55);color:var(--ta-ink);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 6px 14px -10px rgba(20,97,74,.6)}
#tabs button.wf.it:hover{background:linear-gradient(135deg,#eafaf2,#c4ecd9)}
#tabs button.wf.it.on,#tabs.ink button.wf.it.on{background:linear-gradient(120deg,#14614a,#1f9d78 60%,#55b896);color:#fff;border-color:rgba(255,255,255,.6);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 10px 20px -10px rgba(20,97,74,.85)}
@media (max-width:700px){.sg{grid-template-columns:2rem minmax(0,1fr)} .sacts{grid-column:2;justify-content:flex-start} .sug{margin-left:.6rem}}
` }));
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) { if (k == null || k === false) continue; e.append(k.nodeType ? k : document.createTextNode(String(k))); }
  return e;
}
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const clone = o => JSON.parse(JSON.stringify(o));
const NL = '\n';
const f2 = x => x == null || !isFinite(x) ? '–' : (Math.round(x * 100) / 100).toFixed(2);
const num = v => typedNum(v);   // index.html
let toastT; function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 5200); }
const STOP = new Set('the a an of to in on for and or is are was be by with at as each every any all that this its it from into than then has have per not no'.split(' '));
const tokset = t => new Set(pairs(String(t).toLowerCase()).replace(/[^\p{L}\p{N}\p{M} ]+/gu, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP.has(w)));
function jaccard(a, b) { let i = 0; for (const x of a) if (b.has(x)) i++; const u = a.size + b.size - i; return u ? i / u : 0; }
const TYPES = ['Explicit', 'Implicit', 'Taste'];
const normType = v => { const t = String(v == null ? '' : v).trim(); return TYPES.find(x => x.toLowerCase() === t.toLowerCase()) || t; };
const hitOf = v => { const s = String(v == null ? '' : v).trim().toLowerCase(); return /^(y|true|met|pass|hit|1$)/.test(s) ? 'yes' : /^part/.test(s) ? 'partial' : /^(n|false|not|fail|miss|0$)/.test(s) ? 'no' : ''; };
const HITLAB = { yes: 'Yes', partial: 'Partially', no: 'No', '': 'No result' };
const SPARK = '✦';

/* ---------- state: this browser first, then the same private account store the rest of Rubric Garden uses ---------- */
const KEY = 'rubric-iterate-v1';
const IT = { tasks: {}, order: [], cur: null, step: 'round', filt: 'all', deleted: [], dirty: new Set(), n: {}, remote: null, ready: false, busy: false, syncing: false, timer: 0 };
const RUN = {};                       // runtime only: pictures from the model's outputs, per task
const col = () => (typeof DBX !== 'undefined' && DBX.col) || null;
/* kept in step between devices and tabs by list() in sync.js */
/* a task from an older version or a damaged backup gets every field the Lab counts on */
const sound = t => { if (!t || typeof t !== 'object' || !Array.isArray(t.rows) || !Array.isArray(t.segs)) return false; for (const [k, v] of Object.entries({ title: '', target: 0.2, round: 1, roundLabel: '', base: {}, sugs: [], log: [], quality: [], outs: [], rounds: [], focus: '', outNotes: '' })) if (t[k] == null || typeof t[k] !== typeof v || Array.isArray(t[k]) !== Array.isArray(v)) t[k] = v; if (t.score == null) t.score = ''; if (typeof t.base.prompt !== 'string') t.base.prompt = ''; if (!Array.isArray(t.base.rows)) t.base.rows = []; return true; };
const LX = window.__sync.list({ st: IT, map: 'tasks', key: KEY, idx: 'iterindex', pre: 'T-', id: () => uid('t'), name: t => t.title || 'Untitled task', rename: (t, s) => { t.title = s; }, ok: sound, gone: id => { delete RUN[id]; if (IT.cur === id) IT.cur = null; }, note: () => note(), after: () => { if (typeof onStore === 'function') onStore(); } });
const save = LX.saveSoon, saveNow = LX.store, load = LX.load, flush = LX.flush;
const sync = () => IT.ready || IT.syncing ? Promise.resolve() : LX.sync();   // once. After that the page listens for changes by itself
/* writes the found project into older tasks. Only once the account has been read (or there is none), so an older copy is never saved over a newer one */
function file(local) { if (!IT.ready && !local) return; for (const t of Object.values(IT.tasks)) if (!t.pid) { const o = owner(t); if (o) { t.pid = o; touch(t); } } }
function move(t, pid) { t.pid = pid; touch(t); }
function enter() { IT.cur = null; IT.step = 'round'; IT.filt = 'all'; EDIT.id = EDIT.add = null; closePop(); }
/* a deleted project takes its tasks with it */
const drop = pid => dropIds(Object.keys(IT.tasks).filter(id => IT.tasks[id].pid === pid));
const dropIds = ids => LX.drop(ids);
function note() { const k = LX.state(), txt = { here: 'Iteration work is saved in this browser.', full: 'Not saved: this browser is full. Download a backup now.', wait: 'Saved in this browser. Connecting to your account…', busy: 'Saving to your account…', error: 'Not saved to your account yet. It is tried again by itself.', ok: 'Iteration work is saved to your account.' }[k]; for (const el of document.querySelectorAll('#itSave, .itSave')) { el.textContent = txt; if (el.closest('.top') && typeof keepWide === 'function') keepWide(el, ['Saving to your account…', 'Iteration work is saved to your account.']); } }
/* a task belongs to one project (t.pid) and is only ever shown in that project. An older task without one is matched by its name or its prompt (ownerGuess, index.html) */
const owner = t => t.pid || ownerGuess([t.title], joinPrompt(t));
const mine = t => !!t && owner(t) === S.cur;
const cur = () => { const t = IT.tasks[IT.cur]; return mine(t) ? t : undefined; };
const touch = t => LX.touch(t);

/* ---------- the prompt as sentences. Each keeps its exact text and the exact white space after it, so an untouched prompt rebuilds character for character ---------- */
const ABB = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms|St|Fig|approx|cf)\.$/i;
function segment(text) {
  const out = []; const parts = String(text || '').replace(/\r\n?/g, '\n').split(/(\n+)/);
  for (let i = 0; i < parts.length; i += 2) {
    const line = parts[i], nl = parts[i + 1] || '';
    if (!line.trim()) { if (out.length) out[out.length - 1].sep += line + nl; continue; }
    const bits = line.split(new RegExp('(' + SENT_GAP + ')', 'u')); let buf = '';
    for (let k = 0; k < bits.length; k += 2) { buf += bits[k]; const last = k + 2 >= bits.length, sp = bits[k + 1] || ''; if (!last && ABB.test(buf)) { buf += sp; continue; } out.push({ text: buf, sep: last ? nl : sp }); buf = ''; }
  }
  return out;
}
const live = t => t.segs.filter(s => !s.gone);
function joinPrompt(t) {
  const L = live(t); const lost = new Map(); let prev = null;
  for (const s of t.segs) { if (s.gone) { if (prev && /\n/.test(s.sep) && !/\n/.test(lost.get(prev) || prev.sep)) lost.set(prev, s.sep); } else prev = s; }
  return L.map((s, i) => s.text + (i === L.length - 1 ? '' : (lost.get(s) || s.sep || ' '))).join('');
}
const mkSeg = (text, sep, by, orig) => ({ id: uid('s'), text, sep, by, o: orig ? text : null, ob: orig ? by : null, gone: false });
function setPrompt(t, text) { t.segs = segment(text).map(s => mkSeg(s.text, s.sep, 'me', true)); t.base.prompt = joinPrompt(t); t.promptFrom = ''; t.sugs = t.sugs.filter(x => x.scope !== 'prompt'); }
const segState = s => s.gone ? 'gone' : s.o == null ? 'added' : s.text === s.o ? 'orig' : 'edited';

/* ---------- rubric rows ---------- */
const rowSnap = r => ({ text: r.text, pts: r.pts, type: r.type, tags: r.tags });
const mkRow = (o, by, orig) => { const r = { id: uid('r'), text: plainCell(String(o.text || '').trim()), pts: o.pts === '' || o.pts == null ? '' : +o.pts, type: normType(o.type), tags: String(o.tags || ''), forms: o.forms || '', by, o: null, gone: false, res: null, exp: '', expBy: '', tri: '', triBy: '', triWhy: '', cg: null }; if (orig) r.o = rowSnap(r); if (o.hit) r.res = { hit: o.hit, got: o.got === '' || o.got == null ? gotFor(r, o.hit) : +o.got }; return r; };
/* what a row brings when the user expects the model to pass, partly pass or fail it. A negative row describes a failure, so passing it means the failure is absent and nothing is taken off */
const expGot = (r, e) => { const p = +r.pts || 0; return p < 0 ? (e === 'no' ? p : 0) : gotFor(r, e); };
function gotFor(r, hit) { const p = +r.pts || 0; return hit === 'yes' ? p : hit === 'partial' ? (p > 0 ? p / 2 : 0) : 0; }
function setRows(t, list, from) { t.rows = list.map(o => mkRow(o, 'me', true)); t.base.rows = t.rows.map(r => Object.assign(rowSnap(r), { res: r.res })); t.rubricFrom = from; t.sugs = t.sugs.filter(x => x.scope !== 'rubric'); t.assess = null; }
const act = t => t.rows.filter(r => !r.gone);
const graded = t => t.rows.filter(r => r.o);
const rowState = r => r.gone ? 'gone' : !r.o ? 'added' : (r.text === r.o.text && +r.pts === +r.o.pts && r.type === r.o.type) ? 'orig' : 'edited';
function lastScore(t, skip) { let got = 0, pos = 0, n = 0; for (const r of graded(t)) { if (skip && skip(r)) continue; const p = +r.o.pts || 0; if (p > 0) pos += p; if (r.res) { got += +r.res.got || 0; n++; } } return { got, pos, n, s: pos && n ? Math.max(0, got) / pos : null }; }
/* next round, as a range: lo = every unknown row goes against the model, hi = every unknown row goes its way */
function proj(t) {
  let lo = 0, hi = 0, pos = 0, unk = 0, pass = 0;
  for (const r of act(t)) {
    const p = +r.pts || 0; if (p > 0) pos += p; const e = r.exp || (r.res ? r.res.hit : '');
    if (!e) { unk++; if (p > 0) hi += p; else lo += p; continue; }
    const g = r.exp ? expGot(r, e) : (r.res && r.o && +r.o.pts === p) ? (+r.res.got || 0) : gotFor(r, e); lo += g; hi += g; pass += g;
  }
  return { lo: pos ? Math.max(0, lo) / pos : null, hi: pos ? Math.max(0, hi) / pos : null, pos, unk, pass };
}
const projText = p => p.lo == null ? '–' : Math.abs(p.hi - p.lo) < 0.005 ? f2(p.lo) : f2(p.lo) + ' to ' + f2(p.hi);

/* ---------- reading what the user plugs in ---------- */
function rowsFromGrid(F0, D0) {
  const { F, rows: D, ti, yi, pi: p0 } = rubricColumns(F0, D0); if (ti < 0) return [];
  const lc = F.map(f => String(f).toLowerCase().trim()); const find = (re, not = []) => lc.findIndex((f, i) => re.test(f) && !not.includes(i));
  const hi = find(/hit|\bmet\b|result|verdict|passed/, [ti]); const gi = find(/impact|earned|actual|awarded|\bgot\b/, [ti, hi]);
  let pi = find(/^(score|points?|pts|weight|available points?|available|max(imum)? points?)$/, [ti, hi, gi]); if (pi < 0) pi = find(/point|pts|weight|avail|score/, [ti, hi, gi]); if (pi < 0 && p0 !== hi && p0 !== gi) pi = p0;
  const gg = find(/^tags?$/), fi = find(/^forms?$/);
  return D.map(r => {
    let type = yi >= 0 ? r[yi] : ''; const forms = fi >= 0 ? String(r[fi] || '') : ''; if (!type && forms) { try { type = JSON.parse(forms).rubric_type || ''; } catch (e) { } }
    return { text: String(r[ti] == null ? '' : r[ti]).trim(), pts: pi >= 0 ? ptsOf(r[pi]) : '', type, tags: gg >= 0 ? String(r[gg] || '') : '', forms, hit: hi >= 0 ? hitOf(r[hi]) : '', got: gi >= 0 ? num(r[gi]) : '' };
  }).filter(r => r.text);
}
/* rubric rows in a JSON file: a list at the top, under rows / criteria / rubric / items, or the first list of row-like objects found anywhere inside */
const ROWKEYS = ['text', 'criterion', 'criteria', 'description', 'requirement', 'check', 'rubric_item', 'item', 'title', 'name'];
function jsonRowList(o) {
  const rowish = a => Array.isArray(a) && a.length && a.every(r => typeof r === 'string' || (r && typeof r === 'object' && ROWKEYS.some(k => typeof r[k] === 'string')));
  if (rowish(o)) return o;
  if (o && typeof o === 'object') for (const k of ['rows', 'criteria', 'rubric', 'items', 'rubric_rows', 'checks']) { const v = o[k]; if (rowish(v)) return v; if (v && typeof v === 'object' && rowish(v.rows)) return v.rows; }
  const seen = new Set(); const walk = v => { if (!v || typeof v !== 'object' || seen.has(v)) return null; seen.add(v); if (rowish(v) && v.some(r => typeof r === 'object')) return v; for (const x of Object.values(v)) { const f = walk(x); if (f) return f; } return null; };
  return walk(o) || [];
}
/* the prompt in a .json or .csv file: the field or column called prompt (or task, instructions, text, content), otherwise the whole text */
const PKEYS = ['prompt', 'task_prompt', 'user_prompt', 'task', 'instructions', 'instruction', 'text', 'content', 'body'];
function promptFromFile(name, txt) {
  const e = extOf(name);
  if (e === 'json') {
    let o; try { o = JSON.parse(txt); } catch (x) { return txt; }
    if (typeof o === 'string') return o;
    const msgs = o && Array.isArray(o.messages) ? o.messages.filter(m => m && (m.role === 'user' || !m.role) && typeof m.content === 'string').map(m => m.content) : [];
    const seen = new Set(); const find = v => { if (!v || typeof v !== 'object' || seen.has(v)) return null; seen.add(v); for (const k of PKEYS) if (typeof v[k] === 'string' && v[k].trim()) return v[k]; for (const x of Object.values(v)) { const f = find(x); if (f) return f; } return null; };
    return (msgs.length ? msgs.join('\n\n') : '') || find(o) || txt;
  }
  if (e === 'csv' || e === 'tsv') {
    const g = Papa.parse(txt, { delimiter: e === 'tsv' ? '\t' : '', skipEmptyLines: 'greedy' }).data; if (!g.length) return txt;
    if (g.length === 1 && g[0].length === 1) return g[0][0];
    const head = g[0].map(c => String(c).trim().toLowerCase()); let ci = -1;
    for (const k of PKEYS) { ci = head.indexOf(k); if (ci >= 0) break; }
    if (ci < 0) ci = head.findIndex(c => /prompt|task|instruction/.test(c));
    if (ci >= 0) { const cell = g.slice(1).map(r => r[ci]).find(v => v != null && String(v).trim()); if (cell) return cell; }
    if (g.length === 2 && g[1].length === 1) return g[1][0];
    return txt;
  }
  return txt;
}
function rowsFromText(text) {
  const t = unlist(String(text).replace(/\r\n?/g, '\n').replace(/^\s*\n/, '').trimEnd().replace(/^\s*```[a-z]*\s*\n/i, '').replace(/\n```\s*$/, '')).trim(); if (!t) return [];   /* unlist, pasteGrid: index.html */
  if (/^[\[{]/.test(t)) { try { const o = JSON.parse(t); const src = jsonRowList(o); const rows = src.map(r => typeof r === 'string' ? { text: r } : { text: r.text || r.criterion || r.criteria || r.description || r.requirement || r.check || r.rubric_item || r.item || r.title || r.name || '', pts: num(r.pts != null ? r.pts : r.points != null ? r.points : r.score != null ? r.score : r.weight), type: r.type || r.rubric_type || r.category || '', tags: Array.isArray(r.tags) ? r.tags.join(', ') : (r.tags || '') }).filter(r => String(r.text).trim()); if (rows.length) return rows; } catch (e) { } }
  { const g = pasteGrid(t); if (g) { const rows = rowsFromGrid(g[0], g.slice(1)); if (rows.length) return rows; } }   /* pasteGrid: index.html */
  const rows = [];
  for (let line of t.split('\n')) {
    line = line.replace(/^\s*(?:[-*•]|\(?\d{1,3}[.)]|[a-z][.)])\s+/, '').replace(/\s*\t\s*/g, ' ').trim(); if (line.length < 4) continue;
    let pts = ''; const m = line.match(/\s*[(\[]\s*([+\-\u2212]?\d+(?:\.\d+)?)\s*(?:pts?|points?)\s*[)\]]\s*$/i); if (m) { pts = +m[1].replace('\u2212', '-'); line = line.slice(0, m.index).trim(); }
    let type = ''; const y = line.match(/^\[?(Explicit|Implicit|Taste)\]?\s*[:\-]\s*/i); if (y) { type = normType(y[1]); line = line.slice(y[0].length); }
    rows.push({ text: line, pts, type });
  }
  return rows;
}
const extOf = n => (String(n).match(/\.([A-Za-z0-9]+)$/) || ['', ''])[1].toLowerCase();
let xlsxP; const xlsxLib = () => xlsxP || (xlsxP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = res; s.onerror = () => { xlsxP = null; rej(new Error('the Excel reader could not load')); }; document.head.append(s); }));
/* a title or a note above the table: the column names are on the first line with 2 or more filled cells, as in the library (tableFromGrid) */
const headLine = g => { const i = g.findIndex(r => r.filter(v => v != null && String(v).trim() !== '').length >= 2); return i < 0 ? 0 : i; };
async function fileRows(file) {
  const e = extOf(file.name);
  if (e === 'xlsx' || e === 'xls' || e === 'xlsm') { await xlsxLib(); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); for (const n of wb.SheetNames) { const g = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).filter(r => r.some(v => String(v).trim())); const at = headLine(g); if (g.length > at + 1) { const rows = rowsFromGrid(g[at].map(String), g.slice(at + 1)); if (rows.length) return rows; } } return []; }
  const txt = await wholeText(file);
  if (e === 'csv' || e === 'tsv') { const g = Papa.parse(txt, { delimiter: e === 'tsv' ? '\t' : '', skipEmptyLines: 'greedy' }).data, at = headLine(g); return g.length > at + 1 ? rowsFromGrid(g[at], g.slice(at + 1)) : []; }
  return rowsFromText(txt);
}
/* the Grading Results table, copied from the report page: "#12 3 0 No <criterion> Show reasons" */
function resultsFromText(text) {
  const s = ' ' + String(text || '').replace(/\s+/g, ' ') + ' '; const out = [];
  for (const m of s.matchAll(/#\s?(\d{1,3}) (-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?) (Yes|No|Partial(?:ly)?) (.*?)(?= Show reasons| #\s?\d{1,3} -?\d|$)/gi)) out.push({ n: +m[1], avail: +m[2], got: +m[3], hit: hitOf(m[4]), text: m[5].trim() });
  return out;
}
/* the results file the report page downloads is JSON. Its exact shape is not known here, so this looks for the list of objects that carry a criterion and a result, wherever it sits */
function resultsFromJson(o) {
  const lists = []; const walk = (v, d) => { if (!v || typeof v !== 'object' || d > 6) return; if (Array.isArray(v)) { if (v.length && v.every(x => x && typeof x === 'object' && !Array.isArray(x))) lists.push(v); v.forEach(x => walk(x, d + 1)); } else Object.values(v).forEach(x => walk(x, d + 1)); }; walk(o, 0);
  const flat = x => { const f = {}; for (const [k, v] of Object.entries(x)) { if (v && typeof v === 'object' && !Array.isArray(v)) { for (const [k2, v2] of Object.entries(v)) if (!(k2.toLowerCase() in f) && (v2 == null || typeof v2 !== 'object')) f[k2.toLowerCase()] = v2; } else if (!Array.isArray(v)) f[k.toLowerCase()] = v; } return f; };
  const pick = (f, re, ok, not) => { for (const [k, v] of Object.entries(f)) if (re.test(k) && !(not && not.test(k)) && ok(v)) return v; };
  const isN = v => v !== '' && v != null && typeof v !== 'boolean' && isFinite(+v), isS = v => typeof v === 'string' && v.trim().length > 0;
  const read = (x, i) => {
    const f = flat(x); const text = pick(f, /criteri|rubric|description|requirement|statement|^text$|^title$|^name$/, v => isS(v) && v.trim().length > 12) || '';
    let hv = pick(f, /hit|\bmet\b|passed|satisf|fulfil|achiev|verdict|result|outcome|status|^pass$/, v => typeof v === 'boolean' || (isS(v) && !!hitOf(v))); let hit = typeof hv === 'boolean' ? (hv ? 'yes' : 'no') : hitOf(hv);
    let got = pick(f, /impact|earned|actual|awarded|obtained|received|given/, isN), avail = pick(f, /avail|max|possible|weight|^points?$|^pts$|^score$/, isN, /impact|earned|actual|awarded/);
    /* the platform's report says only passed or not, and keeps the exact points in the grader's note: "Native score: 7.5/30" */
    const nat = JSON.stringify(x).match(/Native score:\s*(-?\d+(?:\.\d+)?)\s*(?:\/|of|out of)\s*(-?\d+(?:\.\d+)?)/i); if (nat) { got = +nat[1]; avail = +nat[2]; hit = ''; }
    if (!hit && got != null && avail != null) hit = +avail > 0 ? (+got >= +avail ? 'yes' : +got > 0 ? 'partial' : 'no') : (+got < 0 ? 'yes' : 'no');
    const n = pick(f, /^(#|n|no|num|number|index|idx|order|position|row)$/, v => isN(v) && +v >= 0); return { n: i + 1, k: n, avail: avail == null ? '' : +avail, got: got == null ? '' : +got, hit, text: String(text).trim() };
  };
  let best = []; for (const L of lists) { const r = L.map(read).filter(x => x.hit && (x.text || x.k != null)); if (r.length > best.length) best = r; }
  if (best.length && best.every(x => x.k != null) && !best.some(x => x.text)) { const z = best.some(x => +x.k === 0) ? 1 : 0; best.forEach(x => { x.n = +x.k + z; }); }
  return best;
}
function resultsFromAny(text) { const s = String(text || '').trim(); if (/^[\[{]/.test(s)) { try { const r = resultsFromJson(JSON.parse(s)); if (r.length) return r; } catch (e) { } } return resultsFromText(s); }
function applyResults(t, list) {
  const G = graded(t); let set = 0, odd = 0, duplicates = 0; const pending = [];
  for (const x of list) {
    let r = G[x.n - 1]; const hit = hitOf(x.hit); if (!hit) continue;
    if (x.text && (!r || jaccard(tokset(r.text), tokset(x.text)) < 0.3)) { const tk = tokset(x.text); let best = null, bs = 0.45; for (const q of G) { const j = jaccard(tokset(q.text), tk); if (j > bs) { bs = j; best = q; } } if (best) r = best; else if (r && String(x.text).split(' ').length > 5) odd++; }
    if (!r) continue; pending.push({ r, x, hit });
  }
  const counts = new Map(); for (const p of pending) counts.set(p.r, (counts.get(p.r) || 0) + 1);
  for (const { r, x, hit } of pending) { if (counts.get(r) > 1) { duplicates++; continue; } r.res = { hit, got: x.got === '' || x.got == null || !isFinite(+x.got) ? gotFor({ pts: r.o.pts }, hit) : +x.got }; set++; }
  t.base.rows = graded(t).map(r => Object.assign({}, r.o, { res: r.res })); return { set, odd, duplicates };
}
/* the Task quality report: "Grader - Major", a paragraph, then "Suggested edit: ..." */
function qualityFromText(text) {
  const s = String(text || '').replace(/\r\n?/g, '\n'); const re = /(?:^|\n)[ \t]*[•\-*]?[ \t]*(Task|Grader|Environment|Style|Rubric|Prompt|Inputs?)[ \t]*[-–—:][ \t]*(Major|Minor|Critical)[ \t]*(?=\n)/gi;
  const marks = [...s.matchAll(re)]; const out = [];
  marks.forEach((m, i) => { const body = s.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : s.length); const k = body.search(/Suggested edit\s*:/i); const issue = (k >= 0 ? body.slice(0, k) : body).replace(/\s+/g, ' ').trim(); const edit = k >= 0 ? body.slice(k).replace(/^Suggested edit\s*:/i, '').replace(/\s+/g, ' ').trim() : ''; if (issue) out.push({ target: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), sev: /major|critical/i.test(m[2]) ? 'Major' : 'Minor', issue, edit }); });
  return out;
}
const mkQ = o => ({ id: uid('q'), target: o.target || 'Task', sev: o.sev || 'Minor', issue: String(o.issue || ''), edit: String(o.edit || ''), rows: o.rows || [], rowsBy: o.rowsBy || '', stance: '' });

/* ---------- the model's output files ---------- */
const TXT = new Set('md markdown txt json csv tsv js jsx mjs cjs ts tsx html htm css scss py r sql xml yml yaml toml ini cfg pvsm pvd qgs qml sld geojson gltf sh bat ps1 log ipynb tex svg vue env lock'.split(' '));
const PIC = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);
const VID = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv']);
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const bucketOf = (t, key) => { const R = RUN[t.id] || (RUN[t.id] = { pics: [] }); const k = key === 'outs' ? 'pics' : key; return R[k] || (R[k] = []); };
/* Claude cannot watch a video, so a few still frames are taken from it in the browser and sent as pictures */
function frames(blob, n) {
  return new Promise(res => {
    const v = document.createElement('video'), url = URL.createObjectURL(blob), out = []; let i = 0, T = [], dur = 0, fin = false; v.muted = true; v.preload = 'auto'; v.playsInline = true;
    const done = () => { if (fin) return; fin = true; clearTimeout(to); try { v.removeAttribute('src'); v.load(); } catch (e) { } URL.revokeObjectURL(url); res({ out, dur }); }; const to = setTimeout(done, 15000);
    v.onloadedmetadata = () => { dur = v.duration; if (!isFinite(dur) || !dur || !v.videoWidth) { done(); return; } T = [...Array(n)].map((_, k) => dur * (k + 0.5) / n); v.currentTime = T[0]; };
    v.onseeked = () => { try { const s = Math.min(1, 1280 / v.videoWidth), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(bl => { if (bl) out.push({ at: T[i], blob: bl }); i++; if (i < T.length && !fin) v.currentTime = T[i]; else done(); }, 'image/jpeg', 0.85); } catch (e) { done(); } };
    v.onerror = done; v.src = url;
  });
}
const sizeLab = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
async function untar(blob, gz) {
  let buf; if (gz) { if (!window.DecompressionStream) throw new Error('this browser cannot open .gz files. Unpack it first and add the folder'); buf = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } else buf = await blob.arrayBuffer();
  const u = new Uint8Array(buf), td = new TextDecoder(), str = (a, b) => td.decode(u.subarray(a, b)).replace(/\0[\s\S]*$/, ''); const out = []; let o = 0, long = null;
  while (o + 512 <= u.length) {
    const name0 = str(o, o + 100); if (!name0) break; const size = parseInt(str(o + 124, o + 136).replace(/[^0-7]/g, '') || '0', 8); const type = String.fromCharCode(u[o + 156] || 48), prefix = str(o + 345, o + 500); const body = u.subarray(o + 512, o + 512 + size);
    if (type === 'L') long = td.decode(body).replace(/\0[\s\S]*$/, ''); else if (type === 'x' || type === 'g') { const m = td.decode(body).match(/ path=([^\n]+)\n/); if (m) long = m[1]; }
    else { const name = long || (prefix ? prefix + '/' : '') + name0; long = null; if (type === '0' || type === '\0' || type === '7') out.push({ name, blob: new Blob([body]) }); }
    o += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
/* ---------- NetCDF-4 and HDF5 grids (NASA MERRA-2 and the like). Two open-source readers load from the jsDelivr CDN when first needed: h5wasm, the full HDF5 library, and jsfive, a lighter one used if the first cannot start ---------- */
const NCX = new Set(['nc', 'nc4', 'h5', 'hdf5', 'he5', 'cdf', 'netcdf']);
const addScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('the NetCDF reader could not load')); document.head.append(s); });
let h5P, j5P;
const h5lib = () => h5P || (h5P = addScript('https://cdn.jsdelivr.net/npm/h5wasm@0.10.3/dist/iife/h5wasm.js').then(() => window.h5wasm.ready).then(M => ({ h5: window.h5wasm, FS: M.FS })).catch(e => { h5P = null; throw e; }));
const j5lib = () => j5P || (j5P = addScript('https://cdn.jsdelivr.net/npm/jsfive@0.4.2/dist/browser/hdf5.js').then(() => window.hdf5).catch(e => { j5P = null; throw e; }));
const ncVal = v => { if (typeof v === 'bigint') return Number(v); if (typeof v === 'string') return v.replace(/\0+$/, '').trim(); if (v && typeof v === 'object' && v.length !== undefined) { const a = Array.from(v, x => typeof x === 'bigint' ? Number(x) : typeof x === 'string' ? x.replace(/\0+$/, '') : x); return a.length === 1 ? a[0] : a; } return v; };
const ncHide = /^(_Netcdf4|_nc3_|_NCProperties|DIMENSION_LIST|REFERENCE_LIST|CLASS$|NAME$)/;
const ncNum = x => !isFinite(x) ? String(x) : Math.abs(x) >= 1e9 || (Math.abs(x) < 1e-3 && x !== 0) ? x.toExponential(3) : String(+x.toPrecision(7));
async function ncOpen(blob) {
  const buf = await blob.arrayBuffer();
  try {
    const { h5, FS } = await h5lib(); const tmp = 'g' + Date.now() + Math.random().toString(36).slice(2, 6) + '.h5'; FS.writeFile(tmp, new Uint8Array(buf)); const f = new h5.File(tmp, 'r');
    const A = o => { const out = {}; for (const [k, at] of Object.entries(o.attrs || {})) { if (ncHide.test(k)) continue; try { const v = ncVal(at.value); if (v != null) out[k] = v; } catch (e) { } } return out; };
    const vars = [], groups = [], walk = (g, pre, depth) => { for (const k of g.keys()) { let d; try { d = g.get(k); } catch (e) { continue; } if (d && d.shape && typeof d.slice === 'function') vars.push({ k: pre + k, shape: d.shape, dtype: String(d.dtype), at: A(d), all: () => d.value, slab: spec => d.slice(spec) }); else if (d && typeof d.keys === 'function' && depth < 8 && groups.length < 500) { groups.push(pre + k); walk(d, pre + k + '/', depth + 1); } } }; walk(f, '', 0);   /* data in groups, the usual layout of .h5 and .he5, is listed under its path */
    return { how: 'h5wasm', G: A(f), vars, groups, close: () => { try { f.close(); } catch (e) { } try { FS.unlink(tmp); } catch (e) { } } };
  } catch (e1) {
    const hdf5 = await j5lib(); const f = new hdf5.File(buf, 'f'); const A = o => { const out = {}; for (const [k, v] of Object.entries(o.attrs || {})) { if (ncHide.test(k) || v == null) continue; out[k] = ncVal(v); } return out; };
    const vars = [], groups = [], walk = (g, pre, depth) => { for (const k of g.keys) { let d; try { d = g.get(k); } catch (e) { continue; } if (d && d.shape) vars.push({ k: pre + k, shape: d.shape, dtype: String(d.dtype), at: A(d), all: () => d.value, slab: null }); else if (d && Array.isArray(d.keys) && depth < 8 && groups.length < 500) { groups.push(pre + k); walk(d, pre + k + '/', depth + 1); } } }; walk(f, '', 0);
    return { how: 'jsfive', G: A(f), vars, groups, close: () => { } };
  }
}
function ncTime(units, vals) {
  const m = String(units || '').match(/^\s*(second|minute|hour|day)s?\s+since\s+(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/i); if (!m || !vals.length) return null;
  const k = { second: 1e3, minute: 6e4, hour: 36e5, day: 864e5 }[m[1].toLowerCase()], t0 = Date.UTC(+m[2], +m[3] - 1, +m[4], +(m[5] || 0), +(m[6] || 0), +(m[7] || 0)); const iso = v => new Date(t0 + v * k).toISOString().slice(0, 16).replace('T', ' ');
  const step = vals.length > 1 ? (vals[1] - vals[0]) * k / 6e4 : null, even = vals.length < 3 || vals.every((v, i) => !i || Math.abs((v - vals[i - 1]) * k / 6e4 - step) < 1e-6);
  return { first: iso(vals[0]), last: iso(vals[vals.length - 1]), step, even, year: new Date(t0 + vals[0] * k).getUTCFullYear() };
}
async function ncRead(blob, name) {
  const F = await ncOpen(blob); const L = [], notes = [];
  try {
    const coords = F.vars.filter(v => v.shape.length === 1), data = F.vars.filter(v => v.shape.length !== 1), dimName = new Map(); let time = null;
    L.push('NETCDF-4 / HDF5 GRID "' + name + '" (' + sizeLab(blob.size) + '), opened and read in the page.');
    const gk = Object.keys(F.G).filter(k => !/^(history|comment|references|source|contact|identifier_product_doi_authority)$/i.test(k)).slice(0, 40);
    if (gk.length) { L.push('HEADER TEXT, as written in the file. It can be stale, so trust the coordinates below over it:'); for (const k of gk) L.push(' ' + k + ' = ' + clip(Array.isArray(F.G[k]) ? F.G[k].join(', ') : String(F.G[k]), 170)); }
    else if (F.how === 'jsfive') L.push('HEADER TEXT: not readable with the lighter reader this view fell back to. Units and long names may be missing below.');
    if (F.groups.length) L.push('GROUPS in the file (' + F.groups.length + '): ' + F.groups.slice(0, 60).join(', ') + (F.groups.length > 60 ? ', and more' : '') + '. What is inside them is listed below under its full path.');
    L.push('COORDINATES:');
    for (const c of coords) {
      if (!dimName.has(c.shape[0])) dimName.set(c.shape[0], c.k); let s = ' ' + c.k + ': ' + c.shape[0] + ' values';
      try { const v = Array.from(c.shape[0] <= 2e6 ? c.all() : [], x => typeof x === 'bigint' ? Number(x) : x); if (v.length && typeof v[0] === 'number') { const st = v.length > 1 ? v[1] - v[0] : 0, even = v.every((x, i) => !i || Math.abs(x - v[i - 1] - st) < 1e-6 * Math.max(1, Math.abs(st))); s += ', ' + ncNum(v[0]) + ' to ' + ncNum(v[v.length - 1]) + (v.length > 1 ? (even ? ', step ' + ncNum(st) : ', uneven steps') : ''); if (/time/i.test(c.k) || /since/i.test(c.at.units || '')) { const T = ncTime(c.at.units, v); if (T) { time = T; s += '; that is ' + T.first + ' to ' + T.last + ' UTC' + (T.step != null ? (T.even ? ', one value every ' + ncNum(T.step) + ' minutes' : ', uneven spacing') : ''); } } } } catch (e) { s += ' (values not read)'; }
      L.push(s + (c.at.units ? ' [' + c.at.units + ']' : '') + (c.at.long_name && c.at.long_name !== c.k ? ' (' + c.at.long_name + ')' : ''));
    }
    const t0 = Date.now(); L.push('VARIABLES (' + data.length + '). Statistics are for the first time step only, with fill values left out:');
    for (const v of data.slice(0, 150)) {
      const dims = v.shape.map(n => dimName.get(n) || n).join(', '); let s = ' ' + v.k + ' [' + dims + '] ' + v.dtype.replace(/^[<>|]/, '') + (v.at.long_name ? ', ' + String(v.at.long_name).replace(/_/g, ' ') : '') + (v.at.units ? ', units ' + v.at.units : '');
      const per = v.shape.slice(v.shape.length >= 3 ? 1 : 0).reduce((x, y) => x * y, 1), tot = v.shape.reduce((x, y) => x * y, 1);
      if (/[fiu]/.test(v.dtype) && per > 0 && per <= 6e6 && Date.now() - t0 < 25000 && (v.slab || tot <= 8e6)) {
        try {
          let arr = v.slab ? v.slab(v.shape.map((n, i) => i === 0 && v.shape.length >= 3 ? [0, 1] : [])) : v.all(); if (!v.slab && arr.length > per) arr = arr.subarray ? arr.subarray(0, per) : arr.slice(0, per);
          const fill = [v.at._FillValue, v.at.missing_value, v.at.fmissing_value].flat().filter(x => typeof x === 'number'), sc = typeof v.at.scale_factor === 'number' ? v.at.scale_factor : 1, off = typeof v.at.add_offset === 'number' ? v.at.add_offset : 0; let mn = Infinity, mx = -Infinity, sum = 0, n = 0, bad = 0;
          for (let i = 0; i < arr.length; i++) { const x = Number(arr[i]); if (!isFinite(x) || Math.abs(x) >= 1e14 || fill.includes(x)) { bad++; continue; } const y = x * sc + off; if (y < mn) mn = y; if (y > mx) mx = y; sum += y; n++; }
          s += n ? ': min ' + ncNum(mn) + ', max ' + ncNum(mx) + ', mean ' + ncNum(sum / n) + (bad ? ', ' + bad + ' fill values' : '') : ': every value in the first step is fill';
        } catch (e) { s += ': values not read'; }
      }
      L.push(s);
    }
    if (data.length > 150) L.push(' ... and ' + (data.length - 150) + ' more variables');
    const title = [F.G.Title, F.G.LongName, F.G.title, F.G.ShortName].filter(Boolean).join(' '), hm = title.match(/(\d+)[- ]?hourly/i), says = hm ? +hm[1] * 60 : /\bhourly\b/i.test(title) ? 60 : null;
    if (time && time.step != null && says && Math.abs(says - time.step) > 0.5) notes.push('the header calls this ' + (says / 60) + '-hourly, but the time coordinate advances every ' + ncNum(time.step) + ' minutes');
    const ry = String(F.G.RangeBeginningDate || F.G.time_coverage_start || '').match(/(\d{4})/); if (time && ry && +ry[1] !== time.year) notes.push('the header gives a date range starting in ' + ry[1] + ', but the time coordinate starts on ' + time.first);
    if (notes.length) L.push('HEADER CHECK: ' + notes.join('; ') + '. A solver who reads the header instead of the coordinates will mis-time the data.');
    return { text: L.join(NL), note: 'NetCDF grid: ' + data.length + ' variables' + (time ? ', ' + time.first + ' to ' + time.last + ' UTC' : '') + (notes.length ? ', header disagrees with the time coordinate' : '') + (F.how === 'jsfive' ? ', read with the lighter reader' : '') };
  } finally { F.close(); }
}
const SKIP = /(^|\/)(node_modules|\.git|__pycache__|__MACOSX|\.venv|dist\/assets)\/|(^|\/)\._|\.DS_Store$/;
async function expand(fileList) {
  const flat = [];
  for (const f of fileList) {
    const name = f.webkitRelativePath || f.name, low = name.toLowerCase();
    if (f.size > (NCX.has(extOf(name)) ? 1.4e9 : 400e6)) { flat.push({ name, blob: f, big: true }); continue; }
    try {
      if (/\.(tar\.gz|tgz)$/.test(low)) flat.push(...await untar(f, true)); else if (/\.tar$/.test(low)) flat.push(...await untar(f, false));
      else if (/\.zip$/.test(low)) { const z = await JSZip.loadAsync(f); for (const e of Object.values(z.files)) if (!e.dir && !SKIP.test(e.name)) flat.push({ name: e.name, blob: await e.async('blob') }); }
      else flat.push({ name, blob: f });
    } catch (e) { flat.push({ name, blob: f, err: (e && e.message) || 'could not be opened' }); }
  }
  return flat;
}
async function sniff(blob) { const b = new Uint8Array(await blob.slice(0, 2048).arrayBuffer()); if (!b.length) return false; let odd = 0; for (const x of b) { if (x === 0) return false; if (x < 9 || (x > 13 && x < 32)) odd++; } return odd / b.length < 0.02; }
/* ---------- structure readers: one per kind of output file ----------
   Model outputs come in very different shapes (a 3 MB ParaView state, a QGIS project, binary VTK, a CSV, a report).
   Cutting each to its first and last few thousand characters loses what matters, so each kind gets a reader that
   pulls out its structure: what is in it, how it is wired and where it points. The summary (o.sum) is always sent to
   Claude, ahead of any raw text, and is never cut by the size limit. Raw text still follows when there is room. */
const SUMQ = 6000;   // most characters one summary may take
const attr = (el, n) => (el && el.getAttribute(n)) || '';
const absPath = p => /^([A-Za-z]:[\\/]|\/(Users|home|mnt|tmp|private|var|opt)\/|\\\\)/.test(p);
const uniq = a => [...new Set(a)];
function xmlDoc(text) { try { const d = new DOMParser().parseFromString(text, 'application/xml'); return d.getElementsByTagName('parsererror').length ? null : d; } catch (e) { return null; } }
function sumPvsm(text) {
  const d = xmlDoc(text); if (!d) return 'ParaView state: the XML could not be parsed (it may be cut off or damaged).';
  const names = {}; for (const pc of d.getElementsByTagName('ProxyCollection')) for (const it of pc.getElementsByTagName('Item')) names[attr(it, 'id')] = attr(it, 'name');
  const val = (px, prop) => { for (const p of px.children) if (p.tagName === 'Property' && attr(p, 'name') === prop) return [...p.getElementsByTagName('Element')].map(e => attr(e, 'value')); return []; };
  const prox = [...d.getElementsByTagName('Proxy')], by = g => prox.filter(p => attr(p, 'group') === g);
  const L = ['ParaView state (.pvsm), read as structure. Version ' + (attr(d.documentElement, 'version') || 'not stated') + '.'];
  const files = [];
  const src = by('sources'); L.push('Pipeline (' + src.length + ' sources and filters):');
  for (const p of src.slice(0, 60)) {
    const id = attr(p, 'id'), fn = uniq([...val(p, 'FileName'), ...val(p, 'FileNames'), ...val(p, 'FileNameInfo')]).filter(Boolean); fn.forEach(f => files.push(f));
    const inp = val(p, 'Input').map(x => names[x] || x).filter(Boolean);
    L.push(' - ' + (names[id] || 'id ' + id) + ' [' + attr(p, 'type') + ']' + (inp.length ? ' from ' + inp.join(', ') : '') + (fn.length ? ' reads ' + fn.slice(0, 3).join(', ') + (fn.length > 3 ? ' and ' + (fn.length - 3) + ' more' : '') : ''));
  }
  const reps = by('representations'); if (reps.length) { L.push('Displays (' + reps.length + '):'); for (const p of reps.slice(0, 40)) { const inp = val(p, 'Input').map(x => names[x] || x); const col = val(p, 'ColorArrayName').filter(x => x && !/^(POINTS|CELLS|\d)$/.test(x)); L.push(' - ' + (inp[0] || 'display') + ': ' + (val(p, 'Representation')[0] || attr(p, 'type')) + (val(p, 'Visibility')[0] === '0' ? ', hidden' : '') + (col.length ? ', coloured by ' + col.join(' ') : '') + (val(p, 'Opacity')[0] && val(p, 'Opacity')[0] !== '1' ? ', opacity ' + val(p, 'Opacity')[0] : '')); } }
  const luts = by('lookup_tables'); if (luts.length) { L.push('Colour maps (' + luts.length + '):'); for (const p of luts.slice(0, 20)) { const rgb = val(p, 'RGBPoints').map(Number); const xs = rgb.filter((_, i) => i % 4 === 0); L.push(' - ' + (names[attr(p, 'id')] || 'map') + (xs.length ? ': range ' + Math.min(...xs) + ' to ' + Math.max(...xs) + ', ' + xs.length + ' colour points' : '') + (val(p, 'ColorSpace')[0] ? ', colour space ' + val(p, 'ColorSpace')[0] : '')); } }
  const bars = by('scalar_bars'); if (bars.length) L.push('Colour legends: ' + bars.map(p => val(p, 'Title')[0] || '(no title)').slice(0, 20).join('; '));
  const views = by('views'); if (views.length) { L.push('Views (' + views.length + '):'); for (const p of views.slice(0, 12)) L.push(' - ' + (names[attr(p, 'id')] || 'view') + ' [' + attr(p, 'type') + ']' + (val(p, 'ViewSize').length ? ' size ' + val(p, 'ViewSize').join('x') : '') + (val(p, 'CameraParallelProjection')[0] === '1' ? ', parallel projection' : '') + (val(p, 'OrientationAxesVisibility')[0] === '0' ? ', axes hidden' : '')); }
  const an = by('animation').concat(prox.filter(p => /AnimationScene/i.test(attr(p, 'type')))); for (const p of an.slice(0, 2)) { const st = val(p, 'StartTime')[0], en = val(p, 'EndTime')[0], nf = val(p, 'NumberOfFrames')[0], pm = val(p, 'PlayMode')[0]; if (st || en || nf) L.push('Animation: ' + [st && 'start ' + st, en && 'end ' + en, nf && nf + ' frames', pm && 'play mode ' + pm].filter(Boolean).join(', ')); }
  const tk = prox.filter(p => /TimeKeeper/i.test(attr(p, 'type'))); for (const p of tk.slice(0, 1)) { const ts = val(p, 'TimestepValues'); if (ts.length) L.push('Time steps: ' + ts.length + ' (' + ts[0] + ' to ' + ts[ts.length - 1] + ')'); }
  const fl = uniq(files); if (fl.length) { const abs = fl.filter(absPath); L.push('Data files the state points to (' + fl.length + '): ' + fl.slice(0, 25).join(', ') + (fl.length > 25 ? ' ...' : '')); L.push(abs.length ? 'PORTABILITY: ' + abs.length + ' of these paths are absolute (tied to one computer), e.g. ' + abs.slice(0, 3).join(', ') : 'PORTABILITY: every data path in the state is relative.'); }
  return L.join(NL);
}
function sumQgs(text) {
  const d = xmlDoc(text); if (!d) return 'QGIS project: the XML could not be parsed.';
  const L = ['QGIS project, read as structure. Version ' + (attr(d.documentElement, 'version') || 'not stated') + '.'];
  const pc = d.querySelector('projectCrs authid'); if (pc) L.push('Project CRS: ' + pc.textContent);
  const lays = [...d.getElementsByTagName('maplayer')]; L.push('Layers (' + lays.length + '):'); const abs = [];
  for (const m of lays.slice(0, 60)) { const g = t => { const e = m.getElementsByTagName(t)[0]; return e ? e.textContent.trim() : ''; }; const src = g('datasource'); if (absPath(src)) abs.push(src); L.push(' - ' + (g('layername') || 'layer') + ' (' + (attr(m, 'type') || '?') + (attr(m, 'geometry') ? ' ' + attr(m, 'geometry') : '') + ', ' + (g('provider') || '?') + ', CRS ' + (m.querySelector('srs authid') ? m.querySelector('srs authid').textContent : '?') + ') source ' + clip(src, 120)); }
  L.push(abs.length ? 'PORTABILITY: ' + abs.length + ' layer sources are absolute paths, e.g. ' + clip(abs[0], 120) : 'PORTABILITY: no absolute layer paths found.');
  return L.join(NL);
}
function sumVtkXml(text, e) {
  const d = xmlDoc(text.length > 2e6 ? text.replace(/<AppendedData[\s\S]*$/, '</VTKFile>') : text); if (!d) return 'VTK XML file (.' + e + '): could not be parsed.';
  const root = d.documentElement, L = ['VTK XML file: ' + attr(root, 'type') + ', format version ' + attr(root, 'version') + ', ' + (attr(root, 'byte_order') || '') + (attr(root, 'compressor') ? ', compressed' : '')];
  if (e === 'pvd') { const ds = [...d.getElementsByTagName('DataSet')]; L.push('Collection of ' + ds.length + ' files' + (ds.length ? ', time ' + attr(ds[0], 'timestep') + ' to ' + attr(ds[ds.length - 1], 'timestep') + ': ' + ds.slice(0, 6).map(x => attr(x, 'file')).join(', ') : '')); return L.join(NL); }
  const pcs = [...d.getElementsByTagName('Piece')]; let np = 0, nc = 0; for (const p of pcs) { np += +attr(p, 'NumberOfPoints') || 0; nc += (+attr(p, 'NumberOfCells') || 0) + (+attr(p, 'NumberOfPolys') || 0) + (+attr(p, 'NumberOfLines') || 0) + (+attr(p, 'NumberOfVerts') || 0) + (+attr(p, 'NumberOfStrips') || 0); }
  const ext = attr(d.getElementsByTagName(attr(root, 'type'))[0], 'WholeExtent'); L.push(pcs.length + ' piece(s), ' + np + ' points, ' + nc + ' cells' + (ext ? ', extent ' + ext : ''));
  for (const sec of ['PointData', 'CellData', 'FieldData']) { const s = d.getElementsByTagName(sec)[0]; if (s) { const arr = [...s.getElementsByTagName('DataArray')].map(a => attr(a, 'Name') + (attr(a, 'NumberOfComponents') > 1 ? ' (' + attr(a, 'NumberOfComponents') + ' comp)' : '') + (attr(a, 'RangeMin') ? ' ' + attr(a, 'RangeMin') + '..' + attr(a, 'RangeMax') : '')); if (arr.length) L.push(sec + ': ' + arr.join(', ')); } }
  return L.join(NL);
}
function sumVtkLegacy(head) {
  const lines = head.split(/\r?\n/), L = ['Legacy VTK file: "' + clip(lines[1] || '', 80) + '", ' + (lines[2] || '').trim() + ', ' + (lines[3] || '').trim()];
  const kw = /^(DIMENSIONS|ORIGIN|SPACING|POINTS|POLYGONS|CELLS|LINES|VERTICES|TRIANGLE_STRIPS|POINT_DATA|CELL_DATA|SCALARS|VECTORS|NORMALS|TENSORS|TEXTURE_COORDINATES|FIELD|COLOR_SCALARS)\b.*$/gm;
  const hits = uniq(head.match(kw) || []).map(x => x.replace(/[^\x20-\x7e].*$/, '').trim()).filter(x => x.length < 90);
  if (hits.length) L.push(hits.slice(0, 30).join('; '));
  return L.join(NL);
}
function sumCsv(text, e) {
  const g = Papa.parse(text, { delimiter: e === 'tsv' ? '\t' : '', skipEmptyLines: 'greedy' }).data; if (!g.length) return 'Table: empty.';
  const head = g[0], body = g.slice(1), L = ['Table (.' + e + '): ' + body.length + ' rows x ' + head.length + ' columns.'];
  const cols = head.map((h0, i) => { const v = body.map(r => r[i]).filter(x => x != null && String(x).trim() !== ''); const nums = v.map(Number).filter(Number.isFinite); const blank = body.length - v.length; if (v.length && nums.length >= 0.9 * v.length) { let mn = Infinity, mx = -Infinity; for (const x of nums) { if (x < mn) mn = x; if (x > mx) mx = x; } return ' - ' + h0 + ': numbers ' + mn + ' to ' + mx + (blank ? ', ' + blank + ' blank' : ''); } const d = uniq(v); return ' - ' + h0 + ': text, ' + d.length + ' different' + (d.length <= 6 ? ' (' + d.map(x => clip(x, 24)).join(', ') + ')' : ', e.g. ' + d.slice(0, 3).map(x => clip(x, 24)).join(', ')) + (blank ? ', ' + blank + ' blank' : ''); });
  L.push('Columns:', ...cols.slice(0, 60)); L.push('First rows:', ...body.slice(0, 3).map(r => '  ' + clip(r.join(' | '), 240))); if (body.length > 3) L.push('Last row:', '  ' + clip(body[body.length - 1].join(' | '), 240));
  return L.join(NL);
}
function sumJson(text, e) {
  let o; try { o = JSON.parse(text); } catch (x) { return 'JSON: does not parse (' + clip(x.message, 80) + ').'; }
  if (o && o.type === 'FeatureCollection') { const fs = o.features || []; const gt = {}; fs.forEach(f => { const t = f && f.geometry ? f.geometry.type : 'none'; gt[t] = (gt[t] || 0) + 1; }); const keys = uniq(fs.slice(0, 200).flatMap(f => Object.keys((f && f.properties) || {}))); return 'GeoJSON: ' + fs.length + ' features (' + Object.entries(gt).map(([k, v]) => v + ' ' + k).join(', ') + '). Properties: ' + keys.slice(0, 30).join(', ') + '. CRS: ' + (o.crs && o.crs.properties ? o.crs.properties.name : 'not stated (GeoJSON default is WGS84 lon/lat)') + (fs[0] ? '. First feature properties: ' + clip(JSON.stringify(fs[0].properties), 300) : ''); }
  if (o && o.asset && o.asset.version) return 'glTF ' + o.asset.version + ': ' + (o.meshes || []).length + ' meshes, ' + (o.nodes || []).length + ' nodes, ' + (o.materials || []).length + ' materials, ' + (o.animations || []).length + ' animations, ' + (o.images || []).length + ' images.';
  const shape = (v, dep) => { if (Array.isArray(v)) return '[' + v.length + (v.length ? ' x ' + (dep > 2 ? typeof v[0] : shape(v[0], dep + 1)) : '') + ']'; if (v && typeof v === 'object') { const k = Object.keys(v); return '{' + k.slice(0, dep ? 8 : 25).map(x => x + (dep > 2 ? '' : ': ' + shape(v[x], dep + 1))).join(', ') + (k.length > (dep ? 8 : 25) ? ', ...' : '') + '}'; } return typeof v; };
  return 'JSON structure: ' + clip(shape(o, 0), 2500);
}
function sumMd(text) { const hs = text.split('\n').filter(l => /^#{1,4}\s/.test(l)); const tables = (text.match(/^\|.*\|\s*$/gm) || []).length; const imgs = (text.match(/!\[[^\]]*\]\([^)]+\)/g) || []); const code = (text.match(/^```/gm) || []).length / 2 | 0; return 'Document outline (' + text.split(/\s+/).length + ' words' + (tables ? ', ' + tables + ' table lines' : '') + (code ? ', ' + code + ' code blocks' : '') + (imgs.length ? ', ' + imgs.length + ' images: ' + imgs.slice(0, 6).map(x => x.replace(/^.*\(|\)$/g, '')).join(', ') : '') + '):' + NL + hs.slice(0, 80).map(l => ' ' + l.trim()).join(NL); }
function sumCode(text, e) {
  const imp = uniq((text.match(/^\s*(?:import\s.+?from\s+['"][^'"]+['"]|import\s+['"][^'"]+['"]|(?:const|let|var)\s+\w+\s*=\s*require\(['"][^'"]+['"]\)|from\s+[\w.]+\s+import\s+.+|import\s+[\w., ]+)\s*;?$/gm) || []).map(s => s.trim().replace(/;$/, ''))).slice(0, 30);
  const urls = uniq((text.match(/(?:fetch|axios\.\w+|open|load|loadAsync|read_\w+|read|to_\w+|savefig|SaveScreenshot|SaveState|LoadState|OpenDataFile)\(\s*[`'"][^`'"]{2,160}[`'"]/g) || []).map(s => s.replace(/\s+/g, ' '))).slice(0, 30);
  const fns = uniq((text.match(/(?:^|\n)\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\s+(\w+)|def\s+(\w+)|class\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/g) || []).map(s => s.trim().replace(/^export\s+(default\s+)?/, '').replace(/\s*=\s*(async\s*)?\(.*$/, '').replace(/^(async\s+)?(function|def|class|const)\s+/, ''))).slice(0, 50);
  const abs = uniq((text.match(/['"`]([A-Za-z]:[\\/][^'"`]{2,120}|\/(?:Users|home|mnt)\/[^'"`]{2,120})['"`]/g) || [])).slice(0, 5);
  return 'Code (.' + e + ', ' + text.split('\n').length + ' lines). Imports: ' + (imp.join('; ') || 'none') + NL + 'Defines: ' + (fns.join(', ') || 'nothing named') + NL + 'Reads, loads or writes: ' + (urls.join('; ') || 'nothing found') + (abs.length ? NL + 'PORTABILITY: absolute paths in the code: ' + abs.join(', ') : '');
}
async function sumGlb(blob) { const b = await blob.slice(0, 20).arrayBuffer(), dv = new DataView(b); if (dv.getUint32(0, true) !== 0x46546c67) return ''; const len = dv.getUint32(12, true); try { return sumJson(await blob.slice(20, 20 + len).text(), 'glb'); } catch (e) { return 'GLB binary glTF.'; } }
/* reads the whole file when the structure needs it (up to 40 MB); returns '' when this kind has no reader */
async function structureOf(name, blob, e) {
  const big = 40e6; const txt = () => readText(blob, big);
  if (e === 'pvsm') return sumPvsm(await txt());
  if (e === 'qgs') return sumQgs(await txt());
  if (['vtp', 'vtu', 'vti', 'vts', 'vtr', 'pvd', 'vtm'].includes(e)) { const t = new TextDecoder('latin1').decode(await blob.slice(0, Math.min(blob.size, 8e6)).arrayBuffer()); return sumVtkXml(t, e); }
  if (e === 'vtk') { const t = new TextDecoder('latin1').decode(await blob.slice(0, Math.min(blob.size, 12e6)).arrayBuffer()); return sumVtkLegacy(t); }
  if (e === 'csv' || e === 'tsv') return sumCsv(await txt(), e);
  if (e === 'json' || e === 'geojson' || e === 'gltf') return sumJson(await txt(), e);
  if (e === 'glb') return sumGlb(blob);
  if (e === 'md' || e === 'markdown') return sumMd(await txt());
  if (['js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'py', 'r', 'vue'].includes(e)) return sumCode(await txt(), e);
  return '';
}
async function readOutputs(t, fileList, key = 'outs') {
  const flat = await expand(fileList); const R = { pics: bucketOf(t, key) }; let skipped = 0, added = 0, vids = 0; t[key] = t[key] || [];
  {
  for (const f of flat) {
    if (SKIP.test(f.name)) { skipped++; continue; } if (t[key].some(o => o.name === f.name)) t[key] = t[key].filter(o => o.name !== f.name);
    for (let i = R.pics.length - 1; i >= 0; i--) if (R.pics[i].name === f.name) R.pics.splice(i, 1);   /* the pictures of the file this one replaces */
    let D = null; const e = extOf(f.name), o = { name: f.name, size: f.blob.size, kind: 'bin', text: '', note: f.err || '' };
    try {
      if (f.big) o.note = 'too large to read here';
      else if (PIC.has(e)) { o.kind = 'pic'; if (f.blob.size < 4.5e6) R.pics.push({ name: f.name, blob: f.blob.type ? f.blob : new Blob([f.blob], { type: 'image/' + (e === 'jpg' ? 'jpeg' : e) }) }); else o.note = AIN('too large to send to the AI'); }
      else if (VID.has(e)) { o.kind = 'video'; if (vids++ < 8) { const fr = await frames(f.blob.type ? f.blob : new Blob([f.blob], { type: e === 'mov' ? 'video/quicktime' : 'video/' + (e === 'm4v' ? 'mp4' : e === 'ogv' ? 'ogg' : e) }), 4); if (fr.dur) o.note = mmss(fr.dur) + ' long'; if (fr.out.length) { o.frames = fr.out.length; for (const x of fr.out) R.pics.push({ name: f.name, blob: x.blob, at: x.at }); } else o.note = (o.note ? o.note + ', ' : '') + 'this browser could not open it, so no frames'; } }
      else if (window.__formats && !/^(vt[kpuisrm]|pvd|pvsm|qgs|tex)$/.test(e) && !/^(nc4|h5|hdf5|he5)$/.test(e) && (D = await window.__formats.describe(f.name, f.blob).catch(() => null))) { o.kind = 'text'; o.nc = 1; o.text = clip(D.text, 24000); o.note = D.note; if (D.pic) R.pics.push({ name: f.name, blob: D.pic }); }
      else if (NCX.has(e)) { const sig = new Uint8Array(await f.blob.slice(0, 8).arrayBuffer()); if (sig[0] === 0x89 && sig[1] === 0x48 && sig[2] === 0x44 && sig[3] === 0x46) { const r = await ncRead(f.blob, f.name.split('/').pop()); o.kind = 'text'; o.nc = 1; o.text = r.text; o.note = r.note; } else o.note = sig[0] === 0x43 && sig[1] === 0x44 && sig[2] === 0x46 ? 'classic NetCDF-3, which this page does not open' : 'not a NetCDF-4 or HDF5 file inside'; }
      else if (e === 'qgz') { const z = await JSZip.loadAsync(f.blob); const q = Object.values(z.files).find(x => /\.qgs$/i.test(x.name)); if (q) { o.kind = 'text'; o.text = await q.async('string'); o.note = 'QGIS project, opened'; } }
      else if (['db', 'sqlite', 'sqlite3', 'gpkg'].includes(e) && typeof readSqliteSchema === 'function') { const sc = await readSqliteSchema(f.blob); o.kind = 'text'; o.text = 'Tables and views found (names and columns only, no values):' + NL + sc.map(x => ' - ' + x).join(NL); o.note = sc.length + ' tables or views'; }
      else if (TXT.has(e) || (f.blob.size < 3e6 && await sniff(f.blob))) { o.kind = 'text'; o.text = await readText(f.blob, 600000); }
    } catch (x) { o.note = (x && x.message) || 'could not be read'; }
    if (!f.big) { try { const sm = await structureOf(f.name, f.blob, e); if (sm) { o.sum = sm.length > SUMQ ? sm.slice(0, SUMQ) + NL + '[... summary cut ...]' : sm; if (o.kind === 'bin') { o.kind = 'text'; o.note = (o.note ? o.note + ', ' : '') + 'structure read'; } } } catch (x) { } }
    if (/\.(pvsm|qgs)$/i.test(f.name) && o.sum) { o.text = ''; o.note = (o.note ? o.note + ', ' : '') + 'read as structure (the raw XML is too long to be useful)'; }
    if (o.text) { const L = o.text.length; o.lines = (o.text.match(/\n/g) || []).length + 1; const keep = /readme|package\.json|report|summary|findings|fieldnote|\.md$/i.test(o.name) ? 40000 : e === 'csv' || e === 'tsv' ? 2500 : /\.(jsx?|tsx?|py|mjs|vue)$/i.test(o.name) ? 16000 : 7000; if (L > keep && !o.nc) o.text = o.text.slice(0, Math.floor(keep * 0.8)) + NL + '[... ' + (L - keep) + ' characters left out ...]' + NL + o.text.slice(L - Math.floor(keep * 0.2)); }
    t[key].push(o); added++;
  }
  t[key].sort((a, b) => a.name.localeCompare(b.name)); let tot = 0; for (const o of [...t[key]].sort((a, b) => outRank(a) - outRank(b))) { tot += o.text.length; if (tot > (key === 'outs' ? 420000 : 200000)) { o.text = ''; o.note = 'left out to stay within the size limit'; } }
  }
  return { added, skipped };
}
const outRank = o => /readme/i.test(o.name) ? 0 : o.nc ? 0.5 : /\.md$/i.test(o.name) ? 1 : /package\.json$/i.test(o.name) ? 2 : /\.(jsx?|tsx?|py|sql)$/i.test(o.name) ? 3 : o.kind === 'text' ? 4 : 5;
function outDigest(t, budget) {
  const L = ['FILES THE MODEL DELIVERED (' + t.outs.length + '):', ...t.outs.map(o => ' ' + o.name + ' (' + sizeLab(o.size) + (o.lines ? ', ' + o.lines + ' lines' : '') + (o.note ? ', ' + o.note : '') + ')')];
  const sums = t.outs.filter(o => o.sum); if (sums.length) { L.push('', 'STRUCTURE OF EACH FILE (read by the page from the whole file, so trust these over any cut-off raw text):'); let sl = 0; for (const o of [...sums].sort((a, b) => outRank(a) - outRank(b))) { if (sl + o.sum.length > budget * 0.6) { L.push('', '(' + sums.filter(x => !L.includes(x.sum)).length + ' more file summaries left out to stay within the size limit)'); break; } L.push('', '--- ' + o.name + ' ---', o.sum); sl += o.sum.length + o.name.length + 10; } }
  let used = L.join(NL).length;
  for (const o of [...t.outs].sort((a, b) => outRank(a) - outRank(b))) {
    const body = o.text || (o.picNote ? 'PICTURE, described by an AI from the image: ' + o.picNote : ''); if (!body) continue; const room = budget - used; if (room < 600) break;
    const txt = body.length > room ? body.slice(0, room - 200) + NL + '[... cut ...]' : body; L.push('', '===== ' + o.name + ' =====', txt); used += txt.length + o.name.length + 16;
  }
  return L.join(NL);
}

/* ---------- changes: every one goes through here, and every one is logged with who made it ---------- */
const D = (a, b) => typeof diffEl === 'function' ? diffEl(a, b) : h('span', null, h('del', null, a), ' ', h('ins', null, b));
/* a rewording that keeps little of the sentence reads better as plain new text than as a word-by-word diff */
const closeTo = (a, b) => { if (typeof wordDiff !== 'function') return true; const d = wordDiff(a, b); const eq = d.filter(x => x[0] === 'eq').reduce((n, x) => n + x[1].length, 0); return eq >= 0.45 * Math.max(String(a).length, String(b).length); };
const segNo = (t, s) => { const i = live(t).indexOf(s); return i >= 0 ? 'Sentence ' + (i + 1) : 'Sentence'; };
const rowNo = (t, r) => { if (!r.o) { const i = t.rows.filter(x => !x.o).indexOf(r); return 'New row ' + (i + 1); } return 'Row ' + (graded(t).indexOf(r) + 1); };
function logIt(t, e) { t.log.push(Object.assign({ id: uid('g'), at: Date.now(), round: t.round }, e)); }
const byAfterMe = o => o.by === 'me' ? 'me' : 'both';
function segEdit(t, s, text, who, x) { if (text === s.text) return; const was = { text: s.text, by: s.by, gone: s.gone }; const ref = segNo(t, s); s.text = text; s.by = who === 'me' ? (text === s.o ? s.ob : byAfterMe(s)) : who; logIt(t, { who, scope: 'prompt', kind: 'edit', tid: s.id, ref, was, before: was.text, after: text, sug: x && x.id, why: x && x.why }); }
function segGone(t, s, gone, who, x) { const was = { text: s.text, by: s.by, gone: s.gone }; const ref = segNo(t, s); s.gone = gone; logIt(t, { who, scope: 'prompt', kind: gone ? 'remove' : 'restore', tid: s.id, ref: gone ? ref : 'Sentence', was, before: gone ? s.text : '', after: gone ? '' : s.text, sug: x && x.id, why: x && x.why }); }
/* White space around added sentences. A sentence of the round's starting prompt, with the sentences added after it, is one run. The white space of a run is worked out
   afresh after every add and undo, from 3 things that no later change touches: the white space the starting sentence had after it (os), which sentence each added one
   was put after (aft), and whether it was put in as a paragraph of its own (para). So undoing in any order ends at the starting prompt.
   A run with a sentence added by an older copy of the page (no aft) keeps the older rule, which notes the white space in the log */
const runStart = (t, i) => { while (i >= 0 && t.segs[i].o == null) i--; return i; };
const runOf = (t, st) => { const r = []; for (let k = st + 1; k < t.segs.length && t.segs[k].o == null; k++) r.push(t.segs[k]); return r; };
function runPlain(t, st) {
  const run = runOf(t, st), p = st >= 0 ? t.segs[st] : null; if (run.some(a => a.aft === undefined)) return false;
  if (p && !run.length) { p.os = p.sep; p.osr = t.round; }   /* nothing added after it yet: what it has now is what it started with */
  return !p || (p.os != null && p.osr === t.round);
}
function runSpace(t, st) {
  const run = runOf(t, st), p = st >= 0 ? t.segs[st] : null, E = p ? [p, ...run] : run; if (!E.length) return;
  if (!run.length) { p.sep = p.os; return; }
  const end = st + run.length + 1 >= t.segs.length, outer = p ? p.os : ' ', par = new Map(); if (p) par.set(p.id, 0);
  run.forEach((a, k) => par.set(a.id, a.para ? a.id : a.aft === '' || (p && a.aft === p.id) ? 0 : par.has(a.aft) ? par.get(a.aft) : k ? par.get(run[k - 1].id) : 0));   /* 0: the paragraph of the starting sentence, which goes on after the run */
  for (let k = 0; k < E.length - 1; k++) E[k].sep = par.get(E[k].id) === par.get(E[k + 1].id) ? ' ' : '\n\n';
  E[E.length - 1].sep = end ? '' : /\n/.test(outer) ? outer : par.get(E[E.length - 1].id) === 0 ? outer || ' ' : '\n\n';
}
function segAdd(t, i, text, who, para, x) {
  const ns = mkSeg(text, '', who, false); const e = { who, scope: 'prompt', kind: 'add', tid: ns.id, was: null, before: '', after: text, sug: x && x.id, why: x && x.why };
  const st = runStart(t, i), plain = runPlain(t, st);
  if (i >= 0) { const p = t.segs[i]; e.prevId = p.id; e.prevSep = p.sep; e.own = !!para && p.sep !== '' && !/\n/.test(p.sep); ns.sep = e.own ? '\n\n' : p.sep; p.sep = para ? '\n\n' : ' ';   /* own: put inside a paragraph as a paragraph, so it gets a break after it too */ t.segs.splice(i + 1, 0, ns); } else { ns.sep = para ? '\n\n' : ' '; t.segs.unshift(ns); }
  if (plain) { ns.aft = i >= 0 ? t.segs[i].id : ''; if (para) ns.para = 1; runSpace(t, st); }
  e.ref = segNo(t, ns) + ' (new)'; logIt(t, e); return ns;
}
function rowEdit(t, r, patch, who, x) {
  const was = { text: r.text, pts: r.pts, type: r.type, by: r.by, gone: r.gone }; const next = Object.assign({}, was, patch); if (next.text === was.text && String(next.pts) === String(was.pts) && next.type === was.type) return;
  Object.assign(r, patch); if (String(next.pts) !== String(was.pts) || next.type !== was.type) r.pby = who; if (patch.text != null && patch.text !== was.text) r.by = who === 'me' ? byAfterMe(r) : who;
  const d = o => o.text + '  [' + (o.pts === '' ? '?' : o.pts) + ' pts, ' + (o.type || 'no type') + ']'; logIt(t, { who, scope: 'rubric', kind: 'edit', tid: r.id, ref: rowNo(t, r), was, before: d(was), after: d(next), sug: x && x.id, why: x && x.why });
}
function rowGone(t, r, gone, who, x) { const was = { text: r.text, pts: r.pts, type: r.type, by: r.by, gone: r.gone }; r.gone = gone; logIt(t, { who, scope: 'rubric', kind: gone ? 'remove' : 'restore', tid: r.id, ref: rowNo(t, r), was, before: gone ? r.text : '', after: gone ? '' : r.text, sug: x && x.id, why: x && x.why }); }
function rowAdd(t, o, who, x) { const r = mkRow(o, who, false); if (x && x.expect) { r.exp = x.expect; r.expBy = 'claude'; } t.rows.push(r); logIt(t, { who, scope: 'rubric', kind: 'add', tid: r.id, ref: rowNo(t, r), was: null, before: '', after: r.text + '  [' + r.pts + ' pts, ' + (r.type || 'no type') + ']', sug: x && x.id, why: x && x.why }); return r; }
const canUndo = (t, e) => !e.undone && e.round === t.round && !t.log.slice(t.log.indexOf(e) + 1).some(x => x.tid === e.tid && !x.undone);
function undo(t, e) {
  const arr = e.scope === 'prompt' ? t.segs : t.rows; const i = arr.findIndex(o => o.id === e.tid); if (i < 0) return;
  if (e.kind === 'add' && e.scope === 'prompt' && arr[i].aft !== undefined && runPlain(t, runStart(t, i))) {
    const ns = arr[i], st = runStart(t, i); let first = true;   /* what was put after it now follows what it was put after, and its first follower keeps the paragraph it began */
    for (const q of arr) if (q.aft === ns.id) { q.aft = ns.aft; if (first && ns.para) q.para = 1; first = false; }
    arr.splice(i, 1); runSpace(t, st);
  } else if (e.kind === 'add') { const ns = arr[i]; arr.splice(i, 1); if (e.prevId && i > 0) arr[i - 1].sep = e.own ? e.prevSep : ns.sep; }   /* the sentence now before the gap gets the white space back, whichever one that is by now */ else Object.assign(arr[i], e.was);
  e.undone = Date.now(); if (e.sug) { const x = t.sugs.find(s => s.id === e.sug); if (x) x.status = 'open'; } touch(t); render(); toast('Undone. The change stays in the log, marked as undone.');
}
function acceptSug(t, x, text) {
  const val = text != null ? text : x.text, who = text != null && text !== x.text ? 'both' : 'claude';
  if (x.scope === 'prompt') {
    const i = t.segs.findIndex(s => s.id === x.target);
    if (x.kind === 'insert') segAdd(t, i, val, who, x.para, x); else if (i < 0 || t.segs[i].gone) { toast('That sentence is no longer in the prompt.'); x.status = 'dismissed'; touch(t); render(); return; } else if (x.kind === 'remove') segGone(t, t.segs[i], true, 'claude', x); else segEdit(t, t.segs[i], val, who, x);
  } else {
    const r = t.rows.find(q => q.id === x.target);
    if (x.kind === 'add') rowAdd(t, { text: val, pts: x.pts === '' ? 1 : x.pts, type: x.type || 'Explicit', tags: x.tags }, who, x); else if (!r || r.gone) { toast('That row is no longer in the rubric.'); x.status = 'dismissed'; touch(t); render(); return; }
    else if (x.kind === 'drop') rowGone(t, r, true, 'claude', x); else if (x.kind === 'points') rowEdit(t, r, { pts: x.pts }, 'claude', x); else rowEdit(t, r, { text: val, pts: x.pts === '' ? r.pts : x.pts, type: x.type || r.type }, who, x);
  }
  x.status = 'accepted'; x.doneAt = Date.now(); touch(t); render();
}
function editThenAccept(t, x) {
  const ta = h('textarea', { class: 'short', 'aria-label': 'Your wording' }, x.text); let close;
  close = modal(h('div', null, h('h3', null, AIN('Edit the AI’s wording, then accept')), h('p', { class: 'hint' }, 'What you save here goes into your ' + (x.scope === 'prompt' ? 'prompt' : 'rubric') + ' and is logged as "AI, edited by you".'), ta,
    h('div', { class: 'mrow' }, h('button', { class: 'btn ghost', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn', onclick: () => { const v = ta.value.trim(); if (!v) return; close(); acceptSug(t, x, v); } }, 'Accept my version'))), { wide: true });
}

/* ---------- Claude. It only ever writes suggestions, notes and reads. It never writes into the prompt or the rubric. ---------- */
const STRAT = 'The user builds benchmark tasks that find where an AI model is weak. A model is given the task prompt and input files, produces output files, and a grader scores them with the rubric. The user wants the next round to score lower, but only through fair checks. Fair means each rubric row is supported by the prompt (Explicit), by what a capable specialist would do given the inputs (Implicit), or by expert judgement about quality (Taste). A row the quality reviewer calls unsupported will be struck from the task, which raises the score, so each such row must either be anchored by the prompt or dropped. Rows the model already passes show where it is strong: deepen the task there or lower the weight of mechanical rows. Rows it failed fairly show a real weakness: keep them and probe next to them. Never suggest tricks, hidden requirements, contradictory or impossible instructions, missing inputs, or vague wording meant to cause failure. Harder must mean more demanding real work.';
const HOUSE = 'House rules for rubric rows: one check per row; a plain statement that is true of a successful output; no scoring words; no judgement words (correct, proper, appropriate, reasonable, adequate); it says where to look; it checks the outcome, never a method; real numbers and names where a grader needs them; points 1 to 4, negative rows -1 to -3 and describe one specific failure. Plain ASCII.';
const TRI = { weak: 'model weakness, fair miss', contested: 'contested by the quality review', easy: 'easy pass, low signal' };
/* what Claude is doing and what went wrong, kept for each task. The names below always mean the open task; a request that runs on its own takes its task's set with of(t) */
const SETS = new Map(), of = t => { const k = t ? t.id : ''; if (!SETS.has(k)) SETS.set(k, { BUSY: {}, ERR: {}, MAN: {}, CTL: {} }); return SETS.get(k); };
const [BUSY, ERR, MAN, CTL] = ['BUSY', 'ERR', 'MAN', 'CTL'].map(q => new Proxy({}, { get: (_, k) => of(cur())[q][k], set: (_, k, v) => { of(cur())[q][k] = v; return true; }, deleteProperty: (_, k) => delete of(cur())[q][k] }));
const aiErr = e => e && e.code === 'cancelled' ? '' : (typeof errCopy === 'function' ? errCopy(e) : AIN('The AI could not answer just now. Try again.'));
function ctx(t, N) {
  const L = ['TASK PROMPT, written by the user. One numbered sentence per line. [NEW] or [CHANGED] marks a line that differs from the version that was graded.'];
  N.segs.forEach((s, i) => L.push('S' + (i + 1) + (segState(s) === 'added' ? ' [NEW]' : segState(s) === 'edited' ? ' [CHANGED]' : '') + ': ' + s.text));
  L.push('', 'RUBRIC, ' + N.rows.length + ' rows. Format: R<number> [points, type] row text => result in the last graded round');
  N.rows.forEach((r, i) => L.push('R' + (i + 1) + ' [' + (r.pts === '' ? '?' : r.pts) + ', ' + (r.type || 'no type') + '] ' + clip(r.text, 260) + ' => ' + (r.res ? HITLAB[r.res.hit] + ' (' + r.res.got + ' of ' + r.o.pts + ')' + (+r.o.pts < 0 ? (+r.res.got < 0 ? ', a negative row: the failure was found and points were taken off' : ', a negative row: the failure was not found') : '') : r.o ? 'no result' : 'new row, not graded yet') + (r.tri ? ' {' + TRI[r.tri] + '}' : '')));
  const ls = lastScore(t); L.push('', 'LAST GRADED ROUND: normalized score ' + (t.score !== '' ? t.score : f2(ls.s)) + ' (' + ls.got + ' of ' + ls.pos + ' points). Target for the next round: under ' + t.target + '.');
  if (t.quality.length) { L.push('', 'QUALITY REVIEW NOTES from the benchmark platform:'); t.quality.forEach((q, i) => { const rn = q.rows.map(id => N.rows.findIndex(r => r.id === id) + 1).filter(Boolean); L.push('Q' + (i + 1) + ' [' + q.target + ', ' + q.sev + '] ' + q.issue + (q.edit ? ' | Reviewer suggests: ' + q.edit : '') + (rn.length ? ' | rows: ' + rn.map(n => 'R' + n).join(', ') : '') + (q.stance ? ' | THE USER ' + (q.stance === 'fix' ? 'AGREES and wants this fixed' : 'DISAGREES and wants to keep this, so anchor it in the prompt') : '')); }); }
  if ((t.ins || []).length) { L.push('', 'INPUT FILES THE MODEL IS GIVEN WITH THE PROMPT (' + t.ins.length + '):'); t.ins.forEach(o => L.push(' ' + o.name + ' (' + sizeLab(o.size) + (o.lines ? ', ' + o.lines + ' lines' : '') + (o.note ? ', ' + o.note : '') + ')' + (o.picNote ? ' | it shows: ' + o.picNote : ''))); let room = 22000; for (const o of [...t.ins].sort((x, y) => outRank(x) - outRank(y))) { if (!o.text || room < 400) continue; const s = o.text.slice(0, Math.min(o.nc ? 6500 : 1500, room)); L.push('--- start of ' + o.name + ' ---', s); room -= s.length; } }
  if ((t.refs || []).length) L.push('', 'REFERENCE MEDIA THE GRADER IS GIVEN ALONGSIDE THE RUBRIC (' + t.refs.length + '). A rubric row may point the grader at one of these by file name:', ...refLines(t));
  { const x = projPics(t); if (x) L.push('', x); }
  if (t.assess && (t.assess.pointers || []).length) { L.push('', 'WHAT THE MODEL OUTPUT FILES SHOWED (an earlier read):'); t.assess.pointers.forEach(p => L.push(' - [' + p.kind + '] ' + p.text + (p.next ? ' Next: ' + p.next : ''))); }
  if ((t.outNotes || '').trim()) L.push('', 'THE USER’S OWN NOTES ON THE OUTPUTS:', t.outNotes.trim());
  if ((t.focus || '').trim()) L.push('', 'WHAT THE USER WANTS FROM THIS ROUND, in their words (follow it):', t.focus.trim());
  for (const f of EXT.ctx) { try { const x = f(t, N, projOf(t)); if (x && x.length) L.push('', ...x); } catch (e) { } }   /* extensions (iterate-holes.js) add their blocks here */
  return L.join(NL);
}
/* Claude's list, also when it comes wrapped in an object, and a row or sentence number, also when it is written R1 or S3 */
const listOf = ans => (Array.isArray(ans) ? ans : ans && typeof ans === 'object' ? Object.values(ans).find(Array.isArray) || [] : []).filter(a => a && typeof a === 'object');
const noOf = v => parseInt(String(v == null ? '' : v).replace(/^[^\d-]+/, ''), 10) || 0;
function loose(s) { s = String(s); const a = Math.min(...['[', '{'].map(c => { const i = s.indexOf(c); return i < 0 ? 1e9 : i; })), b = Math.max(s.lastIndexOf(']'), s.lastIndexOf('}')); return JSON.parse(s.slice(a, b + 1)); }
async function run(kind, build, apply, opts) {
  const t = cur(), { BUSY, ERR, MAN } = of(t); if (!t || BUSY[kind]) return; const N = { segs: live(t), rows: act(t) }; const text = build(t, N), rd = t.round;
  if (!CAP.sample) { if (CAP.sampleKnown) { const pj = projOf(t), W = window.__later; MAN[kind] = { get text() { return (x => window.__custom ? window.__custom.wrap(x, pj) : x)(W && pj && W.on(pj) && !text.includes(W.MARK) ? text + NL + NL + W.text(pj) : text); } /* a request copied by hand says it too: the input files come later (files-later.js), and it starts with the Customize Claude boxes as they are when it is copied (custom.js) */, use: ans => { apply(t, ans, N); touch(t); } }; render(); } else toast(AIN('Still connecting to the AI. Try again in a few seconds.')); return; }
  BUSY[kind] = true; ERR[kind] = ''; render();
  try { const ans = await CAP.sample.json(text, Object.assign({ cache: false, pid: owner(t) }, opts)); if (t.round !== rd) throw { code: 'cancelled' }; const n = apply(t, ans, N);   // the round was closed meanwhile: its answer does not belong to the next one
 touch(t); if (typeof n === 'string') toast(n); } catch (e) { ERR[kind] = aiErr(e); }
  BUSY[kind] = false; render();
}
function claudeBar(kind, label, fn, hint) {
  const m = MAN[kind]; let box = null;
  if (m) { const ta = h('textarea', { class: 'short', placeholder: 'Paste the answer here' }); box = h('div', { class: 'manual' }, AIN('AI is not built into this copy. Copy the request into your AI chat, then paste its answer here.'), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: async () => { try { await navigator.clipboard.writeText(m.text); toast('Request copied.'); } catch (e) { toast('Copying is blocked in this view.'); } } }, 'Copy the request'), h('button', { class: 'btn sm ghost', onclick: () => { try { m.use(loose(ta.value)); delete MAN[kind]; render(); } catch (e) { toast('That answer could not be read. Ask for JSON only.'); } } }, 'Use the answer'), h('button', { class: 'link', onclick: () => { delete MAN[kind]; render(); } }, 'Close')), ta); }
  return h('div', null, ERR[kind] ? h('div', { class: 'errbox' }, ERR[kind]) : null, box,
    h('div', { class: 'row' }, BUSY[kind] ? [h('span', { class: 'working' }, h('span', { class: 'spin' }), typeof BUSY[kind] === 'string' ? BUSY[kind] : AIN('The AI is reading')), CTL[kind] ? h('button', { class: 'link', onclick: () => CTL[kind].abort() }, 'Stop') : null] : h('button', { class: 'btn clb', onclick: fn }, SPARK + ' ' + label), hint ? h('span', { class: 'hint in' }, hint) : null));
}
const mkSug = (scope, o) => Object.assign({ id: uid('x'), scope, status: 'open', at: Date.now(), text: '', why: '', basis: '', pts: '', type: '', tags: '', effect: '' }, o);
const askPrompt = () => run('prompt', (t, N) => ['You are helping a benchmark author revise a task prompt between grading rounds.', STRAT, '', ctx(t, N), '',
  'Suggest up to 12 changes to the PROMPT, most useful first. Each suggestion touches exactly one sentence: reword it, remove it, or add one new sentence after it. Useful changes: (1) state outright a deliverable or requirement that a contested rubric row depends on, so the row becomes fair; (2) fix what a quality note calls ambiguous or unsupported; (3) raise the real difficulty where the model passed easily, by asking for deeper analysis, tighter consistency between deliverables, or verification the inputs force. Keep the user’s voice and wording. Change as few words as you can. Do not reword a sentence for style unless a quality note asks for it. Do not repeat a change already marked [NEW] or [CHANGED].',
  'Reply with only a JSON array. Each item: {"op":"rewrite|insert|remove","s":<sentence number; for insert, the sentence it goes after, 0 for the very start>,"text":"<the full new sentence; empty for remove>","para":<true when an inserted sentence starts its own paragraph>,"why":"<max 30 words, plain>","basis":"<the notes or rows behind it, like Q8, R35>","effect":"fairer|harder|clearer"}'].join(NL),
  (t, ans, N) => { let k = 0; for (const a of listOf(ans).slice(0, 16)) { const op = /insert|add/i.test(a.op) ? 'insert' : /remove|delete/i.test(a.op) ? 'remove' : 'rewrite'; const s = N.segs[noOf(a.s) - 1]; const text = String(a.text || '').trim(); if ((op !== 'insert' && !s) || (op !== 'remove' && !text) || (op === 'rewrite' && text === s.text)) continue; if (t.sugs.some(x => x.status === 'open' && x.scope === 'prompt' && x.kind === op && x.target === (s ? s.id : '') && x.text === text)) continue; t.sugs.push(mkSug('prompt', { kind: op, target: s ? s.id : '', text, para: !!a.para, why: String(a.why || ''), basis: String(a.basis || ''), effect: String(a.effect || '') })); k++; } return k ? k + ' suggestion' + (k > 1 ? 's' : '') + AIN(' from the AI. Nothing changes until you accept one.') : AIN('The AI had no new suggestions.'); }, { modelTier: 'complex' });
const rubricApply = (t, ans, N) => { let k = 0; for (const a of listOf(ans).slice(0, 22)) { const op = /add|new/i.test(a.op) ? 'add' : /drop|remove|delete/i.test(a.op) ? 'drop' : /point|weight/i.test(a.op) ? 'points' : 'rewrite'; const r = N.rows[noOf(a.r) - 1]; const text = String(a.text || '').trim(); const pts = num(a.points); if ((op !== 'add' && !r) || ((op === 'add' || op === 'rewrite') && !text) || (op === 'points' && (pts === '' || pts === +r.pts))) continue; if (t.sugs.some(x => x.status === 'open' && x.scope === 'rubric' && x.kind === op && x.target === (r ? r.id : '') && x.text === text)) continue; t.sugs.push(mkSug('rubric', { kind: op, target: r ? r.id : '', text, pts, type: normType(a.type), tags: String(a.tags || ''), why: String(a.why || ''), basis: String(a.basis || ''), expect: /fail/i.test(a.expect) ? 'no' : /pass/i.test(a.expect) ? 'yes' : '' })); k++; } return k ? k + ' suggestion' + (k > 1 ? 's' : '') + AIN(' from the AI. Nothing changes until you accept one.') : AIN('The AI had no new suggestions.'); };
const askRubric = () => run('rubric', (t, N) => ['You are helping a benchmark author revise a grading rubric between grading rounds.', STRAT, '', HOUSE, '', ctx(t, N), '',
  'Suggest up to 16 changes to the RUBRIC, most useful first. Kinds: rewrite a row (tighten wording a grader read leniently, split a double check, fix its type); drop a row (contested with no support in the prompt, or a mechanical pass that tells nothing); change points; add a new row. New rows should probe real weaknesses: next to rows the model failed fairly, where output evidence showed shallow work, or on sentences marked [NEW] or [CHANGED]. A new Explicit row needs a prompt sentence behind it, so name that sentence in basis. For each new row give your honest guess whether this model would pass it. Where reference media would let a grader check a row that words alone leave open, say so in why and name the file, or say which picture or clip the author should add.',
  'Reply with only a JSON array. Each item: {"op":"rewrite|drop|points|add","r":<row number, 0 for add>,"text":"<full row text for rewrite and add>","points":<number>,"type":"Explicit|Implicit|Taste","tags":"<short tags for add>","why":"<max 30 words>","basis":"<like Q14, S12, R58>","expect":"pass|fail|unsure"}'].join(NL),
  rubricApply, { modelTier: 'complex' });
const askTriage = () => run('triage', (t, N) => ['You are helping a benchmark author read a grading report.', STRAT, '', ctx(t, N), '',
  'Sort the rubric rows. For every row that lost points: "weak" when the miss is fair (the prompt, the inputs or normal specialist practice support the row) or "contested" when a quality note says, or the prompt shows, that the row asks for something the task never requested. For rows that earned full points, mark only the ones that are mechanical gimmes as "easy". Also link each quality note to the rows it is about.',
  'Reply with only JSON: {"rows":[{"r":<row number>,"class":"weak|contested|easy","why":"<max 20 words>"}],"notes":[{"q":<note number>,"rows":[<row numbers>]}]}'].join(NL),
  (t, ans, N) => { let k = 0; for (const a of listOf(ans && ans.rows)) { const r = N.rows[noOf(a.r) - 1]; const c = /weak/i.test(a.class) ? 'weak' : /contest/i.test(a.class) ? 'contested' : /easy/i.test(a.class) ? 'easy' : ''; if (!r || !c || r.triBy === 'me') continue; r.tri = c; r.triBy = 'claude'; r.triWhy = String(a.why || ''); k++; } for (const a of listOf(ans && ans.notes)) { const q = t.quality[noOf(a.q) - 1]; if (!q || q.rowsBy === 'me') continue; const ids = (Array.isArray(a.rows) ? a.rows : []).map(n => N.rows[noOf(n) - 1]).filter(Boolean).map(r => r.id); if (ids.length) { q.rows = ids; q.rowsBy = 'claude'; } } return AIN('The AI sorted ') + k + ' rows. Its labels are dashed lime. Change any you disagree with.'; });
async function tiles(file) {
  const bmp = await createImageBitmap(file), W = bmp.width, H = bmp.height, s = W < 1100 ? 1.6 : 1, step = Math.round(W * 1.2); if (H <= step * 1.25 && s === 1) return [file]; const out = [];
  for (let y = 0; y < H; y += step - 70) { const hh = Math.min(step, H - y); const c = document.createElement('canvas'); c.width = Math.round(W * s); c.height = Math.round(hh * s); c.getContext('2d').drawImage(bmp, 0, y, W, hh, 0, 0, c.width, c.height); out.push(await new Promise(r => c.toBlob(r, 'image/png'))); if (y + hh >= H) break; }
  return out;
}
async function readShots(kind, files) {
  const t = cur(), key = 'shot' + kind, { BUSY, ERR } = of(t); if (!CAP.sample || !CAP.images) { toast(CAP.sample ? AIN('This view cannot send pictures to the AI. Paste the text instead.') : AIN('The AI is not reachable here. Paste the text instead.')); return; }
  BUSY[key] = AIN('The AI is reading the screenshot'); ERR[key] = ''; render(); const rd = t.round;
  try {
    const all = []; for (const f of files) all.push(...await tiles(f)); const per = Math.max(1, Math.min(CAP.images.maxCount || 4, 4)); const got = [];
    const ask = kind === 'R' ? 'These pictures are consecutive slices, top to bottom, of a screenshot of a grading results table. Its columns: row number (#N), available points, actual score impact, criterion hit (Yes, No or Partially), criterion text. Reply with only a JSON array, one object for each table row you can read clearly: {"n":<row number>,"avail":<number>,"got":<number>,"hit":"yes|no|partial","text":"<first 8 words of the criterion>"}. Skip any row you cannot read. Never guess a number.'
      : 'These pictures are consecutive slices, top to bottom, of a screenshot of a task quality report. It lists notes. Each has a label such as "Grader - Major", a paragraph, and a line starting "Suggested edit:". Reply with only a JSON array, one object per note you can read in full: {"target":"Task|Grader|Environment|Style","severity":"Major|Minor","issue":"<the paragraph, word for word>","edit":"<the suggested edit, word for word>"}. Skip a note that is cut off.';
    for (let i = 0; i < all.length; i += per) { BUSY[key] = AIN('The AI is reading the screenshot, part ') + (i / per + 1) + ' of ' + Math.ceil(all.length / per); render(); const a = await CAP.sample.json(ask, { images: all.slice(i, i + per), cache: false, pid: owner(t) }); if (t.round !== rd) throw { code: 'cancelled' };   /* the round was closed meanwhile, as in run() */ got.push(...listOf(a)); }
    if (kind === 'R') { const r = applyResults(t, got.filter(x => x && x.n)); toast(r.set + ' results read from the screenshot.' + (r.duplicates ? ' ' + r.duplicates + ' duplicate results skipped; those rows were not changed.' : '') + ' Check them against the report before you rely on them.'); }
    else { const have = new Set(t.quality.map(q => q.issue.slice(0, 60))); let k = 0; for (const x of got) { const issue = String((x && x.issue) || '').trim(); if (!issue || have.has(issue.slice(0, 60))) continue; have.add(issue.slice(0, 60)); t.quality.push(mkQ({ target: x.target, sev: /major/i.test(x.severity) ? 'Major' : 'Minor', issue, edit: x.edit })); k++; } toast(k + ' notes read from the screenshot. Check the wording against the report.'); }
    touch(t);
  } catch (e) { ERR[key] = t.round !== rd ? '' : aiErr(e) || 'Stopped.'; }
  BUSY[key] = false; render();
}
const WHAT = { outs: 'output files a model produced for a task', ins: 'input files a model is given for a task', refs: 'reference pictures and video frames that a grader is given, to help grade a model\u2019s output for a task' };
async function describePics(t, key, ctl, say) {
  const list = t[key] || [], todo = bucketOf(t, key).filter(p => { const o = list.find(x => x.name === p.name); return o && !o.picNote; }).slice(0, 32); if (!todo.length || !CAP.images) return 0;
  const per = Math.max(1, Math.min(CAP.images.maxCount || 4, 5)), got = {};
  for (let i = 0; i < todo.length; i += per) {
    const g = todo.slice(i, i + per); say(AIN('The AI is looking at pictures ') + (i + 1) + ' to ' + (i + g.length) + ' of ' + todo.length);
    const a = await CAP.sample.json('These ' + g.length + ' pictures are ' + WHAT[key] + '. In order they are: ' + g.map(p => '"' + p.name + '"' + (p.at != null ? ' (a still frame at ' + mmss(p.at) + ' of this video)' : '')).join(', ') + '. For each, describe exactly what it shows: titles, axis labels and units, legends, colour scales, layout, what is drawn or plotted, anything missing or wrong. Reply with only a JSON array, one object per picture in order: {"shows":"<max 70 words>"}', { images: g.map(p => p.blob), signal: ctl && ctl.signal, cache: false, pid: owner(t) });
    (Array.isArray(a) ? a : []).forEach((x, k) => { if (g[k] && x && x.shows) (got[g[k].name] = got[g[k].name] || []).push((g[k].at != null ? 'At ' + mmss(g[k].at) + ': ' : '') + String(x.shows)); });
  }
  let n = 0; for (const [name, parts] of Object.entries(got)) { const o = list.find(x => x.name === name); if (o) { o.picNote = parts.join(' '); n++; } } return n;
}
async function askPics(key) {
  const t = cur(), k = 'pics' + key, { BUSY, ERR, CTL } = of(t); if (!t || BUSY[k]) return; if (!CAP.sample || !CAP.images) { toast(CAP.sample ? AIN('This view cannot send pictures to the AI.') : CAP.sampleKnown ? 'AI is not built into this copy.' : AIN('Still connecting to the AI. Try again in a few seconds.')); return; }
  const ctl = CTL[k] = new AbortController(); BUSY[k] = AIN('The AI is opening the pictures'); ERR[k] = ''; render();
  try { const n = await describePics(t, key, ctl, m => { BUSY[k] = m; render(); }); touch(t); toast(n ? AIN('The AI described ') + n + ' file' + (n === 1 ? '' : 's') + '.' : 'Nothing new to describe. Pictures are not kept between visits, so add them again if they are missing.'); } catch (e) { ERR[k] = aiErr(e) || 'Stopped.'; }
  BUSY[k] = false; CTL[k] = null; render();
}
/* the grader pictures of the project, one list for the whole project (grader-pics.js) */
const projOf = t => S.projects[owner(t)] || S.projects[S.cur];   // the project of a task, which need not be the open one any more
const projPics = t => window.__pics ? window.__pics.text(projOf(t)) : '';
const refLines = t => (t.refs || []).map(o => ' ' + o.name + (o.cap ? ' | the author says: ' + o.cap : '') + (o.picNote ? ' | it shows: ' + o.picNote : ''));
async function assess() {
  const t = cur(), { BUSY, ERR, CTL } = of(t); if (!t || BUSY.assess) return; if (!CAP.sample) { toast(CAP.sampleKnown ? 'AI is not built into this copy, so the outputs cannot be assessed here.' : AIN('Still connecting to the AI. Try again in a few seconds.')); return; }
  const ctl = CTL.assess = new AbortController(), round = t.round; BUSY.assess = AIN('The AI is opening the files'); ERR.assess = ''; render(); const rows = act(t);
  try {
    await describePics(t, 'outs', ctl, m => { BUSY.assess = m; render(); });
    const dig = outDigest(t, 90000), per = 22; let done = 0;
    for (let i = 0; i < rows.length; i += per) {
      const batch = rows.slice(i, i + per); BUSY.assess = AIN('The AI is checking rows ') + (i + 1) + ' to ' + (i + batch.length) + ' of ' + rows.length; render();
      const a = await CAP.sample.json(['You are a strict, careful grader. A model was given the task below and produced the files shown. Check each rubric row against the files only. Do not give the benefit of the doubt: "met" needs evidence you can point to. A video is described from 4 still frames only, so motion, timing and anything between frames cannot be judged. 3D and other binary files are listed by name and size only. If a row depends on something you cannot see, answer "cannot_tell".', '', 'TASK PROMPT:', '"""', cutPrompt(joinPrompt(t)), '"""', '', dig, ...((t.refs || []).length ? ['', 'REFERENCE MEDIA THE GRADER WAS GIVEN:', ...refLines(t)] : []), ...(projPics(t) ? ['', projPics(t)] : []), '', 'RUBRIC ROWS TO CHECK:', ...batch.map((r, k) => 'R' + (i + k + 1) + ' [' + r.pts + ' pts] ' + r.text), '', 'Reply with only a JSON array, one object per row: {"r":<row number>,"verdict":"met|partial|not_met|cannot_tell","evidence":"<the file and what in it shows this, max 30 words>"}'].join(NL), { signal: ctl.signal, cache: false, pid: owner(t) }); if (t.round !== round) throw new Error('round closed');
      for (const x of listOf(a)) { const r = rows[noOf(x.r) - 1]; if (!r) continue; const vd = String(x.verdict == null ? '' : x.verdict), v = /cannot|can't|tell|unknown|unsure|unclear|uncertain|undetermin|indetermin|inconclusiv|unverif|unable|n\/a|not[ _-](sure|clear|visible|verifiable|applicable|enough|able|known)/i.test(vd) ? '' : /part/i.test(vd) ? 'partial' : /not|fail|unmet|miss|false|(^|[^a-z])no([^a-z]|$)|unsatisf|dissatisf|unfulfil|absent|violat|incorrect|incomplete|lack/i.test(vd) ? 'no' : /^\W*(fully )?(met|yes|pass(ed|es)?|true|satisfied)\W*$/i.test(vd) ? 'yes' : '';   /* Yes only for a plain met, yes, pass, true or satisfied. unsatisfied, incomplete and the like are No, anything else is Cannot tell */ r.cg = { v, ev: String(x.evidence || '') }; done++; }
      t.assess = Object.assign(t.assess || {}, { at: Date.now(), n: done }); touch(t);
    }
    BUSY.assess = AIN('The AI is writing its pointers'); render();
    const N = { segs: live(t), rows };
    const p = await CAP.sample.json(['You are helping a benchmark author learn from one model run.', STRAT, '', ctx(t, N), '', 'HOW THE GRADER AND A SECOND STRICT READ COMPARE, row by row (grader / second read: evidence):', ...rows.filter(r => r.cg).map((r, i) => 'R' + (rows.indexOf(r) + 1) + ' ' + (r.res ? HITLAB[r.res.hit] : 'no result') + ' / ' + (r.cg.v ? HITLAB[r.cg.v] : 'cannot tell') + ': ' + r.cg.ev), '', dig.slice(0, 40000), '',
      'Write up to 10 pointers, most useful first. Kinds: "weakness" = something the output files show this model does poorly, with evidence; "strength" = something it does well, so rows there carry little signal; "grader" = a row where the grader gave credit that the files do not clearly support, or the reverse, so the row wording needs tightening. For each, say what to put into the next prompt, rubric or input files.',
      'Reply with only JSON: {"pointers":[{"kind":"weakness|strength|grader","text":"<max 30 words>","evidence":"<file and detail, max 25 words>","next":"<what to do next round, max 30 words>"}],"rows":[{"text":"<a new rubric row that would catch a weakness seen here>","points":<1-4>,"type":"Explicit|Implicit|Taste","why":"<max 25 words>","expect":"pass|fail|unsure"}]}'].join(NL), { signal: ctl.signal, cache: false, pid: owner(t), modelTier: 'complex' }); if (t.round !== round) throw new Error('round closed');
    t.assess.pointers = ((p && p.pointers) || []).filter(x => x && x.text).slice(0, 12).map(x => ({ id: uid('p'), kind: /strength/i.test(x.kind) ? 'strength' : /grader/i.test(x.kind) ? 'grader' : 'weakness', text: String(x.text), ev: String(x.evidence || ''), next: String(x.next || '') }));
    for (const a of ((p && p.rows) || []).slice(0, 8)) { const text = String(a.text || '').trim(); if (text && !t.sugs.some(x => x.text === text)) t.sugs.push(mkSug('rubric', { kind: 'add', target: '', text, pts: num(a.points) || 2, type: normType(a.type) || 'Implicit', why: String(a.why || ''), basis: 'Output files', expect: /fail/i.test(a.expect) ? 'no' : /pass/i.test(a.expect) ? 'yes' : '' })); }
    touch(t);
  } catch (e) { if (t.round === round) ERR.assess = aiErr(e) || 'Stopped. What the AI read so far is kept.'; }   /* a round closed meanwhile starts clean, as with the plan */
  BUSY.assess = false; CTL.assess = null; render();
}
async function askBrief() {
  const t = cur(), { BUSY, ERR, CTL } = of(t); if (!t || BUSY.brief) return; if (!CAP.sample) { toast(CAP.sampleKnown ? 'AI is not built into this copy.' : AIN('Still connecting to the AI. Try again in a few seconds.')); return; }
  const ctl = CTL.brief = new AbortController(), round = t.round; BUSY.brief = AIN('The AI is writing the plan'); ERR.brief = ''; const old = t.brief && t.brief.text ? t.brief : null; t.brief = { at: Date.now(), text: '' }; render(); const N = { segs: live(t), rows: act(t) }, p = proj(t);
  const ch = t.log.filter(e => e.round === t.round && !e.undone).map(e => ' - ' + e.ref + ' ' + e.kind + (e.who === 'me' ? ' (by the user)' : ' (AI suggestion, accepted)') + ': ' + clip(e.after || e.before, 160));
  try {
    const res = await CAP.sample(['You are helping a benchmark author plan the next grading round.', STRAT, '', ctx(t, N), '', 'CHANGES MADE SO FAR THIS ROUND:', ...(ch.length ? ch : [' (none yet)']), '', 'Projected score if nothing else changes: ' + projText(p) + '. Points the model is expected to earn: ' + p.pass + ' of ' + p.pos + '.', '',
      'Write a short, plain plan with these headings, each followed by 2 to 5 short lines: WHERE THE SCORE STANDS (be honest about how far the target is and why), PROMPT (what still needs to change, naming sentences), RUBRIC (which rows to keep, tighten, drop or add, naming rows), INPUT FILES (what to add or change in the input bundle so that hard checks are fair, such as supplying data a check depends on), OUTPUT FILES (which deliverables to request by name so they can be checked), RISKS (anything that could get the task flagged as unfair). Plain text, no markdown symbols. Under 320 words.'].join(NL), { signal: ctl.signal, cache: false, pid: owner(t), modelTier: 'complex', onText: ({ text }) => { if (!t.brief || t.round !== round) return; t.brief.text = text; const el = cur() === t && $('#itBrief'); if (el) el.textContent = text; } });
    if (t.round === round) { t.brief = { at: Date.now(), text: (res && res.text) || (t.brief ? t.brief.text : '') }; touch(t); }
  } catch (e) { if (t.round === round) { ERR.brief = aiErr(e); if (old) t.brief = old; else if (t.brief && !t.brief.text) t.brief = null; } }   /* a plan that failed or was stopped never costs the one before it. A round closed meanwhile took its plan along, and the new round starts without one */
  BUSY.brief = false; CTL.brief = null; render();
}

/* ---------- small shared pieces ---------- */
const tile = (n, lab, cls) => h('div', { class: 'ttile' + (cls ? ' ' + cls : '') }, h('b', null, n), h('span', null, lab));
const whoChip = by => by === 'claude' ? h('span', { class: 'who cl' }, SPARK + ' AI, accepted by you') : by === 'both' ? h('span', { class: 'who bo' }, SPARK + ' AI, edited by you') : h('span', { class: 'who me' }, 'You');
const legend = () => h('div', { class: 'wholeg' }, h('span', null, h('span', { class: 'who me' }, 'You'), ' aqua, solid edge: your words'), h('span', null, h('span', { class: 'who cl' }, SPARK + ' AI'), ' lime, dashed edge: a suggestion, or words you accepted from one'), h('span', null, 'Nothing of yours changes unless you press Accept or edit it yourself.'));
const pickFile = (accept, fn, multi) => h('input', { type: 'file', accept, multiple: multi, class: 'sr', onchange: async e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) { try { await fn(multi ? fs : fs[0]); } catch (x) { toast(fs[0].name + ': ' + ((x && x.message) || x)); } } } });
async function saveFile(filename, text) {
  if (CAP.downloads) { try { await CAP.downloads.save({ filename, data: new Blob([text]) }); toast('Saved ' + filename + '.'); return true; } catch (e) { if (e && e.code === 'declined') return false; } }
  try { const a = h('a', { href: URL.createObjectURL(new Blob([text])), download: filename }); document.body.append(a); a.click(); a.remove(); return true; } catch (e) { toast('This view cannot save files. Use Copy instead.'); return false; }
}
async function copy(txt, msg) { try { await navigator.clipboard.writeText(txt); toast(msg); } catch (e) { toast('Copying is blocked in this view.'); } }
const stem = t => (t.title || 'task').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).toLowerCase() || 'task';
const csvCell = v => sheetCell(v);   // index.html
const formsOf = r => { let o = { attachments: [] }; try { if (r.forms) o = JSON.parse(r.forms); } catch (e) { } o.rubric_type = r.type || o.rubric_type || ''; return JSON.stringify(o); };
const rubricCsv = t => [['criterion', 'score', 'tags', 'forms'], ...act(t).map(r => [r.text, r.pts, r.tags, formsOf(r)])].map(a => a.map(csvCell).join(',')).join('\n') + '\n';
function logText(t) {
  const L = ['# Change log: ' + (t.title || 'task'), '']; const rounds = [...new Set(t.log.map(e => e.round))];
  for (const n of rounds) { L.push('## Round ' + n, ''); for (const e of t.log.filter(x => x.round === n)) { L.push('- ' + new Date(e.at).toLocaleString() + ' | ' + (e.who === 'me' ? 'You' : e.who === 'both' ? 'AI suggestion, edited by you' : 'AI suggestion, accepted by you') + ' | ' + e.ref + ' | ' + e.kind + (e.undone ? ' | UNDONE' : '')); if (e.before) L.push('  - before: ' + e.before); if (e.after) L.push('  - after: ' + e.after); if (e.why) L.push('  - The AI’s reason: ' + e.why); } L.push(''); }
  return L.join(NL);
}
const openSugs = (t, scope) => t.sugs.filter(x => x.status === 'open' && x.scope === scope);
function sugCard(t, x) {
  const s = x.scope === 'prompt' ? t.segs.find(q => q.id === x.target) : null, r = x.scope === 'rubric' ? t.rows.find(q => q.id === x.target) : null;
  const what = x.scope === 'prompt' ? (x.kind === 'rewrite' ? 'rewording this sentence' : x.kind === 'remove' ? 'removing this sentence' : s ? 'a new sentence after this one' + (x.para ? ', as its own paragraph' : '') : 'a new opening sentence') : (x.kind === 'rewrite' ? 'rewording this row' : x.kind === 'drop' ? 'dropping this row' : x.kind === 'points' ? 'changing the points from ' + (r ? r.pts : '?') + ' to ' + x.pts : 'a new row');
  const cur0 = s ? s.text : r ? r.text : ''; const body = x.kind === 'rewrite' ? (closeTo(cur0, x.text) ? D(cur0, x.text) : h('span', null, h('span', { class: 'who mute' }, 'new wording'), ' ' + x.text)) : x.kind === 'remove' || x.kind === 'drop' ? h('del', null, s ? s.text : r ? r.text : '') : x.kind === 'points' ? null : x.text;
  const meta = x.scope === 'rubric' && (x.kind === 'add' || x.kind === 'rewrite') ? [x.pts !== '' ? x.pts + ' pts' : '', x.type, x.kind === 'add' && x.expect ? 'The AI’s guess: the model ' + (x.expect === 'no' ? 'fails' : 'passes') + ' it' : ''].filter(Boolean).join(' · ') : '';
  return h('div', { class: 'sug', role: 'group', 'aria-label': AIN('Suggestion from the AI: ') + what },
    h('div', { class: 'sh' }, h('span', null, SPARK + AIN(' The AI suggests ') + what), x.effect ? h('span', { class: 'who mute' }, x.effect) : null, x.basis ? h('span', { class: 'who mute', title: 'What this suggestion is based on' }, 'from ' + x.basis) : null),
    body ? h('div', { class: 'sb' }, body) : null, meta ? h('div', { class: 'sw' }, meta) : null, x.why ? h('div', { class: 'sw' }, 'Why: ' + x.why) : null,
    h('div', { class: 'row', style: 'margin-top:.35rem' }, h('button', { class: 'btn sm yes', onclick: () => acceptSug(t, x) }, 'Accept'), (x.kind === 'rewrite' || x.kind === 'insert' || x.kind === 'add') ? h('button', { class: 'btn sm ghost', onclick: () => editThenAccept(t, x) }, 'Edit, then accept') : null, h('button', { class: 'btn sm ghost', onclick: () => { x.status = 'dismissed'; x.doneAt = Date.now(); touch(t); render(); } }, 'Dismiss')));
}
const focusBox = t => h('label', { class: 'tfl', style: 'margin-top:.6rem' }, AIN('Tell the AI what you want from this round (optional, in your words)'), h('textarea', { class: 'auto', rows: 2, placeholder: 'For example: keep the CSV rows and make the prompt ask for that file outright. Leave my opening paragraph alone.', oninput: e => { t.focus = e.target.value; touch(t); } }, t.focus || ''));

/* ---------- files that travel with the task: what the model is given, and what the grader is given ---------- */
function filesCard(t, key, title, lead, dropText) {
  const list = t[key] || (t[key] = []), k = 'pics' + key, fk = 'files' + key, B = bucketOf(t, key); const pics = list.filter(o => o.kind === 'pic' || o.frames).length, todo = B.filter(p => { const o = list.find(x => x.name === p.name); return o && !o.picNote; }).length;
  const take = async fs => { const { BUSY } = of(t); BUSY[fk] = 'Opening the files'; render(); try { const r = await readOutputs(t, key === 'refs' ? fs.filter(f => /\.(zip|tar|tgz|gz)$/i.test(f.name) || PIC.has(extOf(f.name)) || VID.has(extOf(f.name))) : fs, key); touch(t); toast(r.added ? r.added + ' file' + (r.added === 1 ? '' : 's') + ' added.' : key === 'refs' ? 'This box takes pictures and videos.' : 'No files were added.'); } catch (e) { toast((e && e.message) || 'Those files could not be opened.'); } BUSY[fk] = false; render(); };
  const pf = pickFile(key === 'refs' ? 'image/*,video/*,.zip' : '', take, true); const drop = h('div', { class: 'drop', style: 'padding:.8rem', ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files.length) take([...e.dataTransfer.files]); } },
    h('div', { class: 'drops' }, dropText), h('div', { class: 'row c' }, h('label', { class: 'btn sm' }, 'Choose files', pf), BUSY[fk] ? h('span', { class: 'working' }, h('span', { class: 'spin' }), BUSY[fk]) : null));
  const row = o => h('div', { class: 'ofile', style: 'flex-wrap:wrap' }, h('span', { class: 'hit ' + (o.text || o.sum ? 'yes' : o.kind === 'pic' || o.kind === 'video' ? 'partial' : 'none') }, o.text ? (o.sum ? 'read + structure' : 'read') : o.sum ? 'structure' : o.kind === 'pic' ? 'picture' : o.kind === 'video' ? 'video' : 'name only'), h('span', { style: 'flex:1 1 12rem;min-width:0' }, o.nc ? h('button', { class: 'link', style: 'padding:0;text-align:left', title: 'Show what was read from this file', onclick: () => { let close; close = modal(h('div', null, h('h3', null, o.name), h('pre', { class: 'ifb', style: 'white-space:pre-wrap;overflow-wrap:anywhere;font-size:.86rem;max-height:65vh;overflow:auto;background:rgba(255,255,255,.7);border-radius:12px;padding:.7rem', tabindex: 0 }, o.text), h('div', { class: 'mrow' }, h('button', { class: 'btn', onclick: () => close() }, 'Close'))), { wide: true }); } }, o.name) : o.name, o.note || o.frames ? h('span', { class: 'hint' }, ' \u00b7 ' + [o.note, o.frames ? o.frames + ' still frames taken' : ''].filter(Boolean).join(', ')) : null),
    h('span', { class: 'sz' }, sizeLab(o.size)), h('button', { class: 'icon', style: 'width:1.6rem;height:1.6rem;font-size:1.1rem', 'aria-label': 'Remove ' + o.name, title: 'Remove', onclick: () => { t[key] = list.filter(x => x !== o); RUN[t.id][key === 'outs' ? 'pics' : key] = B.filter(p => p.name !== o.name); touch(t); render(); } }, '\u00d7'),
    key === 'refs' ? h('input', { class: 'inp', type: 'text', style: 'flex:1 1 100%', value: o.cap || '', placeholder: 'In your words: what should the grader take from this, and for which rows?', 'aria-label': 'Your note on ' + o.name, oninput: e => { o.cap = e.target.value; touch(t); } }) : null,
    o.picNote ? h('div', { style: 'flex:1 1 100%;color:var(--im-ink);font-size:.86rem' }, h('span', { class: 'who cl' }, SPARK + ' AI'), ' ' + o.picNote) : null);
  return h('section', { class: 'card' }, h('h2', null, title, list.length ? h('span', { class: 'stchip st-final' }, list.length + ' file' + (list.length === 1 ? '' : 's')) : null), h('p', { class: 'hint' }, lead), drop,
    list.length ? (key === 'refs' || list.length <= 8 ? list.map(row) : h('details', null, h('summary', { style: 'cursor:pointer;font-weight:700;color:var(--accent-deep);margin-top:.5rem' }, 'Show the ' + list.length + ' files'), list.map(row))) : null,
    pics ? [ERR[k] ? h('div', { class: 'errbox' }, ERR[k]) : null, h('div', { class: 'row' }, BUSY[k] ? [h('span', { class: 'working' }, h('span', { class: 'spin' }), BUSY[k]), CTL[k] ? h('button', { class: 'link', onclick: () => CTL[k].abort() }, 'Stop') : null] : h('button', { class: 'btn sm clb', disabled: !todo, onclick: () => askPics(key) }, SPARK + ' Describe the pictures' + (list.some(o => o.frames) ? ' and video frames' : '') + AIN(' with the AI')), h('span', { class: 'hint in' }, todo ? AIN('The AI writes down what each one shows, so its later suggestions can use it. Its words appear in lime under the file.') : B.length ? 'All described.' : AIN('Pictures and videos are not kept between visits. Add them again to have the AI look.')))] : null);
}

/* ---------- step 1: plug the round in ---------- */
const PASTED = {};
function stepRound(t) {
  const edits = t.log.some(e => e.round === t.round && !e.undone), ls = lastScore(t), G = graded(t);
  const pEdits = t.log.some(e => e.round === t.round && !e.undone && e.scope === 'prompt'), rEdits = t.log.some(e => e.round === t.round && !e.undone && e.scope === 'rubric');
  const pf = pickFile('.txt,.md,.csv,.tsv,.json', async f => { const txt = promptFromFile(f.name, await wholeText(f)); if (!String(txt).trim()) { toast('No prompt text was found in ' + f.name + '.'); return; } setPrompt(t, txt); touch(t); render(); toast('Prompt loaded from ' + f.name + '.' + await textNote(f)); });
  const rf = pickFile('.csv,.tsv,.xlsx,.xls,.xlsm,.json,.txt,.md', async f => { const rows = await fileRows(f); if (!rows.length) { toast('No rubric rows were found in ' + f.name + '.'); return; } setRows(t, rows, f.name); touch(t); render(); toast(rows.length + ' rows read from ' + f.name + (rows.some(r => r.hit) ? ', with results.' : '.') + await textNote(f)); });
  const gf = pickFile('.json,.csv,.tsv,.xlsx,.xls,.txt', async f => { let list = extOf(f.name) === 'json' ? resultsFromAny(await f.text()) : (await fileRows(f)).map((r, i) => ({ n: i + 1, got: r.got, hit: r.hit, text: r.text })).filter(x => x.hit); if (!list.length) list = resultsFromAny(await wholeText(f)); if (!list.length) { toast('No results were found in ' + f.name + AIN('. Paste a few lines of it into the box instead, or send them to the AI to match the format.')); return; } const r = applyResults(t, list); touch(t); render(); toast(r.set + ' of ' + graded(t).length + ' results read from ' + f.name + '.' + (r.duplicates ? ' ' + r.duplicates + ' duplicate results skipped; those rows were not changed.' : '') + (r.odd ? ' ' + r.odd + ' did not match their row text, so check them.' : '') + await textNote(f)); });
  const sr = pickFile('image/*', fs => readShots('R', fs), true), sq = pickFile('image/*', fs => readShots('Q', fs), true);
  /* what is pasted but not used yet is kept while the step is redrawn */
  const held = k => ({ oninput: e => { PASTED[t.id + k] = e.target.value; } }), kept = k => PASTED[t.id + k] || '';
  const rpaste = h('textarea', { class: 'short', ...held('r'), placeholder: 'Paste rubric rows: CSV with a header, cells copied from a sheet, JSON, or one row per line' }, kept('r'));
  const gpaste = h('textarea', { class: 'short', ...held('g'), placeholder: 'Select the Grading Results table on the report page, copy it, and paste it here.\n#1  2  2  Yes  The delivered package includes a QGIS project file…' }, kept('g'));
  const qpaste = h('textarea', { class: 'short', ...held('q'), placeholder: 'Copy the Task quality report and paste it here.\nGrader - Major\nThe mockup asks for wind in one layer…\nSuggested edit: Drop those three tests…' }, kept('q'));
  const rep = t.score === '' ? null : +t.score, diff = rep != null && ls.s != null ? Math.abs(rep - ls.s) : 0;
  return [
    h('section', { class: 'card' }, h('h2', null, 'This round'),
      h('div', { class: 'grid2' }, h('label', { class: 'tfl' }, 'Task name', h('input', { class: 'inp', type: 'text', value: t.title, placeholder: 'For example: Dog park staffing, round 1', oninput: e => { t.title = e.target.value; touch(t); } })), h('label', { class: 'tfl' }, 'Label for this graded round', h('input', { class: 'inp', type: 'text', value: t.roundLabel || '', placeholder: 'For example: Revision 2, 11/23', oninput: e => { t.roundLabel = e.target.value; touch(t); } }))),
      h('div', { class: 'row' }, h('label', { class: 'tfl' }, 'Normalized score on the report', h('input', { class: 'inp narrow', type: 'number', step: '0.01', min: 0, max: 1, value: t.score, placeholder: '0.58', onchange: e => { t.score = num(e.target.value); touch(t); render(); } })), h('label', { class: 'tfl' }, 'Your target: under', h('input', { class: 'inp narrow', type: 'number', step: '0.01', min: 0, max: 1, value: t.target, onchange: e => { t.target = num(e.target.value) || 0.2; touch(t); render(); } })),
        ls.n ? h('span', { class: 'hint in' }, 'From the row results: ' + ls.got + ' of ' + ls.pos + ' points = ' + f2(ls.s) + (rep == null ? '.' : diff < 0.006 ? ', which matches the report.' : '. The report says ' + f2(rep) + '. A small gap is normal: the platform can weigh partial credit and negative rows differently from the per-row numbers it shows.')) : null)),
    h('div', { class: 'grid2' },
      h('section', { class: 'card' }, h('h2', null, 'The prompt that was graded', t.segs.length ? h('span', { class: 'stchip st-final' }, t.segs.filter(s => s.o != null).length + ' sentences') : null),
        t.promptFrom === 'screenshot' ? h('div', { class: 'manual' }, 'This text was typed out from your screenshot, so a character may differ from your original. Paste your own copy over it to be sure every sentence is exactly yours. ', h('button', { class: 'link', onclick: () => { t.promptFrom = ''; touch(t); render(); } }, 'It matches, keep it')) : null,
        pEdits ? h('p', { class: 'hint' }, 'You have changed the prompt this round, so the starting text is locked. Carry on in the Prompt step, or undo those changes to replace it.')
          : [h('p', { class: 'hint' }, 'Paste it exactly as you wrote it, or load it from a .txt, .md, .csv or .json file (from a .csv or .json, the page takes the prompt column or field). The page stores each sentence character for character and never rewrites one.'), h('textarea', { class: 'big', placeholder: 'Paste your prompt here', onchange: e => { setPrompt(t, e.target.value); touch(t); render(); } }, t.base.prompt), h('div', { class: 'row' }, h('label', { class: 'btn sm ghost' }, 'Load from a file', pf))]),
      h('section', { class: 'card' }, h('h2', null, 'The rubric that was graded', G.length ? h('span', { class: 'stchip st-final' }, G.length + ' rows') : null),
        rEdits ? h('p', { class: 'hint' }, 'You have changed the rubric this round, so the starting rows are locked. Carry on in the Rubric step, or undo those changes to replace them.')
          : [h('p', { class: 'hint' }, 'Load the rubric file you gave the platform (.csv or .json work as is, and .xlsx, .tsv or .txt too), or paste rows.' + (t.rubricFrom ? ' Loaded from ' + t.rubricFrom + '.' : '')), rpaste, h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { const rows = rowsFromText(rpaste.value); if (!rows.length) { toast('No rows were found in what you pasted.'); return; } setRows(t, rows, 'pasted text'); delete PASTED[t.id + 'r']; touch(t); render(); toast(rows.length + ' rows read.'); } }, G.length ? 'Replace with pasted rows' : 'Use pasted rows'), h('label', { class: 'btn sm ghost' }, 'Load from a file', rf))])),
    h('div', { class: 'grid2' },
      filesCard(t, 'ins', 'Input files the model is given', AIN('Everything that goes to the model with the prompt, of any type. The AI uses this to judge whether a row can be done from the inputs, and what to add to the bundle so a harder check stays fair.'), AIN('Drop the input files here, or a .zip or .tar.gz of them. Text, code, tables and project files are read. Pictures and video frames can be shown to the AI. NetCDF-4 and HDF5 grids (.nc, .nc4) are opened: header text, coordinates, time range and each variable with its units and value range. Anything else is listed by name and size.')),
      window.__pics ? window.__pics.card() : filesCard(t, 'refs', 'Reference media for the grader', AIN('Pictures and videos that go with the rubric, so the grader can see what a good output looks like. Add your own note to each. The AI can describe them and point rows at them.'), AIN('Drop pictures and videos here. A video is sampled as 4 still frames, because the AI cannot watch video.'))),
    window.__pics && t.refs.length ? filesCard(t, 'refs', 'Reference media listed earlier', 'These were added to this task before pictures were kept with the project. Only their names and notes were saved. Add the files again under Grader reference pictures to see them here.', AIN('Drop pictures and videos here to have the AI look at them once.')) : null,
    h('div', { class: 'grid2' },
      h('section', { class: 'card' }, h('h2', null, 'Grading results, row by row', ls.n ? h('span', { class: 'stchip ' + (ls.n === G.length ? 'st-final' : 'st-rev') }, ls.n + ' of ' + G.length + ' rows') : null),
        h('p', { class: 'hint' }, AIN('From the Task grading tab of the report: which rows the model hit and what each earned. Load the results file the report page downloads (.json, or .csv), paste its contents or the table, or have the AI read a screenshot. You can fix any row by hand in the next step.')),
        gpaste, ERR.shotR ? h('div', { class: 'errbox' }, ERR.shotR) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn sm', disabled: !G.length, onclick: () => { const list = resultsFromAny(gpaste.value); if (!list.length) { toast('No results were found. Paste the JSON from the results file, or rows that read like: #12 3 0 No, then the criterion.'); return; } const r = applyResults(t, list); delete PASTED[t.id + 'g']; touch(t); render(); toast(r.set + ' results read.' + (r.duplicates ? ' ' + r.duplicates + ' duplicate results skipped; those rows were not changed.' : '') + (r.odd ? ' ' + r.odd + ' did not match their row text, so check them.' : '')); } }, 'Use pasted results'), h('label', { class: 'btn sm ghost' }, 'Load the results file (.json)', gf),
          BUSY.shotR ? h('span', { class: 'working' }, h('span', { class: 'spin' }), BUSY.shotR) : h('label', { class: 'btn sm clb' }, SPARK + ' Read a screenshot', sr)), G.length ? null : h('p', { class: 'hint' }, 'Add the rubric first, so results have rows to land on.')),
      h('section', { class: 'card' }, h('h2', null, 'Task quality notes', t.quality.length ? h('span', { class: 'stchip st-final' }, t.quality.length + ' notes') : null),
        h('p', { class: 'hint' }, 'From the Task quality tab: what the reviewer says is unclear in the task or unfair in the grading. These decide which lost points will survive review.'),
        qpaste, ERR.shotQ ? h('div', { class: 'errbox' }, ERR.shotQ) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { const list = qualityFromText(qpaste.value); if (!list.length) { toast('No notes were found. Each note starts with a line like "Grader - Major".'); return; } t.quality.push(...list.map(mkQ)); delete PASTED[t.id + 'q']; touch(t); render(); toast(list.length + ' notes read.'); } }, 'Use pasted notes'),
          BUSY.shotQ ? h('span', { class: 'working' }, h('span', { class: 'spin' }), BUSY.shotQ) : h('label', { class: 'btn sm clb' }, SPARK + ' Read a screenshot', sq), t.quality.length ? h('button', { class: 'link', onclick: () => { t.quality = []; touch(t); render(); } }, 'Clear the notes') : null))),
    h('div', { class: 'row' }, h('span', { class: 'hint in' }, edits ? 'This round already has changes in its log.' : ''), h('button', { class: 'btn', onclick: () => go('read') }, 'Next: read the score'))
  ];
}

/* ---------- the bubble behind a quality note's "rows" chip: read the rows, jump to one, or edit one in place ---------- */
let POP = null;
function closePop() { if (!POP) return; clearTimeout(POP.tm); POP.el.remove(); document.removeEventListener('keydown', POP.key); document.removeEventListener('pointerdown', POP.out, true); POP = null; }
function popLeave() { if (!POP || POP.pin) return; const P0 = POP; clearTimeout(P0.tm); P0.tm = setTimeout(() => { if (POP === P0 && !P0.pin && !P0.el.contains(document.activeElement)) closePop(); }, 350); }
function jumpRow(t, r, step) {
  closePop(); IT.step = step; IT.filt = 'all'; render();
  requestAnimationFrame(() => { const tr = document.querySelector('#tab-iterate tr[data-row="' + r.id + '"]'); if (!tr) return; tr.scrollIntoView({ block: 'center' }); tr.classList.add('flash'); setTimeout(() => tr.classList.remove('flash'), 2400); const ta = step === 'rubric' && tr.querySelector('textarea'); if (ta) ta.focus({ preventScroll: true }); });
}
function rowsPop(anchor, t, q, i, pin) {
  if (POP && POP.q === q) { clearTimeout(POP.tm); if (pin && !POP.pin) { POP.pin = true; const f = POP.el.querySelector('button,input'); if (f) f.focus(); } return; } closePop();
  const el = h('div', { id: 'itPop', role: 'dialog', 'aria-label': 'Rows linked to quality note Q' + (i + 1) }); let editing = null;
  const fill = () => {
    const rows = q.rows.map(id => t.rows.find(r => r.id === id)).filter(Boolean); const nums = rows.map(r => graded(t).indexOf(r) + 1).filter(Boolean);
    const one = r => {
      const lab = rowNo(t, r); let main;
      if (editing === r.id) { const ta = h('textarea', { class: 'auto', rows: 2, 'aria-label': 'Edit ' + lab }, r.text); main = h('div', null, ta, h('div', { class: 'row', style: 'margin-top:.3rem' }, h('button', { class: 'btn sm', onclick: () => { const v = ta.value.trim(); if (v && v !== r.text) { rowEdit(t, r, { text: v }, 'me'); touch(t); closePop(); render(); toast(lab + ' edited. It is in the change log as yours.'); } else { editing = null; fill(); } } }, 'Save my edit'), h('button', { class: 'btn sm ghost', onclick: () => { editing = null; fill(); } }, 'Cancel'))); setTimeout(() => ta.focus(), 0); }
      else main = h('div', { class: 'pt' + (r.by !== 'me' ? ' cl' : '') + (r.gone ? ' gone' : '') }, r.text);
      return h('div', { class: 'prow' }, h('div', { class: 'ph' }, h('b', null, lab), h('span', null, r.pts + ' pts'), h('span', { class: 'hit ' + (r.res ? r.res.hit : 'none') }, r.res ? HITLAB[r.res.hit] + ' ' + r.res.got + '/' + r.o.pts : 'No result'), r.gone ? h('span', { class: 'who mute' }, 'dropped this round') : rowState(r) !== 'orig' ? whoChip(r.by) : null), main,
        editing === r.id ? null : h('div', { class: 'row', style: 'margin-top:.15rem' }, r.gone ? null : h('button', { class: 'link', onclick: () => { editing = r.id; POP.pin = true; fill(); } }, 'Edit here'), h('button', { class: 'link', onclick: () => jumpRow(t, r, 'read') }, 'Go to it in the results'), h('button', { class: 'link', onclick: () => jumpRow(t, r, 'rubric') }, 'Go to it in the Rubric step')));
    };
    const inp = h('input', { class: 'inp', type: 'text', style: 'width:100%', value: nums.join(', '), placeholder: 'Row numbers, like 35, 36, 42', 'aria-label': 'Rows this note is about', onfocus: () => { POP.pin = true; }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }, onchange: e => { const G = graded(t); const ids = [...new Set((e.target.value.match(/\d+/g) || []).map(n => G[+n - 1]).filter(Boolean).map(r => r.id))]; q.rows = ids; q.rowsBy = 'me'; touch(t); closePop(); render(); toast('Q' + (i + 1) + ' now points at ' + (ids.length ? ids.length + ' row' + (ids.length === 1 ? '' : 's') : 'no rows') + '. The link is yours.'); } });
    el.replaceChildren(h('div', { class: 'row', style: 'margin-top:0' }, h('h3', { style: 'margin:0' }, 'Q' + (i + 1) + ' is about ' + (rows.length ? rows.length + ' row' + (rows.length === 1 ? '' : 's') : 'no rows yet')), q.rowsBy === 'claude' && rows.length ? h('span', { class: 'who cl' }, SPARK + ' linked by the AI') : null, h('span', { class: 'grow' }), h('button', { class: 'icon', 'aria-label': 'Close', title: 'Close', onclick: closePop }, '\u00d7')),
      ...rows.map(one), h('label', { class: 'tfl', style: 'border-top:1px solid rgba(170,100,110,.18);padding-top:.45rem;margin-top:.1rem' }, 'Rows this note is about (change the numbers to relink)', inp));
  };
  POP = { el, q, pin: !!pin, tm: 0, key: e => { if (e.key === 'Escape') { closePop(); if (anchor.isConnected) anchor.focus(); } }, out: e => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePop(); } };
  fill(); document.body.append(el); document.addEventListener('keydown', POP.key); document.addEventListener('pointerdown', POP.out, true);
  el.addEventListener('pointerenter', () => POP && clearTimeout(POP.tm)); el.addEventListener('pointerleave', popLeave);
  const r = anchor.getBoundingClientRect(), w = el.offsetWidth, below = window.innerHeight - r.bottom > Math.min(el.offsetHeight, 300) || r.top < 300;
  el.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px'; if (below) { el.style.top = (r.bottom + 6) + 'px'; el.style.maxHeight = Math.max(160, window.innerHeight - r.bottom - 18) + 'px'; } else { el.style.bottom = (window.innerHeight - r.top + 6) + 'px'; el.style.maxHeight = Math.max(160, r.top - 18) + 'px'; }
  if (pin) { const f = el.querySelector('.link,input'); if (f) f.focus(); }
}
function rowsChip(t, q, i) {
  const G = graded(t), cl = q.rowsBy === 'claude' && q.rows.length, nums = q.rows.map(id => G.findIndex(r => r.id === id) + 1).filter(Boolean);
  return h('button', { type: 'button', class: 'who qrows ' + (cl ? 'cl' : 'mute'), 'aria-haspopup': 'dialog', title: q.rows.length ? 'Point at it to read the rows. Click to keep the bubble open.' : 'Link this note to rubric rows', onclick: e => rowsPop(e.currentTarget, t, q, i, true), onpointerenter: e => { if (e.pointerType === 'mouse' && q.rows.length) rowsPop(e.currentTarget, t, q, i, false); }, onpointerleave: popLeave },
    q.rows.length ? (cl ? SPARK + ' ' : '') + 'rows ' + nums.join(', ') : 'link rows');
}

/* ---------- step 2: where the points went ---------- */
function stepRead(t) {
  const G = graded(t); if (!G.length) return h('section', { class: 'card' }, h('h2', null, 'No rubric yet'), h('p', null, 'Add the rubric and the grading results on the first step.'));
  const ls = lastScore(t), fair = lastScore(t, r => r.tri === 'contested'); const full = r => Math.max(0, +r.o.pts || 0), lost = G.filter(r => r.res && (+r.res.got || 0) < full(r));   /* a negative row that took points off is lost too */
  const lostPts = lost.reduce((a, r) => a + (full(r) - (+r.res.got || 0)), 0), con = lost.filter(r => r.tri === 'contested'), conPts = con.reduce((a, r) => a + (full(r) - (+r.res.got || 0)), 0), weak = lost.filter(r => r.tri === 'weak');
  const qOf = r => t.quality.map((q, i) => q.rows.includes(r.id) ? i + 1 : 0).filter(Boolean);
  const F = { all: () => true, lost: r => lost.includes(r), contested: r => r.tri === 'contested', weak: r => r.tri === 'weak', passed: r => r.res && !lost.includes(r), none: r => !r.res }; const show = G.filter(F[IT.filt] || F.all);
  const body = h('tbody'); show.forEach(r => {
    const n = G.indexOf(r) + 1, qs = qOf(r);
    body.append(h('tr', { 'data-row': r.id }, h('td', { class: 'num' }, n), h('td', null, h('span', { class: 'rt' }, r.o.text), r.text !== r.o.text && !r.gone ? h('div', { class: 'smeta', style: 'margin:.15rem 0' }, whoChip(r.by), h('span', null, 'now: ', h('i', null, r.text))) : null, r.triWhy && r.triBy === 'claude' ? h('div', { class: 'hint', style: 'margin:.15rem 0 0' }, h('span', { class: 'who cl' }, SPARK + ' AI'), ' ' + r.triWhy) : null, qs.length ? h('div', { class: 'hint', style: 'margin:.15rem 0 0' }, 'Quality note' + (qs.length > 1 ? 's ' : ' ') + qs.map(q => 'Q' + q).join(', ')) : null),
      h('td', { class: 'c' }, r.o.pts), h('td', { class: 'c' }, r.res ? r.res.got : '–'),
      h('td', null, h('select', { 'aria-label': 'Result for row ' + n, onchange: e => { const v = e.target.value; r.res = v ? { hit: v, got: gotFor({ pts: r.o.pts }, v) } : null; touch(t); render(); } }, ['', 'yes', 'partial', 'no'].map(v => h('option', { value: v, selected: (r.res ? r.res.hit : '') === v }, HITLAB[v])))),
      h('td', null, h('select', { class: r.triBy === 'claude' && r.tri ? 'byc' : '', 'aria-label': 'How you read row ' + n, title: r.triBy === 'claude' && r.tri ? 'Set by the AI. Pick a value to make it yours.' : '', onchange: e => { r.tri = e.target.value; r.triBy = 'me'; r.triWhy = ''; touch(t); render(); } }, [['', 'Not sorted'], ['weak', 'Model weakness'], ['contested', 'Contested'], ['easy', 'Easy pass']].map(([v, l]) => h('option', { value: v, selected: r.tri === v }, (r.triBy === 'claude' && r.tri === v && v ? SPARK + ' ' : '') + l))))));
  });
  const pill = (k, l, n) => h('button', { class: 'pill' + (IT.filt === k ? ' on' : ''), 'aria-pressed': IT.filt === k, onclick: () => { IT.filt = k; render(); } }, l + ' ' + n);
  return [
    h('section', { class: 'card' }, h('h2', null, 'Where the score stands'),
      h('div', { class: 'ttiles' }, tile(f2(t.score !== '' ? +t.score : ls.s), 'normalized score, last round', 'warn'), tile('under ' + f2(+t.target), 'your target', 'good'), tile(ls.got + ' of ' + ls.pos, 'points the model earned'), tile(lost.length + ' rows, ' + lostPts + ' pts', 'lost by the model'), tile(conPts + ' pts', 'of those lost points are contested', conPts ? 'warn' : ''), tile(f2(fair.s), 'score if contested rows are struck', fair.s != null && fair.s > (ls.s || 0) + 0.005 ? 'warn' : '')),
      h('p', { class: 'hint' }, 'A lost row only counts toward a low score if it survives review. "Contested" rows are the ones the quality notes call unsupported by the task. Left as they are, they are likely to be struck, and the score goes up. Each one needs a sentence in the prompt that asks for it, or it should go. "Model weakness" rows are fair misses: keep those and build around them.'),
      claudeBar('triage', t.rows.some(r => r.triBy === 'claude') ? AIN('Sort again with the AI') : AIN('Sort the rows with the AI'), askTriage, AIN('The AI reads the results next to the quality notes and labels each lost row. Its labels are dashed lime until you change them.'))),
    h('section', { class: 'card' }, h('div', { class: 'row', style: 'margin-top:0' }, h('h2', { style: 'margin:0' }, 'Row by row'), h('span', { class: 'grow' }), pill('all', 'All', G.length), pill('lost', 'Lost', lost.length), pill('contested', 'Contested', G.filter(F.contested).length), pill('weak', 'Model weakness', weak.length), pill('passed', 'Passed', G.filter(F.passed).length), G.some(F.none) ? pill('none', 'No result', G.filter(F.none).length) : null),
      h('div', { class: 'ttw' }, h('table', null, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Row as graded'), h('th', null, 'Score'), h('th', null, 'Got'), h('th', null, 'Hit'), h('th', null, 'Your read'))), body), show.length ? null : h('p', { class: 'empty', style: 'padding:0 1rem' }, 'No rows in this view.'))),
    h('section', { class: 'card' }, h('h2', null, 'Quality notes', h('span', { class: 'count' }, t.quality.length)), t.quality.length ? h('p', { class: 'hint' }, AIN('Point at a note\u2019s rows chip to read those rows, jump to one, or edit one in the bubble. Say where you stand on each note. The AI uses your stance: "Fix it" means follow the reviewer, "Keep my approach" means find a way to make your check fair by anchoring it in the prompt.')) : h('p', { class: 'empty' }, 'No quality notes yet. Add them on the first step.'),
      t.quality.map((q, i) => h('div', { class: 'qn ' + q.sev }, h('div', { class: 'row', style: 'margin-top:0' }, h('b', null, 'Q' + (i + 1) + ' · ' + q.target + ' · ' + q.sev), rowsChip(t, q, i), h('span', { class: 'grow' }),
        h('button', { class: 'btn sm yes' + (q.stance === 'fix' ? ' on' : ''), 'aria-pressed': q.stance === 'fix', onclick: () => { q.stance = q.stance === 'fix' ? '' : 'fix'; touch(t); render(); } }, 'Fix it'), h('button', { class: 'btn sm no' + (q.stance === 'keep' ? ' on' : ''), 'aria-pressed': q.stance === 'keep', onclick: () => { q.stance = q.stance === 'keep' ? '' : 'keep'; touch(t); render(); } }, 'Keep my approach')),
        h('div', null, q.issue), q.edit ? h('div', { class: 'qe' }, 'Reviewer suggests: ' + q.edit) : null))),
    h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => go('outs') }, 'Next: the model’s outputs'))
  ];
}

/* ---------- step 3: the model's output files ---------- */
function stepOuts(t) {
  const rows = act(t), R = { pics: bucketOf(t, 'outs') }; const take = async fs => { const { BUSY } = of(t); BUSY.files = 'Opening the files'; render(); try { const r = await readOutputs(t, fs); touch(t); toast(r.added + ' file' + (r.added === 1 ? '' : 's') + ' added' + (r.skipped ? ', ' + r.skipped + ' skipped (dependency folders)' : '') + '.'); } catch (e) { toast((e && e.message) || 'Those files could not be opened.'); } BUSY.files = false; render(); };
  const pf = pickFile('', take, true); const drop = h('div', { class: 'drop', ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files.length) take([...e.dataTransfer.files]); } },
    h('div', { class: 'dropt' }, 'Drop the model’s output here'), h('div', { class: 'drops' }, AIN('The output_files.tar.gz from the report works as is. So do .zip files and loose files. Text, code, CSV, markdown, QGIS projects and database table names are read. Pictures go to the AI as pictures, and each video as 4 still frames. 3D files are listed by name and size.')), h('div', { class: 'row c' }, h('label', { class: 'btn sm' }, 'Choose files', pf), BUSY.files ? h('span', { class: 'working' }, h('span', { class: 'spin' }), BUSY.files) : null));
  const read = t.outs.filter(o => o.text || o.sum).length, pics = t.outs.filter(o => o.kind === 'pic').length; const judged = rows.filter(r => r.cg);
  const differ = judged.filter(r => r.res && r.cg.v && r.cg.v !== r.res.hit), show = IT.filt === 'differ' ? differ : judged; const body = h('tbody');
  show.forEach(r => body.append(h('tr', null, h('td', { class: 'num' }, rowNo(t, r).replace('Row ', '')), h('td', null, r.text), h('td', null, h('span', { class: 'hit ' + (r.res ? r.res.hit : 'none') }, r.res ? HITLAB[r.res.hit] : 'No result')), h('td', null, h('span', { class: 'who cl' }, SPARK + ' ' + (r.cg.v ? HITLAB[r.cg.v] : 'Cannot tell'))), h('td', null, h('span', { style: 'color:var(--im-ink);font-size:.9rem' }, r.cg.ev)))));
  const P = (t.assess && t.assess.pointers) || [], KL = { weakness: 'Weakness seen', strength: 'Strength seen', grader: 'Grading to tighten' };
  return [
    h('section', { class: 'card' }, h('h2', null, 'Plug in what the model produced', t.outs.length ? h('span', { class: 'stchip st-final' }, t.outs.length + ' files') : null), drop,
      t.outs.length ? [h('p', { class: 'hint' }, read + ' read as text, ' + pics + ' picture' + (pics === 1 ? '' : 's') + (t.outs.some(o => o.frames) ? ', ' + t.outs.filter(o => o.kind === 'video').length + AIN(' video (still frames taken for the AI)') : '') + (pics && R.pics.filter(p => p.at == null).length < pics ? AIN(' (add them again to let the AI see them, pictures are not kept between visits)') : '') + ', ' + t.outs.filter(o => !o.text && o.kind === 'bin').length + ' listed by name only.'),
        h('details', null, h('summary', { style: 'cursor:pointer;font-weight:700;color:var(--accent-deep)' }, 'Show the file list'), t.outs.map(o => h('div', { class: 'ofile' }, h('span', { class: 'hit ' + (o.text || o.sum ? 'yes' : o.kind === 'pic' || o.kind === 'video' ? 'partial' : 'none') }, o.text ? (o.sum ? 'read + structure' : 'read') : o.sum ? 'structure' : o.kind === 'pic' ? 'picture' : o.kind === 'video' ? 'video' : 'name only'), h('span', null, o.name, o.note ? h('span', { class: 'hint' }, ' · ' + o.note) : null, o.picNote ? h('div', { style: 'color:var(--im-ink);font-size:.86rem' }, SPARK + ' ' + o.picNote) : null), h('span', { class: 'sz' }, sizeLab(o.size))))),
        h('div', { class: 'row' }, h('button', { class: 'link', onclick: () => { t.outs = []; bucketOf(t, 'outs').length = 0; touch(t); render(); } }, 'Remove all files'))] : null,
      h('label', { class: 'tfl', style: 'margin-top:.7rem' }, AIN('Your own notes on the outputs (yours, never rewritten, and the AI reads them)'), h('textarea', { class: 'auto', rows: 2, placeholder: 'What you saw when you opened the site, the ParaView state, the report…', oninput: e => { t.outNotes = e.target.value; touch(t); } }, t.outNotes || ''))),
    h('section', { class: 'card' }, h('h2', null, AIN('The AI’s read of the outputs against your rubric'), t.assess ? h('span', { class: 'who cl' }, SPARK + ' ' + judged.length + ' rows read') : null),
      h('p', { class: 'hint' }, AIN('A second, strict grade from the files themselves, kept beside the platform’s grade. Where the two differ, the row wording probably leaves room, and tightening it is a fair way to lose the model points. The AI sees a video only as 4 still frames and cannot open 3D binaries, so it says "cannot tell" for rows that need more than that.')),
      claudeBar('assess', t.assess ? 'Assess again' : AIN('Assess the outputs with the AI'), assess, t.outs.length ? rows.length + ' rows, sent in groups. This takes a few minutes.' : 'Add the output files first.'),
      P.length ? [h('h3', { style: 'margin-top:.8rem' }, 'Pointers for the next round'), P.map(p => h('div', { class: 'clbox' }, h('div', { class: 'ch' }, h('span', null, SPARK + ' ' + KL[p.kind]), h('span', { class: 'grow' }), h('button', { class: 'icon', 'aria-label': 'Dismiss this pointer', title: 'Dismiss', onclick: () => { t.assess.pointers = t.assess.pointers.filter(x => x !== p); touch(t); render(); } }, '×')), h('div', { style: 'color:var(--ink)' }, p.text), p.ev ? h('div', { style: 'font-size:.88rem' }, 'Seen in: ' + p.ev) : null, p.next ? h('div', { style: 'font-size:.9rem;font-weight:700' }, 'Next: ' + p.next) : null))] : null,
      judged.length ? [h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, 'Row by row'), h('span', { class: 'grow' }), h('button', { class: 'pill' + (IT.filt !== 'differ' ? ' on' : ''), onclick: () => { IT.filt = 'all'; render(); } }, 'All ' + judged.length), h('button', { class: 'pill' + (IT.filt === 'differ' ? ' on' : ''), onclick: () => { IT.filt = 'differ'; render(); } }, 'Grader and AI differ ' + differ.length)),
        h('div', { class: 'ttw' }, h('table', null, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Criterion'), h('th', null, 'Grader'), h('th', null, 'AI'), h('th', null, AIN('The AI’s evidence')))), body))] : null,
      openSugs(t, 'rubric').some(x => x.basis === 'Output files') ? h('div', { class: 'tip' }, AIN('The AI also proposed new rows from what it saw. They are waiting on the Rubric step.')) : null),
    h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => go(EXT.steps.some(x => x.key === 'holes') ? 'holes' : 'prompt') }, EXT.steps.some(x => x.key === 'holes') ? 'Next: the data map and holes' : 'Next: the prompt'))
  ];
}

/* ---------- step 4: the prompt, sentence by sentence ---------- */
const EDIT = { id: null, add: null, t: null, para: false, now: false };   // t: the words so far; now: the box was just opened, so it takes the cursor
const editOpen = (id, add) => { Object.assign(EDIT, { id, add, t: null, para: false, now: true }); render(); };
function stepPrompt(t) {
  if (!t.segs.length) return h('section', { class: 'card' }, h('h2', null, 'No prompt yet'), h('p', null, 'Add the prompt on the first step.'));
  const open = openSugs(t, 'prompt'), L = live(t); const c = { orig: 0, mine: 0, cl: 0, gone: 0 };
  for (const s of t.segs) { const st = segState(s); if (st === 'gone') { if (s.o != null) c.gone++; } else if (st === 'orig') c.orig++; else if (s.by === 'me') c.mine++; else c.cl++; }
  const same = joinPrompt(t) === t.base.prompt; const list = []; let n = 0, prevPara = true;
  for (const x of open.filter(x => x.kind === 'insert' && !x.target)) list.push(sugCard(t, x));
  t.segs.forEach((s, i) => {
    const st = segState(s); if (!s.gone) n++; const cl = !s.gone && s.by !== 'me';
    const acts = s.gone ? [h('button', { class: 'link', onclick: () => { segGone(t, s, false, 'me'); touch(t); render(); } }, 'Put back')]
      : [h('button', { class: 'link', onclick: () => editOpen(s.id, null) }, 'Edit'), h('button', { class: 'link', onclick: () => editOpen(null, s.id) }, 'Add after'), h('button', { class: 'link', onclick: () => { segGone(t, s, true, 'me'); touch(t); render(); } }, 'Remove'), st === 'edited' ? h('button', { class: 'link', title: 'Back to the wording this round started with', onclick: () => { segEdit(t, s, s.o, 'me'); touch(t); render(); } }, 'Revert') : null];
    let main;
    if (EDIT.id === s.id) { const ta = h('textarea', { class: 'auto', rows: 2, 'aria-label': 'Edit sentence ' + n, oninput: e => { EDIT.t = e.target.value; } }, EDIT.t != null ? EDIT.t : s.text); main = h('div', null, ta, h('div', { class: 'row', style: 'margin-top:.3rem' }, h('button', { class: 'btn sm', onclick: () => { const v = ta.value; EDIT.id = null; if (v.trim() && v !== s.text) { segEdit(t, s, v, 'me'); touch(t); } render(); } }, 'Save my edit'), h('button', { class: 'btn sm ghost', onclick: () => { EDIT.id = null; render(); } }, 'Cancel'))); if (EDIT.now) { EDIT.now = false; setTimeout(() => ta.focus(), 0); } }
    else main = h('div', { class: 'stx' + (cl ? ' cl' : '') }, st === 'edited' && s.by === 'me' ? D(s.o, s.text) : s.text);
    list.push(h('div', { class: 'sg' + (cl ? ' cl' : '') + (s.gone ? ' gone' : '') + (prevPara && i ? ' para' : '') }, h('span', { class: 'sn' }, s.gone ? '–' : n), main, h('div', { class: 'sacts' }, acts),
      st === 'orig' ? null : h('div', { class: 'smeta' }, st === 'gone' ? h('span', { class: 'who mute' }, 'removed this round') : st === 'added' ? [whoChip(s.by), 'new this round'] : [whoChip(s.by), s.by === 'me' ? 'edited this round' : h('span', null, 'was: ', h('i', null, s.o))])));
    if (EDIT.add === s.id) { const ta = h('textarea', { class: 'auto', rows: 2, placeholder: 'Your new sentence', 'aria-label': 'New sentence after sentence ' + n, value: EDIT.t || '', oninput: e => { EDIT.t = e.target.value; } }); const para = h('input', { type: 'checkbox', checked: EDIT.para, onchange: e => { EDIT.para = e.target.checked; } }); list.push(h('div', { class: 'sg', style: 'margin-left:2.6rem' }, h('span', { class: 'sn' }, '+'), h('div', null, ta, h('div', { class: 'row', style: 'margin-top:.3rem' }, h('button', { class: 'btn sm', onclick: () => { const v = ta.value.trim(); EDIT.add = null; if (v) { segAdd(t, t.segs.indexOf(s), v, 'me', para.checked); touch(t); } render(); } }, 'Add my sentence'), h('label', { class: 'chk' }, para, 'as its own paragraph'), h('button', { class: 'btn sm ghost', onclick: () => { EDIT.add = null; render(); } }, 'Cancel'))), h('span', null))); if (EDIT.now) { EDIT.now = false; setTimeout(() => ta.focus(), 0); } }
    for (const x of open.filter(x => x.target === s.id)) list.push(sugCard(t, x));
    prevPara = /\n\s*\n/.test(s.sep);
  });
  return [
    h('section', { class: 'card' }, h('h2', null, 'Your prompt for the next round'), legend(),
      h('div', { class: 'ttiles' }, tile(c.orig, 'sentences exactly as the round started', 'good'), tile(c.mine, 'edited or added by you'), tile(c.cl, 'changed through an AI suggestion you accepted', c.cl ? 'cl' : ''), tile(c.gone, 'removed'), tile(open.length, 'AI suggestions waiting')),
      h('div', { class: 'tip' }, same ? 'Checked: the prompt is identical, character for character, to the text this round started with.' : 'The prompt differs from the text this round started with in ' + (c.mine + c.cl + c.gone) + ' place' + (c.mine + c.cl + c.gone === 1 ? '' : 's') + '. Each one is in the change log on the last step, with who made it, and can be undone there.'),
      focusBox(t), claudeBar('prompt', open.length ? AIN('Ask the AI for more suggestions') : AIN('Ask the AI for suggestions'), askPrompt, AIN('The AI reads the prompt, the results, the quality notes and your stance on each. Its suggestions appear under the sentence they belong to.')),
      open.length > 1 ? h('div', { class: 'row' }, h('button', { class: 'link', onclick: () => { open.forEach(x => { x.status = 'dismissed'; }); touch(t); render(); } }, 'Dismiss all ' + open.length + ' suggestions')) : null),
    h('section', { class: 'card' }, h('div', { class: 'row', style: 'margin-top:0' }, h('h2', { style: 'margin:0' }, 'Sentence by sentence'), h('span', { class: 'grow' }), h('button', { class: 'btn sm ghost', onclick: () => copy(joinPrompt(t), 'Prompt copied.') }, 'Copy the prompt')), list),
    h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => go('rubric') }, 'Next: the rubric'))
  ];
}

/* ---------- step 5: the rubric ---------- */
function stepRubric(t) {
  if (!t.rows.length) return h('section', { class: 'card' }, h('h2', null, 'No rubric yet'), h('p', null, 'Add the rubric on the first step.'));
  const open = openSugs(t, 'rubric'), p = proj(t), need = p.pass > 0 ? Math.ceil(p.pass / (+t.target || 0.2)) : 0; const has = r => open.some(x => x.target === r.id);
  const F = { all: () => true, sug: has, changed: r => rowState(r) !== 'orig', lost: r => r.res && r.o && !r.gone && (+r.res.got || 0) < Math.max(0, +r.o.pts || 0), new: r => !r.o }; const show = t.rows.filter(F[IT.filt] || F.all); const body = h('tbody');
  show.forEach(r => {
    const st = rowState(r), lab = rowNo(t, r), cl = r.by !== 'me';
    body.append(h('tr', { 'data-row': r.id, class: (r.gone ? 'gone ' : '') + (!r.o ? 'new' : '') }, h('td', { class: 'num' }, lab.replace('Row ', '').replace('New row ', '+')),
      h('td', null, r.gone ? h('span', { class: 'rt' }, r.text) : h('textarea', { rows: 1, class: cl ? 'stx cl' : '', 'aria-label': lab + ' text', onchange: e => { const v = e.target.value.trim(); if (!v) { e.target.value = r.text; return; } rowEdit(t, r, { text: v }, 'me'); touch(t); render(); } }, r.text),
        st === 'orig' ? null : h('div', { class: 'smeta', style: 'margin:.15rem 0' }, st === 'gone' ? h('span', { class: 'who mute' }, 'dropped this round') : [whoChip(st !== 'added' && r.o && r.o.text === r.text && r.pby ? r.pby : r.by), st === 'added' ? 'new this round' : r.o.text !== r.text ? h('span', null, 'was: ', h('i', null, r.o.text)) : 'points or type changed']),
        open.filter(x => x.target === r.id).map(x => sugCard(t, x))),
      h('td', null, h('input', { class: 'inp', type: 'number', step: 'any', disabled: r.gone, value: r.pts, 'aria-label': 'Points for ' + lab, onchange: e => { rowEdit(t, r, { pts: num(e.target.value) }, 'me'); touch(t); render(); } })),
      h('td', null, h('select', { disabled: r.gone, 'aria-label': 'Type of ' + lab, onchange: e => { rowEdit(t, r, { type: e.target.value }, 'me'); touch(t); render(); } }, [...new Set(['', ...TYPES, r.type])].map(v => h('option', { value: v, selected: r.type === v }, v || 'No type')))),
      h('td', null, h('span', { class: 'hit ' + (r.res ? r.res.hit : 'none') }, r.res ? HITLAB[r.res.hit] + ' ' + r.res.got + '/' + r.o.pts : '–')),
      h('td', null, r.gone ? null : h('select', { class: r.expBy === 'claude' && r.exp ? 'byc' : '', 'aria-label': 'What you expect next round for ' + lab, title: r.expBy === 'claude' && r.exp ? 'The AI’s guess. Pick a value to make it yours.' : '', onchange: e => { r.exp = e.target.value; r.expBy = 'me'; touch(t); render(); } }, [['', r.res ? 'Same as last' : 'Unknown'], ['yes', 'Model passes'], ['partial', 'Partly'], ['no', 'Model fails']].map(([v, l]) => h('option', { value: v, selected: r.exp === v }, (r.expBy === 'claude' && r.exp === v && v ? SPARK + ' ' : '') + l)))),
      h('td', null, r.gone ? h('button', { class: 'link', onclick: () => { rowGone(t, r, false, 'me'); touch(t); render(); } }, 'Put back') : h('button', { class: 'link', onclick: () => { rowGone(t, r, true, 'me'); touch(t); render(); } }, 'Drop'))));
  });
  const pill = (k, l, n) => h('button', { class: 'pill' + (IT.filt === k ? ' on' : ''), 'aria-pressed': IT.filt === k, onclick: () => { IT.filt = k; render(); } }, l + ' ' + n); const adds = open.filter(x => x.kind === 'add');
  return [
    h('section', { class: 'card' }, h('h2', null, 'Your rubric for the next round'), legend(),
      h('div', { class: 'ttiles' }, tile(projText(p), 'projected score next round', p.hi != null && p.hi < +t.target ? 'good' : 'warn'), tile('under ' + f2(+t.target), 'target', 'good'), tile(p.pass + ' of ' + p.pos, 'points the model is expected to earn'), tile(p.unk, 'rows with no expectation yet'), tile(open.length, 'AI suggestions waiting')),
      h('p', { class: 'hint' }, 'The projection assumes each unchanged row scores as it did last round. Set "Next round" on a row when you expect otherwise. Rows with no expectation make it a range: the low end has the model fail them all, the high end has it pass them all.' + (need && need > p.pos ? ' At ' + p.pass + ' expected points, the rubric needs about ' + need + ' positive points in total to land under ' + f2(+t.target) + '. It has ' + p.pos + '. So the gap has to close through rows the model fails fairly, or by retiring rows it passes easily.' : '')),
      focusBox(t), claudeBar('rubric', open.length ? AIN('Ask the AI for more suggestions') : AIN('Ask the AI for suggestions'), askRubric, AIN('The AI reads your rows next to the current prompt, including sentences you changed this round.'))),
    adds.length ? h('section', { class: 'card' }, h('h2', null, 'New rows the AI suggests', h('span', { class: 'who cl' }, SPARK + ' ' + adds.length)), adds.map(x => sugCard(t, x))) : null,
    h('section', { class: 'card' }, h('div', { class: 'row', style: 'margin-top:0' }, h('h2', { style: 'margin:0' }, 'Row by row'), h('span', { class: 'grow' }), pill('all', 'All', t.rows.length), pill('sug', 'With a suggestion', t.rows.filter(has).length), pill('changed', 'Changed', t.rows.filter(F.changed).length), pill('lost', 'Lost last round', t.rows.filter(F.lost).length), pill('new', 'New', t.rows.filter(F.new).length)),
      h('div', { class: 'ttw' }, h('table', null, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Criterion'), h('th', null, 'Score'), h('th', null, 'Type'), h('th', null, 'Last round'), h('th', null, 'Next round'), h('th', null, h('span', { class: 'sr' }, 'Drop')))), body), show.length ? null : h('p', { class: 'empty', style: 'padding:0 1rem' }, 'No rows in this view.')),
      h('div', { class: 'row' }, h('button', { class: 'btn sm ghost', onclick: () => { const r = rowAdd(t, { text: 'New row', pts: 1, type: 'Explicit' }, 'me'); IT.filt = 'new'; touch(t); render(); requestAnimationFrame(() => { const ta = [...document.querySelectorAll('#tab-iterate tr.new textarea')].pop(); if (ta) { ta.focus(); ta.select(); } }); } }, 'Add my own row'))),
    h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => go('next') }, 'Next: changes and the next round'))
  ];
}

/* ---------- step 6: the change log, the plan, and closing the round ---------- */
function compare(t) {
  const segs = t.segs.map(s => { const st = segState(s); const el = st === 'gone' ? (s.o != null ? h('del', null, s.o) : null) : st === 'added' ? h('ins', null, s.text) : st === 'edited' ? D(s.o, s.text) : s.text; return el ? [el, s.sep || ' '] : null; });
  const rows = t.rows.filter(r => rowState(r) !== 'orig').map(r => { const st = rowState(r); return h('div', { class: 'clog', style: 'grid-template-columns:auto minmax(0,1fr)' }, h('span', { class: 'lt' }, rowNo(t, r)), h('div', { class: 'lb' }, st === 'gone' ? h('del', null, r.text) : st === 'added' ? h('ins', null, r.text + ' [' + r.pts + ' pts, ' + r.type + ']') : [D(r.o.text, r.text), (+r.o.pts !== +r.pts || r.o.type !== r.type) ? h('div', { class: 'cmeta' }, h('del', null, r.o.pts + ' pts, ' + r.o.type), ' → ', h('ins', null, r.pts + ' pts, ' + r.type)) : null])); });
  let close; close = modal(h('div', null, h('h3', null, 'This round: start compared with now'), h('h4', null, 'Prompt'), h('div', { class: 'dprompt' }, segs), h('h4', null, 'Rubric rows that changed (' + rows.length + ')'), rows.length ? rows : h('p', { class: 'empty' }, 'No row has changed.'), h('div', { class: 'mrow' }, h('button', { class: 'btn', onclick: () => close() }, 'Close'))), { wide: true });
}
function closeRound(t) {
  for (const k of ['assess', 'brief']) if (CTL[k]) CTL[k].abort();
  const ls = lastScore(t); t.rounds.push({ n: t.round, label: t.roundLabel || '', at: Date.now(), score: t.score !== '' ? +t.score : ls.s, got: ls.got, pos: ls.pos, prompt: t.base.prompt, rows: clone(t.base.rows), changes: t.log.filter(e => e.round === t.round && !e.undone).length });
  { let prev = null; for (const s of t.segs) { if (s.gone) { if (prev && /\n/.test(s.sep) && !/\n/.test(prev.sep)) prev.sep = s.sep; } else prev = s; } }   /* as joinPrompt reads it: a removed sentence leaves its paragraph break behind */
  t.segs = live(t); t.segs.forEach(s => { s.o = s.text; s.ob = s.by; delete s.os; delete s.osr; delete s.aft; delete s.para; }); t.rows = act(t); t.rows.forEach(r => { r.o = rowSnap(r); r.res = null; r.exp = ''; r.expBy = ''; r.tri = ''; r.triBy = ''; r.triWhy = ''; r.cg = null; });
  t.base = { prompt: joinPrompt(t), rows: t.rows.map(r => Object.assign(rowSnap(r), { res: null })) }; t.sugs = []; t.quality = []; t.outs = []; t.assess = null; t.brief = null; t.score = ''; t.roundLabel = ''; t.outNotes = ''; t.round++; bucketOf(t, 'outs').length = 0; touch(t); IT.step = 'round'; render(); window.scrollTo(0, 0);
  toast('Round ' + (t.round - 1) + ' closed. Plug in the new grading report when it arrives.');
}
function stepNext(t) {
  const p = proj(t), entries = t.log.filter(e => e.round === t.round), liveN = entries.filter(e => !e.undone).length; const openN = t.sugs.filter(x => x.status === 'open').length;
  const logEl = entries.length ? entries.slice().reverse().map(e => h('div', { class: 'clog' + (e.undone ? ' undone' : '') }, h('div', null, whoChip(e.who), h('div', { class: 'lt' }, new Date(e.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))),
    h('div', { class: 'lb' }, h('b', null, e.ref + ': ' + ({ edit: 'changed', add: 'added', remove: 'removed', restore: 'put back' })[e.kind] + (e.undone ? ' (undone)' : '')), h('div', null, e.kind === 'edit' ? (closeTo(e.before, e.after) ? D(e.before, e.after) : [h('div', null, h('del', null, e.before)), h('div', null, h('ins', null, e.after))]) : e.kind === 'remove' ? h('del', null, e.before) : h('ins', null, e.after)), e.why ? h('div', { style: 'font-size:.86rem;color:var(--im-ink)' }, SPARK + ' The AI’s reason: ' + e.why) : null),
    canUndo(t, e) ? h('button', { class: 'link', onclick: () => undo(t, e) }, 'Undo') : h('span', null))) : h('p', { class: 'empty' }, 'No changes yet this round. Your prompt and rubric are exactly as the round started.');
  const hist = t.rounds.length ? h('div', { class: 'row', style: 'align-items:flex-end' }, h('div', { class: 'spark', role: 'img', 'aria-label': 'Score by round: ' + t.rounds.map(r => 'round ' + r.n + ' ' + f2(r.score)).join(', ') }, h('span', { class: 'tg', style: 'bottom:' + (100 * (+t.target || 0.2)) + '%' }), t.rounds.map(r => h('i', { class: r.score != null && r.score < +t.target ? 'ok' : '', style: 'height:' + Math.max(4, 100 * (r.score || 0)) + '%', title: 'Round ' + r.n + (r.label ? ' (' + r.label + ')' : '') + ': ' + f2(r.score) }))), h('div', { class: 'hint in' }, t.rounds.map(r => 'Round ' + r.n + (r.label ? ' (' + r.label + ')' : '') + ': ' + f2(r.score) + ', ' + r.changes + ' change' + (r.changes === 1 ? '' : 's') + ' after it').join(' · '))) : null;
  return [
    h('section', { class: 'card' }, h('h2', null, 'Where the next round is heading'),
      h('div', { class: 'ttiles' }, tile(f2(t.score !== '' ? +t.score : lastScore(t).s), 'last round'), tile(projText(p), 'projected next round', p.hi != null && p.hi < +t.target ? 'good' : 'warn'), tile('under ' + f2(+t.target), 'target', 'good'), tile(liveN, 'changes this round'), tile(openN, 'AI suggestions still waiting')), hist),
    h('section', { class: 'card' }, h('div', { class: 'row', style: 'margin-top:0' }, h('h2', { style: 'margin:0' }, 'Change log, round ' + t.round), h('span', { class: 'grow' }), h('button', { class: 'btn sm ghost', onclick: () => compare(t) }, 'Compare start and now'), h('button', { class: 'btn sm ghost', disabled: !t.log.length, onclick: () => saveFile(stem(t) + '-change-log.md', logText(t)) }, 'Download the log')),
      h('p', { class: 'hint' }, 'Every change to your prompt and rubric, newest first, with who made it. An undone change stays listed.'), logEl),
    h('section', { class: 'card' }, h('h2', null, 'Plan for the next iteration'), h('p', { class: 'hint' }, AIN('The AI pulls the round together: what to put into the prompt, the rubric, the input files and the list of output files. It is advice to weigh. It changes nothing.')),
      t.brief ? h('div', { class: 'clbox' }, h('div', { class: 'ch' }, SPARK + AIN(' The AI’s plan'), h('span', { class: 'grow' }), t.brief.text ? h('button', { class: 'link', onclick: () => copy(t.brief.text, 'Plan copied.') }, 'Copy') : null), h('pre', { id: 'itBrief' }, t.brief.text)) : null,
      claudeBar('brief', t.brief ? 'Write the plan again' : AIN('Write the plan with the AI'), askBrief)),
    h('section', { class: 'card' }, h('h2', null, 'Take it to the platform'), h('p', { class: 'hint' }, 'The rubric file uses the same columns you loaded: criterion, score, tags, forms. Dropped rows are left out.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => copy(joinPrompt(t), 'Prompt copied.') }, 'Copy the prompt'), h('button', { class: 'btn ghost', onclick: () => saveFile(stem(t) + '-prompt-round-' + (t.round + 1) + '.md', joinPrompt(t)) }, 'Prompt as a file'), h('button', { class: 'btn', onclick: () => saveFile(stem(t) + '-rubric-round-' + (t.round + 1) + '.csv', rubricCsv(t)) }, 'Rubric as CSV'), h('button', { class: 'btn ghost', onclick: () => copy(rubricCsv(t), 'Rubric copied as CSV.') }, 'Copy the rubric')),
      openN ? h('div', { class: 'tip' }, openN + ' AI suggestion' + (openN > 1 ? 's are' : ' is') + ' still waiting. Suggestions you have not accepted are not in these files.') : null),
    h('section', { class: 'card' }, h('h2', null, 'Close this round'), h('p', { class: 'hint' }, 'Once you have sent the new prompt and rubric for grading, close the round. The page keeps a snapshot of what was graded and its score, your current text becomes the new starting point, and the first step waits for the next report. The change log is kept.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: e => { const b = e.currentTarget; if (b.dataset.sure) closeRound(t); else { b.dataset.sure = 1; b.textContent = 'Press again to close round ' + t.round; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Close round ' + t.round + ' and start round ' + (t.round + 1); } }, 4000); } } }, 'Close round ' + t.round + ' and start round ' + (t.round + 1))))
  ];
}

/* ---------- home ---------- */
function newTask(o) { const t = Object.assign({ id: uid('t'), title: '', target: 0.2, round: 1, roundLabel: '', score: '', segs: [], base: { prompt: '', rows: [] }, rows: [], sugs: [], log: [], quality: [], outs: [], assess: null, brief: null, rounds: [], focus: '', outNotes: '', promptFrom: '', rubricFrom: '', created: Date.now(), updated: Date.now(), pid: S.cur }, o || {}); IT.tasks[t.id] = t; IT.order.unshift(t.id); return t; }
/* the first round of a project, set up from the prompt and the rubric the project already holds */
function firstRound() {
  const p = S.projects[S.cur], t = newTask({ title: p.name }); if (p.prompt.trim()) { setPrompt(t, p.prompt); t.promptFrom = ''; } if (p.rows.length) setRows(t, orderedRows(p).map(r => ({ text: r.text, pts: r.pts, type: r.type })), 'My rubric');
  IT.cur = t.id; IT.step = 'round'; touch(t); render(); window.scrollTo(0, 0); toast('Round 1 is open' + (p.rows.length ? ' with ' + p.rows.length + ' row' + (p.rows.length === 1 ? '' : 's') + ' from My rubric' : '') + '. What you change here does not change the Draft.');
}
function renderHome() {
  const p = S.projects[S.cur], all = IT.order.map(id => IT.tasks[id]).filter(mine);
  const pick = h('input', { type: 'file', accept: '.json', class: 'sr', onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); if (!o || o.app !== 'rubric-iterate' || !o.tasks) throw 0; let k = 0; let here = 0; for (const [id0, s] of Object.entries(o.tasks)) { if (mine(IT.tasks[id0]) || Object.values(IT.tasks).some(x => x.was === id0 && mine(x))) { here++; continue; } if (!sound(s)) continue;   /* a task that lives in another project comes in as a copy of its own */
      const id = IT.tasks[id0] || IT.deleted.includes(id0) ? uid('t') : id0; if (id !== id0) s.was = id0; s.id = id; s.updated = Date.now(); s.pid = S.cur; IT.tasks[id] = s; IT.order.push(id); IT.dirty.add(id); k++; } save(); flush(); render(); toast(k + ' task' + (k === 1 ? '' : 's') + ' added from the backup.' + (here ? ' ' + here + (here === 1 ? ' is' : ' are') + ' in this project already.' : '')); } catch (x) { toast('That file is not a backup from this page.'); } } });
  return [
    h('section', { class: 'card' }, h('h2', null, 'Rounds in ' + p.name, h('span', { class: 'grow' }), h('button', { class: 'btn sm', onclick: () => { const t = newTask(); IT.cur = t.id; IT.step = 'round'; touch(t); render(); } }, 'New task'), all.length ? h('button', { class: 'btn sm ghost', onclick: () => saveFile('rubric-iterate-backup.json', JSON.stringify({ app: 'rubric-iterate', v: 1, tasks: Object.fromEntries(all.map(t => [t.id, t])) })) }, 'Download backup') : null, h('label', { class: 'btn sm ghost' }, 'Open a backup', pick)),
      h('p', { class: 'hint' }, AIN('One task is one prompt and its rubric, taken through graded rounds. Each round: plug in the grading report, read where the points went, look at what the model produced, revise the prompt and the rubric with the AI’s suggestions kept apart from your own words, then send the next version out.')),
      all.length ? h('div', { class: 'tcards' }, all.map(t => { const ls = lastScore(t), s = t.score !== '' ? +t.score : ls.s, n = t.sugs.filter(x => x.status === 'open').length; return h('button', { class: 'tcard', onclick: () => { IT.cur = t.id; IT.step = t.rows.length ? 'read' : 'round'; IT.filt = 'all'; render(); window.scrollTo(0, 0); } }, h('span', { class: 'stchip ' + (s != null && s < +t.target ? 'st-final' : 'st-rev') }, 'Round ' + t.round + (s != null ? ' · ' + f2(s) : ' · waiting for a report')), h('b', null, t.title || 'Untitled task'), h('span', { class: 'f' }, graded(t).length + ' rows · target under ' + f2(+t.target) + (n ? ' · ' + n + ' AI suggestions waiting' : ''))); }))
        : h('div', null, h('p', { class: 'empty' }, 'Nothing here yet. This Lab belongs to ' + p.name + ' only.'),
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: firstRound }, 'Start round 1'), h('span', { class: 'hint in' }, p.prompt.trim() || p.rows.length ? 'Starts with this project’s own ' + [p.prompt.trim() ? 'prompt' : '', p.rows.length ? p.rows.length + ' rubric row' + (p.rows.length === 1 ? '' : 's') : ''].filter(Boolean).join(' and ') + '. The Draft stays as it is.' : 'This project has no prompt or rubric yet, so round 1 starts empty. You can plug both in there.')))),
    h('p', { class: 'privacy' }, h('span', { id: 'itSave' }), AIN(' When you ask the AI for something here, the page sends it this task’s prompt, rubric rows, results and quality notes, and the text of the input files, and for the output check, the text of the output files. Pictures and video frames go to the AI only when you press a button that says so.'))
  ];
}

/* ---------- frame ---------- */
const EXT = { steps: [], ctx: [], pre: [], post: [] };   /* extension registry: iterate-holes.js adds steps {key, label, after, render(t), badge(t)} and context blocks fn(t, N); iterate-ux.js adds functions that run before (pre) and after (post) each redraw */
const allSteps = () => { const L = STEPS.map(x => x.slice()); for (const x of EXT.steps) { if (x.when && !x.when()) continue;   /* a step can belong to some projects only */ const i = L.findIndex(y => y[0] === x.after); L.splice(i < 0 ? L.length : i + 1, 0, [x.key, x.label, x]); } return L; };
const STEPS = [['round', 'Round in'], ['read', 'Read the score'], ['outs', 'Model outputs'], ['prompt', 'Prompt'], ['rubric', 'Rubric'], ['next', 'Changes and next round']];
function go(k) { IT.step = k; IT.filt = 'all'; EDIT.id = EDIT.add = null; render(); window.scrollTo(0, 0); }
const band = () => h('div', { class: 'itband' }, h('b', null, 'Iteration Lab' + (S.cur !== 'example' ? ' · ' + S.projects[S.cur].name : '')), h('span', null, AIN('After a graded round: read the report, study the outputs, then revise. Your words stay yours. The AI only suggests.')));
/* A redraw replaces every element of the tab. Two things it must not take away: the box someone is typing in, when the redraw comes from
   something that ended by itself (a Claude answer, a file read, a progress step), and the button under a mouse or finger that is down, when
   leaving a box saves it and redraws. Both redraws wait: the first until the box is left, the second until the click has landed. */
const HOLD = { el: null, v: '', act: 0, press: 0, wait: 0, left: false };
document.addEventListener('focusin', e => { HOLD.el = e.target; HOLD.v = e.target && typeof e.target.value === 'string' ? e.target.value : ''; }, true);
for (const k of ['click', 'change', 'input', 'keydown', 'keyup', 'paste', 'drop', 'submit']) { document.addEventListener(k, e => { HOLD.act = 1; HOLD.left = k === 'change' && /^(TEXTAREA|INPUT)$/.test(e.target.tagName) && document.activeElement !== e.target; if (k === 'click') HOLD.press = 0; if (k === 'change' && e.target === HOLD.el && typeof e.target.value === 'string') HOLD.v = e.target.value;   /* a change has been handed to the page: the box holds nothing unsaved now, as after the small arrows of a number box */ setTimeout(() => { HOLD.act = 0; }, 0); }, true); window.addEventListener(k, () => { HOLD.act = 0; }); }   /* act: the redraw is asked for by what the person is doing right now */
for (const k of ['pointerdown', 'mousedown']) document.addEventListener(k, () => { HOLD.press = Date.now(); }, true);
for (const k of ['pointerup', 'mouseup', 'pointercancel', 'dragend']) document.addEventListener(k, () => { const p = HOLD.press; setTimeout(() => { if (HOLD.press === p) HOLD.press = 0; }, 0); }, true);
function held() {
  if (HOLD.press && Date.now() - HOLD.press < 4000) return 60;
  const a = document.activeElement; if (HOLD.act || !a || !/^(TEXTAREA|INPUT)$/.test(a.tagName) || /^(checkbox|radio|file|button|submit|range)$/.test(a.type || '') || !a.closest('#tab-iterate, #itPop')) return 0;
  return (a === HOLD.el && a.value !== HOLD.v) || (a.tagName === 'TEXTAREA' && a.closest('#itPop')) ? 300 : 0;
}
function render() {
  /* a box that is being left with the Tab key reports its change before the next box has the cursor. A redraw right then would leave the cursor nowhere, and the space bar would scroll the page */
  clearTimeout(HOLD.wait); if (HOLD.act && HOLD.left) { HOLD.wait = setTimeout(render, 0); return; } { const ms = held(); if (ms) { HOLD.wait = setTimeout(render, ms); return; } }
  const m = $('#tab-iterate'), t = cur(); if (!m) return; for (const f of EXT.pre) { try { f(); } catch (e) { } } sync(); closePop(); const y = window.scrollY; if (t) { t.ins = t.ins || []; t.refs = t.refs || []; t.outs = t.outs || []; }
  if (S.cur === 'example') { IT.cur = null; m.replaceChildren(band(), startCard('An Iteration Lab')); note(); return; }
  if (!t) { IT.cur = null; m.replaceChildren(band(), ...renderHome().flat(Infinity).filter(Boolean)); note(); for (const f of EXT.post) { try { f(null); } catch (e) { } } return; }
  const ls = lastScore(t), s = t.score !== '' ? +t.score : ls.s; const R = { round: stepRound, read: stepRead, outs: stepOuts, prompt: stepPrompt, rubric: stepRubric, next: stepNext }; EXT.steps.forEach(x => { if (!x.when || x.when()) R[x.key] = x.render; }); if (!R[IT.step]) IT.step = 'round'; const body = R[IT.step](t);
  const nP = openSugs(t, 'prompt').length, nR = openSugs(t, 'rubric').length;
  setKids(m, band(),
    h('div', { class: 'row', style: 'margin:0 0 .6rem' }, h('button', { class: 'link', onclick: () => { IT.cur = null; render(); } }, '← All tasks'), h('h2', { style: 'margin:0' }, t.title || 'Untitled task'), h('span', { class: 'stchip st-ready' }, 'Round ' + t.round + (t.roundLabel ? ' · ' + t.roundLabel : '')), s != null ? h('span', { class: 'stchip ' + (s < +t.target ? 'st-final' : 'st-rev') }, f2(s) + ' → under ' + f2(+t.target)) : null, h('span', { class: 'grow' }),
      h('button', { class: 'btn sm ghost danger', onclick: e => { const b = e.currentTarget; if (b.dataset.sure) { IT.cur = null; dropIds([t.id]); render(); toast('Task deleted.'); } else { b.dataset.sure = 1; b.textContent = 'Press again to delete'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Delete'; } }, 3500); } } }, 'Delete')),
    h('nav', { class: 'tsteps', 'aria-label': 'Steps' }, allSteps().map(([k, l, x], i) => { let b = ''; if (x && x.badge) { try { b = x.badge(t); } catch (e) { } } return h('button', { class: IT.step === k ? 'on' : '', 'aria-current': IT.step === k ? 'step' : null, onclick: () => go(k) }, h('span', { class: 'tnum' }, i + 1), l, (k === 'prompt' && nP) || (k === 'rubric' && nR) ? h('span', { class: 'tnum cl', title: 'AI suggestions waiting' }, SPARK + ' ' + (k === 'prompt' ? nP : nR)) : null, b !== '' && b != null ? h('span', { class: 'tnum', style: 'background:var(--butter);color:var(--butter-ink)', title: x.badgeTitle || '' }, b) : null); })),
    h('section', { class: 'tstep' + (IT.shown !== t.id + IT.step ? ' in' : '') }, [body].flat(Infinity).filter(Boolean)));
  IT.shown = t.id + IT.step; window.scrollTo(0, y); note(); for (const f of EXT.post) { try { f(t); } catch (e) { } }
}
load(); window.renderIterate = render; window.__iterate = { rowsFromText, segAdd, segGone, segEdit, undo, canUndo, closeRound, structureOf, ncRead, ncOpen, sync, file, move, enter, drop, dropIds, owner, firstRound, IT, segment, joinPrompt, resultsFromText, resultsFromJson, qualityFromText, lastScore, proj, rubricCsv, ext: EXT,
  api: { listOf, noOf, h, uid, clip, clone, f2, num, toast, cur, touch, render, go, run, claudeBar, ctx, mkSug, rubricApply, live, act, graded, openSugs, rowNo, segNo, whoChip, tile, saveFile, copy, csvCell, stem, jaccard, tokset, normType, loose, pickFile, HITLAB, TRI, SPARK, STRAT, HOUSE, BUSY, ERR, MAN } };   /* api: what iterate-holes.js uses */
})();
