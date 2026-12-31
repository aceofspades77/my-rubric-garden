/* Rubric Garden: the flower chat. A floating flower opens a small chat for passing questions.
   - Temporary: the conversation lives in one variable (turns) in this file. It is never written to the browser, the account or the project.
     Closing it (x) stops any answer under way and deletes everything. The flower, or Escape, only tucks it away. Tabs and projects do not touch it.
   - Self-contained: it has its own link to Claude and sends nothing but its own turns, so it knows nothing of the projects, and nothing it
     says reaches a request for rows, checks or anything else. It reads no page data, and no other file reads it.
   - It may search the web (capability sample: { webSearch: true }) and asks for Claude Fable 5.2 at high effort, or the most capable tier where that model is not available.
   Loaded by index.html. Uses only h, setKids, toast and the Chat tab's Markdown reader. */
(function () {
'use strict';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#fcBtn{position:fixed;right:max(1rem,env(safe-area-inset-right));bottom:1.1rem;z-index:41;width:3.7rem;height:3.7rem;padding:.3rem;border-radius:50%;border:1px solid rgba(255,255,255,.95);background:var(--glass-hi);box-shadow:inset 0 1px 0 #fff,0 12px 26px -10px rgba(110,52,62,.75);cursor:pointer}
#fcBtn svg{display:block;width:100%;height:100%;transition:transform .5s ease} #fcBtn:hover svg,#fcBtn[aria-expanded=true] svg{transform:rotate(72deg)}
#fcBtn .dot{position:absolute;top:0;right:0;width:1rem;height:1rem;border-radius:50%;background:var(--ta);border:2px solid #fff}
#fcBox{position:fixed;right:max(1rem,env(safe-area-inset-right));bottom:5.4rem;z-index:41;width:min(27rem,calc(100vw - 2rem));height:min(36rem,calc(100vh - 7rem));height:min(36rem,calc(100dvh - 7rem));display:flex;flex-direction:column;background:#fff8f6;border:1px solid rgba(170,100,110,.35);border-radius:22px;box-shadow:0 30px 70px -26px rgba(74,40,46,.75);overflow:hidden}
#fcBox header{display:flex;align-items:center;gap:.5rem;padding:.55rem .6rem .55rem 1rem;border-bottom:1px solid rgba(170,100,110,.22)} #fcBox header h2{margin:0;font-size:1.05rem;flex:1}
#fcLog{flex:1;min-height:0;overflow-y:auto;padding:.7rem 1rem;overscroll-behavior:contain}
#fcLog .q{margin:.7rem 0 .5rem auto;width:fit-content;max-width:88%;background:var(--accent-soft);border-radius:16px 16px 4px 16px;padding:.45rem .8rem;white-space:pre-wrap;overflow-wrap:anywhere}
#fcLog .src{font-size:.84rem;margin:.35rem 0 0;padding-left:1.2rem;overflow-wrap:anywhere} #fcLog .src a{color:var(--accent-deep)} #fcLog .err{color:var(--ng-ink);background:var(--ng-bg);border-radius:12px;padding:.4rem .7rem;margin-top:.4rem}
#fcBox form{display:flex;gap:.5rem;align-items:flex-end;padding:.6rem .7rem;border-top:1px solid rgba(170,100,110,.22)} #fcText{flex:1;min-width:0;max-height:8rem;resize:none}
@media print{#fcBtn,#fcBox{display:none}}
` }));
const RULES = ['You answer passing questions in a small side chat. This chat stands alone: it is not part of any project and nothing said here is kept.',
  'Think the question through before you answer. Give the single most accurate answer, first, in plain words, and keep it short unless the question needs more.',
  'Search the web whenever the answer rests on facts that could have changed, on figures, names, dates or anything you are not sure of. Prefer the primary source: the official site, the standard, the paper, the documentation. Check that sources agree, and where they do not, say which one is right and why.',
  'Never guess. If the answer cannot be established, say so and say what would settle it. If the question can be read in 2 ways that change the answer, ask which is meant.'].join('\n');
const NOWEB = 'You cannot search the web in this view. Where the answer may have changed since you were trained, say so.';
const ERR = { get not_granted() { return AIN('The AI was not allowed for this page. Reload the page and choose Allow when asked.'); }, sampling_disabled: 'AI is not available on this account for pages like this one.', get rate_limited() { return AIN('The AI is busy or your usage limit was reached. Wait a little, then ask again.'); }, session_expired: 'Your sign-in ran out. Sign in again, then reload this page.', get refused() { return AIN('The AI declined this question.'); }, prompt_too_large: 'That is too long to send. Shorten it, or close this chat and start again.' };
let turns = [], ctl = null, live = '', shown = false, unread = false, draft = '', sample, web = false;
const link = async () => {
  if (sample) return sample; const s = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('sample').catch(() => null) : null;
  if (s) { sample = s; try { web = !!(await s.limits()).webSearch; } catch (e) { web = false; } } return s;
};
const petals = [0, 72, 144, 216, 288].map(a => '<ellipse cx="12" cy="6.4" rx="4.3" ry="5.4" transform="rotate(' + a + ' 12 12)"/>').join('');
const btn = h('button', { id: 'fcBtn', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Quick question chat', title: 'Quick question chat', onclick: () => shown ? tuck() : open(), html: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="fcg" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffd3a6"/><stop offset="1" stop-color="#d9775f"/></radialGradient></defs><g fill="url(#fcg)" stroke="#fff" stroke-width=".7">' + petals + '</g><circle cx="12" cy="12" r="3" fill="#fff3c4"/></svg>' });
document.body.append(btn);
const box = () => document.getElementById('fcBox');
const read = t => window.__chat && window.__chat.md ? window.__chat.md(t) : t;
const safe = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x : null; } catch (e) { return null; } };

function answer(m) {
  return h('div', null, m.t ? h('div', { class: 'chtext' }, read(m.t)) : null,
    m.src && m.src.length ? h('ul', { class: 'src', 'aria-label': 'Sources' }, m.src.map(s => h('li', null, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title || s.url)))) : null,
    m.note ? h('p', { class: 'hint' }, m.note) : null, m.err ? h('div', { class: 'err' }, m.err) : null);
}
function paint() {
  const log = document.getElementById('fcLog'); if (!log) return; const end = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  setKids(log, turns.length ? null : h('p', { class: 'hint' }, AIN('Ask anything. The AI can look things up online. It does not see your projects, and nothing here reaches your rubrics. Closing with \u00d7 deletes the chat. The flower only hides it.')),
    turns.map(m => m.who === 'me' ? h('div', { class: 'q' }, m.t) : answer(m)),
    ctl ? h('div', { id: 'fcLive' }, live ? h('div', { class: 'chtext' }, read(live)) : h('p', { class: 'hint' }, web ? 'Thinking and looking things up\u2026' : 'Thinking\u2026')) : null);
  const go = document.getElementById('fcSend'); if (go) { go.textContent = ctl ? 'Stop' : 'Ask'; go.disabled = !ctl && !draft.trim(); }
  if (end) log.scrollTop = log.scrollHeight;
}
function open() {
  if (!box()) document.body.append(h('section', { id: 'fcBox', role: 'dialog', 'aria-label': 'Quick question chat', onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); tuck(); } } },
    h('header', null, h('h2', null, 'Quick questions'), window.__custom ? h('button', { class: 'link', type: 'button', id: 'fcCustom', title: AIN('Say how the AI should think and write, here and in every project'), onclick: () => window.__custom.show() }, AIN('Customize the AI')) : null, h('button', { class: 'icon', type: 'button', id: 'fcClose', 'aria-label': 'Close and delete this chat', title: 'Close and delete this chat', onclick: wipe }, '\u00d7')),
    h('div', { id: 'fcLog' }), h('div', { class: 'sr', id: 'fcSay', role: 'status' }),
    h('form', { onsubmit: e => { e.preventDefault(); ctl ? ctl.abort() : ask(); } }, h('label', { class: 'sr', for: 'fcText' }, 'Your question'),
      h('textarea', { id: 'fcText', rows: 2, placeholder: 'Your question', oninput: e => { draft = e.target.value; paint(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!ctl) ask(); } } }), h('button', { class: 'btn', id: 'fcSend', type: 'submit' }, 'Ask'))));
  shown = true; box().hidden = false; mark(false); btn.setAttribute('aria-expanded', 'true'); paint(); const l = document.getElementById('fcLog'); l.scrollTop = l.scrollHeight; document.getElementById('fcText').focus(); link().then(paint);
}
function mark(v) { unread = v; const d = btn.querySelector('.dot'); if (v && !d) btn.append(h('span', { class: 'dot' })); if (!v && d) d.remove(); btn.setAttribute('aria-label', 'Quick question chat' + (v ? ', new answer' : '')); }
function tuck() { shown = false; const b = box(); if (b) b.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
/* close: whatever is on its way is stopped, and nothing is left */
function wipe() { const c = ctl; ctl = null; if (c) c.abort(); turns = []; live = ''; draft = ''; shown = false; mark(false); const b = box(); if (b) b.remove(); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
async function ask() {
  const q = draft.trim(); if (!q || ctl) return; const me = ctl = new AbortController(); draft = ''; live = ''; const t = document.getElementById('fcText'); if (t) t.value = '';
  turns.push({ who: 'me', t: q }); const l = document.getElementById('fcLog'); if (l) l.scrollTop = l.scrollHeight; paint();
  const out = { who: 'claude', t: '' };
  try {
    const s = await link(); if (ctl !== me) return; if (!s) throw { code: 'none' };
    /* the oldest turns drop out of what is sent once the chat grows very long */
    const list = []; let room = 150000; for (const m of [...turns].reverse()) { if (!m.t) continue; room -= m.t.length; if (room < 0 && list.length) break; list.unshift({ role: m.who === 'me' ? 'user' : 'assistant', content: m.t }); } while (list.length && list[0].role !== 'user') list.shift();
    const day = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const r = await s([{ role: 'user', content: RULES + '\nToday is ' + day + '.' + (web ? '' : '\n' + NOWEB) + (window.__custom ? window.__custom.side() : '') }, ...list], Object.assign({ model: 'claude-fable-5-2', modelTier: 'complex', effort: 'high', cache: false, signal: me.signal, onText: x => { if (ctl === me) { live = x.text; paint(); } } }, web ? { webSearch: true } : {}));
    if (ctl !== me) return; out.t = r.text; const seen = new Set(); out.src = (Array.isArray(r.sources) ? r.sources : []).filter(x => x && safe(x.url) && !seen.has(x.url) && seen.add(x.url)).slice(0, 12).map(x => ({ url: x.url, title: String(x.title || '') }));
    out.note = [!web ? 'Answered without looking online: search is not available here.' : '', r.truncated ? 'The answer was cut short.' : ''].filter(Boolean).join(' '); if (!String(r.text || '').trim()) out.err = AIN('The AI sent back an empty answer. Ask again.');
  } catch (e) {
    if (ctl !== me) return; const c = e && e.code; out.t = c === 'refused' ? '' : (e && e.text) || ''; if (c === 'cancelled' || me.signal.aborted) out.note = 'Stopped.'; else out.err = c === 'none' ? 'This copy of the page has no AI built in, so this chat cannot answer.' : c === 'empty_completion' ? AIN('The AI sent back an empty answer. Ask again.') : ERR[c] || 'The connection dropped. Ask again.';
  }
  ctl = null; live = ''; turns.push(out); paint(); const say = document.getElementById('fcSay'); if (say) say.textContent = out.err || AIN('The AI answered.'); if (!shown) mark(true);
}
})();
