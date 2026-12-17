// Validation: spike-recovery evidence. Filters narrow each other (over recovery values);
// each summary row opens a reference popover with every value behind it.
import { countBy, split, label, stepLabel, quantiles, fmt, num } from '../../script/summaries.js';
import { facetOptions, crossFilter, recoveryRemoval } from '../../script/facets.js';
import { esc, h, ranges, kpis } from '../ui.js';
import { showPopover, closePopover, smallScreen } from '../popover.js';

const SCOPE = { digestion_to_end: 'Digestion → analysis', physical_to_end: 'Physical treatment → analysis',
  partial: 'Partial workflow', stability: 'Material stability only', NA: 'Not coded' };
const ANALYSIS = { pygcms: 'Py-GC-MS', pygcmsms: 'Py-GC-MS/MS', lcms_depoly: 'LC-MS (depolymerisation)', counting: 'Particle counting',
  fluorescence: 'Fluorescence', raman: 'Raman', gravimetry: 'Gravimetry', spICPMS: 'Single-particle ICP-MS', icpms: 'ICP-MS', NA: 'Not coded' };
const BAND = [70, 130];

export default function validation(root, D, params, { pop = 'human', lead = null } = {}) {
  // one item per recovery value, with the facets used by the filters
  // numeric values only (a few rows record a test without a number)
  const items = D.recovery.filter(r => r.value_pct !== '' && r.value_pct != null && isFinite(+r.value_pct))
    .filter(r => (D.study[r.study_id].population === 'human') === (pop === 'human')).map(r => {
    const s = D.study[r.study_id];
    return { r, s, value: num(r.value_pct),
      groups: new Set(split(s.finder_groups)), chars: new Set(split(s.matrix_characters)),
      digestion: r.removal ? [...(recoveryRemoval(r.removal) || ['UNRESOLVED'])].sort().join('+') : 'NA',
      polymer: r.polymer_code || 'POOLED', analysis: r.analysis || 'NA', endpoint: r.endpoint || 'NA', scope: r.scope || 'NA' };
  });
  // URL keys carry an r_ prefix so they do not collide with the study filters on the same tab
  const get = k => params.get(`r_${k}`) ?? '';
  const q = { endpoint: get('endpoint'), scope: params.has('r_scope') ? get('scope') : 'digestion_to_end', group: get('group'),
    character: get('character'), digestion: get('digestion'), polymer: get('polymer'), analysis: get('analysis') };

  // single digestion: full name; combinations: short names ("Acid + Alkali + Enzyme") so labels stay on one line
  const digLabel = v => {
    if (v === 'NA') return 'Not coded';
    if (v === 'UNRESOLVED') return 'Not resolved';
    const codes = v.split('+');
    return codes.length === 1 ? stepLabel(D, 'removal', v) : codes.map(c => (D.stepVocab.removal[c] || {}).short_label || c).join(' + ');
  };
  const polyLabel = v => (v === 'POOLED' ? 'Pooled / unspecified' : `${v} – ${label(D, 'polymer', v)}`);
  const FIELDS = [
    ['endpoint', 'Endpoint', f => [f.endpoint], v => ({ mass: 'Mass', count: 'Particle count', NA: 'Not coded' }[v] || v), 'Any endpoint'],
    ['scope', 'Scope', f => [f.scope], v => SCOPE[v] || v, 'Any scope'],
    ['group', 'Matrix group', f => f.groups, v => v, 'Any matrix group'],
    ['character', 'Matrix character', f => f.chars, v => label(D, 'matrix_character', v), 'Any matrix character'],
    ['digestion', 'Digestion', f => [f.digestion], digLabel, 'Any digestion'],
    ['polymer', 'Polymer', f => [f.polymer], polyLabel, 'Any polymer'],
    ['analysis', 'Analysis', f => [f.analysis], v => ANALYSIS[v] || v, 'Any analysis'],
  ];

  const sec = h(`<section>
    <h3 class="sub-h">Recovery values</h3>
    <p class="note phone-note">On small screens the charts show general trends. Open the site on a computer to see the individual values.</p>
    <div class="toolbar">${FIELDS.map(([k, lab]) => `<label>${lab} <select name="${k}"></select></label>`).join('')}
      <button type="button" class="ghost" id="valClear">Clear</button>
    </div><details class="defs-fold"><summary>How recovery is measured</summary><p class="muted small">Spike-recovery values: % of a known spike of
      plastic particles recovered after the method. Scope defaults to the full workflow (digestion → analysis); choose another scope to include partial tests.
      Select a row in a chart for its values.</p></details>
    <div id="val"></div></section>`);
  root.append(sec);
  const out = sec.querySelector('#val');
  const sel = n => sec.querySelector(`[name=${n}]`);

  // reference popovers
  const REFS = new Map();
  out.addEventListener('click', e => {
    const el = e.target.closest('[data-ref]');
    if (!el || smallScreen() || !REFS.has(el.dataset.ref)) return;
    e.stopPropagation();
    showPopover(el, REFS.get(el.dataset.ref)(), D.openStudy);
  });
  const pointSpec = (title, its) => {
    const q = quantiles(its.map(f => f.value));
    const inBand = its.filter(f => f.value >= BAND[0] && f.value <= BAND[1]).length;
    const rows = [...its].sort((a, b) => a.value - b.value).map(({ r, s }) => {
      const size = r.size_lo_um ? `${fmt(num(r.size_lo_um))}${r.size_hi_um && r.size_hi_um !== r.size_lo_um ? '–' + fmt(num(r.size_hi_um)) : ''} µm` : '';
      const sd = r.sd ? ` ± ${fmt(num(r.sd))} (${r.variability_metric})` : '';
      return { id: r.study_id, study: s.label, matrix: [String(r.matrix || '').replace(/-/g, ' '), split(s.finder_groups).join(', ')].filter(Boolean).join(' · '),
        value: `${fmt(num(r.value_pct))}%${sd} · ${r.polymer_code || r.polymer_raw}${size ? ' · ' + size : ''} · ${r.removal ? r.removal.replace(/_/g, ' + ') : 'digestion not coded'} → ${r.analysis ? ANALYSIS[r.analysis] || r.analysis : 'analysis not coded'}${r.n ? ` · n=${r.n}` : ''}`,
        attribution: '' };
    });
    return { title, rows,
      summary: q ? `Median <b>${fmt(q.median)}%</b> (IQR ${fmt(q.q1)}–${fmt(q.q3)}) · ${its.length} values from ${new Set(its.map(f => f.r.study_id)).size} studies ·
        ${inBand} within ${BAND.join('–')}%` : '',
      note: 'Matrix is the material the spike was added to (controls such as water or reagent are named).' };
  };

  const filters = () => Object.fromEntries(FIELDS.map(([k, , valuesOf]) => [k, q[k] ? f => [...valuesOf(f)].includes(q[k]) : null]));

  const draw = () => {
    closePopover();
    REFS.clear();
    const F = filters();
    for (const [k, , valuesOf, labelOf, blank] of FIELDS) {
      sel(k).innerHTML = `<option value="">${esc(blank)}</option>` + facetOptions(items, F, k, valuesOf, q[k]).map(([v, n]) =>
        `<option value="${esc(v)}"${v === q[k] ? ' selected' : ''}>${esc(labelOf(v))} (${n})</option>`).join('');
    }
    const url = new URLSearchParams(location.hash.split('?')[1] || '');
    for (const [k, val] of Object.entries(q)) url.set(`r_${k}`, val);
    url.set('tab', 'recovery');
    history.replaceState(null, '', `#qaqc?${url}`);

    const P = crossFilter(items, F);
    const all = quantiles(P.map(f => f.value));
    const studies = new Set(P.map(f => f.r.study_id));
    const nano = new Set(P.filter(f => num(f.r.size_hi_um) > 0 && num(f.r.size_hi_um) <= 1).map(f => f.r.study_id));
    out.replaceChildren(kpis([[studies.size, 'studies with recovery values'], [P.length.toLocaleString('en-US'), 'recovery values'],
      [all ? fmt(all.median) + '%' : '–', 'median recovery'], [P.length ? `${Math.round(100 * P.filter(f => f.value >= BAND[0] && f.value <= BAND[1]).length / P.length)}%` : '–', `of values within ${BAND.join('–')}%`],
      [nano.size, 'studies tested particles ≤ 1 µm']]));

    if (lead) out.append(lead);
    const stack = h('<div class="grid two"></div>');
    const section = (title, key, keyOf, labelOf) => {
      const groups = new Map();
      for (const f of P) for (const k of [].concat(keyOf(f))) (groups.get(k) || groups.set(k, []).get(k)).push(f);
      const rows = [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, its]) => {
        const id = `${key}|${k}`;
        REFS.set(id, () => pointSpec(`${title}: ${labelOf(k)}`, its));
        return { label: labelOf(k), q: quantiles(its.map(f => f.value)), ref: id };
      });
      const el = ranges(rows, { domain: [0, 160], unit: '%', scale: 'linear', step: 20 });
      // make each row clickable
      el.querySelectorAll('.range').forEach((row, i) => { if (rows[i]) { row.dataset.ref = rows[i].ref; row.classList.add('clickable'); } });
      const c = h(`<div class="card" data-fold-default="closed"><h3>Recovery ${title.toLowerCase()}</h3></div>`);
      c.append(el);
      stack.append(c);
    };
    section('By digestion', 'dig', f => f.digestion, digLabel);
    section('By analysis', 'ana', f => f.analysis, v => ANALYSIS[v] || v);
    section('By polymer', 'pol', f => f.polymer, polyLabel);
    section('By matrix character', 'chr', f => [...f.chars], v => label(D, 'matrix_character', v));
    out.append(stack);
  };

  sec.querySelector('.toolbar').addEventListener('change', e => {
    const t = e.target;
    if (t.name in q) q[t.name] = t.value;
    draw();
  });
  sec.querySelector('#valClear').addEventListener('click', () => {
    Object.assign(q, { endpoint: '', scope: 'digestion_to_end', group: '', character: '', digestion: '', polymer: '', analysis: '' });
    draw();
  });
  draw();
}
