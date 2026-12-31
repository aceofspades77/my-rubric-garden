/* Rubric Garden: reads the files that the work programs save. This file is the core; the readers are in 3 companions that add to READ:
     formats-cad.js     3D, CAD, circuits, robots, bricks, home plans, stress analysis
     formats-data.js    Stata, R, Parquet, databases, grids, maps, medical scans, model weights
     formats-media.js   sound, music, video, layered art, video and sound projects, older Office
   Here: 1. ENVS, the machines a tested model can be given, with the programs on each. A project picks one (p.env) and Claude is told what is there.
         2. The shared tools (K) and read(), which picks the reader for a file. A reader measures the file in the browser and writes a report of facts.
         3. KNOWN, closed formats that only their own program can open. The page says what the file is, lists the readable words inside, and says
            which export to add so Claude can read the rest. It never claims to have read what it could not.
   index.html calls read(F, ext, blob) for each input file. iterate.js calls describe(name, blob) for the files a model delivered.
   Shared helpers come from index.html. Bigger libraries load from cdn.jsdelivr.net the first time a file needs them. */
(function () {
'use strict';
/* ================= 1. work environments ================= */
const LX = '3D Slicer, abcMIDI, Ardour, Atril, Audacity, Blender, Bonsai, CadQuery, CalculiX (FreeCAD), Chromium, Cocos2d-x, Csound, Defold, ezdxf, Faust, FFmpeg, FluidSynth, FreeCAD, GeoPandas, GIMP, Godot, GRASS (QGIS), IfcOpenShell, Inkscape, Jupyter, Kdenlive, KiCad, Krita, LeoCAD, libGDX, LibreCAD, LibreOffice, LibrePCB, LibreSprite, Lightworks, LMMS, LPub3D, ngspice, Node.js, Olive, OpenSCAD, OpenShot, p5.js, Panda3D, ParaView, PixiJS, Playwright, Python, PyVista, QGIS, Qucs-S, React, Shotcut, SolveSpace, Strudel, SuperCollider, Sweet Home 3D, Three.js, TidalCycles, Vite, VTK';
const WIN = 'Blender, FreeCAD, KiCad, LibreCAD, OpenFOAM, QGIS, Jupyter, LTspice, Microsoft Edge, Open CASCADE (OCP), Python';
const ENVS = [
  ['linux', 'Standard Linux', LX],
  ['linux-bricscad', 'Standard Linux \u00b7 BricsCAD', LX + ', BricsCAD'],
  ['linux-resolve', 'Standard Linux \u00b7 DaVinci Resolve Studio', LX + ', DaVinci Resolve Studio'],
  ['linux-reaper', 'Standard Linux \u00b7 REAPER', LX + ', REAPER'],
  ['linux-stata', 'Standard Linux \u00b7 Stata', LX + ', Stata'],
  ['robotics', 'Linux robotics', 'Standard Linux desktop apps (Google Chrome browser), Python and Jupyter (robotics environment), Coal, cuRobo, CVXPY, Genesis, Gymnasium, Kornia, mjbatch, MuJoCo, MuJoCo Warp, Newton, NumPy, OMPL, OSQP, Pink, Pinocchio, PyRoki, PyTorch, Quadrants, RLtools, Ruckig, sb3-contrib, SeaLib v1, Stable-Baselines3, TOPPRA, trimesh, Warp, yourdfpy'],
  ['omniverse', 'Linux \u00b7 NVIDIA Omniverse USD Composer', 'Standard Linux apps (Google Chrome browser), NVIDIA Omniverse USD Composer'],
  ['openemr', 'Linux \u00b7 OpenEMR', 'OpenEMR, Apache, Chromium, FFmpeg, Jupyter, MariaDB, PHP, Python'],
  ['unreal', 'Linux \u00b7 Unreal Editor', 'Unreal Editor, Ardour, Atril, Audacity, Babylon.js, Blender, Chromium, Cocos2d-x, Defold, FFmpeg, GIMP, Godot, Inkscape, Jupyter, Krita, libGDX, LibreSprite, LMMS, Node.js, p5.js, Panda3D, Phaser, PixiJS, Planck, PlayCanvas, Playwright, Python, QGIS, React, REAPER, Shotcut, Tesseract, Three.js, Vite, VTK'],
  ['catia', 'Windows \u00b7 CATIA V5', 'CATIA V5, SIMULIA (Abaqus/CAE, Abaqus/Standard, Abaqus/Explicit, Tosca Structure, fe-safe, Isight Desktop; license required), 3D Slicer, ParaView, ' + WIN],
  ['eviews', 'Windows \u00b7 EViews', 'EViews, ' + WIN],
  ['ltspice', 'Windows \u00b7 LTspice', WIN],
  ['office', 'Windows \u00b7 Microsoft Office LTSC', 'Excel, PowerPoint, Word, ' + WIN],
  ['rhino', 'Windows \u00b7 Rhino 3D', 'Grasshopper, Rhino 3D, ' + WIN],
  ['solidworks', 'Windows \u00b7 SOLIDWORKS', 'SOLIDWORKS, ' + WIN],
  ['macos', 'macOS', 'Blender, FFmpeg, Google Chrome, Jupyter, KiCad, MuJoCo, Node.js, p5.js, PixiJS, Playwright, Python, SeaLib v2, Three.js, Unreal Editor, Vite, Xcode']
];
const envOf = p => ENVS.find(e => e[0] === (p && p.env)) || null;
function envText(p) {
  const e = envOf(p); if (!e) return '';
  return ['THE MACHINE THE TESTED MODEL WORKS ON: ' + e[1] + '. Programs on it: ' + e[2] + '.',
    'Use this to judge what can be asked for and what a specialist would do with these tools: the project files, exports, units, layers, settings and usual mistakes of the programs that fit this task.',
    'Do not write a row that needs a program missing from this list. Do not name a program in a row unless the task asks for it. A grader may not have these programs, so word each check around what can be seen in the delivered files.'].join('\n');
}
function envBox(p) {
  const e = envOf(p);
  return h('div', { class: 'envbox' }, h('label', { class: 'dlab', for: 'envSel' }, 'Which computer will the tested model use?'),
    h('p', { class: 'hint' }, AIN('The AI then writes rows that fit the programs on it.')),
    h('select', { id: 'envSel', class: 'inp', onchange: ev => { p.env = ev.target.value; touch('main', p); const b = document.querySelector('.envbox'); if (b) { b.replaceWith(envBox(p)); document.getElementById('envSel').focus(); } } },
      h('option', { value: '', selected: !e }, 'Not set'), ENVS.map(x => h('option', { value: x[0], selected: !!e && e[0] === x[0] }, x[1]))),
    e ? h('details', { class: 'envapps' }, h('summary', null, 'Programs on it'), h('p', { class: 'hint' }, e[2])) : null);
}
document.head.append(Object.assign(document.createElement('style'), { textContent: '.envbox{margin:1rem 0} .envbox select{margin-top:.35rem;width:100%} .envapps{margin-top:.4rem;font-size:.9rem} .envapps summary{cursor:pointer;color:var(--accent-deep);font-weight:700} .ftip{font-size:.86rem;color:var(--butter-ink);background:var(--butter);border-radius:10px;padding:.25rem .6rem;margin-top:.35rem} .badge.k-app{background:var(--im-bg);color:var(--im-ink)}' }));

/* ================= 2. shared tools ================= */
const CDN = 'https://cdn.jsdelivr.net/npm/', got = {}, READ = {};
const K = {
  CDN, got,
  on(exts, fn) { for (const e of exts.split(' ')) READ[e] = fn; },
  script: path => got[path] || (got[path] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = CDN + path; s.onload = res; s.onerror = () => { delete got[path]; rej(new Error('the reader for this file type could not load')); }; document.head.append(s); })),
  bytes: async (b, a = 0, n = b.size) => new Uint8Array(await b.slice(a, a + n).arrayBuffer()),
  latin: b => { const out = []; for (let i = 0; i < b.length; i += 16384) out.push(String.fromCharCode.apply(null, b.subarray(i, i + 16384))); return out.join(''); },   /* one letter for each byte. TextDecoder('latin1') is not that: it swaps 0x80 to 0x9f */
  view: b => new DataView(b.buffer, b.byteOffset, b.byteLength),
  text: (blob, cap = 12e6) => readText(blob, cap),
  num: x => !isFinite(x) ? String(x) : String(+(+x).toPrecision(6)),
  unesc: s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&'),
  attr: (tag, k) => { const m = tag.match(new RegExp('\\s' + k + '\\s*=\\s*"([^"]*)"')); return m ? K.unesc(m[1]) : ''; },
  xml: t => { const d = new DOMParser().parseFromString(t.replace(/^\ufeff/, ''), 'text/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('the XML inside is damaged'); return d; },
  all: (d, tag) => [...d.getElementsByTagName('*')].filter(e => e.localName === tag),
  kid: (e, tag) => [...e.children].find(c => c.localName === tag),
  kidText: (e, tag) => { const k = K.kid(e, tag); return k ? k.textContent.trim() : ''; },
  count: list => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m; },
  tally: (m, cap = 40) => { const a = [...m.entries()].sort((x, y) => y[1] - x[1]); return a.slice(0, cap).map(([k, v]) => k + ' x' + v).join(', ') + (a.length > cap ? ', and ' + (a.length - cap) + ' more kinds' : ''); },
  some: (a, cap = 60) => { a = [...a]; return a.slice(0, cap).join('; ') + (a.length > cap ? '; and ' + (a.length - cap) + ' more' : ''); },
  many: (n, w, ws) => fmt(n) + ' ' + (n === 1 ? w : ws || w + 's'),
  stat: (mn, mx, sum, n) => n ? 'lowest ' + K.num(mn) + ', highest ' + K.num(mx) + ', average ' + K.num(sum / n) : 'no usable values',
  time: s => { s = Math.max(0, s); return s < 60 ? K.num(+s.toFixed(3)) + ' seconds' : Math.floor(s / 60) + ' min ' + K.num(+(s % 60).toFixed(2)) + ' s'; },
  async inflate(bytes, how) { const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(how)).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); n += value.length; if (n > 400e6) { r.cancel(); throw new Error('too large once unpacked'); } } const u = new Uint8Array(n); let o = 0; for (const c of out) { u.set(c, o); o += c.length; } return u; },
  async unzstd(b) { await K.script('fzstd@0.1.1/umd/index.js'); return window.fzstd.decompress(b); },
  gz: b => b[0] === 0x1f && b[1] === 0x8b,
  /* the readable words inside a closed file, phrases first */
  words(b, cap = 140) {
    const seen = new Set(), out = [], n = Math.min(b.length, 30e6);
    const put = s => { s = s.trim().replace(/\s+/g, ' '); if (s.length < 5 || s.length > 200 || seen.has(s)) return; const L = (s.match(/[A-Za-z ]/g) || []).length; if (L / s.length < 0.7 || !/[aeiou]/i.test(s) || !/[A-Za-z]{4}/.test(s) || /(.)\1{4}/.test(s)) return; seen.add(s); out.push(s); };
    let run = ''; for (let i = 0; i <= n && out.length < 4000; i++) { const c = i < n ? b[i] : 0; if (c >= 32 && c < 127) run += String.fromCharCode(c); else { if (run.length > 4) put(run); run = ''; } }
    for (const st of [0, 1]) { run = ''; for (let i = st; i + 1 < n && out.length < 6000; i += 2) { if (b[i + 1] === 0 && b[i] >= 32 && b[i] < 127) run += String.fromCharCode(b[i]); else { if (run.length > 4) put(run); run = ''; } } if (run.length > 4) put(run); }
    return out.sort((a, c) => /\s/.test(c) - /\s/.test(a)).slice(0, cap);
  },
  /* what a reader hands back: a badge, a title line, a short fact for the card, and the lines Claude reads */
  report(F, badge, title, short, lines, kind = 'app') { F.kind = kind; F.badge = badge; F.short = short; F.report = title + '\n' + lines.filter(Boolean).join('\n'); },
  async pic(F, blob, ext, what) { const im = await imageInfo(blob); if (im.bad) { URL.revokeObjectURL(im.url); return false; } F.img = Object.assign(im, { blob, ext }); F.shows = what; return true; },
  canvas: (F, c, what) => new Promise(r => c.toBlob(async b => r(b ? await K.pic(F, b, 'png', what) : false), 'image/png')),
  table(F, T) { F.tables.push(T); F.quirks.push(...T.quirks); }
};

