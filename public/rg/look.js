/* Rubric Garden: what goes with the lime glass look (look.css). The pages's own tabs, boxes and buttons stay what they are. This file adds
   - the dock: the tab row #tabs becomes a bar at the bottom edge with Project, Load, Draft, My rubric (and Check, once that tab exists) and More
   - More: a tab of its own that leads to everything else. A tab this file does not know is listed there by itself, so nothing can get lost
   - a heading above each tab, the hexagon radar on the Project tab, points for each sentence on My rubric, the work timer and the projects as dialogs.
   It only reads the projects. Whatever it changes goes through the page's own buttons and functions. Loaded last by index.html. */
(function () {
'use strict';
const root = document.documentElement; if (!root.classList.contains('lime') || typeof renderAll !== 'function' || typeof h !== 'function') return;
const nav = $('#tabs'), top = $('.topr'), main = $('main'); if (!nav || !top || !main) return;
const role = () => window.__land ? window.__land.role() : 'specialist', narrow = () => window.innerWidth < 900, calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const many = (n, a, b) => fmt(n) + ' ' + (n === 1 ? a : b);
const svg = (d, s = 24, w = 1.8) => h('span', { class: 'lkic', 'aria-hidden': 'true', html: '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round">' + '<path d="' + d + '"/></svg>' });
const PETALS = [0, 72, 144, 216, 288].map(r => '<circle r="6.2" cy="-10.5" transform="rotate(' + r + ')"/>').join('');
const flower = s => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(20 20)"><g fill="currentColor">' + PETALS + '</g><circle r="4.6" class="lkeye"/></g></svg>';
const ICON = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', load: 'M7 3.5h7l4 4v13H7zM14 3.5v4h4M10 13h5M10 16.5h5', files: 'M9 3.5h6l4 4V17H9zM15 3.5v4h4M5 7.500V20.500h10', draft: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5L17.5 10',
  rubric: 'M9 6.5h11M9 12h11M9 17.5h11M4 6.5h.01M4 12h.01M4 17.5h.01', check: 'M12 3.5l7 3v5.5c0 4.2-2.9 7-7 8.500-4.100-1.500-7-4.300-7-8.500V6.500zM8.800 12l2.300 2.300 4.200-4.600', more: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  intake: 'M8.500 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.500 19c0-3 2.200-5 5-5s5 2 5 5M16 11.500a2.500 2.500 0 1 0 0-5M16.500 14.300c2.300.3 4 2.100 4 4.700', kb: 'M12 6.500C10 5 7.500 4.500 4 4.500v13c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2v-13c-3.500 0-6 .5-8 2zM12 6.500v13',
  iterate: 'M9 3.500h6M10 3.500v6L4.800 18a1.700 1.700 0 0 0 1.500 2.500h11.400a1.700 1.700 0 0 0 1.500-2.500L14 9.500v-6M7.500 14.500h9', right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', pics: 'M4 5h16v14H4zM4 16l4.500-4.500 3.500 3.500 2.500-2.500L20 18M15 9.500h.01', chat: 'M4 5h16v11H9l-5 4z', library: 'M5 4.500h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM9 9h5M9 12.500h5', rules: 'M6 4h12v16H6zM9 8.500h6M9 12h6M9 15.500h3'
};

/* ============ header: the flower leads home, the save line stands beside the project, the timer is one button ============ */
{ const b = top.querySelector('.brand'), old = b && b.querySelector('svg'); if (old) old.remove();
  if (b) { const go = h('button', { type: 'button', id: 'lkHome', 'aria-label': 'Rubric Garden, open the project', html: flower(28), onclick: () => role() === 'manager' ? setTab('intake') : setTab('home') }); b.prepend(go); }
  const s = $('#saveState'), s2 = $('.toolsr .itSave'), pr = top.querySelector('.proj'); if (s && pr) top.insertBefore(s, pr); if (s2 && pr) top.insertBefore(s2, pr); }

/* ============ the dock ============ */
const DOCK = ['home', 'load', 'draft', 'rubric', 'check', 'more'], SHORT = { rubric: 'Rubric' };
const sec = h('section', { id: 'tab-more', hidden: true }); main.append(sec);
nav.append(h('button', { type: 'button', 'data-tab': 'more', onclick: () => setTab('more') }, 'More'));
const ink = h('span', { id: 'lkInk', 'aria-hidden': 'true' }); nav.prepend(ink);
const docked = () => role() === 'manager' ? ['intake', 'more'] : DOCK;
const tabBtn = t => nav.querySelector('button[data-tab="' + CSS.escape(t) + '"]');
function dress(b) {   /* one button of the dock gets its picture and a name that fits */
  const t = b.dataset.tab; if (b.querySelector('.lkl')) return; const text = [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(), name = t === 'intake' ? 'Specialists' : text || t;
  for (const n of [...b.childNodes]) if (n.nodeType === 3) n.remove();
  b.prepend(svg(ICON[t] || ICON.more), h('span', { class: 'lkl', 'data-s': SHORT[t] || null }, h('span', null, name))); b.setAttribute('aria-label', name);
}
let inkAt = '';
function paintDock() {
  const L = docked(), here = L.includes(S.tab) ? S.tab : 'more';
  for (const b of nav.querySelectorAll('button')) {
    const t = b.dataset.tab, on = L.includes(t); if (on) dress(b); if (b.classList.contains('lkd') !== on) b.classList.toggle('lkd', on); const now = on && t === here; if (b.classList.contains('lkon') !== now) b.classList.toggle('lkon', now);
    if (on) { if (b.tabIndex !== 0) b.tabIndex = 0; const c = now ? 'page' : 'false'; if (b.getAttribute('aria-current') !== c) b.setAttribute('aria-current', c); }
  }
  moveInk();
}
function moveInk() {
  const b = nav.querySelector('.lkon'); if (!b || !b.offsetWidth) return; const at = b.offsetLeft + ' ' + b.offsetWidth; if (at === inkAt) return;
  if (!inkAt) ink.style.transition = 'none'; ink.style.width = b.offsetWidth + 'px'; ink.style.transform = 'translateX(' + b.offsetLeft + 'px)'; if (!inkAt) { void ink.offsetWidth; ink.style.transition = ''; } inkAt = at;
}
new MutationObserver(paintDock).observe(nav, { attributes: true, attributeFilter: ['class', 'tabindex'], subtree: true, childList: true });
if (window.ResizeObserver) new ResizeObserver(moveInk).observe(nav);
nav.setAttribute('aria-label', 'Main');
/* the project manager workflow has only its own tab. More belongs to both */
if (window.__land) { const ask = window.__land.tab; window.__land.tab = t => t === 'more' && role() ? 'more' : ask(t); }
/* from the start screen, Specialist opens the project itself, with the radar as the way in. A link to a tab still opens that tab */
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#landing [data-role="specialist"]'); if (b && !location.hash.slice(1)) { try { localStorage.setItem('rg-specialist-tab', 'home'); } catch (x) { } } }, true);
const leave = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } press('#switchFlow')(); };

