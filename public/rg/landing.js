/* Rubric Garden: the way in. The first thing shown is a choice of 2 workflows:
   - Specialist: everything in the garden.
   - Project manager: only the Project Integration Workflow (the intake tab), for now. To give it more tabs, add them to MANAGER.
   Both work on the same projects and saved work. The workflow only decides which tabs can be shown, and tab() is the one place that decides it:
   setTab and renderAll in index.html ask it. The choice lasts as long as the browser tab is open, so a refresh in the middle of work goes straight
   back in. "Switch workflow" in the top bar leads back here. Loaded by index.html before its own script. */
(function () {
'use strict';
const KEY = 'rg-workflow', LAST = 'rg-specialist-tab', MANAGER = ['intake'];
let role = ''; try { role = sessionStorage.getItem(KEY) || ''; } catch (e) { } if (!/^(specialist|manager)$/.test(role)) role = '';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
body.landing>.top,body.landing>main,body.landing>#exBanner,body.landing>#driveBar,body.landing>#fcBtn[aria-expanded=false]{display:none!important}
#landing{min-height:100vh;min-height:100dvh;display:grid;align-content:center;justify-items:center;gap:clamp(1.4rem,4vh,2.6rem);padding:2rem clamp(16px,4vw,48px) 6rem;max-width:72rem;margin:0 auto}
#landing .hero{display:grid;justify-items:center;gap:.8rem;text-align:center} #landing .hero svg{width:clamp(6rem,17vw,9.5rem);height:auto;filter:drop-shadow(0 16px 22px rgba(110,52,62,.35))}
#landing h1{font-size:clamp(2rem,5.4vw,3.1rem);line-height:1.05;color:var(--accent-deep)} #landing .hero p{margin:0;font-size:1.08rem;color:var(--ink2)}
#landing .ways{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.1rem;width:100%}
#landing .way{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:1rem;align-content:start;text-align:left;padding:1.4rem 1.5rem;border-radius:26px;border:1px solid rgba(255,255,255,.9);background:var(--glass-hi);box-shadow:var(--shadow);cursor:pointer;color:var(--ink);transition:transform .2s ease,box-shadow .2s ease}
#landing .way:hover{transform:translateY(-3px);box-shadow:var(--shadow),0 26px 50px -26px rgba(110,52,62,.7)} #landing .way:focus-visible{border-radius:26px}
#landing .way svg{width:4rem;height:4rem;grid-row:span 2;filter:drop-shadow(0 6px 8px rgba(110,52,62,.3));transition:transform .5s ease} #landing .way:hover svg{transform:rotate(72deg)}
#landing .way b{font-family:var(--display);font-size:1.5rem;font-weight:600;line-height:1.2;color:var(--accent-deep)} #landing .way.pm b{color:var(--im-ink)} #landing .way span{margin-top:.3rem;line-height:1.5}
#landing .first{margin:0;color:var(--ink2)}
@media (max-width:360px){.toolsr{flex-wrap:wrap} #earn{max-width:100%;flex-wrap:wrap}}
@media (max-width:760px){#landing .ways{grid-template-columns:minmax(0,1fr)}} @media (prefers-reduced-motion:reduce){#landing .way,#landing .way svg{transition:none}}
body.manager #tabs button:not([data-tab="intake"]),body.manager #gardenBack,body.manager #prog{display:none!important}
` }));
const flower = (id, a, b) => '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient></defs><g fill="url(#' + id + ')" stroke="#fff" stroke-width=".6">' + [0, 72, 144, 216, 288].map(r => '<ellipse cx="12" cy="6.4" rx="4.3" ry="5.4" transform="rotate(' + r + ' 12 12)"/>').join('') + '</g><circle cx="12" cy="12" r="3" fill="#ffe9a8"/></svg>';
function show() {
  document.body.classList.add('landing'); document.body.classList.remove('manager'); if (document.getElementById('landing')) return;
  const el = document.createElement('div'); el.id = 'landing'; el.setAttribute('role', 'main');
  el.innerHTML = '<div class="hero">' + flower('lg0', '#f6b9c4', '#b25f6c') + '<h1 id="landT" tabindex="-1">Rubric Garden</h1><p>Choose how you want to work.</p></div><div class="ways">'
    + '<button type="button" class="way sp" data-role="specialist">' + flower('lg1', '#ffd3a6', '#d9775f') + '<b>Specialist</b><span>Write and refine rubrics. Load a prompt, draft rows with the AI, keep a library and work through graded rounds.</span></button>'
    + '<button type="button" class="way pm" data-role="manager">' + flower('lg2', '#cfc6fb', '#6f63d2') + '<b>Project manager</b><span>Collect what your specialists wrote in Google, see who still owes something, vet their prompts and rubrics, and bring them into a project.</span></button></div>'
    + '<p class="first">First time here? <button type="button" class="link" id="landSetup">Set up</button></p>';
  el.addEventListener('click', e => { const b = e.target.closest('[data-role]'); if (b) enter(b.dataset.role); else if (e.target.closest('#landSetup')) { enter('specialist'); setTab('setup'); } }); document.body.prepend(el);
}
const store = (s, k, v) => { try { window[s].setItem(k, v); } catch (e) { } };   // s is the name of the storage: where site data is blocked, even reading window.localStorage throws
function enter(r) {
  role = r; store('sessionStorage', KEY, r); document.body.classList.remove('landing'); document.body.classList.toggle('manager', r === 'manager'); const el = document.getElementById('landing'); if (el) el.remove();
  let t = 'intake'; if (r === 'specialist') { t = S.tab; const h = location.hash.slice(1); if (!h || h === 'intake') { try { t = localStorage.getItem(LAST) || t; } catch (e) { } } }
  setTab(t); const b = document.querySelector('#tabs button.on'); if (b) b.focus({ preventScroll: true });
}
/* the tab that may be shown for the tab that was asked for */
function tab(t) { if (role === 'manager') return MANAGER.includes(t) ? t : MANAGER[0]; if (role === 'specialist') store('localStorage', LAST, t); return t; }
function leave() { role = ''; try { sessionStorage.removeItem(KEY); } catch (e) { } show(); window.scrollTo(0, 0); document.getElementById('landT').focus(); }
/* a link to a tab the project manager workflow does not have opens it in the specialist workflow */
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (role === 'manager' && t && !MANAGER.includes(t) && document.querySelector('#tabs [data-tab="' + CSS.escape(t) + '"]')) { role = 'specialist'; store('sessionStorage', KEY, role); document.body.classList.remove('manager'); } });
const sw = document.createElement('button'); sw.type = 'button'; sw.id = 'switchFlow'; sw.className = 'btn sm ghost'; sw.textContent = 'Switch workflow'; sw.addEventListener('click', leave); const tools = document.querySelector('.toolsr'); if (tools) tools.prepend(sw);
if (role) document.body.classList.toggle('manager', role === 'manager'); else show();
window.__land = { tab, enter, leave, role: () => role };
})();