/* ================= 3. closed formats ================= */
const STEP = 'a STEP export', NLE = 'the timeline as EDL, FCPXML or OTIO', ZIP = 'a .zip, which the page opens by itself', PNG = 'a PNG copy';
const KNOWN = {
  sldprt: ['SOLIDWORKS part', 'SOLIDWORKS', STEP], sldasm: ['SOLIDWORKS assembly', 'SOLIDWORKS', 'a STEP export of the assembly and its parts list as Excel'], slddrw: ['SOLIDWORKS drawing', 'SOLIDWORKS', 'a PDF or DXF of the drawing'],
  catpart: ['CATIA V5 part', 'CATIA V5', STEP], catproduct: ['CATIA V5 assembly', 'CATIA V5', 'a STEP export and the bill of materials as a table'], catdrawing: ['CATIA V5 drawing', 'CATIA V5', 'a PDF or DXF of the drawing'], cgr: ['CATIA display shape', 'CATIA V5', STEP],
  '3dm': ['Rhino model', 'Rhino 3D', 'a STEP or OBJ export'], gh: ['Grasshopper graph', 'Grasshopper', 'the same graph saved as .ghx, which is plain text'], dwg: ['AutoCAD drawing', 'BricsCAD or AutoCAD', 'the same drawing saved as DXF'],
  odb: ['Abaqus result', 'Abaqus/CAE', 'the key results as text or CSV, and pictures of the plots'], cae: ['Abaqus model', 'Abaqus/CAE', 'the .inp file it writes for the job'], x_b: ['Parasolid shape', 'SOLIDWORKS', STEP], x_t: ['Parasolid shape', 'SOLIDWORKS', STEP], prt: ['CAD part', 'its own CAD program', STEP], jt: ['JT shape', 'its own CAD program', STEP], skp: ['SketchUp model', 'SketchUp', 'an OBJ or STL export'], f3d: ['Fusion model', 'Fusion', STEP],
  wf1: ['EViews workfile', 'EViews', 'the series as Excel or CSV, or the workfile saved as .wf2'], uasset: ['Unreal asset', 'Unreal Editor', 'an FBX, GLB or PNG export, or screenshots'], umap: ['Unreal level', 'Unreal Editor', 'screenshots, and a list of the actors as text'],
  drp: ['DaVinci Resolve project', 'DaVinci Resolve Studio', NLE], drt: ['DaVinci Resolve timeline', 'DaVinci Resolve Studio', NLE], prproj: ['Premiere project', 'Premiere Pro', NLE], pak: ['packed game data', 'its game engine', 'the source files'], pck: ['packed Godot game', 'Godot', 'the project folder'],
  '7z': ['7-Zip archive', '7-Zip', ZIP], rar: ['RAR archive', 'WinRAR', ZIP], tar: ['tar archive', 'tar', ZIP], tgz: ['tar archive', 'tar', ZIP], onnx: ['neural network', 'ONNX tools', 'a text summary of the network'], bag: ['robot log', 'ROS', 'the topics as CSV'], mcap: ['robot log', 'ROS or Foxglove', 'the topics as CSV'],
  sav: ['SPSS data', 'SPSS', 'a CSV or Stata export'], mdb: ['Access database', 'Microsoft Access', 'each table as CSV'], accdb: ['Access database', 'Microsoft Access', 'each table as CSV'], mat: ['MATLAB data', 'MATLAB', 'the data as CSV, or saved with the -v7.3 option'], heic: ['iPhone photo', 'a photo program', 'a JPG or PNG copy'], hdr: ['high-range picture', 'Blender or GIMP', PNG], exr: ['high-range picture', 'Blender or GIMP', PNG], dds: ['game texture', 'GIMP', PNG], tga: ['picture', 'GIMP', PNG]
};
function closed(F, x, b, extra, w) {
  const k = KNOWN[x] || [(x ? x.toUpperCase() + ' file' : 'file'), 'its own program', 'a PDF, picture or CSV export']; if (!w || !w.length) w = K.words(b, 120);
  K.report(F, (x || 'file').toUpperCase(), k[0] + ' "' + F.name + '" (' + sizeLabel(F.size) + '). Only ' + k[1] + ' can open this file type, so the shapes, values and settings inside it were NOT read.', k[0] + ', closed format, not fully readable',
    [...extra, w.length ? 'Readable words found inside. They are scraps in no order, and some belong to the program and not to the author: ' + K.some(w, 140) : 'No readable words were found inside.']);
  F.tip = 'Only ' + k[1] + ' opens this fully. Also add ' + k[2] + AIN(', and the AI can read the rest.');
}
/* closed files that hold a small preview or a section list worth having */
K.on('sldprt sldasm slddrw catpart catproduct catdrawing 3dm dwg gh odb cae cgr x_b x_t prt jt skp f3d uasset umap', async (F, x, blob) => {
  const b = await K.bytes(blob, 0, 60e6), hd = K.latin(b.subarray(0, 64)), extra = []; let w = [];
  if (x === 'dwg') { const V = { AC1015: '2000', AC1018: '2004', AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018' }, v = hd.slice(0, 6); if (/^AC10/.test(v)) extra.push('Saved in the AutoCAD ' + (V[v] || v) + ' format.'); else F.quirks.push('it is named .dwg but does not start like a DWG file'); }
  if (x === '3dm') { const m = hd.match(/3D Geometry File Format\s+(\d+)/); if (m) extra.push('Saved in the Rhino ' + (+m[1] > 9 ? Math.floor(+m[1] / 10) : m[1]) + ' format.'); }
  if (x === 'gh') try { w = K.words(await K.inflate(b, 'deflate-raw'), 220); extra.push('The graph was unpacked. Component and panel names are among the words below.'); } catch (e) { }
  if (hd.startsWith('\xd0\xcf\x11\xe0')) try { await lib('xlsx'); const C = XLSX.CFB.read(b, { type: 'array' }); extra.push('Sections inside: ' + K.some(C.FullPaths.filter(q => !/\/$/.test(q)).map(q => q.replace(/^Root Entry\//, '')), 40)); } catch (e) { }
  for (let i = 0; i + 8 < b.length; i++) if (b[i] === 0x89 && b[i + 1] === 0x50 && b[i + 2] === 0x4E && b[i + 3] === 0x47) { const e = K.latin(b.subarray(i, i + 4e6)).indexOf('IEND'); if (e > 0) await K.pic(F, new Blob([b.slice(i, i + e + 8)], { type: 'image/png' }), 'png', 'the small preview saved in the file'); break; }
  closed(F, x, b, extra, w);
});
/* nothing else could open it: say what it is */
async function other(F, x, blob) {
  const b = await K.bytes(blob, 0, 20e6), s = K.latin(b.subarray(0, 16)), k = KNOWN[x];
  if (s.startsWith('PK\x03\x04')) try { const z = await unzip(blob), n = Object.values(z.files).filter(e => !e.dir), t = []; let len = 0; for (const e of n) if (/\.(xml|json|txt|edl|md)$/i.test(e.name) && len < 12000) { const q = (await e.async('string')).slice(0, 5000); len += q.length; t.push('--- ' + e.name + ' ---\n' + q); } K.report(F, (x || 'pack').toUpperCase(), (k ? k[0] : 'Packed project') + ' "' + F.name + '".', K.many(n.length, 'file') + ' inside', ['Files inside: ' + K.some(n.map(e => e.name), 150), ...t]); if (k) F.tip = 'Also add ' + k[2] + AIN(' if the AI should know what is in it.'); return true; } catch (e) { }
  if (K.gz(b) && x !== 'tgz') try { const t = new TextDecoder().decode(await K.inflate(await K.bytes(blob), 'gzip')); if (/^\s*[<{]/.test(t)) { K.report(F, x.toUpperCase(), 'Project file "' + F.name + '", unpacked:', 'opened as text', [t.slice(0, 26000)]); if (k) F.tip = 'Also add ' + k[2] + ' for the full picture.'; return true; } } catch (e) { }
  closed(F, x, b, [], []); return true;
}
/* true when a reader took the file. false: the page goes on with its own way of opening it */
async function read(F, ext, blob) {
  if (ext === 'xml') { const t = await blob.slice(0, 3000).text(); if (!/<mujoco[\s>]/.test(t)) return false; ext = 'mjcf'; }
  const fn = READ[ext]; if (!fn) return false; const q = F.quirks.length;
  try { if (await fn(F, ext, blob) !== false) return true; } catch (e) { F.why = (e && e.message) || String(e); }
  F.quirks.length = q; F.tables = []; F.geo = null; F.report = ''; F.tip = ''; F.text = ''; F.kind = 'other'; if (F.img) { URL.revokeObjectURL(F.img.url); F.img = null; } F.quirks.push('it is named .' + ext + ' but could not be opened as one' + (blob.size > 100e6 ? ' here, which may be due to its size' : '') + (F.why ? ' (' + F.why + ')' : '')); return false;
}
/* the Iteration Lab: the same report for a delivered file, or null when there is no reader for it */
async function describe(name, blob) {
  const F = { id: 'x', name: baseOf(name), size: blob.size, kind: 'other', badge: '', tables: [], text: '', geo: null, img: null, quirks: [], extra: [] }, x = extOf(name);
  if (!(await read(F, x, blob)) && !(KNOWN[x] && await other(F, x, blob))) return null; if (F.img) URL.revokeObjectURL(F.img.url);
  return { text: (F.report || F.text || F.tables.map(t => tableDigest(t)).join('\n')) + (F.quirks.length ? '\nOdd things: ' + F.quirks.slice(0, 20).join('; ') : ''), note: F.short || F.badge, pic: F.img ? F.img.blob : null };
}
window.__formats = { K, READ, KNOWN, ENVS, read, other, closed, describe, envText, envBox, envOf };
})();
