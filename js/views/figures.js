// Interactive versions of the six review figures, with drill-down to species, sample sites and studies.
// Memberships come from data/figures.json, built from the dataset release with the manuscript figure rules.
import { esc, h } from '../ui.js';
import { countButton } from './shared.js';

const OI = { orange: '#E69F00', sky: '#56B4E9', green: '#009E73', blue: '#0072B2', verm: '#D55E00', purple: '#CC79A7', grey: '#8C8C8C', dgrey: '#505050', lgrey: '#BDBDBD' };
const CLASS_COL = { 'Body fluids': OI.blue, 'Reproductive and placental': OI.orange, Digestive: OI.green, 'Blood and vascular': OI.verm, 'Other organs': OI.sky, 'Multiple classes': OI.dgrey, Other: OI.grey, 'Other / methods-only': OI.lgrey };
const ORG_COL = { Fish: OI.blue, Molluscs: OI.orange, Crustaceans: OI.green, 'Mammals and birds': OI.verm, 'Cnidarians and sponges': OI.sky, 'Other invertebrates': OI.purple, 'Multiple organism groups': OI.dgrey, Other: OI.grey, 'Other / methods-only': OI.lgrey };
const CYCLE = [OI.blue, OI.orange, OI.green, OI.verm, OI.sky, OI.purple, '#8a6d1b', '#5b7f95', '#a05a5a', '#6a8f4e', '#7d6ba6', '#b07a3c', '#3d8f8f', OI.grey];
const DIG = { alkaline: ['Alkaline (KOH/NaOH)', OI.blue], oxidative: ['Oxidative (H2O2)', OI.orange], enzymatic_alone_or_combined: ['Enzymatic (alone or combined)', OI.green], acid: ['Acid (HNO3/HCl)', OI.verm], multiple_chemical: ['Multiple chemical reagents', OI.purple], not_reported_or_none: ['Not reported / none', OI.grey], other: ['Other', OI.sky] };
const CLN = { filtration: 'Filtration', density_separation_with_or_without_filtration: 'Density separation', other: 'Other / SPE', not_reported_or_none: 'None / not reported' };
const DET = { ftir: 'FTIR', raman: 'Raman', thermal_ms_only: 'Thermal MS only (Py/TED-GC/MS)', ldir_optir: 'LDIR / O-PTIR', multiple_spectroscopy: 'Multiple spectroscopic methods', spectroscopy_plus_thermal_ms: 'Spectroscopy + thermal MS', microscopy_sem_fluorescence_only: 'Microscopy only', other_methods: 'Other methods' };
const DET_ORDER = { non_human: ['ftir', 'raman', 'thermal_ms_only', 'multiple_spectroscopy', 'spectroscopy_plus_thermal_ms', 'microscopy_sem_fluorescence_only', 'other_methods', 'ldir_optir'], human: ['raman', 'spectroscopy_plus_thermal_ms', 'thermal_ms_only', 'ldir_optir', 'ftir', 'microscopy_sem_fluorescence_only', 'multiple_spectroscopy', 'other_methods'] };
const LAST = [['not_reported_or_none', 'other'], ['not_reported_or_none', 'other'], ['microscopy_sem_fluorescence_only', 'other_methods']];
const ROWS = ['Thermal MS (Py/TED-GC/MS)', 'FTIR', 'Raman', 'LDIR / O-PTIR', 'Microscopy only', 'Other methods'];
const DES = { human: ['Body fluids', 'Reproductive and placental', 'Digestive', 'Blood and vascular', 'Other organs', 'Multiple classes', 'Other / methods-only'], non_human: ['Fish', 'Molluscs', 'Crustaceans', 'Mammals and birds', 'Cnidarians and sponges', 'Other invertebrates', 'Multiple organism groups', 'Other / methods-only'] };
const CATS = ['Count', 'Mass', 'Both', 'Neither'];
const POP = { human: 'Human', non_human: 'Non-human (biota)' };

let cache;
const uniq = a => [...new Set(a)];
const REAGENTS = [['KOH', /\bKOH\b|potassium hydroxide/i], ['NaOH', /\bNaOH\b|sodium hydroxide/i], ['TMAH', /TMAH|tetramethylammonium/i], ['H2O2', /H2O2|H₂O₂|hydrogen peroxide/i], ['Fenton (iron catalyst)', /fenton|FeSO4|Fe\(II\)|ferrous/i],
  ['HNO3', /HNO3|HNO₃|nitric/i], ['HCl', /\bHCl\b|hydrochloric/i], ['Proteinase K', /proteinase[- ]?K/i], ['Other enzymes', /lipase|cellulase|pepsin|trypsin|pancreatin|protease|chitinase|amylase|collagenase|corolase|alcalase/i],
  ['NaClO', /NaClO|hypochlorite/i], ['SDS / detergent', /\bSDS\b|dodecyl sul|detergent|tween/i], ['Ethanol', /ethanol|EtOH/i]];
const reagents = s => { const text = String(s.reagent || '').replace(/\bnot_reported\b/g, '').trim(); if (!text) return ['Not reported']; const hit = REAGENTS.filter(r => r[1].test(text)).map(r => r[0]); return hit.length ? hit : ['Other reagent or note']; };
const tally = (arr, key) => arr.reduce((m, x) => { const k = key(x); m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());
const isOther = k => /^(Other|Several species|Mixed)/.test(k);
const cat = set => (set.has('count') && set.has('mass')) ? 'Both' : set.has('count') ? 'Count' : set.has('mass') ? 'Mass' : 'Neither';
const metricsOf = c => new Set(c === 'Both' ? ['count', 'mass'] : c === 'Neither' ? [] : [c.toLowerCase()]);
const num = v => (v >= 1000 || (v && Math.abs(v) < 0.01) ? v.toExponential(1) : +v.toPrecision(3) + '');

// ---------------------------------------------------------------- SVG helpers
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  if (parent) parent.append(e);
  return e;
}
function clickable(e, label, fn) {
  e.setAttribute('tabindex', '0'); e.setAttribute('role', 'button'); e.setAttribute('aria-label', label); e.classList.add('hit');
  el('title', {}, e, label);
  e.addEventListener('click', fn);
  e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(); } });
}
const chart = (width, height, label) => el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'figsvg', role: 'group', 'aria-label': label, style: `min-width:${Math.min(width, 760)}px` });
const scroll = svg => { const d = h('<div class="figscroll"></div>'); d.append(svg); return d; };
const band = (xa, xb, ya, yb, ht) => { const m = (xa + xb) / 2; return `M${xa},${ya}C${m},${ya} ${m},${yb} ${xb},${yb}L${xb},${yb + ht}C${m},${yb + ht} ${m},${ya + ht} ${xa},${ya + ht}Z`; };

