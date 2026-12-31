/* Rubric Garden: which AI the page's words name. The page says "the AI". Where it is known that people use a certain one, it says that name instead, such as ChatGPT.
   - window.__aiHost: a site that brings its own AI puts a name here, or a function that gives one ('' for no name). It counts before anything else.
   - Without AI built in (copy and paste), people choose their AI chat with pick(). Kept in this browser alone.
   - With AI built in and no __aiHost, no name is known, so the words stay "the AI".
   AIN(text) goes around the page's own words when they are SHOWN, never around what somebody wrote, what is sent to an AI, or what is stored.
   Words about something made earlier ("Drafted by the AI") stay neutral: another AI may have made it. Loaded by index.html before every other script of the page. */
(function () {
'use strict';
const KEY = 'rubric-garden-ai-v1', LIST = ['ChatGPT', 'Claude', 'Copilot', 'DeepSeek', 'Gemini', 'Grok', 'Perplexity']; let mine = '';
try { const v = localStorage.getItem(KEY); if (LIST.includes(v)) mine = v; } catch (e) { }
const manual = () => { try { return isManual(); } catch (e) { return false; } };   // not known yet while the page starts
function name() {
  let n = ''; try { n = typeof window.__aiHost === 'function' ? window.__aiHost() : window.__aiHost; } catch (e) { }
  n = typeof n === 'string' ? n.replace(/[<>&"]/g, '').trim().slice(0, 40) : ''; return n || (manual() ? mine : '');
}
window.AIN = t => { const n = name(); return n ? t.replace(/\b(?:[Tt]he AI|[Yy]our AI chat)\b/g, () => n) : t; };
function set(v) { mine = LIST.includes(v) ? v : ''; try { if (mine) localStorage.setItem(KEY, mine); else localStorage.removeItem(KEY); } catch (e) { } }
/* the choice itself, for the places that explain copy and paste */
function pick(id) {
  const s = h('select', { class: 'inp', id, style: 'max-width:100%', onchange: () => {
    set(s.value); const b = document.getElementById('chPaste'), t = b ? b.value : ''; renderAll();
    const c = document.getElementById('chPaste'), e = document.getElementById(id); if (c && t) c.value = t; if (e) e.focus({ preventScroll: true }); } },
    [['', 'Another one, or not sure'], ...LIST.map(x => [x, x])].map(([v, l]) => h('option', { value: v, selected: v === mine }, l)));
  return h('div', { class: 'row' }, h('label', { for: id }, 'Which AI chat do you use?'), s);
}
window.__ai = { name, set, pick, LIST };
})();
