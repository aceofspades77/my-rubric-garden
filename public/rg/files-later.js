/* Rubric Garden: "Input files will be put in later".
   A switch on the Load tab, one per project (p.later, saved with the project). While it is on and no files are loaded:
   - every request to Claude in this project says the files are on their way and must be taken as present and complete, so their
     absence changes neither the rows nor any check or assessment. The author's own description of the files and any notes made from
     it are kept but not sent, so they do not steer the rows either;
   - every request asks for Fable 5.2. If this account cannot use it, the platform answers with another model. The page can tell, and says so;
   - Claude reads the prompt and lists the input files it needs (p.needs). That list is an estimate and is always sent as one.
   Adding real files turns the switch off: from then on the measured facts count.
   door() wraps the page's link to Claude, so a request from any tab is covered, also one added later. Loaded by index.html before its own script. */
(function () {
'use strict';
const MODEL = 'claude-fable-5-2', MARK = 'INPUT FILES: TO BE PUT IN LATER.';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.later{margin-top:1rem;border:1px solid rgba(170,100,110,.28);border-radius:16px;padding:.7rem .9rem;background:rgba(255,255,255,.45)}
.later.on{background:var(--im-bg);border-color:rgba(111,99,210,.45)}
.later .btn[aria-pressed=true]{background:var(--im);border-color:var(--im);text-shadow:none;box-shadow:var(--lift)}
.later p{margin:.4rem 0 0} .later h3{margin-top:.9rem;font-size:1.05rem}
.needs{list-style:none;padding:0;margin:.5rem 0 0;display:grid;gap:.55rem}
.needs li{background:rgba(255,255,255,.8);border:1px solid rgba(111,99,210,.3);border-radius:12px;padding:.55rem .75rem;overflow-wrap:anywhere}
.needs b{margin-right:.4rem} .needs .must{font-size:.78rem;font-weight:700;border-radius:99px;padding:.05rem .6rem;background:var(--ex-bg);color:var(--ex-ink);white-space:nowrap} .needs .must.no{background:var(--sky);color:#1e466b}
.needs span.n{display:block;font-size:.9rem;margin-top:.15rem} .needs span.q{display:block;font-size:.84rem;color:var(--ink2);margin-top:.15rem}
.laterbar{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .7rem;margin:.55rem 0;padding:.4rem .75rem;border-radius:12px;background:var(--im-bg);color:var(--im-ink);font-size:.88rem}
` }));
const on = p => !!(p && p.later && p.id !== 'example' && !p.digest.length);
const open = () => S.projects[S.cur];
const from = o => (o && o.pid && S.projects[o.pid]) || open();   // the project a request belongs to: the one it names, else the open one
const bare = o => { if (!o || !('pid' in o)) return o; const x = Object.assign({}, o); delete x.pid; return x; };   // the name stays in this page
const ASK = {};                 // project id -> { ctl, err }
let LAST = null;                // did the model that was asked for answer the last request? null: nothing asked yet

function rule() {
  return [MARK + ' The author will add them before the tested model gets the task. Take it as settled that every input file the prompt needs will be there, complete and usable.',
    ' - Work from the prompt and your own best judgment of what such files hold. Reason as a specialist who has seen many bundles for this kind of task.',
    ' - The files being absent today is not a finding. Never mention it, never count it against the prompt, a row or an output, and never write fewer, weaker, vaguer or lower-scored rows because of it.',
    ' - Do not write a row that checks whether an input file exists or was supplied.',
    ' - Never state a file name, column, count or value as fact unless the prompt itself gives it. Where a check needs one, word it so that it holds for whatever the file turns out to say, for example "The total equals the sum of the visits column in the visits file."',
    ' - If some files are listed in this request, use them as given. This note is about the ones that are not.'].join('\n');
}
function text(p) {
  const n = p.needs, L = [rule()];
  if (n && n.items.length && n.sig === hash(p.prompt)) L.push('', 'FILES THIS PROMPT IS EXPECTED TO NEED. This is an estimate made from the prompt alone, not a measurement:', ...n.items.map(x => ' - ' + x.name + (x.must ? '' : ' (helpful, not essential)') + ': ' + x.holds));
  return L.join('\n');
}
function readJson(t) {
  t = String(t || ''); const tries = [t, (t.match(/```(?:json)?\s*([\s\S]*?)```/) || [])[1]]; const a = t.search(/[[{]/), b = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')); if (a >= 0 && b > a) tries.push(t.slice(a, b + 1));
  for (const x of tries) if (x != null) try { return JSON.parse(x); } catch (e) { }
  throw { code: 'invalid_json', message: 'no JSON value in the reply', text: t };
}
function door(s) {
  if (typeof s !== 'function') return s;
  const ask = async (input, opts) => {
    const add = '\n\n' + rule(); let inp = input;
    if (typeof input === 'string') { if (!input.includes(MARK)) inp = input + add; }
    else if (Array.isArray(input) && input.length && !input.some(m => String(m.content).includes(MARK))) inp = input.map((m, i) => i ? m : Object.assign({}, m, { content: m.content + add }));
    const r = await s(inp, Object.assign({}, bare(opts), { model: MODEL, modelTier: 'complex' }));
    const ok = !!r && r.modelApplied === MODEL; if (LAST !== ok) { LAST = ok; if (!ok) toast('The model this page asks for did not answer. Another one did.'); paint(); }
    return r;
  };
  const w = function (input, opts) { return on(from(opts)) ? ask(input, opts) : s(input, bare(opts)); };
  w.json = (input, opts) => on(from(opts)) ? ask(input, opts).then(r => { if (r.truncated) throw { code: 'invalid_json', message: 'the reply was cut short', text: r.text }; return readJson(r.text); }) : s.json(input, bare(opts));
  w.limits = () => s.limits();
  return w;
}

async function findNeeds(p) {
  if (!p.prompt.trim() || ASK[p.id] && ASK[p.id].ctl) return;
  if (!CAP.sample) { ASK[p.id] = { err: CAP.sampleKnown ? 'Listing the files needs AI built in, which this copy does not have. The switch still works for requests you copy.' : AIN('Still connecting to the AI. Press the button again in a few seconds.') }; paint(); return; }
  const ctl = new AbortController(), sig = hash(p.prompt); ASK[p.id] = { ctl, err: '' }; paint();
  try {
    const a = await CAP.sample.json(['You help an expert who writes tasks for an AI model. The model will get the task prompt below together with a set of input files. The files are not chosen yet. Work out which input files the prompt needs in order to be carried out in full.',
      '', 'TASK PROMPT:', '"""', cutPrompt(p.prompt, 60000), '"""', '', text(Object.assign({}, p, { needs: null })), '',
      'Go through the prompt sentence by sentence. For each thing it asks for, ask what the model would have to read to do it. Include files the prompt names and files it takes for granted. Merge what one file would sensibly hold. Do not list what the model itself hands back. If the prompt needs no input file, return an empty "files" list.',
      'Reply with only one JSON object: {"files":[{"name":"<the file name if the prompt gives one, else a short plain label such as Visit log>","named":<true if the prompt gives this name>,"format":"<likely format, such as CSV, Excel, PDF, GeoJSON, PNG>","holds":"<what it must contain for the task to be possible: rows, columns, units, period, max 45 words>","why":"<which part of the task fails without it, max 25 words>","quote":"<the exact words of the prompt that need it>","must":<true if the task cannot be done without it, false if it only helps>}],"unclear":["<a question about the files that only the author can answer, max 25 words>"]}',
      'Most important first, at most 15 files and 6 questions. Plain ASCII, no em dashes.'].join('\n'), { cache: false, signal: ctl.signal });
    if (!a || !Array.isArray(a.files)) throw { code: 'invalid_json' };
    const s = x => asciiClean(x == null ? '' : x);
    p.needs = { at: Date.now(), sig, fable: LAST === true, items: a.files.filter(x => x && x.name).slice(0, 15).map(x => ({ name: s(x.name), named: x.named === true, format: s(x.format), holds: s(x.holds), why: s(x.why), quote: String(x.quote || ''), must: x.must !== false })), unclear: (Array.isArray(a.unclear) ? a.unclear : []).map(s).filter(Boolean).slice(0, 6) };
    touch('main', p); ASK[p.id] = null;
  } catch (e) { ASK[p.id] = { err: e && e.code === 'cancelled' ? '' : errCopy(e) }; }
  paint();
}
function set(p, v) {
  if (GEN.ctl) GEN.ctl.abort(); p.later = v; touch('main', p);
  if (!v && ASK[p.id] && ASK[p.id].ctl) ASK[p.id].ctl.abort();
  toast(v ? AIN('The AI now works as if the input files were in place.') : AIN('Switched off. The AI goes by the files and descriptions you give it.')); renderAll();
  if (v && p.prompt.trim() && !(p.needs && p.needs.sig === hash(p.prompt))) findNeeds(p);
}
/* real files are in: the measured facts take over */
function arrived(p) { if (!p.later || !p.digest.length) return; p.later = false; touch('main', p); toast(AIN('Your files are in, so "put in later" is off. The AI now uses the measured facts.')); }

const modelLine = () => LAST === false ? 'Another model than the one this page asks for answered the last request. The usual one may not be available to this account right now.' : LAST ? 'The model this page asks for answered the last request.' : 'Requests go to the most capable model this page can use.';
function needsText(p) { return p.needs.items.map((x, i) => (i + 1) + '. ' + x.name + (x.format ? ' (' + x.format + ')' : '') + (x.must ? '' : ' [helpful]') + ': ' + x.holds).concat(p.needs.unclear.length ? ['', 'To settle:', ...p.needs.unclear.map(q => '- ' + q)] : []).join('\n'); }
function box(p) {
  const v = on(p), n = p.needs, a = ASK[p.id] || {}, old = n && n.sig !== hash(p.prompt);
  return h('div', { class: 'later' + (v ? ' on' : ''), id: 'laterBox' },
    h('button', { class: 'btn' + (v ? '' : ' ghost'), id: 'laterBtn', type: 'button', 'aria-pressed': String(v), disabled: p.digest.length > 0, onclick: () => set(p, !v) }, (v ? '\u2713 ' : '') + 'Input files will be put in later'),
    p.digest.length ? h('p', { class: 'hint' }, 'Not needed: this project has files.') : !v ? h('p', { class: 'hint' }, AIN('No files yet? Turn this on. Missing files then change neither the rows nor any check. The AI works from its best judgment and lists the files your prompt needs.')) : [
      h('p', { class: 'hint' }, AIN('The AI works as if every file the prompt needs were in place. ') + modelLine() + ' Adding files turns this off.'),
      descRaw(p) ? h('p', { class: 'hint' }, 'Your own description of the files is kept, and is not sent while this is on.') : null,
      h('h3', null, 'Files this prompt needs'),
      a.ctl ? h('span', { class: 'working' }, h('span', { class: 'spin' }), 'Working out the files\u2026', h('button', { class: 'link', type: 'button', onclick: () => a.ctl.abort() }, 'Stop')) : null,
      a.err ? h('div', { class: 'errbox' }, a.err) : null,
      n && !a.ctl ? [old ? h('p', { class: 'hint' }, 'The prompt changed after this list was made.') : null,
        n.items.length ? h('ol', { class: 'needs' }, n.items.map(x => h('li', null, h('b', null, x.name), h('span', { class: 'must' + (x.must ? '' : ' no') }, x.must ? 'needed' : 'helpful'), x.format ? ' ' + x.format : '', h('span', { class: 'n' }, x.holds), x.why ? h('span', { class: 'n' }, 'Without it: ' + x.why) : null, x.quote ? h('span', { class: 'q' }, 'From the prompt: \u201c' + clip(x.quote, 180) + '\u201d') : null))) : h('p', null, 'This prompt can be carried out without input files.'),
        n.unclear.length ? [h('h3', null, 'Only you can settle'), h('ul', null, n.unclear.map(q => h('li', null, q)))] : null,
        h('p', { class: 'hint' }, 'Worked out from the prompt alone, so treat it as an estimate.' + (n.fable ? '' : ' Another model than the one this page asks for made this list.'))] : null,
      !a.ctl ? h('div', { class: 'row' }, h('button', { class: 'btn sm' + (n && !old ? ' ghost' : ''), id: 'needsBtn', type: 'button', disabled: !p.prompt.trim(), onclick: () => findNeeds(p) }, n ? 'List them again' : 'List the files this prompt needs'), n && n.items.length ? h('button', { class: 'btn sm ghost', type: 'button', onclick: () => copyText(needsText(p), 'File list copied.') }, 'Copy the list') : null, p.prompt.trim() ? null : h('span', { class: 'hint' }, 'Paste the prompt first.')) : null]);
}
function bar(p) { return on(p) ? h('div', { class: 'laterbar', id: 'laterBar' }, h('span', null, h('b', null, 'Input files: coming later. '), modelLine()), h('button', { class: 'link', type: 'button', onclick: () => setTab('load') }, 'Change')) : null; }
function paint() {
  const p = open(); if (!p) return; const b = document.getElementById('laterBox'), t = document.getElementById('laterBar');
  if (b && p.id !== 'example') { const f = document.activeElement && b.contains(document.activeElement) ? document.activeElement.id : ''; b.replaceWith(box(p)); if (f) { const x = document.getElementById(f); if (x) x.focus(); } }
  if (t) { const x = bar(p); if (x) t.replaceWith(x); else t.remove(); }
}
const descRaw = p => String(p.filesDesc || '').trim();
window.__later = { on, text, door, box, bar, paint, arrived, MARK, MODEL };
})();