function layout(keys, totals, scale, minSlot, gap, area, top) {
  const slots = keys.map(k => Math.max(totals.get(k) * scale, minSlot));
  let cur = top + (area - slots.reduce((a, b) => a + b, 0) - gap * keys.length) / 2;
  return new Map(keys.map((k, i) => { const ht = totals.get(k) * scale, o = { y: cur + (slots[i] - ht) / 2, h: ht, c: cur + slots[i] / 2 }; cur += slots[i] + gap; return [k, o]; }));
}
function fitScale(columns, minSlot, gap, area) {
  let lo = 0, hi = 40;
  for (let i = 0; i < 50; i++) {
    const s = (lo + hi) / 2;
    const need = Math.max(...columns.map(([keys, t]) => keys.reduce((a, k) => a + Math.max(t.get(k) * s, minSlot), 0) + gap * keys.length));
    if (need > area) hi = s; else lo = s;
  }
  return lo;
}

// Two-column flow with Count / Mass / Both / Neither tallies (Figures 2 and 3).
// units: [{study, left, right, cat}]
function pairSankey({ units, leftOrder, colour, onLeft, onRight, onFlow, onTile, selRight, selMetric, leftTitle, rightTitle, unitName = 'combinations' }) {
  const studiesBy = k => new Set(units.filter(u => u.left === k).map(u => u.study)).size;
  const lt = tally(units, u => u.left), rt = tally(units, u => u.right);
  const lkeys = [...lt.keys()].sort(leftOrder || ((a, b) => (isOther(a) - isOther(b)) || (studiesBy(b) - studiesBy(a)) || a.localeCompare(b)));
  const rkeys = [...rt.keys()].sort((a, b) => (isOther(a) - isOther(b)) || (rt.get(b) - rt.get(a)) || a.localeCompare(b));
  const minSlot = 24, gap = 5, top = 34, foot = 34;
  const H = Math.max(260, Math.min(760, Math.max(lkeys.length, rkeys.length) * 31 + 60)) + foot;
  const area = H - top - 8 - foot, s = fitScale([[lkeys, lt], [rkeys, rt]], minSlot, gap, area);
  const L = layout(lkeys, lt, s, minSlot, gap, area, top), R = layout(rkeys, rt, s, minSlot, gap, area, top);
  // left margin fits the longest left label instead of a fixed width
  const longest = Math.max(`${leftTitle} (studies)`.length, ...lkeys.map(k => `${k} (${studiesBy(k)})  ›`.length));
  const W = 1080, bw = 12, labW = 220, tw = 52, x0 = Math.max(110, Math.round(longest * 6.1) + 12), x1 = W - 24 - 4 * tw - labW - bw, tx = x1 + bw + labW;   // fixed width keeps text size; spare room goes to the flows
  const svg = chart(W, H, `${leftTitle} to ${rightTitle}`);
  el('text', { x: x0 + bw, y: 16, class: 'hd', 'text-anchor': 'end' }, svg, `${leftTitle} (studies)`);
  el('text', { x: x1, y: 16, class: 'hd' }, svg, `${rightTitle} (${unitName})`);
  CATS.forEach((c, j) => el('text', { x: tx + j * tw + tw / 2 + (j === 3 ? 14 : 0), y: 16, class: 'hd', 'text-anchor': 'middle' }, svg, c));
  const lo = new Map(lkeys.map(k => [k, 0])), ro = new Map(rkeys.map(k => [k, 0]));
  const col = k => colour(k, lkeys.indexOf(k));
  for (const l of lkeys) for (const r of rkeys) {
    const n = units.filter(u => u.left === l && u.right === r).length;
    if (!n) continue;
    const p = el('path', { d: band(x0 + bw, x1, L.get(l).y + lo.get(l), R.get(r).y + ro.get(r), n * s), fill: col(l), class: 'flow' + (selRight ? (selRight === r ? ' on' : ' dim') : '') }, svg);
    clickable(p, `${l} → ${r}: ${n} study ${unitName}`, () => onFlow(l, r));
    lo.set(l, lo.get(l) + n * s); ro.set(r, ro.get(r) + n * s);
  }
  for (const k of lkeys) {
    const linked = !selRight || units.some(u => u.left === k && u.right === selRight);
    const p = L.get(k), g = el('g', { class: linked ? null : 'off' }, svg);
    el('rect', { x: 4, y: p.c - 12, width: x0 + bw - 4, height: 24, class: 'pad' }, g);
    el('rect', { x: x0, y: p.y, width: bw, height: Math.max(p.h, 1), fill: col(k) }, g);
    el('text', { x: x0 - 8, y: p.c + 4, 'text-anchor': 'end' }, g, `${k} (${studiesBy(k)})${onLeft ? '  ›' : ''}`);
    clickable(g, `${k}: ${studiesBy(k)} studies${onLeft ? ', zoom in' : ''}`, () => (onLeft || (() => onTile(null)))(k));
  }
  for (const k of rkeys) {
    const p = R.get(k), g = el('g', { class: selRight ? (selRight === k ? 'sel' : 'off') : null }, svg);
    el('rect', { x: x1, y: p.c - 12, width: bw + labW - 8, height: 24, class: 'pad' }, g);
    el('rect', { x: x1, y: p.y, width: bw, height: Math.max(p.h, 1), class: 'node' }, g);
    el('text', { x: x1 + bw + 8, y: p.c + 4 }, g, `${k} (${rt.get(k)})`);
    clickable(g, `${k}: ${rt.get(k)} ${unitName}`, () => onRight(k));
    CATS.forEach((c, j) => {
      const n = units.filter(u => u.right === k && u.cat === c).length, cx = tx + j * tw + tw / 2 + (j === 3 ? 14 : 0);
      const on = selRight === k && selMetric === c;
      const t = el('g', { class: on ? 'tile sel' : 'tile' }, svg);
      el('rect', { x: cx - tw / 2 + 3, y: p.c - 11, width: tw - 6, height: 22, rx: 4, class: 'pad' }, t);
      el('text', { x: cx, y: p.c + 4, 'text-anchor': 'middle', class: n ? null : 'zero' }, t, n || '–');
      if (n) clickable(t, `${k}, concentration reported: ${c}, ${n} ${unitName}`, () => onTile(k, c));
    });
  }
  // total row: the reporting split over all combinations shown
  const ty = H - foot + 14;
  el('line', { x1: x1, x2: tx + 4 * tw + 14, y1: ty - 14, y2: ty - 14, class: 'rule' }, svg);
  el('text', { x: x1 + bw + 8, y: ty + 4, class: 'hd' }, svg, `Total (${units.length})`);
  CATS.forEach((c, j) => {
    const n = units.filter(u => u.cat === c).length, cx = tx + j * tw + tw / 2 + (j === 3 ? 14 : 0);
    el('text', { x: cx, y: ty + 4, 'text-anchor': 'middle', class: 'hd' }, svg, n ? `${n}` : '–');
    el('text', { x: cx, y: ty + 18, 'text-anchor': 'middle', class: 'zero', style: 'font-size:10.5px' }, svg, units.length ? `${Math.round(100 * n / units.length)}%` : '');
  });
  el('line', { x1: tx + 3 * tw + 7, x2: tx + 3 * tw + 7, y1: 6, y2: H - foot - 6, class: 'rule' }, svg);
  return scroll(svg);
}