/* ============ the heading above a tab ============ */
/* what the look adds above a tab stands beside the tab's own section, never in it: the page redraws a section as a whole, and anything of ours in it would go and come back, which moves the page under the cursor */
const head = h('div', { id: 'lkHead' }), over = h('div', { id: 'lkTop' }); main.prepend(head, over); let at = '';
function slideIn() { if (at === S.tab) return; const first = !at; at = S.tab; if (first || calm() || !head.animate) return; const x = (getComputedStyle(root).getPropertyValue('--dir').trim() === '-1' ? -40 : 40) + 'px'; for (const e of [head, over]) e.animate([{ opacity: 0, transform: 'translateX(' + x + ')' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.22,.8,.3,1)' }); }
const HEAD = {
  load: ['Load', 'The task exactly as the model will see it, and the files that go with it.', 's'], draft: ['Draft', () => draftLine(), 'm'], rubric: [() => P().rows.length ? many(P().rows.length, 'row', 'rows') + ', ' + many(plusPoints(P()), 'point', 'points') : 'My rubric', () => P().rows.length ? 'Points for each sentence of the prompt. Press a column to write more.' : 'Rows you add in Draft collect here.', 'm'],
  check: ['Check', '', 'm'], more: ['More', '', 's'], chat: [() => AIN('Chat with the AI'), 'Ask about this project. Every project keeps its own chats.', 'm', 1], library: ['Rubric library', 'Rubrics you brought in, with every version.', 'm', 1], map: ['Map', 'See how the prompt, the files and the rows connect.', 'l', 1], sheet: ['Sheet', 'Everything in this project, as sheets.', 'l', 1],
  rules: ['House rules', 'What every new row follows.', 's', 1], setup: ['Set up', 'How to get AI into this page, and how to use it without.', 's', 1], iterate: ['Iteration Lab', () => AIN('After a graded round: read the report, study the outputs, then revise. Your words stay yours. The AI only suggests.'), 'm', 1],
  intake: [() => role() === 'manager' ? 'Your specialists' : 'Expert submissions', () => role() === 'manager' ? 'Collect what they wrote, check it, and bring it into a project.' : 'A separate track from drafting. Vet an expert\u2019s prompt and rubric on their own, then bring them into this project.', 'm', 1]
};
const say = x => typeof x === 'function' ? x() : x;
const plusPoints = p => p.rows.reduce((a, r) => a + (r.pts > 0 ? r.pts : 0), 0);
function draftLine() { const p = P(), c = covered(p, sourcesOf(p).find(s => s.id === S.src)); return c.of ? 'Pick a sentence. ' + fmt(c.n) + ' of ' + many(c.of, 'sentence has', 'sentences have') + ' rows.' : 'The sentences of your prompt show up here.'; }
function covered(p, from) { const src = from || sourcesOf(p)[0], L = sentsOf(src), m = coverage(p); return { L, m, of: L.length, n: L.filter(s => m.has(src.id + ':' + s.key)).length }; }
function paintHead() {
  if (over.dataset.tab !== S.tab) { over.dataset.tab = S.tab; over.replaceChildren(); } slideIn();
  const H = HEAD[S.tab], b = !H && S.tab !== 'home' ? tabBtn(S.tab) : null; main.dataset.w = H ? H[2] : S.tab === 'home' ? 's' : 'm'; main.dataset.tab = S.tab;
  if (!H && !b) { head.hidden = true; return; } head.hidden = false; const back = role() !== 'manager' && !DOCK.includes(S.tab), title = H ? say(H[0]) : nameOf(b), sub = H ? say(H[1]) : '';
  setKids(head, back ? h('button', { type: 'button', class: 'lkback', onclick: () => setTab('more') }, svg(ICON.left, 20, 2), 'More') : null, h('h1', null, title), sub ? h('p', null, sub) : null);
}
const nameOf = b => { const c = b.cloneNode(true); c.querySelectorAll('.stepn,#tabRubricN,#tabLibN,svg,i').forEach(x => x.remove()); return c.textContent.trim() || b.dataset.tab; };

/* ============ More ============ */
const toHome = sel => () => { setTab('home'); jump(sel); };
const jump = sel => { const e = $(sel); if (!e) return; if (e.tagName === 'DETAILS') e.open = true; e.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); const f = e.querySelector('button,textarea,input,summary'); if (f) f.focus({ preventScroll: true }); };
const tabTo = t => ({ tab: t, go: () => setTab(t) }), press = sel => () => { const b = $(sel); if (b) b.click(); };
const GROUPS = () => [
  ['This project', [
    ['Projects', 'Open, start, rename or delete a project', { go: projects }], ['What this project knows', () => kbLine(P()) + AIN(', for the AI only'), { go: toHome('#kbCard'), spec: 1 }], [AIN('Chat with the AI'), 'Ask about this project', tabTo('chat')], ['Map', 'See how the prompt and the rows connect', tabTo('map')], ['Sheet', 'Everything in the project, as sheets', tabTo('sheet')],
    ['Rubric library', () => { const n = libMine().length; return n ? many(n, 'rubric', 'rubrics') + ', with every version' : 'Rubrics you brought in, with every version'; }, tabTo('library')], ['Iteration Lab', 'Learn from a graded round, then revise', tabTo('iterate')], ['Expert submissions', 'Check what your specialists sent', tabTo('intake')]]],
  [AIN('How the AI helps'), [
    [AIN('Customize the AI'), () => { const n = window.__custom ? window.__custom.count(window.__custom.state().f) + window.__custom.mine(S.cur) : 0; return n ? many(n, 'box', 'boxes') + ' filled in' : AIN('Boxes for how the AI should think and write'); }, { go: () => window.__custom ? window.__custom.show() : press('#cuBtn')(), all: 1 }], ['House rules', 'What every new row follows', tabTo('rules')], ['Quick question', 'A short chat that is not saved', { go: press('#fcBtn'), all: 1, on: '#fcBtn' }]]],
  ['Files and sharing', [
    ['Files and computer', 'Input files, and the computer the model uses', { go: () => { setTab('load'); jump('#tab-load .grid2 > .card:nth-child(2)'); }, spec: 1 }], ['Grader pictures', 'Pictures that show a grader what to look for', { go: toHome('#picsCard'), spec: 1 }], ['Google Drive', 'Keep a copy in Drive and Sheets', { go: () => setTab('sheet'), spec: 1, on: 'button[data-tab="sheet"]' }],
    ['Copy, export and backup', 'Rows for a sheet, CSV, and a backup file', { go: () => { setTab('rubric'); jump('#tab-rubric .tools'); }, spec: 1 }]]],
  ['The app', [['Work timer', () => clock() + ' so far', { go: timer, all: 1 }], ['Text size', '', { size: 1, all: 1 }], ['Set up', 'How to get AI into this page', tabTo('setup')], ['Switch workflow', 'Specialist or project manager', { go: leave, all: 1 }]]]
];
const kbLine = p => { const L = window.__project ? window.__project.kbOf(p) : []; return L.filter(s => (s.x || '').trim()).length + ' of ' + L.length + ' sections filled in'; };
function drawMore() {
  const pm = role() === 'manager', G = GROUPS(), known = new Set([...DOCK, ...G.flatMap(g => g[1].map(x => x[2].tab)).filter(Boolean)]);
  for (const b of nav.querySelectorAll('button[data-tab]')) if (!known.has(b.dataset.tab)) G[0][1].push([nameOf(b), '', tabTo(b.dataset.tab)]);
  const ok = x => { const o = x[2]; if (pm && !o.all && x[0] !== 'Projects') return false; if (o.on && !$(o.on)) return false; return !o.tab || !!tabBtn(o.tab); };
  setKids(sec, h('div', { class: 'lkmore' }, G.map(([t, L]) => { const M = L.filter(ok); return M.length ? h('section', { class: 'lkpanel' }, h('h2', null, t), M.map(x => {
    if (x[2].size) return h('div', { class: 'lkrow lksize' }, h('span', { class: 'lkt' }, h('b', null, x[0]), h('small', { id: 'lkFs' }, S.fs + ' points')), h('span', { class: 'fsb', role: 'group', 'aria-label': 'Text size' }, h('button', { type: 'button', 'aria-label': 'Smaller text', onclick: () => size('#fsDown') }, 'A\u2212'), h('button', { type: 'button', 'aria-label': 'Larger text', onclick: () => size('#fsUp') }, 'A+')));
    return h('button', { type: 'button', class: 'lkrow', onclick: x[2].go }, h('span', { class: 'lkt' }, h('b', null, x[0]), say(x[1]) ? h('small', null, say(x[1])) : null), svg(ICON.right, 20, 2)); })) : null; })));
}
const size = sel => { press(sel)(); const e = $('#lkFs'); if (e) e.textContent = S.fs + ' points'; };

/* ============ projects ============ */
function projects() {
  let close; const open = id => { close(); const s = $('#projSel'); if (id !== S.cur) { s.value = id; s.dispatchEvent(new Event('change', { bubbles: true })); } if (role() !== 'manager' && (S.tab === 'more' || S.tab === 'home')) setTab('home'); };
  const row = id => { const p = S.projects[id], on = id === S.cur; return h('div', { class: 'lkprow' + (on ? ' on' : '') }, h('button', { type: 'button', class: 'lkpn', 'aria-current': on ? 'true' : null, onclick: () => open(id) }, h('b', null, p.name), h('small', null, (on ? 'Open now. ' : '') + (id === 'example' ? 'Made-up example' : many(p.rows.length, 'row', 'rows') + (p.prompt.trim() ? '' : ', no prompt yet')))),
    on && id !== 'example' ? [h('button', { type: 'button', class: 'btn sm ghost', onclick: async () => { close(); const nm = await askText('Project name', p.name); if (nm) { p.name = nm; touch('main', p); renderAll(); } } }, 'Rename'), h('button', { type: 'button', class: 'btn sm ghost danger', onclick: () => { close(); $('#projDel').click(); } }, 'Delete')] : null); };
  close = modal(h('div', { class: 'lkprojects' }, h('h2', null, 'Projects'), h('div', { class: 'lkplist' }, S.order.filter(id => S.projects[id]).map(row)), h('div', { class: 'mrow' }, h('button', { class: 'btn ghost', onclick: () => close() }, 'Close'), h('button', { class: 'btn', onclick: () => { close(); $('#projNew').click(); } }, 'New project'))), {});
}

/* ============ work timer: the pill in the header is the page's own timer. This dialog shows all of it ============ */
const earn = $('#earn'), read = s => { const e = earn && earn.querySelector(s); return e ? e.textContent : ''; }, clock = () => read('.et') || '00:00:00';
function timer() {
  let t = 0; const box = h('div', { class: 'lktimer' }), done = () => clearInterval(t);
  const [go, reset] = earn ? earn.querySelectorAll('.eb button') : []; if (!go) return;
  const bGo = h('button', { class: 'btn', onclick: () => { go.click(); paint(); } }), bRe = h('button', { class: 'btn ghost', onclick: () => { reset.click(); paint(); } }), out = h('div', { class: 'lkclock' }), money = h('p', { class: 'lkmoney' }), fl = h('div', { class: 'lkfl' });
  const paint = () => { if (!box.isConnected && t) return done(); out.textContent = clock(); money.textContent = read('.em') + ' ' + read('.er'); bGo.textContent = go.textContent; bRe.textContent = reset.textContent; const n = earn.querySelectorAll('.ef svg').length, all = (read('.ef small').match(/\d+/) || [n])[0]; fl.hidden = !n; if (fl.dataset.n !== String(all)) { fl.dataset.n = all; fl.innerHTML = Array.from({ length: n }, () => flower(30)).join('') + '<span>' + many(+all, 'full hour', 'full hours') + '</span>'; } };
  box.append(h('h2', null, 'Work timer'), out, money, fl, h('div', { class: 'mrow' }, bRe, bGo)); paint(); modal(box, { onClose: done }); t = setInterval(paint, 500);
}
if (earn) { const say2 = () => { const go = earn.querySelector('.eb button'); if (!go) return; earn.classList.toggle('run', /pause/i.test(go.textContent)); const l = go.textContent + ' the work timer, ' + clock().slice(0, 5); if (go.getAttribute('aria-label') !== l) go.setAttribute('aria-label', l); }; say2(); new MutationObserver(say2).observe(earn, { childList: true, characterData: true, subtree: true }); }

/* ============ the radar on the Project tab ============
   A 320 x 340 drawing. Straight sides at the data line, then lines that turn into the six petals of a flower towards the middle */
let STILL = null;
function radar(vals, on) {
  const cx = 160, cy = 170, R = 110, n = 6, SX = Math.PI / 3, rad = v => R * (0.06 + 0.94 * Math.max(0, Math.min(1, v))), a = vals.map(rad);
  const pt = (r, t) => (cx + r * Math.sin(t)).toFixed(1) + ' ' + (cy - r * Math.cos(t)).toFixed(1), ring = (f, st) => 'M' + Array.from({ length: n * st }, (_, k) => pt(f(Math.floor(k / st), (k % st) / st * SX), k / st * SX)).join('L') + 'Z';
  const poly = rs => 'M' + rs.map((r, i) => pt(r, i * SX)).join('L') + 'Z', same = r => poly([r, r, r, r, r, r]);
  const side = (i, t) => Math.sin(SX) / (Math.sin(SX - t) / a[i] + Math.sin(t) / a[(i + 1) % n]), soft = (i, t) => a[i] + (a[(i + 1) % n] - a[i]) * (1 - Math.cos(3 * t)) / 2, dip = t => (Math.pow(Math.cos(3 * t), 2) + 0.03) / 1.03;
  const petals = s => { const m = Math.min(1, (1 - s) * 2), p = Math.min(0.95, (1 - s) * 1.45); return ring((i, t) => { const L = side(i, t); return Math.min(s * ((1 - m) * L + m * soft(i, t)) * Math.pow(dip(t), p / 2), (0.9 + 0.07 * s) * L); }, 18); };
  if (!STILL) STILL = { rings: [0.25, 0.5, 0.75].map(v => same(rad(v))).join(''), frame: same(R), spokes: a.map((_, i) => 'M' + pt(rad(0), i * SX) + 'L' + pt(R, i * SX)).join(''), far: [[1.16, 1.35], [1.56, 1.8], [2.07, 2.38], [2.74, 3.15]].map(g => g.map(s => ring((i, t) => R * s * Math.pow(dip(t), 0.4), 36)).join('')) };
  const back = (on + n - 1) % n, dots = a.map((r, i) => pt(r, i * SX).split(' ')), g = 'url(#lkg)', L = (d, x) => '<path d="' + d + '" ' + x + '/>';
  const slice = 'M' + cx + ' ' + cy + 'L' + pt(side(back, SX / 2), (on - 0.5) * SX) + 'L' + pt(a[on], on * SX) + 'L' + pt(side(on, SX / 2), (on + 0.5) * SX) + 'Z';
  return '<svg aria-hidden="true" viewBox="0 0 320 340"><defs><linearGradient id="lkg" gradientUnits="userSpaceOnUse" x1="70" y1="50" x2="240" y2="300"><stop offset="0" stop-color="#7bf3fc"/><stop offset=".45" stop-color="#98f5c8"/><stop offset="1" stop-color="#d2fb55"/></linearGradient></defs><g fill="none" stroke="' + g + '" stroke-linejoin="round" stroke-linecap="round">'
    + STILL.far.map((d, i) => L(d, 'stroke-width="' + [1.2, 1.2, 1.1, 1.1][i] + '" opacity="' + [0.42, 0.3, 0.21, 0.15][i] + '"')).join('') + L(STILL.frame, 'fill="#06282c" stroke="none"') + L(STILL.rings, 'stroke-width=".9" opacity=".36"') + L(STILL.spokes, 'stroke-width=".9" opacity=".32"') + L(STILL.frame, 'stroke-width="5" opacity=".14"') + L(STILL.frame, 'stroke-width="1.6" opacity=".85"')
    + L(poly(a), 'fill="#07282c" stroke="none"') + L(poly(a), 'fill="' + g + '" fill-opacity=".16" stroke="none"') + L(slice, 'fill="' + g + '" fill-opacity=".3" stroke="none"') + L([0.87, 0.75, 0.63, 0.51, 0.39, 0.27, 0.16].map(petals).join(''), 'stroke-width="1.05" opacity=".72"') + L(poly(a), 'stroke-width="6" opacity=".2"') + L(poly(a), 'stroke-width="2.2"') + '</g>'
    + dots.map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i === on ? 7 : 4) + '" fill="#fff" stroke="#052226" stroke-width="2"/>').join('') + '</svg>';
}
/* the six parts of the task, from what the project holds. n of "of" is how far a part is */
function parts(p) {
  const c = covered(p), hasP = !!p.prompt.trim(), later = !!(window.__later && window.__later.on(p)), nf = p.digest.length, desc = !!String(p.filesDesc || '').trim(), files = nf > 0 || later || desc, goal = p.goal || 500, nr = p.rows.length;
  const kb = window.__project ? window.__project.kbOf(p) : [], kn = kb.filter(s => (s.x || '').trim()).length, empty = kb.filter(s => !(s.x || '').trim()).map(s => s.t);
  const todo = c.L.findIndex(s => !c.m.has('prompt:' + s.key)), types = ['Explicit', 'Implicit', 'Taste'].filter(t => !p.rows.some(r => r.type === t));
  const out = [
    { k: 'load', name: 'Load', n: (hasP ? 1 : 0) + (files ? 1 : 0), of: 2, fact: !hasP ? 'Paste the task prompt, exactly as the model gets it.' : nf ? 'The prompt and ' + many(nf, 'input file', 'input files') + ' are in.' : later ? 'The prompt is in. The input files come later.' : desc ? 'The prompt is in, and the files are described.' : 'The prompt is in. Add the input files, or describe them.', act: 'Open Load', go: () => setTab('load') },
    { k: 'kb', name: 'Knowledge', n: kn, of: kb.length || 8, fact: kn + ' of ' + kb.length + ' sections are filled in.' + (empty.length ? ' ' + (kn ? 'Next: ' + empty[0] + '.' : AIN('Write down what you know, or let the AI draft it for you to check.')) : ''), act: empty.length ? 'Fill in the rest' : 'Read it', go: () => jump('#kbCard') },
    { k: 'draft', name: 'Draft', n: c.n, of: c.of || 1, fact: !c.of ? 'Load the prompt first. Its sentences show up in Draft.' : c.n + ' of ' + many(c.of, 'sentence has', 'sentences have') + ' rows.' + (todo >= 0 ? ' Sentence ' + (todo + 1) + ' is next.' : ''), act: c.of && todo >= 0 ? (c.n ? 'Keep writing' : 'Start writing') : 'Open Draft', go: () => { if (todo >= 0) { S.src = 'prompt'; S.sel = { src: 'prompt', a: todo, b: todo }; } setTab('draft'); } },
    { k: 'rubric', name: 'My rubric', n: Math.min(nr, goal), of: goal, fact: fmt(nr) + ' of the ' + many(goal, 'row', 'rows') + ' you aim for.' + (nr && types.length ? ' None are ' + types.join(' or ') + ' yet.' : ''), act: 'Open My rubric', go: () => setTab('rubric') }
  ];
  const T = window.__tools, L = T && T.tools ? T.tools().filter(t => t && t.bar !== false && t.where !== 'intake') : [];
  if (L.length) { const st = L.map(t => { try { return T.status(t.id, p.id); } catch (e) { return {}; } }), ran = st.filter(s => s.ran || s.state === 'done').length, open = st.filter(s => s.open > 0).length; out.push({ k: 'check', name: 'Check', n: ran, of: L.length, fact: ran + ' of ' + L.length + ' checks have run.' + (open ? ' ' + open + (open === 1 ? ' has' : ' have') + ' something to look at.' : ''), act: 'Open Check', go: () => setTab('check') }); }
  else { const n = p.rows.filter(r => String(r.check || '').trim()).length; out.push({ k: 'check', name: 'Check', n, of: nr || 1, fact: !nr ? 'Rows say here how a grader checks them.' : n + ' of ' + many(nr, 'row says', 'rows say') + ' how to check ' + (nr === 1 ? 'it.' : 'them.'), act: 'Open My rubric', go: () => setTab('rubric') }); }
  const t = window.__iterate ? Object.values(window.__iterate.IT.tasks).filter(x => window.__iterate.owner(x) === p.id).sort((a, b) => (b.updated || 0) - (a.updated || 0))[0] : null;
  if (!t) out.push({ k: 'lab', name: 'Lab', long: 'Iteration Lab', n: 0, of: 6, fact: 'No round yet. It starts from this prompt and rubric.', act: 'Open the Lab', go: () => setTab('iterate') });
  else { const has = L => Array.isArray(L) && L.length > 0, done = k => has(t.log) && t.log.some(x => x.scope === k && x.round === t.round), score = String(t.score == null ? '' : t.score) !== '' || (has(t.rows) && t.rows.some(r => r.res != null && r.res !== '')), steps = [['Round in', has(t.rows) || has(t.segs)], ['Read the score', score], ['Model outputs', has(t.outs) || !!t.assess], ['Prompt', done('prompt')], ['Rubric', done('rubric')], ['Next round', false]], n = steps.filter(x => x[1]).length, next = steps.find(x => !x[1]);
    out.push({ k: 'lab', name: 'Lab', long: 'Iteration Lab', n, of: 6, fact: 'Round ' + (t.round || 1) + ': ' + n + ' of 6 steps have something in them.' + (next ? ' Next: ' + next[0].toLowerCase() + '.' : ''), act: 'Continue the round', go: () => setTab('iterate') }); }
  return out.map(x => Object.assign(x, { v: x.of ? x.n / x.of : 0, pct: x.of ? Math.min(100, Math.round(x.n / x.of * 100)) : 0 }));
}
const PICK = {};   // project id -> the part that is picked
const WEDGE = ['50% 50%,34.6% A,34.6% 0,65.4% 0,65.4% A', '50% 50%,65.4% A,65.4% 0,100% 0,100% 50%', '50% 50%,100% 50%,100% 100%,65.4% 100%,65.4% B', '50% 50%,65.4% B,65.4% 100%,34.6% 100%,34.6% B', '50% 50%,34.6% B,34.6% 100%,0 100%,0 50%', '50% 50%,0 50%,0 0,34.6% 0,34.6% A'];
function radarCard(p) {
  const six = parts(p), nx = $('#pjCard .pjnext span'), t = nx ? nx.textContent : ''; let on = PICK[p.id];
  if (on == null) { on = /Lab/.test(t) ? 5 : /Write down/.test(t) ? 1 : /Draft/.test(t) ? 2 : /prompt|input files/i.test(t) ? 0 : -1; if (on < 0) on = six.reduce((a, x, i) => x.v < six[a].v ? i : a, 0); }
  const share = Math.round(six.reduce((a, x) => a + Math.min(1, x.v), 0) / 6 * 100), last = six.reduce((a, x) => x.v < a.v ? x : a), part = six[on], again = i => { PICK[p.id] = i; const old = $('#lkRadar'); if (old) renew(old, radarCard(P())); };
  const bar = part.of <= 12 ? h('div', { class: 'lkseg', 'aria-hidden': 'true' }, Array.from({ length: part.of }, (_, i) => h('span', { class: i < part.n ? 'on' : '' }))) : h('div', { class: 'lkseg one', 'aria-hidden': 'true' }, h('span', null, h('i', { style: 'width:' + part.pct + '%' })));
  return h('article', { id: 'lkRadar', class: 'lkcard', 'data-sig': JSON.stringify([p.id, p.name, on, six.map(x => [x.n, x.of, x.fact])]) },
    h('div', { class: 'lkrad', role: 'group', 'aria-label': 'How far along each part of the task is' }, h('div', { class: 'lkdraw', html: radar(six.map(x => x.v), on) }), six.map((x, i) => [h('button', { type: 'button', class: 'lkw w' + i, 'data-i': i, 'aria-pressed': String(i === on), 'aria-label': (x.long || x.name) + ', ' + x.pct + '% done', onclick: () => again(i) }), h('span', { class: 'lklab l' + i + (i === on ? ' on' : ''), 'aria-hidden': 'true' }, x.name, h('b', null, x.pct + '%'))])),
    h('div', { class: 'lkinfo' }, h('div', { class: 'lkhead' }, h('h1', null, p.name), h('p', { class: 'lklead' }, share + '% done.' + (share < 100 ? ' Furthest behind: ' + (last.long || last.name) + '.' : ''))),
      h('div', { class: 'lkpart', 'aria-live': 'polite' }, h('h2', null, part.long || part.name), bar, h('p', null, part.fact)), h('div', { class: 'lkgo' }, h('button', { class: 'btn', type: 'button', onclick: part.go }, part.act), h('button', { class: 'btn ghost', type: 'button', onclick: projects }, 'Projects'))));
}
function renew(old, now) {
  for (const s of ['.lkdraw', '.lkhead', '.lkpart', '.lkgo']) old.querySelector(s).replaceChildren(...now.querySelector(s).childNodes); old.dataset.sig = now.dataset.sig;
  const a = old.querySelectorAll('.lkw'), b = now.querySelectorAll('.lkw'), c = old.querySelectorAll('.lklab'), d = now.querySelectorAll('.lklab'); a.forEach((x, i) => { for (const k of ['aria-pressed', 'aria-label']) x.setAttribute(k, b[i].getAttribute(k)); c[i].className = d[i].className; c[i].replaceChildren(...d[i].childNodes); });
}
const TILE = [ICON.load, ICON.files, ICON.kb, ICON.pics, ICON.rubric, ICON.iterate], SIDE = [ICON.chat, ICON.intake, ICON.library, ICON.rules];
function paintRadar() {
  const sec = $('#tab-home'); if (!sec || S.tab !== 'home' || !sec.firstChild) return;
  sec.querySelectorAll('.pjmap .pjs').forEach((b, i) => { if (!b.querySelector('.lkic')) { b.prepend(svg(TILE[i] || ICON.more, 28, 1.7)); b.append(svg(ICON.right, 20, 2)); } }); sec.querySelectorAll('.pjside .pjs').forEach((b, i) => { if (!b.querySelector('.lkic')) b.prepend(svg(SIDE[i] || ICON.more, 24, 1.7)); });
  const old = $('#lkRadar'), now = radarCard(P()); if (over.dataset.tab !== 'home') { over.dataset.tab = 'home'; over.replaceChildren(); } if (!old || !old.isConnected) over.replaceChildren(now); else if (old.dataset.sig !== now.dataset.sig) renew(old, now);
}
/* the tab redraws itself in places (a section filled in, a project from another device): the radar is drawn again when what it shows has changed */
new MutationObserver(paintRadar).observe($('#tab-home'), { childList: true });

