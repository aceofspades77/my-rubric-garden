/* Rubric Garden: how hard Claude thinks. Every request the page makes goes through here on its way out, from any tab, also one added later.
   - Model: Claude Fable 5.2, the one Anthropic recommends for demanding reasoning. Effort: "high", the most a page may ask for.
     Where an account cannot use that model, the platform answers with the most capable tier it can (modelTier "complex"), without an error.
     To change the model for the whole page, change MODEL here (files-later.js and flower-chat.js name it too).
   - Fresh thinking for each project: LEAD goes in front of every request. It has Claude work out the field, the reader and the traps from the
     material in that request alone. It holds no project data, so nothing can pass from one project to another through it.
   door(s) wraps the page's link to Claude. index.html puts it innermost, before files-later.js and claude-work.js. Loaded by index.html. */
(function () {
'use strict';
const MODEL = 'claude-fable-5-2', NAME = 'Claude Fable 5.2', MARK = 'HOW TO THINK ABOUT THIS REQUEST.';
const LEAD = [MARK + ' Do this silently first, then answer.',
  ' - Work out from the material below what field this project belongs to, who will use the result, and what a leading specialist in exactly that field knows, checks and takes for granted. Reason as that specialist. Start fresh: do not assume it resembles any other project.',
  ' - Let the project set the standard: its own terms, units, methods, instructions and known traps come before general habits.',
  ' - Think it through fully. Look for what is easy to miss, test your first answer against the material, and correct it before you reply.',
  ' - What the request below says about content, length and output format holds exactly. Write none of this thinking into the reply.'].join('\n');
let last = '';   // '' nothing known yet, 'yes' the model above answered the last request that can tell, 'no' another one did
const opt = o => Object.assign({}, o, { model: MODEL, modelTier: 'complex', effort: 'high' });
function lead(input) {
  if (typeof input === 'string') return input.includes(MARK) ? input : LEAD + '\n\n' + input;
  if (Array.isArray(input) && input.length && input[0] && typeof input[0].content === 'string' && !input[0].content.includes(MARK)) return input.map((m, i) => i ? m : Object.assign({}, m, { content: LEAD + '\n\n' + m.content }));
  return input;
}
function door(s) {
  if (typeof s !== 'function') return s;
  const w = (input, o) => s(lead(input), opt(o)).then(r => { last = r && r.modelApplied === MODEL ? 'yes' : 'no'; return r; });
  w.json = (input, o) => s.json(lead(input), opt(o));   // this form of answer does not say which model wrote it
  w.limits = () => s.limits();
  return w;
}
const line = () => 'Every request asks for ' + NAME + ' at high effort, the most a page can ask for, and Claude works out the field and its standards afresh from each project.' + (last === 'yes' ? ' ' + NAME + ' wrote the last answer.' : last === 'no' ? ' The last answer came from another Claude model, because ' + NAME + ' was not available.' : '');
window.__brain = { door, line, MODEL, MARK };   /* MARK: custom.js reads it, so that a box somebody fills in cannot hold these words and keep the lead out of a request */
})();