// ---------------------------------------------------------------- study list
function studyTable(F, D, rows, columns, title, { open = true } = {}) {
  const ids = uniq(rows.map(r => r.study));
  const card = h(`<div class="card" data-fold-default="${open ? 'open' : 'closed'}"><h3>${esc(title)} — ${ids.length} ${ids.length === 1 ? 'study' : 'studies'}</h3>
    <div class="tablewrap figtable"><table class="small"><thead><tr><th>Study</th>${columns.map(c => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody></tbody></table></div></div>`);
  const body = card.querySelector('tbody');
  ids.map(id => [id, F.studies[id]]).sort((a, b) => a[1].label.localeCompare(b[1].label)).forEach(([id, s]) => {
    const mine = rows.filter(r => r.study === id);
    const tr = h(`<table><tbody><tr><td><button type="button" class="linklike"><b>${esc(s.label)}</b></button></td>${columns.map(c => `<td>${esc(c[1](s, mine, id) || '–')}</td>`).join('')}</tr></tbody></table>`);
    const row = tr.tagName === 'TR' ? tr : tr.querySelector('tr');
    row.querySelector('button').addEventListener('click', () => D.openStudy(id));
    body.append(row);
  });
  if (!ids.length) body.innerHTML = '<tr><td class="muted">No studies.</td></tr>';
  return card;
}

const crumbs = items => {
  const n = h('<nav class="crumbs" aria-label="Zoom level"></nav>');
  items.forEach(([text, fn], i) => {
    if (i) n.append(h('<span aria-hidden="true">›</span>'));
    if (fn && i < items.length - 1) { const b = h(`<button type="button" class="ghost">${esc(text)}</button>`); b.addEventListener('click', fn); n.append(b); }
    else n.append(h(`<b>${esc(text)}</b>`));
  });
  return n;
};
const chipRow = (label, options, value, onPick) => {
  const d = h(`<div class="figchips" role="group" aria-label="${esc(label)}"><span class="muted small">${esc(label)}</span></div>`);
  options.forEach(([v, t]) => { const b = h(`<button type="button" class="${v === value ? '' : 'ghost'}" aria-pressed="${v === value}">${esc(t)}</button>`); b.addEventListener('click', () => onPick(v)); d.append(b); });
  return d;
};

// ---------------------------------------------------------------- links to the reported values and extra study columns
// figure matrix or tissue name -> organ/site code used on the Occurrence page (none when the match is not one-to-one)
const SITE_OF = [[/^Blood/, 'BLOOD'], [/^Feces|^Faeces/, 'FAECES'], [/^Placenta/, 'PLACENTA'], [/BALF|^Lung|^Sputum/, 'LUNG'], [/^GI contents|^Liver \/ GI/, 'GI'],
  [/^Urine/, 'URINE'], [/^Kidney/, 'KIDNEY'], [/^Semen/, 'MALE_REPRO'], [/^Cardiovascular/, 'HEART_VESSEL'], [/^Brain/, 'BRAIN'], [/milk/i, 'MILK'],
  [/^Bone/, 'BONE_JOINT'], [/^Whole body/, 'WHOLE_BODY'], [/^Gills/, 'GILL'], [/^Muscle/, 'MUSCLE']];
function valuesLink(name, human) {
  const site = name && (SITE_OF.find(([re]) => re.test(name)) || [])[1];
  const q = new URLSearchParams({ tab: 'values', ...(human ? { group: 'Human' } : {}), ...(site ? { site } : {}) });
  const what = name ? `${name}${human ? '' : ' (all organisms)'}` : human ? 'human samples' : 'non-human samples';
  return h(`<div class="card more-card"><p class="small">The reported values ${site || !name ? `for <b>${esc(what)}</b>` : ''} are on the Occurrence page: <a href="#occurrence?${q}">Reported values →</a></p></div>`);
}
const largestN = (D, id) => Math.max(0, ...D.groups.filter(g => g.study_id === id).map(g => Number(g.n_samples)).filter(n => isFinite(n)));
const YEAR_N = D => [['Year', (s, m, id) => String((D.study[id] || {}).year || '')], ['n', (s, m, id) => String(largestN(D, id) || '')]];
const NEITHER = 'Neither = reported per sample, per individual or per organ, as percentages, or as detection only.';

