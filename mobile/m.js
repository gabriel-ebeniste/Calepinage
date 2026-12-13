// CutOpti Débits — version smartphone.
// Même moteur de calcul que la version ordinateur (../js/engine.js, non modifié), mêmes projets (localStorage « cutopti-db »).
import { dims, pack, validate, placements, freeLeaves } from '../js/engine.js';
import { parseCSV, mapRows } from '../js/csv.js';
const VERSION = 'mobile 1';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, SV = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const PAL = [['Pétrole', '#2f6f8f'], ['Orange', '#e8590c'], ['Bleu', '#0a84ff'], ['Vert', '#2f9e44'], ['Rouge', '#e03131'], ['Violet', '#7048e8'], ['Rose', '#d6336c'], ['Turquoise', '#0c8599'], ['Ardoise', '#495057']];
let ST = { acc: '#2f6f8f', theme: 'auto', fold: {}, wake: 1, ...LS('cutopti-set', {}) }, DB = LS('cutopti-db', { folders: [], projects: [] });
const blank = () => ({ name: 'Sans titre', stock: [], pieces: [], P: { e: 1, sur: 5, kerf: 4.5, pref: 'long' }, cut: [] });
let S = blank(), curId = null, curFolder = null, dirty = false, res = null, cur = 0, view = 'plan';
const GR = { i: 'Indifférent', h: 'Horizontal', v: 'Vertical' }, f1 = n => +(+n).toFixed(1);
const color = i => `hsl(${(i * 67) % 360},45%,82%)`;
const num = v => { v = String(v ?? '').trim().replace(',', '.'); return v === '' ? '' : +v; };
const clone = o => JSON.parse(JSON.stringify(o)), fid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- Projet en cours : gardé sur le téléphone même si l'appli est fermée par le système ----
const saved = LS('cutopti-m-cur', null);
if (saved && saved.S && Array.isArray(saved.S.stock)) { S = { ...blank(), ...saved.S }; curId = saved.curId ?? null; curFolder = saved.curFolder ?? null; dirty = !!saved.dirty; }
const persist = () => { SV('cutopti-m-cur', { S, curId, curFolder, dirty }); $('#sv').classList.toggle('dirty', dirty); };
const refreshDB = () => { DB = LS('cutopti-db', DB); }, saveDB = () => SV('cutopti-db', DB);
const changed = () => { dirty = true; res = null; S.cut = []; persist(); renderData(); if (tab() === 'result') renderResult(); };

const applyTheme = () => { const r = document.documentElement; r.style.setProperty('--a', ST.acc); ST.theme === 'auto' ? r.removeAttribute('data-theme') : r.dataset.theme = ST.theme; document.querySelector('meta[name=theme-color]').content = ST.acc; SV('cutopti-set', ST); };
const tab = () => $('#app').dataset.tab;