/* ============ My rubric: points for each sentence ============ */
function chart(p) {
  const src = sourcesOf(p)[0], L = sentsOf(src), at = new Map(); L.forEach((s, i) => { at.set('prompt:' + s.key, i); if (s.was && !at.has('prompt:' + s.was)) at.set('prompt:' + s.was, i); });
  const col = L.map((s, i) => ({ i, t: s.text, by: {}, sum: 0 })), rest = { i: -1, by: {}, sum: 0 };
  for (const r of p.rows) { if (!(r.pts > 0)) continue; const k = (r.sk || []).find(x => at.has(x)), c = k ? col[at.get(k)] : rest; c.by[r.type] = (c.by[r.type] || 0) + r.pts; c.sum += r.pts; }
  if (!p.rows.length || !L.length) return null; const all = rest.sum ? [...col, rest] : col, max = Math.max(1, ...all.map(c => c.sum)), H = 176, unit = max <= 12 ? 1 : 0;
  const stack = c => { const out = []; for (const t of ['Taste', 'Implicit', 'Explicit']) { const n = c.by[t] || 0; if (!n) continue; if (unit) for (let k = 0; k < n; k++) out.push(h('i', { class: 's-' + t })); else out.push(h('i', { class: 's-' + t, style: 'height:' + Math.max(3, Math.round(n / max * H)) + 'px' })); } return out.length ? out : h('i', { class: 'none' }); };
  return h('div', { id: 'lkChart', class: 'lkpanel' }, h('div', { class: 'lkcols' + (unit ? ' unit' : ''), role: 'group', 'aria-label': 'Points for each sentence of the prompt' }, all.map(c => h(c.i < 0 ? 'div' : 'button', Object.assign({ class: 'lkcol' }, c.i < 0 ? { title: 'Rows that belong to no sentence of the prompt' } : { type: 'button', 'aria-label': 'Sentence ' + (c.i + 1) + ', ' + many(c.sum, 'point', 'points') + '. Open it in Draft', title: clip(c.t, 160), onclick: () => { S.src = 'prompt'; S.sel = { src: 'prompt', a: c.i, b: c.i }; setTab('draft'); } }), h('span', { class: 'lksum' }, fmt(c.sum)), stack(c), h('span', { class: 'lkno' }, c.i < 0 ? 'Other' : c.i + 1)))),
    h('div', { class: 'lkkey', 'aria-hidden': 'true' }, ['Explicit', 'Implicit', 'Taste'].map(t => h('span', null, h('i', { class: 'd s-' + t }), t))));
}
function paintChart() {
  if (S.tab !== 'rubric') return; if (over.dataset.tab !== 'rubric') { over.dataset.tab = 'rubric'; over.replaceChildren(); }
  const old = $('#lkChart'), now = chart(P()); if (!now) { if (old) old.remove(); return; } if (old && old.innerHTML === now.innerHTML) return;
  const x = old ? old.querySelector('.lkcols').scrollLeft : 0; if (old) old.replaceWith(now); else over.append(now); if (x) now.querySelector('.lkcols').scrollLeft = x;
}