// ---------------------------------------------------------------- Figure 2: organism group -> species group -> species -> studies
function fig2(box, F, D, st, go) {
  const base = F.pairs.filter(p => p[1] === 'non_human').map(([study, , org, tissue, c, gids]) => ({ study, org, tissue, cat: c, gids }));
  let units;
  if (!st.org) units = base.map(u => ({ ...u, left: u.org, right: u.tissue }));
  else {
    // split each study pair by species group (or species); a study with several appears once in each
    const level = st.sg ? 1 : 0;
    units = base.filter(u => u.org === st.org).flatMap(u => {
      const by = new Map();
      for (const gid of u.gids) for (const [sg, sp] of F.species[`${gid}|${u.org}`]) {
        if (st.sg && sg !== st.sg) continue;
        const k = level ? sp : sg;
        (by.get(k) || by.set(k, []).get(k)).push(gid);
      }
      const whole = uniq(u.gids.flatMap(g => F.species[`${g}|${u.org}`].map(a => a[level]))).length === 1;
      return [...by].map(([k, gids]) => {
        const m = metricsOf(u.cat), own = new Set(gids.flatMap(g => F.groups[g].m).filter(x => m.has(x)));
        return { study: u.study, org: u.org, tissue: u.tissue, left: k, right: u.tissue, gids: uniq(gids), cat: whole ? u.cat : cat(own) };
      });
    });
    if (st.sp) units = units.filter(u => u.left === st.sp);
  }
  const top = () => go({ org: '', sg: '', sp: '', tissue: '', metric: '' });
  const trail = [['All organisms', top]];
  if (st.org) trail.push([st.org, () => go({ sg: '', sp: '', tissue: '', metric: '' })]);
  if (st.sg) trail.push([st.sg, () => go({ sp: '', tissue: '', metric: '' })]);
  if (st.sp) trail.push([st.sp, null]);
  box.append(crumbs(trail));
  const levelName = !st.org ? 'Organism group' : !st.sg ? 'Species group' : 'Species';
  const next = !st.org ? k => go({ org: k, tissue: '', metric: '' }) : !st.sg ? k => go({ sg: k, tissue: '', metric: '' }) : st.sp ? null : k => go({ sp: k, tissue: '', metric: '' });
  const card = h(`<div class="card wide" data-fold-default="open"><h3>${esc(st.sp || st.sg || st.org || 'Non-human biota')}: ${levelName.toLowerCase()} → tissue (${uniq(units.map(u => u.study)).length} studies, ${units.length} study–tissue combinations)</h3>
    <p class="muted small">${next ? `Select ${/^[aeiou]/i.test(levelName) ? "an" : "a"} ${levelName.toLowerCase()} on the left to zoom in. ` : ''}Select a tissue, a flow or a number to filter the studies below.
    Count / Mass / Both = concentration reported per mass or volume of sample. ${NEITHER}</p></div>`);
  card.append(pairSankey({ units, leftTitle: levelName, rightTitle: 'Tissue', selRight: st.tissue, selMetric: st.metric,
    colour: (k, i) => !st.org ? ORG_COL[k] : isOther(k) ? OI.grey : CYCLE[i % CYCLE.length],
    onLeft: next, onRight: k => go({ tissue: st.tissue === k ? '' : k, metric: '' }, true),
    onFlow: (l, r) => { if (!next) return go({ tissue: r, metric: '' }, true); const patch = !st.org ? { org: l } : !st.sg ? { sg: l } : { sp: l }; go({ ...patch, tissue: r, metric: '' }); },
    onTile: (r, c) => go({ tissue: r || '', metric: c || '' }, true) }));
  if (st.org) card.append(h('<p class="muted small">Species groups follow biological similarity and are for browsing; they are for browsing only. A study with several species counts once in each, so numbers can add up to more than the level above.</p>'));
  box.append(card);
  const sel = units.filter(u => (!st.tissue || u.tissue === st.tissue) && (!st.metric || u.cat === st.metric));
  const title = [st.sp || st.sg || st.org || 'All organisms', st.tissue, st.metric && `reported: ${st.metric}`].filter(Boolean).join(' · ');
  if (st.org || st.tissue) box.append(valuesLink(st.tissue, false));
  box.append(studyTable(F, D, sel, [
    ['Species', (s, m) => uniq(m.flatMap(u => u.gids.flatMap(g => F.species[`${g}|${u.org}`].filter(x => (!st.sg || x[0] === st.sg) && (!st.sp || x[1] === st.sp)).map(x => x[1] === 'Species name not given' ? x[0] : x[1])))).join('; ')],
    ['Tissue', (s, m) => uniq(m.map(u => u.tissue)).join('; ')],
    ['Concentration', (s, m) => uniq(m.map(u => u.cat)).join('; ')],
    ['Technique', s => s.combo], ['Country', s => s.cty.join('; ')], ...YEAR_N(D)], title, { open: !!(st.org || st.tissue || st.metric) }));
}

// ---------------------------------------------------------------- Figure 3: sample class -> matrix -> sample site -> studies
function fig3(box, F, D, st, go) {
  const base = F.pairs.filter(p => p[1] === 'human').map(([study, , cls, matrix, c, gids]) => ({ study, cls, matrix, cat: c, gids }));
  let units;
  if (!st.cls && !st.matrix) units = base.map(u => ({ ...u, left: u.cls, right: u.matrix }));
  else {
    units = base.filter(u => (!st.cls || u.cls === st.cls) && (!st.matrix || u.matrix === st.matrix)).flatMap(u => {
      const by = new Map();
      for (const gid of u.gids) { const k = F.sites[`${gid}|${u.matrix}`]; (by.get(k) || by.set(k, []).get(k)).push(gid); }
      return [...by].map(([site, gids]) => {
        const m = metricsOf(u.cat), own = new Set(gids.flatMap(g => F.groups[g].m).filter(x => m.has(x)));
        return { ...u, gids, site, left: u.matrix, right: site, cat: by.size === 1 ? u.cat : cat(own) };
      });
    });
  }
  const trail = [['All sample classes', () => go({ cls: '', matrix: '', right: '', metric: '' })]];
  if (st.cls) trail.push([st.cls, () => go({ matrix: '', right: '', metric: '' })]);
  if (st.matrix) trail.push([st.matrix, () => go({ right: '', metric: '' })]);
  box.append(crumbs(trail));
  const deep = st.cls || st.matrix;
  const card = h(`<div class="card wide" data-fold-default="open"><h3>${esc(st.matrix || st.cls || 'Human samples')}: ${deep ? 'matrix → sample site' : 'sample class → matrix'} (${uniq(units.map(u => u.study)).length} studies, ${units.length} study–${deep ? 'site' : 'matrix'} combinations)</h3>
    <p class="muted small">${!deep ? 'Select a class (left) to see its sample sites, or a matrix (right) to zoom into it. ' : !st.matrix ? 'Select a matrix on the left to zoom in. ' : ''}Select a flow or a number to filter the studies below.
    Count / Mass / Both = concentration reported per mass or volume of sample. ${NEITHER}</p></div>`);
  card.append(pairSankey({ units, leftTitle: deep ? 'Matrix' : 'Sample class', rightTitle: deep ? 'Sample site' : 'Matrix', selRight: st.right, selMetric: st.metric,
    leftOrder: deep ? null : (a, b) => (isOther(a) && !/organs/.test(a)) - (isOther(b) && !/organs/.test(b)) || units.filter(u => u.left === b).length - units.filter(u => u.left === a).length,
    colour: (k, i) => deep ? (st.cls ? CYCLE[i % CYCLE.length] : OI.blue) : CLASS_COL[k],
    onLeft: !deep ? k => go({ cls: k, right: '', metric: '' }) : !st.matrix ? k => go({ matrix: k, right: '', metric: '' }) : null,
    onRight: k => deep ? go({ right: st.right === k ? '' : k, metric: '' }, true) : go({ matrix: k, right: '', metric: '' }),
    onFlow: (l, r) => deep ? go({ matrix: l, right: r, metric: '' }) : go({ cls: l, matrix: r, right: '', metric: '' }),
    onTile: (r, c) => go({ right: r || '', metric: c || '' }, true) }));
  if (deep) card.append(h('<p class="muted small">Sample sites are read from each sample group’s description and are for browsing only.</p>'));
  box.append(card);
  const sel = units.filter(u => (!st.right || u.right === st.right) && (!st.metric || u.cat === st.metric));
  const title = [st.matrix || st.cls || 'All human samples', st.right, st.metric && `reported: ${st.metric}`].filter(Boolean).join(' · ');
  if (deep) box.append(valuesLink(st.matrix || (st.right && !st.cls ? st.right : ''), true));
  box.append(studyTable(F, D, sel, [
    [deep ? 'Sample site' : 'Matrix', (s, m) => uniq(m.map(u => u.right)).join('; ')],
    ['Concentration', (s, m) => uniq(m.map(u => u.cat)).join('; ')],
    ['Technique', s => s.combo], ['Country', s => s.cty.join('; ')], ...YEAR_N(D)], title, { open: !!(st.cls || st.matrix || st.right || st.metric) }));
}