// ---- Dessins ----
const sq = (p, size = 24) => { const t = +p.ct, r = +p.cr, b = +p.cb, l = +p.cl; let d = ''; if (t) d += 'M7 3H17'; if (r) d += 'M21 7V17'; if (b) d += 'M17 21H7'; if (l) d += 'M3 17V7'; if (t && r) d += 'M17 3A4 4 0 0 1 21 7'; if (r && b) d += 'M21 17A4 4 0 0 1 17 21'; if (b && l) d += 'M7 21A4 4 0 0 1 3 17'; if (l && t) d += 'M3 7A4 4 0 0 1 7 3'; return `<svg class="sq" width="${size}" height="${size}" viewBox="0 0 24 24" style="vertical-align:middle;flex:0 0 auto"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" stroke="#b9bec2" stroke-width="1.3"/><path d="${d}" fill="none" stroke="#d11" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
const T = (x, y, t, sz, rot, fill, bold) => `<text x="${x}" y="${y}" font-size="${sz}" text-anchor="middle" dominant-baseline="central" fill="${fill}"${bold ? ' font-weight="700"' : ''}${rot ? ` transform="rotate(-90 ${x} ${y})"` : ''}>${esc(t)}</text>`;
// Même dessin que la version ordinateur. « land » : panneau couché (téléphone à l'horizontale).
function svg(sh, o = {}) {
  const mini = !!o.mini, land = !!o.land, done = new Set(S.cut || []);
  const SW = land ? sh.W : sh.H, SH = land ? sh.H : sh.W, fs = Math.max(SW, SH) / 62;
  const vb = mini ? [-fs, -fs, SW + 2 * fs, SH + 2 * fs] : [-fs, -fs * 2.2, SW + fs * 5.5, SH + fs * 6];
  const tr = r => land ? { x: r.x, y: r.y, w: r.w, h: r.h } : { x: r.y, y: r.x, w: r.h, h: r.w };
  let s = `<svg class="sheet" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">`;
  s += `<rect width="${SW}" height="${SH}" fill="#f6f6f6" stroke="#222" stroke-width="${fs / 8}"/>`;
  if (!mini) {
    const rd = '#c0392b', y = SH + fs * 2.4, x = SW + fs * 2.4, tk = fs * .5;
    s += `<line x1="0" y1="${y}" x2="${SW}" y2="${y}" stroke="${rd}"/><line x1="0" y1="${y - tk}" x2="0" y2="${y + tk}" stroke="${rd}"/><line x1="${SW}" y1="${y - tk}" x2="${SW}" y2="${y + tk}" stroke="${rd}"/>${T(SW / 2, y + fs * 1.4, SW, fs * 1.2, 0, rd)}`;
    s += `<line x1="${x}" y1="0" x2="${x}" y2="${SH}" stroke="${rd}"/><line x1="${x - tk}" y1="0" x2="${x + tk}" y2="0" stroke="${rd}"/><line x1="${x - tk}" y1="${SH}" x2="${x + tk}" y2="${SH}" stroke="${rd}"/>${T(x + fs * 1.4, SH / 2, SH, fs * 1.2, 1, rd)}`;
    if (sh.ref) s += `<text x="${SW}" y="${-fs * .6}" font-size="${fs * 1.2}" text-anchor="end" font-weight="700" fill="#333">${esc(sh.ref)}</text>`;
    for (const q of freeLeaves(sh)) { const l = tr(q); s += `<rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" fill="none" stroke="#bbb" stroke-width="${fs / 14}"/>`; if (l.w >= fs * 4 && l.h >= fs * 2.4) s += T(l.x + l.w / 2, l.y + fs * .9, f1(l.w), fs, 0, '#8a98a3'); if (l.h >= fs * 4 && l.w >= fs * 2.4) s += T(l.x + fs * .9, l.y + l.h / 2, f1(l.h), fs, 1, '#8a98a3'); }
  }
  const tp = land ? { t: 't', b: 'b', l: 'l', r: 'r' } : { t: 'l', b: 'r', l: 't', r: 'b' };
  for (const p0 of placements(sh)) {
    const p = tr(p0), it = p0.item, dn = done.has(it.id), ink = dn ? '#8a8a8a' : '#111', ink2 = dn ? '#8a8a8a' : '#4a4a4a';
    s += `<g data-pid="${it.id}"><rect class="pc" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${dn ? '#d9dcdf' : color(it.idx)}" stroke="#222" stroke-width="${fs / 10}"/>`;
    if (!mini) {
      const ins = fs * .3, eng = { t: p0.rot ? 'r' : 't', r: p0.rot ? 'b' : 'r', b: p0.rot ? 'l' : 'b', l: p0.rot ? 't' : 'l' };
      for (const k of Object.keys(eng)) if (it.c[k]) { const sd = tp[eng[k]], [x1, y1, x2, y2] = sd === 't' ? [p.x + ins, p.y + ins, p.x + p.w - ins, p.y + ins] : sd === 'b' ? [p.x + ins, p.y + p.h - ins, p.x + p.w - ins, p.y + p.h - ins] : sd === 'l' ? [p.x + ins, p.y + ins, p.x + ins, p.y + p.h - ins] : [p.x + p.w - ins, p.y + ins, p.x + p.w - ins, p.y + p.h - ins]; s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d11" stroke-width="${fs / 8}" stroke-dasharray="${fs * .7} ${fs * .35}"/>`; }
      const band = fs * 2.1, W = String(f1(p.w)), H = String(f1(p.h)), nameFit = (w, h, z) => { const len = it.name.length * z * .62, m = fs * .8; return w >= h ? len <= w - z * .4 - m && h >= z * 1.2 + m : len <= h - z * .4 - m && w >= z * 1.2 + m; };
      const dimsOK = p.w >= W.length * fs * .6 + fs * .6 && p.h >= H.length * fs * .6 + fs * .6 && p.w >= band * 1.2 && p.h >= band * 1.2, iw = p.w - band, ih = p.h - band;
      const z1 = dimsOK && [1, .8, .65].map(k => fs * k).find(z => nameFit(iw, ih, z));
      if (z1) s += T(p.x + p.w / 2, p.y + fs * 1.25, W, fs, 0, ink) + T(p.x + fs * 1.25, p.y + p.h / 2, H, fs, 1, ink) + T(p.x + band + iw / 2, p.y + band + ih / 2, it.name, z1, iw < ih, ink2, 1);
      else { const z2 = [1, .8, .65, .5].map(k => fs * k).find(z => nameFit(p.w, p.h, z)); if (z2) s += T(p.x + p.w / 2, p.y + p.h / 2, it.name, z2, p.w < p.h, ink2, 1); }
      if (dn) { const r = Math.min(fs * 1.1, p.w / 4, p.h / 4), cx = p.x + p.w - r * 1.5, cy = p.y + p.h - r * 1.5; s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2c7a4b"/><path d="M${cx - r * .45} ${cy}l${r * .3} ${r * .32}l${r * .6} ${-r * .62}" fill="none" stroke="#fff" stroke-width="${r * .28}" stroke-linecap="round" stroke-linejoin="round"/>`; }
    }
    s += '</g>';
  }
  return s + '</svg>';
}

// ---- Onglet Données ----
const okd = x => x.l > 0 && x.w > 0;
const filTag = g => g === 'h' ? '<span class="tag">Fil ↔</span>' : g === 'v' ? '<span class="tag">Fil ↕</span>' : '';
const sec = (key, title, extra, body) => `<section class="sec${ST.fold[key] ? ' closed' : ''}"><button class="bh" data-fold="${key}"><span>${title}</span><small>${extra}</small><i>›</i></button><div class="bb">${body}</div></section>`;
function renderData() {
  const pnEl = $('#pn'); if (document.activeElement !== pnEl) pnEl.value = S.name === 'Sans titre' ? '' : S.name;
  const nS = S.stock.reduce((a, s) => a + (+s.q || 0), 0), nP = S.pieces.reduce((a, p) => a + (+p.q || 0), 0);
  const stock = S.stock.map((s, i) => `<button class="it" data-edit="stock" data-i="${i}"><span class="nm">${s.r ? esc(s.r) : `<span class="mut">Panneau ${i + 1}</span>`}</span><span class="dim">${okd(s) ? `${f1(s.l)} × ${f1(s.w)}` : '<span class="err">cotes à saisir</span>'}</span><span class="q">×${s.q || 0}</span>${filTag(s.g)}</button>`).join('') || '<p class="mut empty">Aucun panneau.</p>';
  const pieces = S.pieces.map((p, i) => `<button class="it" data-edit="pieces" data-i="${i}"><i class="dot" style="background:${color(i)}"></i><span class="nm">${p.d ? esc(p.d) : '<span class="mut">Sans nom</span>'}</span><span class="dim">${okd(p) ? `${f1(p.l)} × ${f1(p.w)}` : '<span class="err">cotes à saisir</span>'}</span><span class="q">×${p.q || 0}</span>${filTag(p.g)}${sq(p, 22)}</button>`).join('') || '<p class="mut empty">Aucune pièce. Ou importez un CSV depuis le menu ☰.</p>';
  const P = S.P, pn = (k, l) => `<label>${l}<input type="text" inputmode="decimal" data-t="P" data-k="${k}" value="${P[k]}"></label>`;
  $('#data').innerHTML = sec('stock', 'Panneaux (stock)', nS ? nS + ' pann.' : '', `${stock}<button class="add" data-act="addstock">+ Panneau</button>`)
    + sec('pieces', 'Pièces', nP ? nP + ' pièce' + (nP > 1 ? 's' : '') : 'cotes finies', `${pieces}<button class="add" data-act="addpiece">+ Pièce</button>`)
    + sec('opts', '⚙ Options de coupe', '', `<div class="set">${pn('e', 'Épaisseur de chant (mm)')}${pn('sur', 'Marge de débit (mm)')}${pn('kerf', 'Trait de scie (mm)')}<label>Optimiser les chutes<select data-t="P" data-k="pref">${[['long', 'Longueur'], ['wide', 'Largeur'], ['area', 'Surface'], ['min', 'Le moins de chute']].map(([k, l]) => `<option value="${k}"${P.pref === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><p class="mut note">Le calcul minimise d'abord les panneaux, puis le nombre de coupes, puis maximise la chute selon l'option choisie.</p>`)
    + `<div class="calc"><button class="pri" data-act="calc">Calculer</button></div>`;
}

// ---- Feuille du bas (menu, éditeurs, explorateur) ----
let sheetHist = false, sheetGen = 0, ED = null, fm = null, clip = null, hlPid = null;
function openSheet(html, cls = '') {
  const s = $('#sheet'); sheetGen++;
  if (!s.hidden) { const pn = s.querySelector('.pn'); pn.className = 'pn ' + cls; pn.innerHTML = html; pn.scrollTop = 0; return; }
  s.innerHTML = `<div class="bd" data-close="1"></div><div class="pn ${cls}">${html}</div>`; s.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('on')));
  if (!sheetHist) { history.pushState({ sheet: 1 }, ''); sheetHist = true; }
}
const setSheet = html => { const pn = $('#sheet .pn'); if (pn) pn.innerHTML = html; };
function closeSheet(fromPop) {
  const s = $('#sheet'); if (s.hidden) return;
  s.classList.remove('on'); s.hidden = true; s.innerHTML = ''; ED = null; fm = null;
  if (hlPid) { document.querySelectorAll('g.hl').forEach(g => g.classList.remove('hl')); hlPid = null; }
  if (sheetHist && !fromPop) { sheetHist = false; history.back(); } else sheetHist = false;
}
addEventListener('popstate', () => { if (!$('#sheet').hidden) closeSheet(true); else if ($('#app').classList.contains('fs')) toggleFs(false); else sheetHist = false; });
const head = t => `<div class="shh"><b>${t}</b><button class="ic" data-close="1" aria-label="Fermer">✕</button></div>`;
const menuHtml = () => head('CutOpti Débits') + `<div class="mn">
<button data-act="new">Nouveau</button><button data-act="open">Ouvrir…</button><button data-act="save">Enregistrer</button><button data-act="saveas">Enregistrer sous…</button><hr>
<button data-act="csv">Importer des pièces (CSV)</button><button data-act="share">Partager les pièces (CSV pour le PC)</button><hr>
<button data-act="expcsv">Exporter la fiche de débit (CSV)</button><button data-act="print">Exporter en PDF / Imprimer</button><hr>
<button data-act="settings">⚙ Réglages</button></div>`;

// ---- Éditeur d'une pièce ou d'un panneau ----
const newItem = (t, prev) => t === 'stock' ? { l: '', w: '', q: 1, g: prev?.g || 'i', r: prev?.r || '' } : { d: '', l: '', w: '', q: 1, g: prev?.g || 'i', ct: 0, cb: 0, cl: 0, cr: 0 };
function chSvg(v) {
  const x0 = 34, y0 = 16, w = 172, h = 98, X1 = x0 + w, Y1 = y0 + h, cx = x0 + w / 2, cy = y0 + h / 2;
  const zones = { ct: `${x0},${y0} ${X1},${y0} ${cx},${cy}`, cr: `${X1},${y0} ${X1},${Y1} ${cx},${cy}`, cb: `${X1},${Y1} ${x0},${Y1} ${cx},${cy}`, cl: `${x0},${Y1} ${x0},${y0} ${cx},${cy}` };
  const ln = { ct: [x0 + 8, y0, X1 - 8, y0], cr: [X1, y0 + 8, X1, Y1 - 8], cb: [x0 + 8, Y1, X1 - 8, Y1], cl: [x0, y0 + 8, x0, Y1 - 8] };
  const lb = { ct: [cx, y0 + 16, 'Haut'], cb: [cx, Y1 - 14, 'Bas'], cl: [x0 + 30, cy, 'Gauche'], cr: [X1 - 26, cy, 'Droit'] };
  return `<svg class="chs" viewBox="0 0 240 130"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="#b9bec2" stroke-width="2"/>`
    + Object.keys(zones).map(k => `<polygon points="${zones[k]}" data-side="${k}" fill="${+v[k] ? 'rgba(221,17,17,.10)' : 'rgba(0,0,0,0)'}" stroke="#e4e0db" stroke-width="1"/>`).join('')
    + Object.keys(ln).filter(k => +v[k]).map(k => `<line x1="${ln[k][0]}" y1="${ln[k][1]}" x2="${ln[k][2]}" y2="${ln[k][3]}" stroke="#d11" stroke-width="7" stroke-linecap="round" pointer-events="none"/>`).join('')
    + Object.keys(lb).map(k => `<text x="${lb[k][0]}" y="${lb[k][1]}" text-anchor="middle" dominant-baseline="central"${+v[k] ? ' style="fill:#d11"' : ''}>${lb[k][2]}</text>`).join('') + '</svg>';
}
function recentFormats() {
  const seen = new Map(), add = s => { if (okd(s)) { const a = Math.max(+s.l, +s.w), b = Math.min(+s.l, +s.w), k = a + '×' + b; if (!seen.has(k)) seen.set(k, [a, b]); } };
  S.stock.forEach(add); [...DB.projects].sort((a, b) => b.t - a.t).forEach(p => (p.d?.stock || []).forEach(add));
  return [...seen.values()].slice(0, 6);
}
function editorHtml() {
  const v = ED.v, isP = ED.t === 'pieces', nw = ED.i < 0;
  const segG = `<div class="seg">${Object.entries(GR).map(([k, l]) => `<button class="${v.g === k ? 'on' : ''}" data-g="${k}">${l}</button>`).join('')}</div>`;
  const qty = `<div class="lbl">Quantité</div><div class="stp"><button data-qs="-1" aria-label="Moins">−</button><input id="e-q" type="text" inputmode="numeric" value="${v.q}"><button data-qs="1" aria-label="Plus">+</button></div>`;
  const lw = `<div class="g2"><label class="f">Longueur (mm)<input id="e-l" type="text" inputmode="decimal" enterkeyhint="next" value="${v.l}"></label><label class="f">Largeur (mm)<input id="e-w" type="text" inputmode="decimal" enterkeyhint="next" value="${v.w}"></label></div>`;
  let h = head(isP ? (nw ? 'Nouvelle pièce' : 'Pièce') : (nw ? 'Nouveau panneau' : 'Panneau'));
  if (isP) h += `<label class="f">Désignation<input id="e-d" type="text" enterkeyhint="next" autocomplete="off" autocapitalize="sentences" value="${esc(v.d)}"></label>${lw}${qty}<div class="lbl">Sens du fil</div>${segG}<div class="lbl">Chants <small>— touchez les côtés à plaquer (longueur à l'horizontale)</small></div>${chSvg(v)}<div class="chq"><button data-side="none">Aucun</button><button data-side="all">Tous</button></div><div class="info" id="e-info"></div>`;
  else { const rf = recentFormats(); h += (rf.length ? `<div class="lbl">Formats récents</div><div class="chips2">${rf.map(([a, b]) => `<button data-fmt="${a}x${b}">${a} × ${b}</button>`).join('')}</div>` : '') + lw + qty + `<div class="lbl">Sens du fil</div>${segG}<label class="f">Référence<input id="e-r" type="text" autocomplete="off" placeholder="ex. Chêne 19 mm" value="${esc(v.r)}"></label>`; }
  h += `<p class="err" id="e-err"></p><div class="acts">${nw ? '' : '<button class="del" data-ed="del">Supprimer</button>'}<span class="sp"></span>${nw && isP ? '<button data-ed="more">+ Suivante</button>' : ''}<button class="pri" data-ed="ok">Valider</button></div>`;
  return h;
}
function readEditor() {
  if (!ED) return; const v = ED.v, g = id => $('#' + id);
  if (g('e-d')) v.d = g('e-d').value.trim(); if (g('e-r')) v.r = g('e-r').value.trim();
  if (g('e-l')) v.l = num(g('e-l').value); if (g('e-w')) v.w = num(g('e-w').value); if (g('e-q')) v.q = num(g('e-q').value);
}
function edInfo() {
  const el = $('#e-info'); if (!el || !ED) return; readEditor(); const v = ED.v;
  if (!(v.l > 0 && v.w > 0)) { el.innerHTML = '<span class="mut">Débit calculé dès que les cotes sont saisies.</span>'; return; }
  const d = dims(v, S.P); el.innerHTML = `Débit : <b>${f1(d.L)} × ${f1(d.W)} mm</b> <span class="mut">(chants déduits)</span>`;
}
const showEditor = () => { openSheet(editorHtml()); edInfo(); };
const editOpen = (t, i) => { ED = { t, i, v: i < 0 ? newItem(t) : clone(S[t][i]) }; showEditor(); if (i < 0) setTimeout(() => $(t === 'pieces' ? '#e-d' : '#e-l')?.focus(), 260); };
const edErr = m => { const e = $('#e-err'); if (e) e.textContent = m; };
const tooBig = bad => { const mx = S.stock.filter(okd); return `Saisie refusée : la pièce « ${bad.d || 'sans nom'} » (${bad.l} × ${bad.w} mm, marge de débit comprise) est plus grande que les panneaux du stock (le plus grand : ${Math.max(...mx.map(s => Math.max(s.l, s.w)))} × ${Math.max(...mx.map(s => Math.min(s.l, s.w)))} mm).`; };
function edOk(more) {
  readEditor(); const v = ED.v, isP = ED.t === 'pieces';
  if (!(v.l > 0) || !(v.w > 0)) return edErr('Saisissez la longueur et la largeur.');
  if (!Number.isInteger(v.q) || v.q < (isP ? 1 : 0)) return edErr('Quantité invalide.');
  const arr = S[ED.t], old = ED.i >= 0 ? arr[ED.i] : null;
  if (ED.i >= 0) arr[ED.i] = v; else arr.push(v);
  const bad = S.pieces.find(p => okd(p) && !fits(p));
  if (bad) { if (ED.i >= 0) arr[ED.i] = old; else arr.pop(); return edErr(tooBig(bad)); }
  changed();
  if (more) { ED = { t: ED.t, i: -1, v: newItem(ED.t, v) }; setSheet(editorHtml()); edInfo(); toast('Pièce ajoutée'); $('#e-d')?.focus(); }
  else closeSheet();
}
const fits = p => { const d = dims(p, S.P), a = Math.max(d.pl, d.pw), b = Math.min(d.pl, d.pw), st = S.stock.filter(okd); return !st.length || st.some(s => Math.max(s.l, s.w) >= a && Math.min(s.l, s.w) >= b); };

// ---- Onglet Calepinage ----
let Z = { s: 1, x: 0, y: 0 };
function renderResult() {
  const el = $('#result'); $('#app').dataset.view = view;
  if (!S.stock.filter(okd).length || !S.pieces.filter(okd).length) { el.innerHTML = '<p class="mut">Ajoutez au moins un panneau et une pièce pour lancer le calepinage.</p>'; res = null; return; }
  if (!res) { res = pack(S.P, S.stock, S.pieces); cur = 0; }
  const n = res.sheets.length, st = res.stats; cur = Math.min(cur, Math.max(0, n - 1)); const sh = res.sheets[cur];
  const errs = res.sheets.flatMap((s, i) => validate(s, S.P).map(e => `Panneau ${i + 1} : ${e}`));
  const done = new Set(S.cut || []), ids = res.sheets.flatMap(s => placements(s).map(p => p.item.id)), nd = ids.filter(id => done.has(id)).length;
  const segV = `<div class="rtop"><div class="seg"><button class="${view === 'plan' ? 'on' : ''}" data-view="plan">Plan de coupe</button><button class="${view === 'fiche' ? 'on' : ''}" data-view="fiche">Fiche de débit</button></div></div>`;
  const pbFin = s => { const p = placements(s); return p.length && p.every(x => done.has(x.item.id)); };
  if (view === 'plan') {
    el.innerHTML = segV + (n > 1 ? `<div class="thumbs">${res.sheets.map((s, i) => `<button class="th${i === cur ? ' on' : ''}${s.virtual ? ' v' : ''}${pbFin(s) ? ' fin' : ''}" data-cur="${i}">${svg(s, { mini: true })}${pbFin(s) ? '✓ ' : ''}${i + 1}${s.virtual ? ' · suppl.' : ''}</button>`).join('')}</div>` : '')
      + (n ? `<div class="pbar2"><button data-act="prev"${cur ? '' : ' disabled'} aria-label="Panneau précédent">◀</button><div class="pt"><b>Panneau ${cur + 1} / ${n}</b><small>${sh.ref ? esc(sh.ref) + ' — ' : ''}${sh.W} × ${sh.H} mm${sh.virtual ? ' — <b class="err">supplémentaire (hors stock)</b>' : ''}</small></div><button data-act="next"${cur < n - 1 ? '' : ' disabled'} aria-label="Panneau suivant">▶</button></div>
      <div id="stage"><div id="zw"></div><div class="zb"><button data-z="fs" aria-label="Plein écran">⛶</button><button data-z="in" aria-label="Zoomer">+</button><button data-z="out" aria-label="Dézoomer">−</button></div></div>` : '')
      + `<div class="chips"><span>Panneaux <b>${st.needed}</b></span>${st.extra ? `<span>Suppl. <b class="err">${st.extra}</b></span>` : ''}<span>Pièces <b>${st.placed}/${st.total}</b></span><span>Coupes <b>${st.cuts}</b></span><span>Débitées <b class="${nd && nd === ids.length ? 'ok' : ''}">${nd}/${ids.length}</b></span></div>`
      + (res.unplaced.length || errs.length ? `<button class="warn" data-view="fiche">⚠ ${res.unplaced.length ? res.unplaced.length + ' pièce(s) non placée(s)' : 'Anomalie de découpe'} — voir le détail</button>` : '')
      + `<p class="hint mut">Pincez pour zoomer · touchez une pièce pour la cocher</p>`;
    requestAnimationFrame(() => drawPlan());
  } else {
    el.innerHTML = segV + `<div class="stats"><div>Panneaux nécessaires : <b>${st.needed}</b></div>${st.extra ? `<div>Panneaux supplémentaires : <b class="err">${st.extra}</b></div>` : ''}<div>Pièces placées : <b>${st.placed} / ${st.total}</b></div>${st.unplaced ? `<div>Pièces non placées : <b class="err">${st.unplaced}</b></div>` : ''}<div>Nombre de coupes : <b>${st.cuts}</b></div><div>Pièces débitées : <b>${nd} / ${ids.length}</b></div></div>
    ${res.unplaced.length ? `<div class="card err"><b>Pièces non placées</b>${res.unplaced.map(u => `<div>${esc(u.item.name)} — ${esc(u.reason)}</div>`).join('')}</div>` : ''}${errs.length ? `<div class="card err">Anomalie de découpe : ${errs.map(esc).join('<br>')}</div>` : ''}
    <h2>Fiche de débit</h2>${ficheM()}${nd ? '<div class="acts"><button data-act="uncut">Tout décocher (pièces débitées)</button></div>' : ''}<div style="height:12px"></div>`;
  }
}
// Fiche compacte pour l'écran du téléphone (la fiche complète reste dans le PDF / CSV).
const ficheM = () => `<table class="fiche"><thead><tr><th>Désignation</th><th>Débit</th><th>Qté</th><th>Chants</th></tr></thead><tbody>${S.pieces.filter(okd).map(p => { const d = dims(p, S.P); return `<tr><td>${esc(p.d)}<small>fini ${f1(p.l)} × ${f1(p.w)}${p.g !== 'i' ? ' · fil ' + (p.g === 'h' ? '↔' : '↕') : ''}</small></td><td><b>${f1(d.L)} × ${f1(d.W)}</b></td><td>${p.q}</td><td>${sq(p)}</td></tr>`; }).join('')}</tbody></table>`;
const fiche = () => `<table class="fiche"><thead><tr><th>Désignation</th><th>Long. débit</th><th>Larg. débit</th><th>Qté</th><th>Long. finie</th><th>Larg. finie</th><th>Chants</th></tr></thead><tbody>${S.pieces.filter(okd).map(p => { const d = dims(p, S.P); return `<tr><td>${esc(p.d)}</td><td>${f1(d.L)}</td><td>${f1(d.W)}</td><td>${p.q}</td><td>${f1(p.l)}</td><td>${f1(p.w)}</td><td>${sq(p)}</td></tr>`; }).join('')}</tbody></table>`;
function drawPlan(keep) {
  const st = $('#stage'), zw = $('#zw'); if (!st || !zw || !res) return;
  const sh = res.sheets[cur], land = st.clientWidth > st.clientHeight * 1.05;
  zw.innerHTML = svg(sh, { land }); if (hlPid) zw.querySelector(`[data-pid="${hlPid}"]`)?.classList.add('hl');
  if (!keep) Z = { s: 1, x: 0, y: 0 }; applyZ();
}
function applyZ() {
  const st = $('#stage'), zw = $('#zw'); if (!st || !zw) return; const w = st.clientWidth, h = st.clientHeight;
  Z.s = Math.min(10, Math.max(1, Z.s)); Z.x = Math.min(0, Math.max(w - w * Z.s, Z.x)); Z.y = Math.min(0, Math.max(h - h * Z.s, Z.y));
  zw.style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.s})`;
}
function zoomAt(f, cx, cy) { const ns = Math.min(10, Math.max(1, Z.s * f)); f = ns / Z.s; Z.x = cx - (cx - Z.x) * f; Z.y = cy - (cy - Z.y) * f; Z.s = ns; applyZ(); }
const go = d => { if (!res) return; const n = cur + d; if (n < 0 || n >= res.sheets.length) return; cur = n; renderResult(); };
function toggleFs(on) {
  const a = $('#app'), was = a.classList.contains('fs'); on = on ?? !was; if (on === was) return;
  a.classList.toggle('fs', on);
  if (on) history.pushState({ fs: 1 }, ''); else if (history.state?.fs) history.back();
  requestAnimationFrame(() => drawPlan());
}
// Gestes sur le plan : pincer = zoom, glisser = déplacer (ou changer de panneau), double-touche = zoom, touche = pièce.
const PT = new Map(); let G = null, lastTap = null, tapTimer = null;
const rel = (x, y) => { const r = $('#stage').getBoundingClientRect(); return [x - r.left, y - r.top]; };
document.addEventListener('pointerdown', e => {
  const st = e.target.closest('#stage'); if (!st || e.target.closest('.zb')) return;
  try { st.setPointerCapture(e.pointerId); } catch { } PT.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (PT.size === 1) G = { x0: e.clientX, y0: e.clientY, t0: Date.now(), sx: Z.x, sy: Z.y, moved: false, pinch: null, multi: false };
  else if (PT.size === 2 && G) { const [a, b] = [...PT.values()]; G.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: [(a.x + b.x) / 2, (a.y + b.y) / 2] }; G.moved = true; G.multi = true; }
});
document.addEventListener('pointermove', e => {
  if (!PT.has(e.pointerId) || !G) return; PT.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (PT.size >= 2 && G.pinch) {
    const [a, b] = [...PT.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    Z.x += m[0] - G.pinch.m[0]; Z.y += m[1] - G.pinch.m[1]; const [cx, cy] = rel(m[0], m[1]); zoomAt(d / (G.pinch.d || d), cx, cy); G.pinch = { d, m };
  } else if (PT.size === 1) {
    const dx = e.clientX - G.x0, dy = e.clientY - G.y0; if (Math.abs(dx) > 8 || Math.abs(dy) > 8) G.moved = true;
    if (Z.s > 1.01 && !G.multi) { Z.x = G.sx + dx; Z.y = G.sy + dy; applyZ(); }
  }
});
const ptEnd = e => {
  if (!PT.has(e.pointerId)) return; PT.delete(e.pointerId); if (!G) return;
  if (PT.size === 1) { const [p] = [...PT.values()]; G.x0 = p.x; G.y0 = p.y; G.sx = Z.x; G.sy = Z.y; G.pinch = null; return; }
  if (PT.size) return;
  const dx = e.clientX - G.x0, dy = e.clientY - G.y0, g = G; G = null;
  if (e.type === 'pointercancel') return;
  if (!g.moved && Date.now() - g.t0 < 450) {
    const now = Date.now(), x = e.clientX, y = e.clientY;
    if (lastTap && now - lastTap.t < 300 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30) { clearTimeout(tapTimer); lastTap = null; const [cx, cy] = rel(x, y); if (Z.s > 1.01) { Z = { s: 1, x: 0, y: 0 }; applyZ(); } else zoomAt(2.5, cx, cy); return; }
    lastTap = { t: now, x, y }; tapTimer = setTimeout(() => { lastTap = null; pieceTap(x, y); }, 280);
  } else if (!g.multi && Z.s <= 1.01 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
};
document.addEventListener('pointerup', ptEnd); document.addEventListener('pointercancel', ptEnd);
document.addEventListener('wheel', e => { if (!e.target.closest('#stage')) return; e.preventDefault(); const [cx, cy] = rel(e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, cx, cy); }, { passive: false });
function pieceTap(x, y) {
  const g = document.elementFromPoint(x, y)?.closest('[data-pid]'); if (!g) return; const pid = g.dataset.pid;
  const pl = placements(res.sheets[cur]).find(p => p.item.id === pid); if (!pl) return;
  hlPid = pid; document.querySelectorAll('g.hl').forEach(n => n.classList.remove('hl')); g.classList.add('hl');
  openSheet(pieceHtml(pl));
}
function pieceHtml(pl) {
  const it = pl.item, p = S.pieces[it.idx] || {}, dn = (S.cut || []).includes(it.id), [, k] = it.id.split('-');
  return head(esc(it.name)) + `<div class="pi"><div class="w2"><div class="lbl">Débit</div><span class="big"><b>${f1(it.L)} × ${f1(it.W)}</b></span> mm</div><div><div class="lbl">Cote finie</div>${f1(p.l)} × ${f1(p.w)} mm</div><div><div class="lbl">Chants</div>${sq(p, 34)}</div><div><div class="lbl">Sens du fil</div>${GR[p.g] || GR.i}</div><div><div class="lbl">Exemplaire</div>${+k + 1} / ${p.q} · panneau ${cur + 1}</div></div>
  <button class="${dn ? '' : 'pri '}big-btn" data-act="togcut" data-pid="${it.id}">${dn ? 'Annuler « débitée »' : '✓ Marquer comme débitée'}</button>`;
}

// ---- Explorateur de projets (dossiers, comme sur le PC) ----
const item = (k, id) => (k === 'f' ? DB.folders : DB.projects).find(x => x.id === id), childF = c => DB.folders.filter(f => f.p === c);
const isDesc = (id, t) => { while (t) { if (t === id) return true; t = item('f', t)?.p ?? null; } return false; };
const moveItem = (k, id, dest) => { if (k === 'f') item('f', id).p = dest; else item('p', id).f = dest; };
const uniq = (base, parent) => { let n = base, i = 2; while (DB.folders.some(f => f.p === parent && f.n === n)) n = `${base} (${i++})`; return n; };
function cp(k, id, dest, top) {
  const x = item(k, id); if (k === 'p') { DB.projects.push({ id: fid(), n: top ? x.n + ' (copie)' : x.n, f: dest, d: clone(x.d), t: Date.now() }); return; }
  const kids = childF(id), ps = DB.projects.filter(p => p.f === id), nid = fid(); DB.folders.push({ id: nid, n: top ? x.n + ' (copie)' : x.n, p: dest }); kids.forEach(f => cp('f', f.id, nid)); ps.forEach(p => cp('p', p.id, nid));
}
function fmHtml() {
  if (fm.cwd && !item('f', fm.cwd)) fm.cwd = null;
  const path = []; let c = fm.cwd; while (c) { const f = item('f', c); if (!f) break; path.unshift(f); c = f.p; }
  if (fm.more) {
    const x = item(fm.more.k, fm.more.id); if (!x) { fm.more = null; return fmHtml(); }
    return head(`${fm.more.k === 'f' ? '📁' : '📄'} ${esc(x.n)}`) + `<div class="mn">${fm.more.k === 'p' && fm.mode === 'open' ? '<button data-fm="openit">Ouvrir</button>' : ''}<button data-fm="ren">Renommer</button><button data-fm="cut">Déplacer…</button><button data-fm="copy">Copier…</button><button data-fm="del" class="del">Supprimer</button><hr><button data-fm="back">‹ Retour</button></div>`;
  }
  const fol = childF(fm.cwd).sort((a, b) => a.n.localeCompare(b.n, 'fr')), prj = DB.projects.filter(p => p.f === fm.cwd).sort((a, b) => b.t - a.t);
  const cutd = id => clip && clip.cut && clip.items.some(i => i.id === id);
  const row = (k, x) => `<div class="fr${k === 'p' && x.id === curId ? ' cur' : ''}${cutd(x.id) ? ' cutd' : ''}"><button class="fo" data-fm="tap" data-k="${k}" data-id="${x.id}">${k === 'f' ? '📁' : '📄'}<span>${esc(x.n)}</span>${k === 'p' ? `<small>${new Date(x.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</small>` : ''}</button><button class="more" data-fm="more" data-k="${k}" data-id="${x.id}" aria-label="Actions">⋯</button></div>`;
  return head(fm.mode === 'open' ? 'Ouvrir' : 'Enregistrer sous')
    + `<div class="addr"><button class="up" data-fm="up"${fm.cwd ? '' : ' disabled'} aria-label="Dossier parent">⬆</button><button data-fm="cd" data-id="">Mes projets</button>${path.map(f => `<span>›</span><button data-fm="cd" data-id="${f.id}">${esc(f.n)}</button>`).join('')}</div>`
    + `<div class="fl">${fol.map(f => row('f', f)).join('')}${prj.map(p => row('p', p)).join('')}${!fol.length && !prj.length ? '<p class="mut" style="padding:12px;margin:0">Ce dossier est vide.</p>' : ''}</div>`
    + (clip ? `<div class="clip"><span>${clip.cut ? 'Déplacer' : 'Copier'} « ${esc(item(clip.items[0].k, clip.items[0].id)?.n || '')} » : ouvrez le dossier voulu puis</span><button class="pri" data-fm="paste">Coller ici</button><button data-fm="unclip">Annuler</button></div>` : '')
    + `<div class="acts"><button data-fm="mk">+ Nouveau dossier</button></div>`
    + (fm.mode === 'save' ? `<div class="fmf"><label class="f">Nom du fichier<input id="fmn" type="text" autocomplete="off" value="${esc(fm.name)}"></label><button class="pri big-btn" data-fm="ok">Enregistrer ici</button></div>` : '');
}
const fmShow = () => openSheet(fmHtml(), 'full');
function fmAct(a, el) {
  const id = el?.dataset?.id ?? null, k = el?.dataset?.k;
  if ($('#fmn')) fm.name = $('#fmn').value;
  if (a === 'cd') fm.cwd = id || null;
  else if (a === 'up') fm.cwd = item('f', fm.cwd)?.p ?? null;
  else if (a === 'tap') {
    if (k === 'f') fm.cwd = id;
    else if (fm.mode === 'open') return openProject(id);
    else fm.name = item('p', id).n;
  }
  else if (a === 'more') fm.more = { k, id };
  else if (a === 'back') fm.more = null;
  else if (a === 'openit') return openProject(fm.more.id);
  else if (a === 'mk') { const n = prompt('Nom du nouveau dossier :', uniq('Nouveau dossier', fm.cwd)); if (n && n.trim()) { refreshDB(); DB.folders.push({ id: fid(), n: n.trim(), p: fm.cwd }); saveDB(); } }
  else if (a === 'ren') { const x = item(fm.more.k, fm.more.id), n = prompt('Nouveau nom :', x.n); if (n && n.trim()) { x.n = n.trim(); saveDB(); } fm.more = null; }
  else if (a === 'cut' || a === 'copy') { clip = { items: [fm.more], cut: a === 'cut' }; fm.more = null; }
  else if (a === 'unclip') clip = null;
  else if (a === 'paste' && clip) { let bad = 0; for (const { k: ck, id: cid } of clip.items) { if (!item(ck, cid)) continue; if (ck === 'f' && (cid === fm.cwd || isDesc(cid, fm.cwd))) { bad++; continue; } if (clip.cut) moveItem(ck, cid, fm.cwd); else cp(ck, cid, fm.cwd, true); } if (bad) alert('Impossible de placer un dossier dans lui-même.'); clip = null; saveDB(); }
  else if (a === 'del') { const s = fm.more; if (!confirm(s.k === 'f' ? 'Supprimer ce dossier et tout son contenu ?' : 'Supprimer ce projet ?')) return; if (s.k === 'p') DB.projects = DB.projects.filter(x => x.id !== s.id); else { const ids = DB.folders.filter(f => isDesc(s.id, f.id)).map(f => f.id); DB.folders = DB.folders.filter(f => !ids.includes(f.id)); DB.projects = DB.projects.filter(p => !ids.includes(p.f)); } if (!DB.projects.some(p => p.id === curId)) curId = null; fm.more = null; saveDB(); persist(); }
  else if (a === 'ok') {
    const n = (fm.name || '').trim(); if (!n) return toast('Donnez un nom au projet');
    refreshDB(); const ex = DB.projects.find(x => x.f === fm.cwd && x.n === n); S.name = n;
    if (ex) { if (!confirm(`« ${n} » existe déjà dans ce dossier. Le remplacer ?`)) return; ex.d = clone(S); ex.t = Date.now(); curId = ex.id; }
    else { curId = fid(); DB.projects.push({ id: curId, n, f: fm.cwd, d: clone(S), t: Date.now() }); }
    curFolder = fm.cwd; saveDB(); dirty = false; persist(); closeSheet(); renderData(); return toast('Projet enregistré');
  }
  setSheet(fmHtml());
}
const load = o => { if (!o || !Array.isArray(o.stock) || !Array.isArray(o.pieces) || !o.P) throw new Error('Fichier de projet invalide'); S = { name: o.name || 'Projet', stock: o.stock, pieces: o.pieces, P: o.P, cut: Array.isArray(o.cut) ? o.cut : [] }; res = null; };
function openProject(id) {
  if (dirty && !confirm('Ouvrir ce projet ? Les modifications non enregistrées du projet en cours seront perdues.')) return;
  const p = item('p', id); try { load(clone(p.d)); } catch (e) { return alert(e.message); }
  curId = p.id; curFolder = p.f; dirty = false; persist(); closeSheet(); renderData(); setTab('data'); toast('« ' + p.n + ' » ouvert');
}

// ---- Réglages ----
function renderSettings() {
  $('#settings').innerHTML = `<div class="sh2"><button data-act="back">‹ Retour</button><b>Réglages</b></div>
  <h2>Apparence</h2><div class="card"><div class="lbl">Couleur de l'application</div><div class="sw">${PAL.map(([nm, x]) => `<button class="${ST.acc === x ? 'on' : ''}" style="background:${x}" title="${nm}" aria-label="${nm}" data-acc="${x}"></button>`).join('')}</div><div class="lbl">Fond</div><div class="seg">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, nm]) => `<button class="${ST.theme === k ? 'on' : ''}" data-theme="${k}">${nm}</button>`).join('')}</div></div>
  <h2>Atelier</h2><div class="card"><label class="tg"><span>Garder l'écran allumé sur le calepinage</span><input type="checkbox" data-st="wake"${ST.wake ? ' checked' : ''}></label></div>
  <h2>Application</h2><div class="card"><div class="r"><button data-act="maj">Forcer la mise à jour</button><span class="mut">Version ${VERSION}</span></div><div class="r"><a href="../">Ouvrir la version ordinateur</a></div><small class="mut">Les projets enregistrés sont gardés sur ce téléphone. Pour passer des pièces au PC : ☰ → Partager les pièces (CSV), puis sur le PC ☰ → Importer des pièces (CSV).</small></div>`;
}

// ---- Divers ----
let wl = null;
async function wake() {
  const want = ST.wake && tab() === 'result' && document.visibilityState === 'visible';
  if (want && !wl && navigator.wakeLock) { try { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } catch { } }
  else if (!want && wl) { wl.release().catch(() => { }); wl = null; }
}
document.addEventListener('visibilitychange', wake);
function setTab(t) { $('#app').dataset.tab = t; if (t !== 'result') $('#app').classList.remove('fs'); if (t === 'result') renderResult(); if (t === 'settings') renderSettings(); $('main').scrollTop = 0; wake(); }
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1900); };
const dl = (name, data, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const q = x => `"${String(x).replace(/"/g, '""')}"`;
const csvOut = () => '﻿' + [['Désignation', 'Longueur débit', 'Largeur débit', 'Quantité', 'Longueur finie', 'Largeur finie', 'Chant haut', 'Chant bas', 'Chant gauche', 'Chant droit'], ...S.pieces.map(p => { const d = dims(p, S.P); return [p.d, f1(d.L), f1(d.W), p.q, f1(p.l), f1(p.w), +p.ct || 0, +p.cb || 0, +p.cl || 0, +p.cr || 0]; })].map(r => r.map(q).join(';')).join('\r\n');
// Colonnes reconnues par « Importer des pièces (CSV) » de la version ordinateur.
const csvPieces = () => '﻿' + [['Désignation', 'Longueur', 'Largeur', 'Quantité', 'Fil', 'Chant haut', 'Chant bas', 'Chant gauche', 'Chant droit'], ...S.pieces.filter(okd).map(p => [p.d, p.l, p.w, p.q, GR[p.g] || GR.i, +p.ct || 0, +p.cb || 0, +p.cl || 0, +p.cr || 0])].map(r => r.map(q).join(';')).join('\r\n');
const fname = s => (S.name || 'projet').replace(/[\\/:*?"<>|]/g, '-') + s;
async function shareFile(name, data, type) {
  const f = new File([data], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: S.name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  dl(name, data, type);
}
function printView() {
  if (!S.pieces.length) return toast('Rien à imprimer');
  if (!res) res = pack(S.P, S.stock, S.pieces);
  $('#print').innerHTML = `<div class="pg"><h2>${esc(S.name)} — fiche de débit</h2>${fiche()}</div>` + res.sheets.map((s, i) => `<div class="pg"><h3>Panneau ${i + 1}/${res.sheets.length}${s.ref ? ' — ' + esc(s.ref) : ''} — ${s.W} × ${s.H} mm${s.virtual ? ' (supplémentaire)' : ''}</h3>${svg(s)}</div>`).join('');
  setTimeout(() => window.print(), 80);
}
const maj = () => { const r = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations() : Promise.resolve([]); r.then(x => Promise.all(x.map(y => y.unregister()))).then(() => window.caches ? caches.keys() : []).then(k => Promise.all(k.map(y => caches.delete(y)))).then(() => location.reload()); };

const ACT = {
  menu: () => openSheet(menuHtml()),
  addstock: () => editOpen('stock', -1), addpiece: () => editOpen('pieces', -1),
  calc: () => { if (!S.stock.filter(okd).length) return toast('Ajoutez d\'abord un panneau'); if (!S.pieces.filter(okd).length) return toast('Ajoutez d\'abord une pièce'); res = null; view = 'plan'; setTab('result'); },
  prev: () => go(-1), next: () => go(1),
  new: () => { if (!dirty || confirm('Créer un nouveau projet ? Les modifications non enregistrées seront perdues.')) { S = blank(); curId = null; res = null; dirty = false; persist(); renderData(); setTab('data'); } },
  open: () => { refreshDB(); fm = { mode: 'open', cwd: curFolder, more: null }; fmShow(); },
  saveas: () => { refreshDB(); fm = { mode: 'save', cwd: curFolder, more: null, name: S.name === 'Sans titre' ? '' : S.name }; fmShow(); },
  save: () => { refreshDB(); const p = DB.projects.find(x => x.id === curId); if (p) { p.d = clone(S); p.n = p.n || S.name; p.t = Date.now(); saveDB(); dirty = false; persist(); toast('Projet enregistré'); } else ACT.saveas(); },
  expcsv: () => shareFile(fname('-fiche-de-debit.csv'), csvOut(), 'text/csv'),
  share: () => { if (!S.pieces.filter(okd).length) return toast('Aucune pièce à partager'); shareFile(fname('-pieces.csv'), csvPieces(), 'text/csv'); },
  csv: () => $('#csv').click(), print: printView, settings: () => setTab('settings'), back: () => setTab('data'), maj,
  togcut: (_, b) => { const id = b.dataset.pid, c = new Set(S.cut || []); c.has(id) ? c.delete(id) : c.add(id); S.cut = [...c]; dirty = true; persist(); closeSheet(); renderResult(); toast(c.has(id) ? 'Pièce débitée ✓' : 'Pièce décochée'); },
  uncut: () => { if (confirm('Décocher toutes les pièces débitées ?')) { S.cut = []; dirty = true; persist(); renderResult(); } }
};

document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-close]')) return closeSheet();
  const f = t.closest('[data-fm]'); if (f && fm) return fmAct(f.dataset.fm, f);
  const ed = t.closest('[data-ed]'); if (ed && ED) { const a = ed.dataset.ed; if (a === 'ok') edOk(false); else if (a === 'more') edOk(true); else if (a === 'del') { if (confirm(ED.t === 'stock' ? 'Supprimer ce panneau ?' : 'Supprimer cette pièce ?')) { S[ED.t].splice(ED.i, 1); changed(); closeSheet(); } } return; }
  if (ED) {
    const sd = t.closest('[data-side]'), g = t.closest('[data-g]'), qs = t.closest('[data-qs]'), fmt = t.closest('[data-fmt]');
    if (sd || g || qs || fmt) {
      readEditor(); const v = ED.v;
      if (sd) { const k = sd.dataset.side; if (k === 'all' || k === 'none') ['ct', 'cb', 'cl', 'cr'].forEach(x => v[x] = k === 'all' ? 1 : 0); else v[k] = +v[k] ? 0 : 1; }
      if (g) v.g = g.dataset.g;
      if (qs) v.q = Math.max(ED.t === 'stock' ? 0 : 1, (Number.isInteger(v.q) ? v.q : 1) + +qs.dataset.qs);
      if (fmt) { const [a, b] = fmt.dataset.fmt.split('x').map(Number); v.l = a; v.w = b; }
      const sc = $('#sheet .pn').scrollTop; setSheet(editorHtml()); $('#sheet .pn').scrollTop = sc; edInfo(); return;
    }
  }
  const z = t.closest('[data-z]'); if (z) { const st = $('#stage'); if (z.dataset.z === 'fs') return toggleFs(); const w = st.clientWidth / 2, h = st.clientHeight / 2; zoomAt(z.dataset.z === 'in' ? 1.6 : 1 / 1.6, w, h); return; }
  const b = t.closest('[data-tab],[data-act],[data-cur],[data-fold],[data-acc],[data-theme],[data-view],[data-edit]'); if (!b) return;
  const inSheet = !!b.closest('#sheet'), gen = sheetGen;
  if (b.dataset.tab) setTab(b.dataset.tab);
  else if (b.dataset.edit) editOpen(b.dataset.edit, +b.dataset.i);
  else if (b.dataset.view) { view = b.dataset.view; renderResult(); $('main').scrollTop = 0; }
  else if (b.dataset.cur) { cur = +b.dataset.cur; renderResult(); }
  else if (b.dataset.fold) { ST.fold[b.dataset.fold] = ST.fold[b.dataset.fold] ? 0 : 1; SV('cutopti-set', ST); b.closest('.sec').classList.toggle('closed'); }
  else if (b.dataset.acc) { ST.acc = b.dataset.acc; applyTheme(); renderSettings(); }
  else if (b.dataset.theme) { ST.theme = b.dataset.theme; applyTheme(); renderSettings(); }
  else if (ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset.i !== undefined ? +b.dataset.i : undefined, b);
  // Une action lancée depuis le menu ferme le menu, sauf si elle a ouvert une autre fenêtre.
  if (inSheet && b.dataset.act && b.dataset.act !== 'togcut' && sheetGen === gen) closeSheet();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'csv') { const f = el.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { let { pieces, errors } = mapRows(parseCSV(r.result)); pieces = pieces.filter(p => fits(p) || (errors.push(`« ${p.d} » est plus grande que les panneaux : ignorée`), false)); if (!pieces.length) return alert('Aucune ligne valide.\n' + errors.join('\n')); const prev = pieces.slice(0, 5).map(p => `${p.d} ${p.l}×${p.w} ×${p.q}`).join('\n'); if (confirm(`${pieces.length} pièce(s) valide(s) :\n${prev}\n${errors.length ? errors.length + ' ligne(s) en erreur :\n' + errors.slice(0, 8).join('\n') + '\n' : ''}Ajouter au projet ?`)) { S.pieces.push(...pieces); changed(); toast(pieces.length + ' pièce(s) ajoutée(s)'); } }; r.readAsText(f); el.value = ''; return; }
  if (el.dataset.st) { ST[el.dataset.st] = el.checked ? 1 : 0; SV('cutopti-set', ST); wake(); return; }
  if (el.dataset.t === 'P') {
    const k = el.dataset.k, v = k === 'pref' ? el.value : num(el.value), old = S.P[k];
    if (k !== 'pref' && !(v >= 0)) { el.value = old; return toast('Valeur invalide'); }
    S.P[k] = v; const bad = S.pieces.find(p => okd(p) && !fits(p));
    if (bad) { S.P[k] = old; el.value = old; return alert(tooBig(bad)); }
    changed();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'pn') { S.name = e.target.value.trim() || 'Sans titre'; dirty = true; persist(); }
  else if (ED && ['e-l', 'e-w', 'e-q'].includes(e.target.id)) edInfo();
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); ACT.save(); return; }
  if (e.key === 'Escape' && !$('#sheet').hidden) return closeSheet();
  if (e.key === 'Enter' && ED && e.target.tagName === 'INPUT') { e.preventDefault(); const order = ['e-d', 'e-l', 'e-w', 'e-q', 'e-r'].filter(id => $('#' + id)), i = order.indexOf(e.target.id); if (i >= 0 && i < order.length - 1) $('#' + order[i + 1]).focus(); else edOk(false); }
  if (e.key === 'Enter' && e.target.id === 'pn') e.target.blur();
  if (tab() === 'result' && $('#sheet').hidden && e.target.tagName !== 'INPUT') { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (tab() === 'result' && view === 'plan') drawPlan(); }, 120); });

applyTheme(); renderData(); persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
