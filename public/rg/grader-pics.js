/* Rubric Garden: grader reference pictures and videos, one list per project.
   FOR THE GRADER ONLY: they are never given to the model doing the task, because they show too much of the answer.
   A new project starts with none. One list, p.gp, shown in four places: the strip on the Draft tab, the strip on the Lab's Prompt step,
   and the card on the Project tab and on the Lab's Round step. Add one anywhere and it is in all four.
   The files are uploads of this page (the "assets" capability), served at /_blob/<id>, so they follow the project between devices.
   In a view that cannot upload (a plain browser file, a shared copy) they stay in this browser (IndexedDB), and the page says so.
   An entry: { id, t: name, c: what the grader should check, d: what Claude saw in it, n: file name, s: size, w, h, v: 1 for a video,
   a / th: upload ids of the file and its small copy, k / tk: the same in this browser only, u: last change }.
   Loaded by index.html, which supplies the projects and the shared helpers (h, modal, toast, touch, askConfirm). */
(function () {
'use strict';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.refwrap{position:relative;flex:none;scroll-snap-align:start} .refwrap .refitem{height:100%}
.refx{position:absolute;top:-.3rem;right:-.3rem;width:1.55rem;height:1.55rem;border-radius:50%;border:1px solid rgba(170,100,110,.35);background:#fff;color:var(--ink2);font-size:1.05rem;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0;box-shadow:0 3px 8px -4px rgba(110,52,62,.6)}
.refx:hover{background:#ffe0e0;color:#9b1c1c}
.refstrip{padding-top:.55rem}
.refadd{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;min-width:7.2rem;min-height:6.2rem;padding:.4rem .6rem;text-align:center;border:2px dashed rgba(173,89,103,.5);border-radius:12px;background:rgba(255,255,255,.4);cursor:pointer;color:var(--accent-deep);line-height:1.25}
.refadd b{font-family:var(--display);font-size:.92rem} .refadd span{font-size:.76rem;color:var(--ink2)}
.refadd:hover,.over>.refstrip>.refadd,.over>.refgrid>.refadd{background:rgba(255,255,255,.85);border-color:var(--accent)} .refadd:focus-within{outline:3px solid #7a3fe0;outline-offset:2px}
.refadd.wide{flex:1 1 auto;min-height:4.6rem}
.refgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.8rem;margin-top:.7rem} .refgrid .refitem{width:100%} .refgrid .refitem img,.refgrid .refnopic{height:6rem} .refgrid .refadd.wide{grid-column:1/-1}
.refnopic{display:grid;place-items:center;height:4.4rem;border-radius:9px;background:#f3ebef;color:var(--ink2);font-size:.74rem;padding:.3rem;text-align:center}
.refitem .refnote1{color:var(--ta-ink);-webkit-line-clamp:1}
.reffields{display:grid;gap:.5rem;margin-top:.7rem} .reffields label{display:grid;gap:.15rem;font-size:.88rem;color:var(--ink2)} .reffields textarea{min-height:4rem}
.refsaw{font-size:.88rem;color:var(--im-ink);background:var(--im-bg);border:1.5px dashed var(--im);border-radius:12px;padding:.45rem .7rem;margin-top:.5rem}
.refmsg{margin:.45rem 0 .2rem}
.mbox .refbig img,.mbox .refbig video{max-height:52vh}
` }));
const MAXB = 20 * 1024 * 1024, MB = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
const TYPE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm' }, TAKES = new Set(Object.values(TYPE));
const typeOf = f => TAKES.has(f.type) ? f.type : TYPE[extOf(f.name || '')] || '';
const cur = () => { const p = S.projects[S.cur]; return p && p.id !== 'example' ? p : null; };
const list = p => !p || p.id === 'example' ? [] : Array.isArray(p.gp) ? p.gp : [];
const own = p => { if (!Array.isArray(p.gp)) p.gp = list(p).map(x => Object.assign({}, x)); return p.gp; };   // the project's own copy, made the first time something is written
const say = L => { const v = L.filter(m => m.v).length, n = L.length - v; return [n ? n + (n === 1 ? ' picture' : ' pictures') : '', v ? v + (v === 1 ? ' video' : ' videos') : ''].filter(Boolean).join(', '); };

/* ---------- where the files are kept ---------- */
const getAssets = () => (window.claude && typeof window.claude.use === 'function') ? window.claude.use('assets').catch(() => null) : Promise.resolve(null);
let dbP = null; const idb = () => dbP || (dbP = new Promise((res, rej) => { const q = indexedDB.open('rubric-garden-pics', 1); q.onupgradeneeded = () => q.result.createObjectStore('b'); q.onsuccess = () => res(q.result); q.onerror = () => { dbP = null; rej(q.error); }; }));
const idbDo = (mode, fn) => idb().then(d => new Promise((res, rej) => { const t = d.transaction('b', mode), q = fn(t.objectStore('b')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }));
const URLS = new Map();
async function keep(blob, type) {   // returns { a: upload id } or, where this view cannot upload, { k: key in this browser }
  const A = await getAssets();
  if (A) {
    const up = () => A.upload(blob, { type });
    try { return { a: (await up()).id }; }
    catch (e) { const c = e && e.code; if (c === 'store_unavailable') { await sleep(1200); return { a: (await up()).id }; } if (!['not_granted', 'capability_disabled', 'capability_removed'].includes(c)) throw e; }
  }
  const k = uid('k'); await idbDo('readwrite', s => s.put(blob, k)); return { k };
}
const urlOf = async (m, small) => {
  const a = small ? m.th || (m.v ? '' : m.a) : m.a, k = small ? m.tk || (m.v ? '' : m.k) : m.k;
  if (a) return '/_blob/' + encodeURIComponent(a); if (!k) return '';
  if (!URLS.has(k)) { const b = await idbDo('readonly', s => s.get(k)).catch(() => null); if (!b) return ''; URLS.set(k, URL.createObjectURL(b)); } return URLS.get(k);
};
const lost = m => h('span', { class: 'refnopic' }, m.k ? 'Kept in another browser. Add it again here to see it.' : 'The file is not in this copy. Add it again to see it.');
function fill(el, m, small) { const gone = () => { if (el.isConnected || el.parentNode) el.replaceWith(small && m.v && (m.a || m.k) ? h('span', { class: 'refnopic' }, 'Video') : lost(m)); }; el.addEventListener('error', gone, { once: true }); urlOf(m, small).then(u => { if (u) el.src = u; else gone(); }); return el; }
/* files of pictures that were taken out: deleted only when no other project points at them, and only once every project of the account is known */
async function free(ms) {
  const used = new Set(); for (const q of Object.values(S.projects)) for (const x of (q.gp || [])) for (const v of [x.a, x.th, x.k, x.tk]) if (v) used.add(v);
  const A = await getAssets(), sure = !DBX.col || DBX.ready;
  for (const m of ms) { for (const v of [m.a, m.th]) if (v && !used.has(v) && A && sure) A.delete(v).catch(() => { }); for (const v of [m.k, m.tk]) if (v && !used.has(v)) idbDo('readwrite', s => s.delete(v)).catch(() => { }); }
}

/* ---------- taking a file in ---------- */
const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
async function draw(src, w, hh, max, type) { const k = Math.min(1, max / Math.max(w, hh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k)); const x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(src, 0, 0, c.width, c.height); return toBlob(c, type, 0.85); }
async function openPic(blob) { const u = URL.createObjectURL(blob), im = new Image(); im.src = u; try { await im.decode(); return { im, w: im.naturalWidth || 800, h: im.naturalHeight || 600, done: () => URL.revokeObjectURL(u) }; } catch (e) { URL.revokeObjectURL(u); return null; } }
function openVid(blob) {   // its size and one still frame
  return new Promise(res => {
    const v = document.createElement('video'), u = URL.createObjectURL(blob); let fin = false; const done = o => { if (fin) return; fin = true; clearTimeout(to); URL.revokeObjectURL(u); res(o); }, to = setTimeout(() => done(null), 15000);
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 4) / 4); };
    v.onseeked = async () => { let still = null; try { still = await draw(v, v.videoWidth, v.videoHeight, 480, 'image/jpeg'); } catch (e) { } done(v.videoWidth ? { w: v.videoWidth, h: v.videoHeight, still } : null); }; v.onerror = () => done(null); v.src = u;
  });
}
const nice = n => String(n || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Picture';
const no = t => Object.assign(new Error(t), { plain: true });
async function take(file) {
  let type = typeOf(file), blob = file; const name = file.name || 'picture', m = { id: uid('g'), t: nice(name).slice(0, 120), c: '', n: name, s: file.size, v: 0, u: Date.now() }; let small = null;
  if (/^video\//.test(type)) {
    if (file.size > MAXB) throw no('it is ' + MB(file.size) + '. A video can be up to 20 MB. Trim it or save it smaller, then add it again.');
    const o = await openVid(file); if (!o) throw no('this browser cannot play it, so a grader could not either. Save it as an MP4 (H.264) and add it again.'); Object.assign(m, { v: 1, w: o.w, h: o.h }); small = o.still;
  } else {
    if (/^video\//.test(file.type) || /^(mov|m4v|avi|mkv|wmv)$/.test(extOf(name))) throw no('this kind of video cannot be kept here. Save it as an MP4 and add it again.');
    const o = await openPic(file); if (!o) throw no(/^(tiff?|heic|heif)$/.test(extOf(name)) ? 'this browser cannot open ' + extOf(name).toUpperCase() + ' pictures. Save it as a PNG or JPG and add it again.' : 'it could not be opened as a picture.');
    m.w = o.w; m.h = o.h; if (!type || file.size > MAXB) { type = file.size > MAXB ? 'image/jpeg' : 'image/png'; blob = await draw(o.im, o.w, o.h, 4096, type); if (blob.size > MAXB) { type = 'image/jpeg'; blob = await draw(o.im, o.w, o.h, 4096, type); } m.s = blob.size; }   // a type that cannot be uploaded, or a very large picture, is redrawn
    if (m.s > 60000) small = await draw(o.im, o.w, o.h, 480, 'image/jpeg').catch(() => null); o.done();
  }
  const at = await keep(blob, type); if (at.a) m.a = at.a; else m.k = at.k;
  if (small) { const st = await keep(small, 'image/jpeg').catch(() => null); if (st) { if (st.a) m.th = st.a; else m.tk = st.k; } }
  return m;
}
const why = e => e && e.plain ? e.message : ({ too_large: 'it is too large.', unsupported_type: (e && e.message) || 'this kind of file cannot be kept here.', quota_or_state: 'this page has no room left for files. Remove some pictures first.', rate_limited: 'too many at once. Wait a minute, then add it again.', upstream_auth: 'your sign-in ran out. Reload the page and add it again.' })[e && e.code] || 'it could not be saved. Check your connection and add it again.';
const JOB = {};   // per project: what is being saved now, and what went wrong
async function add(fs, pid) {
  fs = [...fs]; if (!fs.length) return; if (!pid || pid === 'example' || !S.projects[pid]) { toast('Start your own project first, then add pictures.'); return; }
  const J = JOB[pid] || (JOB[pid] = { n: 0, of: 0, live: 0, errs: [] }); if (!J.live) Object.assign(J, { n: 0, of: 0, errs: [] }); J.of += fs.length; J.live++; paint(pid); let ok = 0, here = 0;
  for (const f of fs) {
    J.n++; paint(pid);
    try { const m = await take(f), p = S.projects[pid]; if (!p) { free([m]); break; } own(p).push(m); touch('kb', p); ok++; if (m.k) here++; } catch (e) { J.errs.push((f.name || 'That file') + ': ' + why(e)); }
  }
  J.live--; paint(pid); if (ok) toast(ok + (ok === 1 ? ' file' : ' files') + ' added to ' + (S.projects[pid] || {}).name + (here ? '. This view cannot upload, so ' + (here === 1 ? 'it stays' : 'they stay') + ' in this browser only.' : '.'));
}
async function remove(pid, id) {
  const m = list(S.projects[pid]).find(x => x.id === id); if (!m) return;
  if (!await askConfirm('Remove "' + m.t + '" from this project?' + ' This cannot be undone.', 'Remove')) return;
  const p = S.projects[pid]; if (!p) return; p.gp = own(p).filter(x => x.id !== id); (p.kgone = p.kgone || []).push(id); touch('kb', p); free([m]); paint(pid); toast('Removed.');
}

/* ---------- on screen ---------- */
const hide = () => { const pop = $('#picPop'); if (pop) pop.classList.remove('on'); };
function hover(el, m) {   // pointing at a small picture floats a larger one beside it
  let pop = $('#picPop'); if (!pop) { pop = h('div', { id: 'picPop', 'aria-hidden': 'true' }, h('img', { alt: '' }), h('span', null)); document.body.append(pop); window.addEventListener('scroll', hide, { passive: true }); }
  urlOf(m, !!m.v).then(u => { if (!u || !el.matches(':hover')) return; pop.firstChild.src = u; pop.lastChild.textContent = m.t + (m.v ? ' · click to play' : '');
    const r = el.getBoundingClientRect(), w = Math.min(440, window.innerWidth - 24), below = window.innerHeight - r.bottom > r.top;
    pop.style.width = w + 'px'; pop.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px'; pop.style.top = below ? (r.bottom + 8) + 'px' : 'auto'; pop.style.bottom = below ? 'auto' : (window.innerHeight - r.top + 8) + 'px'; pop.classList.add('on'); });
}
function item(p, m, i) {
  const b = h('button', { type: 'button', class: 'refitem', 'aria-label': (m.v ? 'Video: ' : 'Picture: ') + m.t + '. Open large.', onclick: () => { hide(); zoom(i); } },
    fill(h('img', { alt: '', loading: 'lazy' }), m, true), m.v ? h('i', { class: 'play', 'aria-hidden': 'true' }, '▶') : null, h('span', null, m.t), m.c ? h('span', { class: 'refnote1' }, '✓ has a note') : null);
  b.addEventListener('pointerenter', () => hover(b, m)); b.addEventListener('pointerleave', hide); b.addEventListener('blur', hide);
  return h('div', { class: 'refwrap' }, b, h('button', { type: 'button', class: 'refx', title: 'Remove', 'aria-label': 'Remove ' + m.t, onclick: () => { hide(); remove(p.id, m.id); } }, '×'));
}
const adder = (p, empty) => h('label', { class: 'refadd' + (empty ? ' wide' : '') }, h('input', { type: 'file', multiple: true, accept: 'image/*,video/mp4,video/webm', class: 'sr', 'aria-label': 'Add grader reference pictures', onchange: e => { const fs = [...e.target.files]; e.target.value = ''; add(fs, p.id); } }),
  h('b', null, '+ Add pictures'), h('span', null, empty ? 'None in this project yet. Choose, drop or paste pictures or a short video.' : 'or drop or paste them here'));
function dropOn(el, p) {
  el.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('over'); }); el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('over'); add(e.dataTransfer.files, p.id); }); return el;
}
const news = p => { const J = JOB[p.id]; return J ? [J.live ? h('div', { class: 'working refmsg' }, h('span', { class: 'spin' }), 'Saving ' + J.n + ' of ' + J.of) : null, J.errs.length ? h('div', { class: 'errbox refmsg', role: 'alert' }, J.errs.map(x => h('div', null, x)), J.live ? null : h('button', { class: 'link', onclick: () => { J.errs = []; paint(p.id); } }, 'Dismiss')) : null] : []; };
function shelf(id) {
  const p = cur(); if (!p) return null; const L = list(p); let open = true; try { open = localStorage.getItem('rg.refOpen') !== '0'; } catch (e) { }
  return dropOn(h('details', { class: 'refshelf', id: id || 'refShelf', 'data-pics': 'shelf', open: open, ontoggle: e => { try { localStorage.setItem('rg.refOpen', e.target.open ? '1' : '0'); } catch (x) { } } },
    h('summary', null, 'Grader reference pictures', h('small', null, (L.length ? say(L) + ' · ' : '') + 'this project only · for the grader, never given to the model')), news(p),
    h('div', { class: 'refstrip' }, adder(p, !L.length), L.map((m, i) => item(p, m, i)))), p);
}
function card() {
  const p = cur(); if (!p) return null; const L = list(p), todo = L.filter(m => !m.d).length, D = JOB['d' + p.id];
  return dropOn(h('section', { class: 'card', id: 'picsCard', 'data-pics': 'card' }, h('h2', null, 'Grader reference pictures', L.length ? h('span', { class: 'stchip st-final' }, say(L)) : null),
    h('p', { class: 'hint' }, 'Pictures and short videos that show the grader what to look for. They belong to this project only, and the model doing the task never sees them. Open one to name it and say what to check.'), news(p),
    h('div', { class: 'refgrid' }, adder(p, !L.length), L.map((m, i) => item(p, m, i))),
    L.length ? h('div', { class: 'row' }, D && D.msg ? h('span', { class: 'working' }, h('span', { class: 'spin' }), D.msg) : h('button', { class: 'btn sm ghost', disabled: !todo || !CAP.sample || !CAP.images, onclick: () => describe(p.id) }, AIN('✦ Describe them with the AI')),
      h('span', { class: 'hint in' }, D && D.err ? D.err : todo ? AIN('Optional. The AI writes down what each one shows, so its row ideas can point the grader to it.') : 'The AI has described them all.')) : null), p);
}
function paint(pid) {   // redraws every strip and card in place, wherever they are, and keeps the strip where it was scrolled to
  if (S.cur !== pid) return;
  for (const el of document.querySelectorAll('[data-pics]')) { const n = el.dataset.pics === 'card' ? card() : shelf(el.id); if (!n) { el.remove(); continue; } const st = el.querySelector('.refstrip'), x = st ? st.scrollLeft : 0; if (el.getAttribute('style')) n.setAttribute('style', el.getAttribute('style')); el.replaceWith(n); const s2 = n.querySelector('.refstrip'); if (s2) s2.scrollLeft = x; }
  if (S.tab === 'home' && window.__project) window.__project.refresh();
}
function zoom(i) {
  const p = cur(), L = list(p), n = L.length; if (!n) return; i = (i + n) % n; const m = L[i], pid = p.id;
  const key = e => { if (e.target.closest && e.target.closest('input,textarea,video')) return; if (e.key === 'ArrowRight') zoom(i + 1); else if (e.key === 'ArrowLeft') zoom(i - 1); };
  document.removeEventListener('keydown', zoom.key); zoom.key = key; document.addEventListener('keydown', key); const off = () => { document.removeEventListener('keydown', key); paint(pid); };
  const edit = o => { const q = S.projects[pid], x = q && own(q).find(y => y.id === m.id); if (x) { Object.assign(x, o, { u: Date.now() }); touch('kb', q); } };
  let close; close = modal(h('div', null,
    h('div', { class: 'refbig' }, fill(m.v ? h('video', { controls: true, loop: true, muted: true, playsinline: true, preload: 'metadata' }) : h('img', { alt: m.c || m.t }), m, false)),
    h('div', { class: 'row' }, h('button', { class: 'btn sm ghost', disabled: n < 2, onclick: () => zoom(i - 1) }, '← Previous'), h('button', { class: 'btn sm ghost', disabled: n < 2, onclick: () => zoom(i + 1) }, 'Next →'), h('span', { class: 'tiny' }, (i + 1) + ' of ' + n + ' · ' + m.n + ' · for the grader only')),
    h('div', { class: 'reffields' }, h('label', null, 'Name', h('input', { class: 'inp', type: 'text', maxlength: 120, value: m.t, oninput: e => edit({ t: e.target.value.trim() || nice(m.n) }) })),
      h('label', null, 'What should the grader check with this one?', h('textarea', { class: 'short', maxlength: 2000, placeholder: 'For example: the legend names the units, and the scale matches this picture. Use it for rows 12 to 15.', oninput: e => edit({ c: e.target.value }) }, m.c || ''))),
    m.d ? h('p', { class: 'refsaw' }, h('b', null, '✦ The AI saw: '), m.d) : null,
    h('div', { class: 'mrow' }, h('button', { class: 'btn ghost danger', onclick: () => { off(); close(); remove(pid, m.id); } }, 'Remove'), h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => { off(); close(); } }, 'Done'))), { wide: true, onClose: off });
}
/* a pasted picture goes to the project that is open, when a strip or card is on screen and the paste is not text for a box */
document.addEventListener('paste', e => {
  const d = e.clipboardData, fs = [...((d && d.files) || [])].filter(f => /^(image|video)\//.test(f.type)); if (!fs.length || ![...document.querySelectorAll('[data-pics]')].some(x => x.getClientRects().length)) return;
  if (e.target.closest && e.target.closest('input,textarea,[contenteditable]') && d.getData('text/plain')) return; e.preventDefault();
  const at = new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); add(fs.map(f => /^image\.\w+$/.test(f.name) ? new File([f], 'Pasted picture ' + at.replace(/[^\w ]+/g, ' ') + '.' + extOf(f.name), { type: f.type }) : f), S.cur);
});

/* ---------- Claude: what it is told, and looking at them when asked ---------- */
function text(p) {
  const L = list(p).filter(m => m.c || m.d); if (!L.length) return '';
  return ['REFERENCE PICTURES THE GRADER IS GIVEN with the rubric. The tested model never sees them. A row may point the grader at one of these by name:', ...L.slice(0, 60).map(m => ' - "' + m.t + '"' + (m.v ? ' (video)' : '') + (m.c ? ' | the author says: ' + clip(m.c, 600) : '') + (m.d ? ' | it shows: ' + clip(m.d, 600) : ''))].join('\n').split('"""').join("'''");
}
async function describe(pid) {
  const D = JOB['d' + pid] = { msg: AIN('The AI is opening the pictures'), err: '' }, todo = list(S.projects[pid]).filter(m => !m.d).slice(0, 24), per = Math.max(1, Math.min(CAP.images.maxCount || 4, 4)); paint(pid); let n = 0;
  try {
    for (let i = 0; i < todo.length; i += per) {
      const g = []; for (const m of todo.slice(i, i + per)) { const u = await urlOf(m, !!m.v); if (!u) continue; const o = await openPic(await (await fetch(u)).blob()); if (o) { g.push([m, await draw(o.im, o.w, o.h, 1400, 'image/jpeg')]); o.done(); } } if (!g.length) continue;
      D.msg = AIN('The AI is looking at ') + (i + 1) + ' to ' + (i + g.length) + ' of ' + todo.length; paint(pid);
      const a = await CAP.sample.json('These ' + g.length + ' pictures are reference pictures that a grader is given, to help grade a model’s output for a task. In order they are: ' + g.map(([m]) => '"' + m.t + '"' + (m.v ? ' (one still frame of this video)' : '')).join(', ') + '. For each, describe exactly what it shows: titles, axis labels and units, legends, colour scales, layout, what is drawn or plotted. Reply with only a JSON array, one object per picture in order: {"shows":"<max 60 words>"}', { images: g.map(x => x[1]), cache: false, pid });
      const q = S.projects[pid]; if (!q) return; (Array.isArray(a) ? a : []).forEach((x, k) => { const m = g[k] && own(q).find(y => y.id === g[k][0].id); if (m && x && x.shows) { m.d = String(x.shows).trim(); m.u = Date.now(); n++; } }); touch('kb', q);
    }
    if (!n) D.err = AIN('The AI sent back nothing to keep. Try again.');
  } catch (e) { D.err = errCopy(e); }
  D.msg = ''; paint(pid);
}
/* the same strip sits at the top of the Iteration Lab's Prompt step, so the pictures are in view while the prompt is being written */
if (window.__iterate && window.__iterate.ext) window.__iterate.ext.post.push(t => {
  if (!t || window.__iterate.IT.step !== 'prompt') return; const sec = $('#tab-iterate section.tstep'); if (!sec || sec.querySelector('.refshelf')) return;
  const el = shelf('refShelfPrompt'); if (el) { el.style.margin = '0 0 1rem'; sec.prepend(el); }
});
window.__pics = { list, shelf, card, add, free, text, say, paint };
})();