// ---------------------------------------------------------------- Figures 4 and 5: digestion -> clean-up -> detection
function workflow(box, F, D, st, go, pop) {
  const all = Object.entries(F.studies).filter(([, s]) => s.pop === pop);
  const groups = DES[pop].filter(g => all.some(([, s]) => s.sg === g));
  const rows = all.filter(([, s]) => !st.sgroup || s.sg === st.sgroup).map(([study, s]) => ({ study, dig: s.dig, cln: s.cln, det: s.det }));
  const pick = h(`<label class="figpick">Sample group <select><option value="">All sample groups</option>${groups.map(g => `<option${g === st.sgroup ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></label>`);
  pick.querySelector('select').addEventListener('change', e => go({ sgroup: e.target.value, dig: '', cln: '', det: '' }, true));
  const ctl = h('<div class="figctl"></div>');
  ctl.append(chipRow('Studies', [['human', 'Human'], ['non_human', 'Non-human biota']], pop, v => go({ pop: v, sgroup: '', dig: '', cln: '', det: '' }, true)), pick);
  const keys = ['dig', 'cln', 'det'], names = [k => DIG[k][0], k => CLN[k], k => DET[k]];
  const tie = [Object.keys(DIG), Object.keys(CLN), DET_ORDER[pop]];
  const tot = keys.map(k => tally(rows, r => r[k]));
  const order = tot.map((t, i) => { const f = (a, b) => t.get(b) - t.get(a) || tie[i].indexOf(a) - tie[i].indexOf(b); const k = [...t.keys()]; return k.filter(x => !LAST[i].includes(x)).sort(f).concat(k.filter(x => LAST[i].includes(x)).sort(f)); });
  const W = 1040, H = 480, top = 34, area = H - top - 8, s = fitScale(order.map((o, i) => [o, tot[i]]), 24, 6, area);
  const pos = order.map((o, i) => layout(o, tot[i], s, 24, 6, area, top)), xs = [250, 500, 750], bw = 14;
  const svg = chart(W, H, 'Digestion to clean-up to detection method');
  ['Digestion', 'Clean-up / separation', 'Detection method type'].forEach((t, i) => el('text', { x: xs[i] + (i ? 0 : bw), y: 16, class: 'hd', 'text-anchor': i ? 'start' : 'end' }, svg, t));
  const selected = keys.filter(k => st[k]);
  const matches = r => keys.every(k => !st[k] || r[k] === st[k]);
  const out = [new Map(), new Map(), new Map()], inn = [new Map(), new Map(), new Map()];
  const add = (m, k, v) => { const o = m.get(k) || 0; m.set(k, o + v); return o; };
  for (let i = 0; i < 2; i++) {
    for (const a of order[i]) for (const b of order[i + 1]) for (const d of order[0]) {
      const set = rows.filter(r => r[keys[i]] === a && r[keys[i + 1]] === b && r.dig === d);
      if (!set.length) continue;
      const n = set.length, hit = set.filter(matches).length;
      const ya = pos[i].get(a).y + add(out[i], a, n * s), yb = pos[i + 1].get(b).y + add(inn[i + 1], b, n * s);
      const p = el('path', { d: band(xs[i] + bw, xs[i + 1], ya, yb, n * s), fill: DIG[d][1], class: 'flow' + (selected.length ? (hit ? ' on' : ' dim') : '') }, svg);
      clickable(p, `${names[i](a)} → ${names[i + 1](b)} (${DIG[d][0]} digestion): ${n} studies`, () => go({ dig: d, [keys[i]]: a, [keys[i + 1]]: b, cln: i === 0 ? b : a, det: i === 1 ? b : '' }, true));
    }
  }
  order.forEach((o, i) => o.forEach(k => {
    const p = pos[i].get(k), inSel = rows.some(r => r[keys[i]] === k && matches(r));
    const g = el('g', { class: st[keys[i]] === k ? 'sel' : selected.length && !inSel ? 'off' : null }, svg);
    el('rect', { x: i ? xs[i] : 4, y: p.c - 12, width: i ? 232 : xs[0] + bw - 4, height: 24, class: 'pad' }, g);
    el('rect', { x: xs[i], y: p.y, width: bw, height: Math.max(p.h, 1), class: 'node' }, g);
    const nsel = rows.filter(r => r[keys[i]] === k && matches({ ...r, [keys[i]]: st[keys[i]] || r[keys[i]] })).length;
    const label = `${names[i](k)} (${selected.length && !st[keys[i]] ? nsel + ' of ' : ''}${tot[i].get(k)})`;
    el('text', { x: i ? xs[i] + bw + 6 : xs[0] - 8, y: p.c + 4, 'text-anchor': i ? 'start' : 'end', class: 'halo' }, g, label);
    clickable(g, label, () => go({ [keys[i]]: st[keys[i]] === k ? '' : k }, true));
  }));
  const sel = rows.filter(matches);
  const card = h(`<div class="card wide" data-fold-default="open"><h3>${POP[pop]} workflows (${rows.length} studies)</h3>
    <p class="muted small">Select boxes in any column to combine filters; select again to remove. Band colour = digestion type.</p></div>`);
  if (selected.length) { const b = h('<button type="button" class="ghost clear-sel">Clear selection ×</button>'); b.addEventListener('click', () => go({ dig: '', cln: '', det: '' }, true)); ctl.append(b); }
  box.append(ctl);
  card.append(scroll(svg));
  box.append(card);
  const count = (get) => [...tally(sel.flatMap(r => get(F.studies[r.study]).map(v => ({ v }))), x => x.v)].sort((a, b) => b[1] - a[1]).slice(0, 12);
  const list = (title, items) => `<div class="card" data-fold-default="closed"><h3>${title}</h3>${items.map(([k, n]) => `<div class="figbar"><span>${esc(k)}</span><i style="width:${(100 * n / Math.max(1, sel.length)).toFixed(1)}%"></i><b>${n}</b></div>`).join('') || '<p class="muted">–</p>'}</div>`;
  box.append(h(`<div class="grid">${list('Reagents named (studies)', count(reagents))}${list('Sample groups in the selection', count(x => [x.sg]))}</div>`));
  box.append(h('<p class="small more-link">Which detection techniques were combined, and whether on the same sample: <a href="#orthogonal">Orthogonal →</a></p>'));
  box.append(studyTable(F, D, sel, [['Digestion', x => x.dtext], ['Reagent', x => x.reagent], ['Temperature (°C)', x => x.temp], ['Clean-up / separation', x => x.ctext], ['Technique', x => x.combo], ['Sample group', x => x.sg]],
    selected.map(k => names[keys.indexOf(k)](st[k])).join(' · ') || 'All studies', { open: false }));   // every card below the workflow figure starts folded
}

// ---------------------------------------------------------------- Figure 6: technique combinations
function upset(F, st, go, pop) {
  const rows = Object.entries(F.studies).filter(([, s]) => s.pop === pop).sort((a, b) => a[0].localeCompare(b[0])).map(([study, s]) => ({ study, combo: s.combo, sg: s.sg, orth: s.orth }));
  const TH = ROWS[0], parts = c => c.split(' + '), isTS = c => parts(c)[0] === TH && parts(c).length > 1;
  const n = (c, f) => rows.filter(r => r.combo === c && (!isTS(c) || r.orth === f)).length;
  const combos = uniq(rows.map(r => r.combo));
  const spec = combos.filter(c => !c.includes(TH) && ROWS.slice(1, 4).includes(parts(c)[0]))
    .sort((a, b) => (parts(a).length > 1) - (parts(b).length > 1) || (parts(a).length > 1 ? n(b) - n(a) : ROWS.indexOf(a) - ROWS.indexOf(b)));
  const cols = spec.map(c => [c, false]);
  for (const f of [true, false]) combos.filter(isTS).sort((a, b) => n(b, f) - n(a, f)).forEach(c => n(c, f) && cols.push([c, f]));
  for (const c of [TH, ROWS[4], ROWS[5]]) if (combos.includes(c)) cols.push([c, false]);
  const cw = 46, lw = 190, W = lw + cols.length * cw + 20, barH = 230, top = 26, H = top + barH + 20 + ROWS.length * 22 + 8;
  const svg = chart(W, H, `${POP[pop]} technique combinations`);
  const max = Math.max(...cols.map(([c, f]) => n(c, f)));
  const base = top + barH;
  el('line', { x1: lw, x2: W - 10, y1: base, y2: base, class: 'rule' }, svg);
  el('text', { x: lw - 6, y: top + 4, 'text-anchor': 'end', class: 'hd' }, svg, 'Studies');
  ROWS.forEach((r, j) => { if (j % 2 === 0) el('rect', { x: 4, y: base + 20 + j * 22, width: W - 14, height: 22, class: 'stripe' }, svg); el('text', { x: lw - 6, y: base + 35 + j * 22, 'text-anchor': 'end' }, svg, r); });
  cols.forEach(([c, f], i) => {
    const cx = lw + i * cw + cw / 2, here = rows.filter(r => r.combo === c && (!isTS(c) || r.orth === f)), total = here.length;
    const label = `${c}${isTS(c) ? (f ? ', orthogonal on the same sample' : ', not the same sample') : ''}`;
    let y = base;
    [...DES[pop]].reverse().forEach(g => {
      const k = here.filter(r => r.sg === g).length; if (!k) return;
      const ht = k / max * (barH - 18); y -= ht;
      const dim = (st.col && st.col !== `${c}|${f}`) || (st.sgroup && st.sgroup !== g);
      const rect = el('rect', { x: cx - 16, y, width: 32, height: ht, fill: (pop === 'human' ? CLASS_COL : ORG_COL)[g], class: 'seg' + (dim ? ' dim' : '') }, svg);
      clickable(rect, `${label}: ${g}, ${k} of ${total} studies`, () => go({ pop, col: `${c}|${f}`, sgroup: g }, true));
    });
    const t = el('g', { class: st.col && st.col !== `${c}|${f}` ? 'off' : null }, svg);
    el('rect', { x: cx - 18, y: y - 18, width: 36, height: 16, class: 'pad' }, t);
    el('text', { x: cx, y: y - 5, 'text-anchor': 'middle' }, t, total);
    clickable(t, `${label}: ${total} studies`, () => go({ pop, col: `${c}|${f}`, sgroup: '' }, true));
    const idx = parts(c).map(p => ROWS.indexOf(p)), yy = j => base + 31 + j * 22;
    const kind = isTS(c) ? (f ? 'orth' : 'apart') : 'plain';
    const g = el('g', { class: st.col ? (st.col === `${c}|${f}` ? 'sel' : 'off') : null }, svg);
    el('rect', { x: cx - cw / 2, y: base + 20, width: cw, height: ROWS.length * 22, class: 'pad' }, g);
    if (idx.length > 1) el('line', { x1: cx, x2: cx, y1: yy(Math.min(...idx)), y2: yy(Math.max(...idx)), class: 'link ' + kind }, g);
    ROWS.forEach((r, j) => el('circle', { cx, cy: yy(j), r: idx.includes(j) ? 6 : 4, class: 'pt ' + (idx.includes(j) ? kind : 'off') }, g));
    clickable(g, `${label}: ${total} studies`, () => go({ pop, col: `${c}|${f}`, sgroup: '' }, true));
  });
  return { svg: scroll(svg), rows, cols, isTS };
}
function fig6(box, F, D, st, go) {
  const pop = st.pop || 'human';
  const ctl = h('<div class="figctl"></div>');
  ctl.append(chipRow('Studies', [['human', 'Human'], ['non_human', 'Non-human biota']], pop, v => go({ pop: v, col: '', sgroup: '' }, true)));
  if (st.col || st.sgroup) { const b = h('<button type="button" class="ghost clear-sel">Clear selection ×</button>'); b.addEventListener('click', () => go({ col: '', sgroup: '' }, true)); ctl.append(b); }
  box.append(ctl);
  const u = upset(F, st, go, pop);
  const card = h(`<div class="card wide" data-fold-default="open"><h3>${POP[pop]} technique combinations (${u.rows.length} studies, ${u.rows.filter(r => r.orth).length} with same-sample orthogonal analysis)</h3>
    <p class="muted small">Select a column, a number or a coloured segment to list its studies.</p></div>`);
  card.append(u.svg);
  card.append(h(`<div class="figlegend">${DES[pop].filter(g => u.rows.some(r => r.sg === g)).map(g => `<span><i style="background:${(pop === 'human' ? CLASS_COL : ORG_COL)[g]}"></i>${esc(g)}</span>`).join('')}</div>`));
  card.append(h('<div class="figlegend"><span><i class="k orth"></i>Orthogonal (same sample)</span><span><i class="k apart"></i>Different types, not the same sample</span><span><i class="k plain"></i>Single or same-type techniques</span></div>'));
  card.append(h('<p class="muted small">Filled dots joined by a line: the techniques were used together. Hollow dots: different types of method (thermal MS and a particle method) used in the study, but not on the same sample, so they do not count as orthogonal.</p>'));
  box.append(card);
  const [c, f] = (st.col || '').split('|');
  const sel = u.rows.filter(r => (!c || (r.combo === c && (!u.isTS(c) || String(r.orth) === f))) && (!st.sgroup || r.sg === st.sgroup));
  // studies behind a selected column or segment only; no full list (the other pages list all studies)
  if (c || st.sgroup) box.append(studyTable(F, D, sel, [['Technique', s => s.combo], ['Same-sample orthogonal', s => s.orth ? 'yes' : 'no'], ['Sample group', s => s.sg], ['Digestion', s => s.dtext], ['Country', s => s.cty.join('; ')]],
    [c, st.sgroup].filter(Boolean).join(' · ')));
}

// ---------------------------------------------------------------- sampling locations (one point per country or open-sea site)
const REGIONS = ['Asia', 'Europe', 'North America', 'South America', 'Africa', 'Oceania', 'Open sea'];
function fig1(box, F, D, st, go) {
  const P = F.world.places;
  const occ = Object.entries(F.studies).filter(([, s]) => s.occ);
  const where = s => (s.cty.length ? s.cty : s.sea ? [s.sea] : []);
  const pops = st.pop ? [st.pop] : ['human', 'non_human'];
  const places = new Map();
  for (const [id, s] of occ) for (const c of where(s)) {
    if (!places.has(c)) places.set(c, { human: [], non_human: [] });
    places.get(c)[s.pop].push(id);
  }
  const shown = p => pops.reduce((a, q) => a + p[q].length, 0);
  const isCountry = n => P[n] && P[n].region !== 'Open sea' && !/multi-country/.test(n);

  // controls
  const view = st.view || 'World', [vx, vy, vw, vh] = F.world.views[view];
  const ctl = h('<div class="figctl"></div>');
  ctl.append(chipRow('Studies', [['', 'Human and non-human'], ['human', 'Human'], ['non_human', 'Non-human']], st.pop || '', v => go({ pop: v }, true)));
  ctl.append(chipRow('Zoom', ['World', 'Americas', 'Europe', 'South and East Asia'].filter(v => F.world.views[v]).map(v => [v, v]), view, v => go({ view: v }, true)));
  if (st.place) {
    const clr = h(`<button type="button" class="ghost clear-sel">Clear selection: ${esc(st.place)} ×</button>`);
    clr.addEventListener('click', () => go({ place: '' }, true));
    ctl.append(clr);
  }
  box.append(ctl);

  // map
  const svg = el('svg', { viewBox: `${vx} ${vy} ${vw} ${vh}`, class: 'figsvg map', role: 'group', 'aria-label': 'Map of sampling locations' });
  F.world.paths.forEach(d => el('path', { d, class: 'land', 'vector-effect': 'non-scaling-stroke' }, svg));
  // bubble size is set in screen pixels: one size for the world view, one (larger) size shared by every regional view
  const ZOOM = view === 'World' ? 1 : 1.5;
  // relative size: each population is scaled to its own largest place, so non-human circles are not dwarfed by China's 112 human studies
  const MAXN = Object.fromEntries(['human', 'non_human'].map(q => [q, Math.max(1, ...[...places.values()].map(p => p[q].length))]));
  const PX = (n, q) => ZOOM * (6 + 18 * Math.log(n) / Math.log(Math.max(2, MAXN[q])));   // log scale: 1 study → smallest, the population's largest place → largest
  const marks = [...places].flatMap(([name, p]) => pops.filter(q => p[q].length).map(q => ({ name, q, n: p[q].length, pair: pops.filter(x => p[x].length).length > 1 })));
  marks.sort((a, b) => b.n - a.n);
  const drawMarks = () => {
    svg.querySelectorAll('g.mark').forEach(g => g.remove());
    const box_ = svg.getBoundingClientRect();
    const ppu = Math.min(box_.width / vw, box_.height / vh) || 1000 / vw;   // screen pixels per map unit
    for (const m of marks) {
      const a = P[m.name] && P[m.name].xy; if (!a) continue;
      const r = PX(m.n, m.q) / ppu, cx = a[0] + (m.pair ? (m.q === 'human' ? -r * .72 : r * .72) : 0);
      const sea = P[m.name].region === 'Open sea';
      const g = el('g', { class: `mark${st.place === m.name ? ' sel' : ''}` }, svg);
      el('circle', { cx, cy: a[1], r, class: `bubble${sea ? ' sea' : ''}`, fill: m.q === 'human' ? OI.orange : OI.blue, 'vector-effect': 'non-scaling-stroke' }, g);
      el('text', { x: cx, y: a[1] + r * 0.32, 'text-anchor': 'middle', class: `bn ${m.q}`, style: `font-size:${Math.min(PX(m.n, m.q) * 0.95, 15 * ZOOM) / ppu}px` }, g, m.n);
      clickable(g, `${m.name}, ${POP[m.q]}: ${m.n} studies`, () => go({ place: m.name }, true));
    }
  };
  const noPlace = occ.filter(([, s]) => !where(s).length).length;
  const nC = [...places].filter(([c, p]) => isCountry(c) && shown(p)).length;
  const nStudies = occ.filter(([, s]) => pops.includes(s.pop)).length;
  const keyN = q => uniq([1, Math.round(Math.sqrt(MAXN[q])), MAXN[q]].filter(n => n >= 1));
  const sizeKey = q => `<span class="sizekey" aria-hidden="true"><i style="background:${q === 'human' ? OI.orange : OI.blue}"></i>${POP[q]}: ${keyN(q).map(n => { const r = PX(n, q) / ZOOM * 0.8; return `<svg width="${2 * r + 2}" height="${2 * r + 2}"><circle cx="${r + 1}" cy="${r + 1}" r="${r}" style="stroke:${q === 'human' ? OI.orange : OI.blue}"/></svg>${n}`; }).join(' ')}</span>`;
  const card = h(`<div class="card wide" data-fold-default="open"><h3>Sampling locations of ${nStudies} occurrence studies in ${nC} countries</h3>
    <div class="figlegend">${pops.map(sizeKey).join('')}
      <span class="muted">studies per place; circle size (log scale) is relative within each colour · dashed: sampled at sea</span></div></div>`);
  card.append(svg);
  new ResizeObserver(() => drawMarks()).observe(svg);
  card.append(h(`<p class="muted small">Select a circle or a row below. A study sampling several countries counts in each; studies sampled at sea are placed in that sea.
    ${noPlace ? `${noPlace} studies give no sampling location. ` : ''}Basemap: Natural Earth.</p>`));
  box.append(card);

  // table: one row per country or sea
  const sortKey = ['total', 'human', 'non_human', 'name', 'region'].includes(st.col) ? st.col : 'total';
  const val = ([n, p]) => (sortKey === 'name' ? n : sortKey === 'region' ? REGIONS.indexOf(P[n].region) * 1000 - shown(p) : sortKey === 'total' ? -shown(p) : -p[sortKey].length);
  const rows = [...places].filter(([, p]) => shown(p)).sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) || shown(b[1]) - shown(a[1]); });
  const heads = [['name', 'Country or sea', ''], ['region', 'Region', ''], ...(st.pop ? [] : [['total', 'Total', 'num']]), ...pops.map(q => [q, POP[q], 'num'])];
  const table = h(`<div class="card" data-fold-default="closed"><h3>Countries and seas</h3><p class="muted small">Select a column heading to sort, a number to list its studies, or a name to see what was sampled there.</p>
    <div class="tablewrap figtable"><table class="small"><thead><tr>${heads.map(([key, label, cls]) => `<th class="${cls}" aria-sort="${key === sortKey ? (key === 'name' || key === 'region' ? 'ascending' : 'descending') : 'none'}"><button type="button" class="linklike sorter" data-k="${key}">${esc(label)}${key === sortKey ? ' ▾' : ''}</button></th>`).join('')}</tr></thead><tbody></tbody></table></div></div>`);
  table.querySelectorAll('.sorter').forEach(b => b.addEventListener('click', () => go({ col: b.dataset.k }, true)));
  const body = table.querySelector('tbody');
  for (const [name, p] of rows) {
    const tr = document.createElement('tr');
    if (st.place === name) tr.className = 'sel';
    const nm = h(`<td><button type="button" class="linklike">${esc(name)}</button></td>`);
    nm.querySelector('button').addEventListener('click', () => go({ place: name }, true));
    tr.append(nm, h(`<td class="muted">${esc(P[name].region)}</td>`));
    const cell = (ids, label) => { const td = document.createElement('td'); td.className = 'num'; if (ids.length) td.append(countButton(D, ids, `${name} · ${label}`, String(ids.length))); else td.innerHTML = '<span class="muted">–</span>'; return td; };
    if (!st.pop) tr.append(cell(pops.flatMap(q => p[q]), 'all'));
    pops.forEach(q => tr.append(cell(p[q], POP[q])));
    body.append(tr);
  }

  // detail for one place, right under the map; the full table goes last
  if (!st.place || !places.has(st.place)) { box.append(table); return; }
  const ids = new Set(pops.flatMap(q => places.get(st.place)[q]));
  const studies = [...ids].map(id => F.studies[id]);
  const yrs = [...ids].map(id => D.study[id] && D.study[id].year).filter(Boolean);
  const pairs = F.pairs.filter(p => ids.has(p[0]));
  const conc = c => uniq(pairs.filter(p => p[4] === c || p[4] === 'Both').map(p => p[0])).length;
  const detail = h(`<div class="card wide place-detail" data-fold-default="open"><h3>${esc(st.place)}</h3>
    <p>${ids.size} ${ids.size === 1 ? 'study' : 'studies'}${pops.length > 1 ? ` (${places.get(st.place).human.length} human · ${places.get(st.place).non_human.length} non-human)` : ''}${yrs.length ? `, published ${Math.min(...yrs)}–${Math.max(...yrs)}` : ''}.
      ${conc('Count')} reported a particle count and ${conc('Mass')} a mass concentration.</p></div>`);
  const bars = (title, items, color) => {
    const t = [...tally(items, x => x)].sort((a, b) => b[1] - a[1]).slice(0, 10), top = Math.max(1, ...t.map(x => x[1]));
    return `<div><h4>${esc(title)}</h4>${t.map(([m, n]) => `<div class="figbar"><span>${esc(m)}</span><i style="width:${100 * n / top}%;background:${color}"></i><b>${n}</b></div>`).join('') || '<p class="muted small">–</p>'}</div>`;
  };
  const studyMat = pop => uniq(pairs.filter(p => p[1] === pop).map(p => `${p[0]}|${p[3]}`)).map(x => x.split('|')[1]);
  detail.append(h(`<div class="detail-grid">
    ${pops.includes('human') ? bars('Human matrices', studyMat('human'), OI.orange) : ''}
    ${pops.includes('non_human') ? bars('Non-human tissues', studyMat('non_human'), OI.blue) : ''}
    ${bars('Analysis', studies.map(s => s.combo).filter(Boolean), OI.dgrey)}
  </div><p class="muted small">Bars count studies; a study can sample several matrices or tissues.</p>`));
  box.append(detail);
  const rowsS = [...ids].map(study => ({ study }));
  box.append(studyTable(F, D, rowsS, [['Population', s => POP[s.pop]], ['Year', (s, m, id) => String(D.study[id] && D.study[id].year || '')], ['Sample group', s => s.sg], ['Matrix or tissue', (s, m, id) => uniq(F.pairs.filter(p => p[0] === id).map(p => p[3])).join('; ')], ['Technique', s => s.combo], ['Location', s => where(s).join('; ')]], st.place));
  box.append(table);
}

// ---------------------------------------------------------------- shared figure panel
// Each page shows its figure(s) inside this panel; zoom and filter state live in the address.
const KEYS = ['tab', 'org', 'sg', 'sp', 'tissue', 'metric', 'cls', 'matrix', 'right', 'sgroup', 'dig', 'cln', 'det', 'pop', 'col', 'view', 'place', 'country', 'unit'];
export { fig1, fig2, fig3, workflow, fig6 };
export const LABELS = { dig: k => DIG[k][0], cln: k => CLN[k], det: k => DET[k], digKeys: Object.keys(DIG), clnKeys: Object.keys(CLN), detKeys: Object.keys(DET) };
export function figurePanel(root, D, params, base, render) {
  const st = Object.fromEntries(KEYS.map(k => [k, params.get(k) || '']));
  const box = h('<div class="figbody figures"><p class="muted">Loading figure data…</p></div>');
  root.append(box);
  const hash = () => `#${base}?` + new URLSearchParams(Object.entries(st).filter(([, v]) => v));
  // go(patch): zoom changes add a browser-history entry (Back returns); filters (keep = true) only update the address
  const go = (patch, keep) => {
    Object.assign(st, patch);
    if (!keep) { location.hash = hash(); return; }
    history.replaceState(null, '', hash()); draw();
  };
  function draw() {
    const y = scrollY;
    box.replaceChildren();
    render(box, cache, D, st, go);
    scrollTo(0, y);
  }
  if (cache) { draw(); return; }
  fetch('data/figures.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { cache = j; draw(); })
    .catch(e => { box.innerHTML = `<div class="note">Could not load the figure data (${esc(e.message)}).</div>`; });
}