/* ============ Draft: each sentence shows its rows, and on a phone the ideas open right under it ============ */
function paintSents() {
  const box = $('#sents'), pane = $('#paneR'); if (!box || S.tab !== 'draft') return; const p = P(), src = sourcesOf(p).find(s => s.id === S.src) || sourcesOf(p)[0], L = sentsOf(src), by = new Map(); for (const r of p.rows) for (const k of r.sk || []) { if (!by.has(k)) by.set(k, []); by.get(k).push(r.type); }
  let last = -1; for (const e of box.querySelectorAll('.s')) { const i = +e.dataset.i, s = L[i]; if (!s) continue; const T = [...(by.get(src.id + ':' + s.key) || []), ...(s.was ? by.get(src.id + ':' + s.was) || [] : [])]; if (!e.querySelector('.lkrows')) e.append(h('i', { class: 'lkrows', 'data-rows': T.length ? many(T.length, 'row', 'rows') : 'No rows yet' }, T.slice(0, 8).map(t => h('i', { class: 's-' + t })))); e.style.order = 10 + i * 2; if (e.classList.contains('on')) last = i; }
  if (pane) pane.style.order = last < 0 ? 9 : 11 + last * 2;
}

/* ============ the map draws on a canvas, so its colors are handed over here ============ */
if (typeof MAPC !== 'undefined') Object.assign(MAPC, { hub: '#ffffff', src: '#b7cdc8', gap: '#ffb27d', thin: '#ffe680', ok: '#4fdcae', Explicit: '#74f0fb', Implicit: '#d2fb55', Taste: '#4fdcae', other: '#b7cdc8', edge: 'rgba(226,255,243,.38)', sim: '#d2fb55', est: '#b7cdc8', hot: '#ffffff', mid: '#07282c', eye: '#07282c', vein: 'rgba(5,34,38,.55)', ring: '#ffffff', halo: 'rgba(4,30,34,.92)', ink: '#ffffff', font: 'Inter, -apple-system, Segoe UI, sans-serif' });

/* ============ joining in: after the page has drawn a tab, the look adds its part ============ */
const hook = (name, after) => { const f = window[name]; if (typeof f !== 'function') return; window[name] = function () { const r = f.apply(this, arguments); try { after(); } catch (e) { setTimeout(() => { throw e; }); } return r; }; };
hook('renderProject', paintRadar); hook('renderRubric', () => { paintChart(); paintHead(); }); hook('renderSentences', () => { paintSents(); if (S.tab === 'draft') paintHead(); }); hook('renderTop', paintDock);
const base = window.renderAll;
window.renderAll = function () {
  if (S.tab !== 'more' || !role()) { sec.hidden = true; const r = base.apply(this, arguments); paintHead(); paintDock(); return r; }
  renderTop(); for (const el of main.querySelectorAll(':scope > section[id^="tab-"]')) el.hidden = el !== sec; drawMore(); paintHead(); paintDock();
};
window.addEventListener('hashchange', () => { if (location.hash === '#more' && S.tab !== 'more') setTab('more'); });
window.__look = { files: ['look-flower.webp'], parts, projects, timer, paint: () => { paintHead(); paintDock(); paintRadar(); } };
if (location.hash === '#more') S.tab = 'more'; renderAll();
})();
