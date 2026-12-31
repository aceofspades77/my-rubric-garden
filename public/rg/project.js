/* Rubric Garden: the Project tab. One page that shows everything the open project holds, what to do next, and what the project knows.
   Each project is its own container. index.html keeps the rule (each library rubric, Lab task and submission carries the id of its project);
   this file draws the container, keeps the project's knowledge (p.kb), gives a new project its baseline, and files older pieces that fit no project.
   Knowledge: p.kb is a list of sections { id, t: title, h: the question it answers, x: text, by: 'claude' while a draft from Claude is not confirmed, u: last change }.
   Claude reads it with every request in this project. The tested model never sees it.
   Loaded by index.html, which supplies the projects and the shared helpers. */
(function () {
'use strict';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#tab-home>.card,#tab-home>.grid2{margin-bottom:1rem}
/* the Project tab is one more tab in the row, so every tab gives up a little side room and the row wraps where it did before */
#tabs{gap:.12rem} #tabs button:not(.wf){padding-left:.74rem;padding-right:.74rem}
.pjbox{position:relative;border:3px solid rgba(173,89,103,.42);border-radius:26px;padding:1.5rem 1.2rem 1.1rem;margin-top:1.3rem;background:rgba(255,255,255,.34)}
.pjtab{position:absolute;top:-1.05rem;left:1.2rem;max-width:calc(100% - 2.4rem);background:var(--gold);color:#fff;font-family:var(--display);font-weight:700;font-size:1.05rem;border-radius:99px;padding:.3rem 1.1rem;box-shadow:0 8px 18px -10px rgba(140,63,78,.8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pjmap{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:1.5rem}
.pjs{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:.1rem;text-align:left;border:1.5px dashed rgba(170,100,110,.5);background:rgba(255,255,255,.5);border-radius:18px;padding:.65rem .65rem;cursor:pointer;min-width:0;color:var(--ink);font:inherit;line-height:1.3}
.pjs:hover{background:rgba(255,255,255,.92)} .pjs.has{border:1.5px solid #9fdcc3;background:rgba(236,250,243,.8)} .pjs.next{border:2.5px solid var(--accent);background:#fff;box-shadow:0 0 0 5px rgba(173,89,103,.16)}
.pjs b{font-family:var(--display);font-size:.95rem} .pjs .n{font-size:.86rem;color:var(--ink2);overflow-wrap:anywhere} .pjs .go{font-size:.76rem;font-weight:700;color:#fff;background:var(--accent);border-radius:99px;padding:.05rem .6rem;margin-bottom:.15rem} .pjs b i{font-style:normal;color:#1f9d78;margin-left:.3rem}
.pjmap .pjs+.pjs::before{content:"";position:absolute;left:-1.23rem;top:50%;width:.75rem;height:.75rem;margin-top:-.38rem;border-top:3px solid #c9828a;border-right:3px solid #c9828a;transform:rotate(45deg) scale(.72)}
.pjside{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.9rem;margin-top:1.1rem;padding-top:1rem;border-top:1.5px solid rgba(170,100,110,.22)}
.pjnext{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .9rem;margin-top:1.1rem;font-size:1.05rem} .pjnext b{font-family:var(--display)}
@media (max-width:1150px){.pjmap{grid-template-columns:repeat(3,minmax(0,1fr))} .pjside{grid-template-columns:repeat(2,minmax(0,1fr))}} @media (max-width:560px){.pjmap{grid-template-columns:repeat(2,minmax(0,1fr))} .pjside{grid-template-columns:minmax(0,1fr)}}
.kbs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,21rem),1fr));gap:.8rem;margin-top:.8rem}
.kb{background:rgba(255,255,255,.56);border:1px solid rgba(255,255,255,.85);border-left:6px solid rgba(170,100,110,.3);border-radius:16px;padding:.6rem .8rem .7rem;box-shadow:var(--lift);min-width:0} .kb.has{border-left-color:#1f9d78} .kb.cl{border-left:6px dashed var(--im)}
.kb label{display:block;font-family:var(--display);font-weight:600} .kb .q{font-size:.86rem;color:var(--ink2);margin:.05rem 0 .4rem} .kb textarea{min-height:4.6rem;font-size:.95rem}
.kbh{display:flex;gap:.5rem;align-items:baseline} .kbh .link{font-size:.78rem} .kbcl{font-size:.84rem;color:var(--im-ink);display:flex;flex-wrap:wrap;gap:.2rem .6rem;align-items:center;margin-top:.3rem}
.pjfold summary{cursor:pointer;font-family:var(--display);font-weight:600;font-size:1.05rem;color:var(--accent-deep)}
` }));

/* ---------- the baseline: what every new project starts with ---------- */
const BASE_KB = [
  ['goal', 'Goal and audience', 'Who asked for this, who will read it, and what will they decide with it?'],
  ['out', 'What must come back', 'Each file, its format, its length, and anything it has to contain.'],
  ['field', 'Field basics', 'Terms, units, standards and methods a specialist takes for granted.'],
  ['facts', 'Facts to rely on', 'Numbers, names and dates you have checked, each with its source.'],
  ['limits', 'Limits and traps', 'What the task rules out, known problems in the data, and easy mistakes.'],
  ['grader', 'What the grader needs', 'What someone with no background must be told or shown to judge the work.'],
  ['calls', 'Decisions made', 'What you settled, when, and why.'],
  ['open', 'Open questions', 'What is still unanswered, and who can answer it.']
].map(([id, t, q]) => ({ id, t, h: q }));
const BKEY = 'rubric-garden-baseline-v1', KMAX = 6000;
/* your own starting point, if you saved one. RAW is what this browser keeps: the starting point with the time it was chosen (at) and, until the account has it, unsent.
   Going back to the built-in baseline is kept as { gone: true } for as long as the account has not heard of it */
let RAW = null; try { RAW = JSON.parse(localStorage.getItem(BKEY) || 'null'); } catch (e) { } if (!RAW || typeof RAW !== 'object') RAW = null;
/* a starting point carries the name of the person who chose it (who), once the platform has named them. One that carries somebody else's name is kept beside this person's own (HELD),
   stored again unchanged, and never sent to this person's account (the top of sync.js) */
const WHO = window.__who; let HELD = null; if (RAW && RAW.held && typeof RAW.held === 'object') HELD = RAW.held; if (RAW) delete RAW.held;
let MINE = null; function sortMine() { const a = [RAW, HELD].filter(Boolean), mine = a.find(x => !WHO.back(x.who)) || null, other = a.find(x => x !== mine) || null, same = mine === RAW && other === HELD; RAW = mine; HELD = other; MINE = RAW && !RAW.gone ? RAW : null; return !same; }
sortMine();
WHO.add({ what: ['starting point', 'starting points'], far: () => [RAW, HELD].filter(x => x && WHO.far(x.who)).length, turn: () => { const ch = sortMine(); if (ch) pulled = false; return ch; } });
const start = () => ((MINE && Array.isArray(MINE.kb) && MINE.kb.length) ? MINE.kb : BASE_KB).map(s => ({ id: s.id, t: s.t, h: s.h || '', x: '', by: '', u: 0 }));
function baseline(p) { p.kb = start(); if (MINE && MINE.rules) p.rules = MINE.rules; }
const NOT_SENT = ' Your account could not be reached, so for now this is kept in this browser. It is sent the next time you open the Project tab with a connection.';
const keepMine = () => { try { const own = RAW && (MINE || RAW.unsent) ? RAW : null; if (own || HELD) localStorage.setItem(BKEY, JSON.stringify(own && HELD ? Object.assign({}, own, { held: HELD }) : own || HELD)); else localStorage.removeItem(BKEY); } catch (e) { } };
async function sendMine() { if (RAW && WHO.far(RAW.who)) return false; try { await dbSet('baseline', { v: 1, own: MINE ? { rules: MINE.rules, kb: MINE.kb } : null, at: (RAW && RAW.at) || 0 }); if (RAW) delete RAW.unsent; keepMine(); return true; } catch (e) { return false; } }
/* false: kept in this browser, but the account could not be reached. It is then sent the next time the account is read (pullMine) */
async function saveMine(o) { if (RAW && RAW.unsent && WHO.far(RAW.who) && !HELD) HELD = RAW; RAW = Object.assign(o ? Object.assign({}, o) : { gone: true }, { at: Date.now(), unsent: true }, WHO.me() != null ? { who: WHO.me() } : null); MINE = o ? RAW : null; keepMine(); return DBX.col ? sendMine() : true; }
/* the newer choice wins: one made here that the account has not seen is sent, anything else is taken from the account */
let pulled = false; async function pullMine() {
  if (pulled || !DBX.col) return; pulled = true;
  try {
    const d = await withTimeout(DBX.col.doc('baseline').get(), 8000), r = d.exists ? clone(d.data()) : null;
    if (RAW && RAW.unsent && WHO.far(RAW.who) && !HELD) { HELD = RAW; RAW = MINE = null; }
    if (RAW && RAW.unsent && (RAW.at || 0) > ((r && r.at) || 0)) { if (!(await sendMine())) pulled = false; return; }
    if (r) { MINE = r.own || null; RAW = MINE ? Object.assign(MINE, { at: r.at || 0 }, WHO.me() != null ? { who: WHO.me() } : null) : null; keepMine(); refresh(); }
  } catch (e) { pulled = false; }
}

/* ---------- knowledge ---------- */
const kbOf = p => Array.isArray(p.kb) ? p.kb : start();                     // a project from before this has none yet: it shows the baseline, and nothing is saved until you write
const kbOwn = p => { if (!Array.isArray(p.kb)) p.kb = start(); return p.kb; };
const filled = p => kbOf(p).filter(s => (s.x || '').trim()).length;
function edit(pid, id, o) { const p = S.projects[pid], s = p && kbOwn(p).find(x => x.id === id); if (!s) return; Object.assign(s, o, { u: Date.now() }); touch('kb', p); }
function text(p, budget = 24000) {
  if (!p || !Array.isArray(p.kb)) return ''; const L = p.kb.filter(s => (s.x || '').trim()); if (!L.length) return ''; const each = Math.max(500, Math.floor(budget / L.length));
  return ['WHAT THE AUTHOR KNOWS ABOUT THIS PROJECT. These are the author\'s own notes. The tested model never sees them.',
    'Use them for terms, facts, limits and decisions. Where a note and a measured fact disagree, the measured fact wins. A requirement that appears only here is not Explicit.',
    '"""', ...L.map(s => '[' + s.t + (s.by === 'claude' ? ', a draft the author has not confirmed' : '') + ']\n' + clip(s.x.trim().split('"""').join("'''"), each)), '"""'].join('\n');
}
const ASK = { busy: '', err: '', pid: '' };
async function draftKb() {
  const p = P(), pid = p.id; if (!CAP.sample) { toast(CAP.sampleKnown ? noClaudeMsg() : AIN('Still connecting to the AI. Try again in a few seconds.')); return; } if (ASK.busy) return;
  const empty = kbOf(p).filter(s => !(s.x || '').trim()); if (!empty.length) { toast('Every section already has something in it.'); return; }
  Object.assign(ASK, { busy: AIN('The AI is reading the prompt and the file notes'), err: '', pid }); refresh();
  try {
    const a = await CAP.sample.json(['You help a project manager set up the knowledge page of one grading-rubric project. Write a first draft for the empty sections below, using only the material given here. She checks and edits every line.', '',
      'TASK PROMPT:', '"""', cutPrompt(p.prompt) || '(not pasted yet)', '"""', '', isLater(p) ? 'THE INPUT FILES:' : 'INPUT FILES (measured by a script):', bundleText(p, 40000), ...(descOf(p) ? ['', descText(p, 15000)] : []), ...(notesText(p) ? ['', 'NOTES FROM AN EARLIER READ:', notesText(p)] : []), ...(text(p) ? ['', text(p, 12000)] : []), '',
      'EMPTY SECTIONS:', ...empty.map(s => ' - id "' + s.id + '": ' + s.t + '. ' + s.h), '',
      'Rules: short plain lines, max 90 words per section, one point per line starting with "- ". Say where each point comes from in brackets, such as (prompt) or (file name). General field knowledge is allowed only in "Field basics" and is marked (general knowledge). Never invent a number, a name, a date or a source. When the material says nothing for a section, leave that section out. For open questions, list what the material leaves unanswered. Plain ASCII, no em dashes.',
      'Reply with only one JSON object: {"<section id>":"<text>"}.'].join('\n'), { cache: false });
    let n = 0; for (const s of empty) { const x = a && typeof a === 'object' ? a[s.id] : null, v = (Array.isArray(x) ? x.join('\n') : String(x || '')).trim().slice(0, KMAX), q = S.projects[pid]; if (!v || !q) continue; const now = kbOwn(q).find(y => y.id === s.id); if (now && !(now.x || '').trim()) { edit(pid, s.id, { x: v, by: 'claude' }); n++; } }
    if (n) toast(AIN('The AI drafted ') + n + (n === 1 ? ' section' : ' sections') + '. Check each one, then keep or change it.'); else ASK.err = AIN('The AI found nothing to put in the empty sections yet. Add the prompt or the files first.');
  } catch (e) { ASK.err = errCopy(e); }
  ASK.busy = ''; refresh();
}
function kbCard(p) {
  const pid = p.id, L = kbOf(p), can = !!(p.prompt.trim() || p.digest.length || descOf(p)), here = ASK.pid === pid;
  const sec = s => {
    const q = h('p', { class: 'q' }, s.h || 'Your own section.'); const box = h('div', { class: 'kb' + (s.by === 'claude' ? ' cl' : (s.x || '').trim() ? ' has' : '') });
    const ta = h('textarea', { id: 'kb-' + s.id, class: 'auto', rows: 3, maxlength: KMAX, oninput: e => { grow(e.target); edit(pid, s.id, { x: e.target.value, by: '' }); box.className = 'kb' + (e.target.value.trim() ? ' has' : ''); const c = box.querySelector('.kbcl'); if (c) c.remove(); counts(); } }, s.x || '');
    box.append(h('div', { class: 'kbh' }, h('label', { for: 'kb-' + s.id, style: 'flex:1 1 auto' }, s.t), h('button', { class: 'link', onclick: async () => { const nm = await askText('Name of this section', s.t); if (nm) { edit(pid, s.id, { t: nm.slice(0, 80) }); refresh(); } } }, 'Rename'),
      h('button', { class: 'link', 'aria-label': 'Remove the section ' + s.t, onclick: async () => { if ((s.x || '').trim() && !await askConfirm('Remove "' + s.t + '" and what is written in it?', 'Remove')) return; const w = S.projects[pid]; if (!w) return; w.kb = kbOwn(w).filter(x => x.id !== s.id); (w.kgone = w.kgone || []).push(s.id); touch('kb', w); refresh(); } }, 'Remove')), q, ta);
    if (s.by === 'claude') box.append(h('div', { class: 'kbcl' }, '✦ Drafted by the AI. Check it.', h('button', { class: 'link', onclick: () => { edit(pid, s.id, { by: '' }); refresh(); } }, 'Keep it'), h('button', { class: 'link', onclick: () => { edit(pid, s.id, { x: '', by: '' }); refresh(); } }, 'Clear it')));
    return box;
  };
  return h('section', { class: 'card', id: 'kbCard' }, h('h2', null, 'What this project knows', h('span', { class: 'stchip ' + (filled(p) ? 'st-final' : 'st-new'), id: 'kbN' }, filled(p) + ' of ' + L.length + ' filled')),
    h('p', { class: 'hint' }, AIN('The starting structure for this project’s knowledge. Fill in what you have and leave the rest. The AI reads it with every request here, and only here. The tested model never sees it.')),
    here && ASK.err ? h('div', { class: 'errbox' }, ASK.err) : null,
    h('div', { class: 'row' }, here && ASK.busy ? h('span', { class: 'working' }, h('span', { class: 'spin' }), ASK.busy) : h('button', { class: 'btn sm', disabled: !can || !CAP.sample || !!ASK.busy, onclick: draftKb }, AIN('✦ Draft the empty ones with the AI')),
      h('button', { class: 'btn sm ghost', onclick: async () => { const nm = await askText('Name of the new section'); const w = S.projects[pid]; if (nm && w) { kbOwn(w).push({ id: uid('kb'), t: nm.slice(0, 80), h: '', x: '', by: '', u: Date.now() }); touch('kb', w); refresh(); } } }, '+ Add a section'),
      h('span', { class: 'hint in' }, can ? AIN('The AI uses only your prompt and files, and marks its drafts until you keep them.') : AIN('Add the prompt or files on the Load tab and the AI can write a first draft.'))),
    h('div', { class: 'kbs' }, L.map(sec)));
}

/* ---------- what the project holds ---------- */
const labTasks = () => window.__iterate ? Object.values(window.__iterate.IT.tasks) : [], subs = () => window.__intake ? Object.values(window.__intake.IN.subs) : [];
const labOwner = t => window.__iterate.owner(t), subOwner = s => window.__intake.owner(s);
const count = pid => ({ lib: Object.values(LIB.items).filter(R => libOwner(R) === pid).length, lab: labTasks().filter(t => labOwner(t) === pid).length, sub: subs().filter(s => subOwner(s) === pid).length, pics: window.__pics ? window.__pics.list(S.projects[pid]).length : 0, chat: window.__chat ? window.__chat.count(pid) : 0 });
const goTo = sel => { const e = $(sel); if (e) { e.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); const f = e.querySelector('textarea,input'); if (f) f.focus({ preventScroll: true }); } };
const many = (n, a, b) => fmt(n) + ' ' + (n === 1 ? a : b);
function stations(p) {
  const c = count(p.id), ns = sentsOf(sourcesOf(p)[0]).length, d = descOf(p), t = labTasks().filter(x => labOwner(x) === p.id).sort((a, b) => (b.updated || 0) - (a.updated || 0))[0];
  const main = [
    { k: 'prompt', name: 'Prompt', has: !!p.prompt.trim(), n: ns ? many(ns, 'sentence', 'sentences') : 'Empty', next: 'Paste the task prompt, exactly as the model gets it.', go: () => setTab('load') },
    { k: 'files', name: 'Input files', has: p.digest.length > 0 || !!d || isLater(p), n: p.digest.length ? many(p.digest.length, 'file', 'files') : isLater(p) ? 'Coming later' : d ? 'Described' : 'None', next: 'Add the input files, or describe them in your own words.', go: () => setTab('load') },
    { k: 'kb', name: 'Knowledge', has: filled(p) > 0, n: filled(p) + ' of ' + kbOf(p).length + ' filled', next: AIN('Write down what you know, or let the AI draft it for you to check.'), go: () => goTo('#kbCard') },
    { k: 'pics', name: 'Grader pictures', opt: true, has: c.pics > 0, n: c.pics ? window.__pics.say(window.__pics.list(p)) : 'None', go: () => goTo('#picsCard') },
    { k: 'rubric', name: 'My rubric', has: p.rows.length > 0, n: many(p.rows.length, 'row', 'rows') + ' of ' + fmt(p.goal || 500), next: 'Open Draft, click a sentence, and keep the row ideas you like.', go: () => setTab(p.rows.length ? 'rubric' : 'draft') },
    { k: 'lab', name: 'Iteration Lab', has: c.lab > 0, n: t ? 'Round ' + t.round + (c.lab > 1 ? ' · ' + c.lab + ' tasks' : '') : 'Not started', next: 'Start round 1 in the Iteration Lab from this prompt and rubric.', go: () => setTab('iterate') }];
  const side = [{ name: AIN('Chats with the AI'), has: c.chat > 0, n: c.chat ? many(c.chat, 'chat', 'chats') : 'None', go: () => setTab('chat') }, { name: 'Expert submissions', has: c.sub > 0, n: c.sub ? many(c.sub, 'submission', 'submissions') : 'None', go: () => setTab('intake') }, { name: 'Rubric library', has: c.lib > 0, n: c.lib ? many(c.lib, 'rubric', 'rubrics') : 'Empty', go: () => setTab('library') }, { name: 'House rules', has: true, n: p.rules === DEFAULT_RULES ? 'Baseline' : 'Edited here', go: () => setTab('rules') }];
  return { main, side, nx: main.find(s => !s.has && !s.opt) || null };
}
function boxCard(p) {
  const { main, side, nx } = stations(p), fresh = main[0] === nx;
  const st = s => h('button', { type: 'button', class: 'pjs' + (s === nx ? ' next' : s.has ? ' has' : ''), onclick: s.go }, s === nx ? h('span', { class: 'go' }, fresh ? 'Start here' : 'Next') : null, h('b', null, s.name, s.has ? h('i', { 'aria-label': 'has something in it' }, '✓') : null), h('span', { class: 'n' }, s.n));
  return h('section', { class: 'card', id: 'pjCard' }, h('div', { class: 'row', style: 'margin-top:0' }, h('p', { class: 'hint in' }, 'Everything in this box belongs to this project only. Other projects do not see it, and nothing of theirs shows here.'), h('span', { class: 'grow' }),
      h('button', { class: 'btn sm ghost', onclick: async () => { const nm = await askText('Project name', p.name); if (nm) { p.name = nm; touch('main', p); renderAll(); } } }, 'Rename')),
    h('div', { class: 'pjbox' }, h('div', { class: 'pjtab' }, p.name), h('div', { class: 'pjmap' }, main.map(st)), h('div', { class: 'pjside' }, side.map(st))),
    h('div', { class: 'pjnext' }, nx ? [h('b', null, 'Next:'), h('span', null, nx.next), h('button', { class: 'btn sm', onclick: nx.go }, 'Go')] : [h('b', null, 'All set up.'), h('span', null, 'Every part of this project has something in it.')]));
}
/* counters on the page while you type, so the box you are in keeps its cursor */
function counts() { const p = P(), a = $('#pjCard'), n = $('#kbN'); if (n) { n.textContent = filled(p) + ' of ' + kbOf(p).length + ' filled'; n.className = 'stchip ' + (filled(p) ? 'st-final' : 'st-new'); } if (a) a.replaceWith(boxCard(p)); }

/* ---------- older pieces that fit no project, and pieces whose project is gone ---------- */
function loose() {
  if (!CAP.dbKnown || (DBX.col && !DBX.ready)) return []; const out = [], lost = o => !o || (!S.projects[o] && !(o in ASIDE));   /* ASIDE (index.html): the project is kept back for another person, not deleted */
  for (const R of Object.values(LIB.items)) if (lost(libOwner(R))) out.push({ kind: 'Library rubric', name: R.name, n: many(R.rows.length, 'row', 'rows'), to: pid => { R.pid = pid; libTouch(R); }, del: () => libDrop([R.id]) });
  for (const t of labTasks()) if (lost(labOwner(t))) out.push({ kind: 'Iteration Lab task', name: t.title || 'Untitled task', n: many(t.rows.length, 'row', 'rows') + ', round ' + t.round, to: pid => window.__iterate.move(t, pid), del: () => window.__iterate.dropIds([t.id]) });
  for (const s of subs()) if (lost(subOwner(s))) out.push({ kind: 'Expert submission', name: s.title || s.expert || 'Untitled submission', n: many(s.rows.length, 'row', 'rows'), to: pid => window.__intake.move(s, pid), del: () => window.__intake.dropIds([s.id]) });
  return out;
}
function looseCard(p) {
  const L = loose(); if (!L.length) return null;
  return h('details', { class: 'card pjfold', id: 'looseCard' }, h('summary', null, L.length === 1 ? '1 older piece is in no project' : L.length + ' older pieces are in no project'), h('p', { class: 'hint' }, 'Made before each project had its own space, or left over from a project that was deleted. They show nowhere else. File one here, or delete it.'),
    L.map(x => h('div', { class: 'file', style: 'margin-top:.6rem' }, h('div', { class: 'fmain' }, h('div', { class: 'fname' }, x.name), h('div', { class: 'facts' }, x.kind + ' · ' + x.n)), h('button', { class: 'btn sm ghost', onclick: () => { x.to(p.id); toast('Moved into ' + p.name + '.'); renderAll(); } }, 'Move into this project'),
      h('button', { class: 'btn sm ghost danger', onclick: async () => { if (await askConfirm('Delete "' + x.name + '" for good? ' + x.kind + ', ' + x.n + '. It goes on every device and cannot be undone.', 'Delete')) { x.del(); toast('Deleted.'); renderAll(); } } }, 'Delete'))));
}

/* ---------- the baseline, folded away ---------- */
function baseCard(p) {
  const sameRules = p.rules === (MINE && MINE.rules || DEFAULT_RULES), n = start().length, rl = String(MINE && MINE.rules || DEFAULT_RULES).split('\n').filter(x => x.trim()).length;
  return h('details', { class: 'card pjfold', id: 'baseCard' }, h('summary', null, 'What every new project starts with'),
    h('ul', { class: 'how' }, h('li', null, h('b', null, rl + ' house rules'), ' and the 3 row types, Explicit, Implicit and Taste.'), h('li', null, h('b', null, n + ' knowledge sections'), ', empty: ' + start().map(s => s.t).join(', ') + '.'), h('li', null, h('b', null, 'Everything else is empty: '), 'prompt, files, grader pictures, rubric, library, submissions and Lab. Nothing is copied from another project.')),
    h('div', { class: 'row' }, h('button', { class: 'btn sm ghost', onclick: async () => { const ok = await saveMine({ rules: p.rules, kb: kbOf(p).map(s => ({ id: s.id, t: s.t, h: s.h || '' })) }); toast('New projects now start with this project’s house rules and section names. None of its text is copied.' + (ok ? '' : NOT_SENT)); refresh(); } }, 'Use this project’s rules and section names from now on'), MINE ? h('button', { class: 'link', onclick: async () => { const ok = await saveMine(null); toast('New projects start with the built-in baseline again.' + (ok ? '' : NOT_SENT)); refresh(); } }, 'Back to the built-in baseline') : null),
    h('p', { class: 'hint' }, MINE ? 'You are using your own starting point.' : sameRules ? 'You are using the built-in baseline.' : 'This project’s house rules are edited. New projects still start with the baseline.'));
}

/* ---------- the tab ---------- */
function render() {
  const root = $('#tab-home'), p = P(); if (!root) return;
  if (p.id === 'example') { setKids(root, startCard('A project page')); return; }
  setKids(root, boxCard(p), window.__pics ? window.__pics.card() : null, kbCard(p), baseCard(p), looseCard(p)); growAll(root);
  pullMine(); for (const x of [window.__iterate, window.__intake, window.__chat]) if (x && x.sync) x.sync();   // so the counts are right even before those tabs are opened
}
/* a redraw that keeps the text box you are in, and its cursor */
function refresh() {
  if (S.tab !== 'home') return; const a = document.activeElement, id = a && a.id, sel = a && a.tagName === 'TEXTAREA' ? [a.selectionStart, a.selectionEnd] : null, folds = $$('#tab-home .pjfold').filter(x => x.open).map(x => x.id); render();
  for (const i of folds) { const g = document.getElementById(i); if (g) g.open = true; } if (id) { const e = document.getElementById(id); if (e && e !== document.activeElement) { e.focus({ preventScroll: true }); if (sel && e.setSelectionRange) e.setSelectionRange(sel[0], sel[1]); } }
}
if (window.__iterate && window.__iterate.ext) window.__iterate.ext.ctx.push((task, N, p) => { const t = text(p || P(), 12000); return t ? t.split('\n') : null; });   // the Lab's requests read the same knowledge
window.renderProject = render; window.__project = { baseline, text, count, refresh, loose, kbOf };
})();
