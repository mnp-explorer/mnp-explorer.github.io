// QA/QC tabs (called from qa.js): reference materials, recovery coverage and reporting practices.
// Layout per tab: filter bar → summary tiles → cards. Stacked bars and tiles use the figure palette (css .qaqc, r1–r5).
import { split, label, short, quantiles, fmt } from '../../script/summaries.js';
import { facetOptions, crossFilter } from '../../script/facets.js';
import { esc, h, bars } from '../ui.js';
import { showPopover, closePopover, smallScreen } from '../popover.js';

const PERIODS = [['≤ 2019', 0, 2019], ['2020–21', 2020, 2021], ['2022–23', 2022, 2023], ['2024', 2024, 2024], ['2025–26', 2025, 2026]];
const period = y => (PERIODS.find(([, a, b]) => y >= a && y <= b) || [''])[0];
// kind of reference material → figure colour (Okabe-Ito)
const RM_COL = { CRM_PLASTIC: '#0072B2', COMMERCIAL_PLASTIC: '#56B4E9', LAB_MADE: '#009E73', UNSPECIFIED_PLASTIC: '#CC79A7', MS_CALIBRATION: '#E69F00', NOT_PLASTIC: '#8C8C8C' };
// matrix-effect answers (study_methods) on the same r1–r5 scale as the practice items
const MATRIX = [['Assessed quantitatively', 'Quantitative', 1], ['Assessed qualitatively', 'Qualitative', 2], ['Not assessed', 'Not assessed', 4], ['Not reported', 'Not reported', 5]];
const STATUS = [['MATCHED', 'All reported polymers validated', 1], ['PARTIAL', 'Some reported polymers not validated', 2],
  ['NONE_MATCHED', 'No reported polymer validated', 4], ['NOT_NAMED', 'Spike polymer not named', 5], ['NO_SAMPLE', 'No polymers reported in samples', 5]];

export default function qaqc(root, D, params, part = 'practices', { toolbar = true, S = null, pop = 'human' } = {}) {
  const itemsVocab = Object.values(D.vocab.qaqc_item);
  const rank = v => +((D.vocab.qaqc_value[v] || {}).rank || 5);
  const good = v => rank(v) <= 2;                 // yes / full / quantified / subtraction / clean room …
  const valueLabel = v => label(D, 'qaqc_value', v);

  // recovery coverage: spiked polymers with a mass or count recovery value vs polymers reported in samples
  const topOf = c => ((D.vocab.polymer[c] || {}).parent) || c;
  const FULL = new Set(['digestion_to_end', 'physical_to_end']);
  const NOPOLY = new Set(['OTHER', 'UNSPEC', '']);
  const coverageOf = s => {
    const rec = (D.recoveryBy.get(s.study_id) || []).filter(r => r.value_pct !== '' && isFinite(+r.value_pct));
    const spiked = new Map();
    for (const r of rec) {
      if (NOPOLY.has(r.polymer_code)) continue;
      const p = topOf(r.polymer_code);
      const e = spiked.get(p) || spiked.set(p, { mass: false, count: false, full: false }).get(p);
      e[r.endpoint === 'count' ? 'count' : 'mass'] = true;
      if (FULL.has(r.scope)) e.full = true;
    }
    const reported = new Set(split(s.polymers_in_samples).filter(c => !NOPOLY.has(c)).map(topOf));
    const validated = [...reported].filter(p => (spiked.get(p) || {}).full);
    const coverage = !rec.length ? '' : !reported.size ? 'NO_SAMPLE' : !spiked.size ? 'NOT_NAMED'
      : validated.length === reported.size ? 'MATCHED' : validated.length ? 'PARTIAL' : 'NONE_MATCHED';
    const sizes = rec.map(r => +r.size_lo_um).filter(v => v > 0);
    const obs = (D.spansBy.get(s.study_id) || []).filter(x => x.span_type === 'size' && x.kind === 'observed').map(x => +x.lo).filter(v => v > 0);
    return { rec, spiked, reported, coverage, spikeMin: sizes.length ? Math.min(...sizes) : null, reportedMin: obs.length ? Math.min(...obs) : null };
  };
  const matrixOf = new Map();
  if (S) for (const [lab, , ] of MATRIX) for (const id of (S.qa.matrix.find(r => r.label === lab) || { ids: [] }).ids) matrixOf.set(id, lab);
  const facts = D.studies.filter(s => (s.population === 'human') === (pop === 'human')).map(s => {
    const qa = Object.fromEntries((D.qaqcBy.get(s.study_id) || []).map(x => [x.item, x.value]));
    const rm = D.refmatBy.get(s.study_id) || [];
    const of = k => [...new Set(rm.filter(r => r.facet === k).map(r => r.code))];
    return { s, qa, score: Object.values(qa).filter(good).length, groups: new Set(split(s.finder_groups)),
      rmTypes: of('type').filter(c => c !== 'NONE'), rmUses: of('use'), rmT1: new Set(of('table1')), suppliers: of('supplier'),
      matrix: matrixOf.get(s.study_id) || 'Not reported', ...coverageOf(s),
      techs: new Set(split(s.techniques)), design: s.study_design, scope: s.evidence_scope, period: period(s.year) };
  });
  const q = { group: params.get('group') || '', design: params.get('design') || '', tech: params.get('tech') || '' };
  if (!toolbar) Object.keys(q).forEach(k => { q[k] = ''; });
  const FIELDS = [
    ['group', 'Matrix group', f => f.groups, v => v, 'Any matrix group'],
    ['design', 'Study design', f => [f.design], v => label(D, 'study_design', v), 'Any design'],
    ['tech', 'Technique', f => f.techs, v => short(D, 'method_step', v), 'Any technique'],
  ];

  root.append(h(`<section>${toolbar ? `<div class="toolbar">${FIELDS.map(([k, lab]) => `<label>${lab} <select name="${k}"></select></label>`).join('')}
      <button type="button" class="ghost" id="qaClear">Clear</button></div>` : ''}<div class="qa-out"></div></section>`));
  const out = root.querySelector('.qa-out');
  const sel = n => root.querySelector(`[name=${n}]`);

  const REFS = new Map();
  out.addEventListener('click', e => {
    const st = e.target.closest('[data-study]');
    if (st) { e.preventDefault(); D.openStudy(st.dataset.study); return; }
    const el = e.target.closest('[data-ref]');
    if (el && el.tagName === 'A') e.preventDefault();
    if (!el || smallScreen() || !REFS.has(el.dataset.ref)) return;
    e.stopPropagation();
    showPopover(el, REFS.get(el.dataset.ref)(), D.openStudy);
  });
  const techList = f => split(f.s.techniques).map(c => short(D, 'method_step', c)).join(', ') || '–';
  const spec = (title, fs, total, valueOf = techList, valueHead = 'Analysis') => ({
    title, valueHead, rows: [...fs].sort((a, b) => (b.s.year || 0) - (a.s.year || 0)).map(f => ({
      id: f.s.study_id, study: f.s.label, matrix: split(f.s.finder_groups).join(', '), value: valueOf(f), attribution: '' })),
    summary: `<b>${fs.length}${total ? ` of ${total}` : ''} studies</b>${total ? ` (${Math.round(100 * fs.length / total)}%)` : ''}` });

  // summary tiles: [key, number, label, studies (for the split and the popover) | null]
  const tiles = (items, total) => h(`<div class="kpis">${items.map(([key, v, t, fs, sub]) => `<div class="kpi${fs ? ' clickable' : ''}"${fs ? ` data-ref="tile|${esc(key)}"` : ''}>
      <b>${esc(v)}</b><span>${esc(t)}</span>${sub ? `<span class="split">${sub}</span>` : ''}</div>`).join('')}</div>`);
  const tileRefs = (items, total, valueOf, valueHead) => items.forEach(([key, , t, fs]) => { if (fs) REFS.set(`tile|${key}`, () => spec(t, fs, total, valueOf, valueHead)); });
  const pct = (n, d) => (d ? `${Math.round(100 * n / d)}%` : '–');

  // one stacked-bar row: answers [[code, label, rankClass, studies]]
  const stackRow = (key, title, tip, answers, total) => {
    const shown = answers.filter(a => a[3].length);
    shown.forEach(([v, lab, , fs]) => REFS.set(`${key}|${v}`, () => spec(`${title}: ${lab}`, fs, total)));
    const segs = shown.map(([v, lab, r, fs]) => {
      const w = 100 * fs.length / total;
      return `<span class="seg r${r}" style="width:${w.toFixed(2)}%" data-ref="${esc(`${key}|${v}`)}" tabindex="-1"
        title="${esc(lab)}: ${fs.length} studies (${Math.round(w)}%)">${w >= 9 ? `${Math.round(w)}%` : ''}</span>`;
    }).join('');
    return `<div class="qa-row"><span class="lab" title="${esc(tip)}">${esc(title)}</span><span class="stackbar">${segs}</span>
      <span class="legend">${shown.map(([v, lab, r, fs]) => `<span class="lg" data-ref="${esc(`${key}|${v}`)}"><i class="r${r}"></i>${esc(lab)} (${fs.length})</span>`).join('')}</span></div>`;
  };

  const filters = () => Object.fromEntries(FIELDS.map(([k, , valuesOf]) => [k, q[k] ? f => [...valuesOf(f)].includes(q[k]) : null]));

  const draw = () => {
    closePopover();
    REFS.clear();
    const F = filters();
    if (toolbar) {
      for (const [k, , valuesOf, labelOf, blank] of FIELDS) {
        const opts = facetOptions(facts, F, k, valuesOf, q[k]);
        sel(k).innerHTML = `<option value="">${esc(blank)}</option>` + opts.map(([v, n]) =>
          `<option value="${esc(v)}"${v === q[k] ? ' selected' : ''}>${esc(labelOf(v))} (${n})</option>`).join('');
      }
      history.replaceState(null, '', `#qaqc?${new URLSearchParams({ ...q, pop, tab: part })}`);
    }
    const P = crossFilter(facts, F);
    out.replaceChildren();
    if (!P.length) { out.append(h('<p class="muted">No studies match these filters.</p>')); return; }
    ({ materials, recovery, practices })[part](P);
  };

  // ---------------------------------------------------------------- reference materials
  function materials(P) {
    const plastic = P.filter(f => f.rmT1.has('plastic_specific')), ms = P.filter(f => f.rmT1.has('ms_calibration'));
    const both = plastic.filter(f => f.rmT1.has('ms_calibration')), neither = P.filter(f => !f.rmT1.has('plastic_specific') && !f.rmT1.has('ms_calibration'));
    const kinds = f => f.rmTypes.map(c => label(D, 'refmat_type', c)).join(', ') || '–';
    const items = [['plastic', plastic.length, 'Plastic-specific reference material', plastic], ['ms', ms.length, 'MS calibration standard', ms],
      ['both', both.length, 'Both categories', both], ['neither', neither.length, 'Neither category', neither]];
    tileRefs(items, P.length, kinds, 'Material');
    out.append(tiles(items.map(([k, n, t, fs]) => [k, `${n} (${pct(n, P.length)})`, t, fs]), P.length));

    const described = P.filter(f => f.rmTypes.length);
    const usesOf = f => f.rmUses.map(c => label(D, 'refmat_use', c)).join(', ') || '–';
    const classes = Object.values(D.vocab.refmat_type).filter(t => t.code !== 'NONE');
    const kindBars = classes.map(t => {
      const fs = described.filter(f => f.rmTypes.includes(t.code));
      REFS.set(`rmt|${t.code}`, () => spec(t.label_en, fs, 0, usesOf, 'Used for'));
      return [t.label_en, fs.length, t.code];
    }).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
    const useBars = Object.values(D.vocab.refmat_use).filter(u => u.code !== 'UNSPECIFIED').map(u => {
      const fs = described.filter(f => f.rmUses.includes(u.code));
      REFS.set(`rmu|${u.code}`, () => spec(`Used for: ${u.label_en}`, fs, 0, kinds, 'Material'));
      return [u.label_en, fs.length, u.code];
    }).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
    const c = h(`<div class="card"><h3>What was used, and for what</h3>
      <p class="muted small">${described.length} studies described at least one material. A study can use several kinds and uses.</p>
      <div class="grid two"><div><h4 class="sub-h">Kind of material</h4></div><div><h4 class="sub-h">Used for</h4></div></div></div>`);
    const [left, right] = c.querySelectorAll('.grid.two > div');
    const kb = bars(kindBars, { limit: 10, ref: k => `rmt|${k}` });
    kb.querySelectorAll('.fill').forEach((el, i) => { el.style.background = RM_COL[kindBars[i][2]] || '#8C8C8C'; });
    left.append(kb);
    right.append(bars(useBars, { limit: 10, ref: k => `rmu|${k}` }));
    c.append(h(`<details class="defs-fold"><summary>What the kinds and categories mean</summary><dl class="defs">
      <dt>Plastic-specific reference material</dt><dd>Physical plastics (commercial, laboratory-made or of unstated origin) used for recovery, identification, quality control, or size or instrument checks.</dd>
      <dt>MS calibration standard</dt><dd>Individual polymer standards, premixed or matrix-diluted polymer standards, and internal standards.</dd>
      ${classes.map(t => `<dt>${esc(t.label_en)}</dt><dd>${esc(t.definition)}</dd>`).join('')}</dl></details>`));
    out.append(c);

    const cat = f => [f.rmT1.has('plastic_specific') && 'Plastic-specific', f.rmT1.has('ms_calibration') && 'MS calibration'].filter(Boolean).join(' + ') || '–';
    const logRows = described.sort((a, b) => (b.s.year || 0) - (a.s.year || 0));
    out.append(h(`<details class="card"><summary><b>Study list</b> <span class="muted">· ${logRows.length} studies, with materials, uses and suppliers</span></summary>
      <div class="tablewrap"><table class="small log"><thead><tr><th>Study</th><th>Category</th><th>Material</th><th>Used for</th><th>Supplier</th></tr></thead>
      <tbody>${logRows.map(f => `<tr><td><a href="#" data-study="${esc(f.s.study_id)}">${esc(f.s.label)}</a></td><td>${esc(cat(f))}</td>
        <td>${esc(kinds(f))}</td><td>${esc(usesOf(f))}</td><td>${esc(f.suppliers.join('; ') || '–')}</td></tr>`).join('')}</tbody></table></div></details>`));
  }

  // ---------------------------------------------------------------- recovery: do the tests cover the polymers reported?
  function recovery(P) {
    const withRec = P.filter(f => f.rec.length);
    if (!withRec.length) return;
    const spikeText = f => [...f.spiked.entries()].map(([p, e]) =>
      `${p} (${[e.mass && 'mass', e.count && 'count'].filter(Boolean).join('+')}${e.full ? '' : ', partial workflow'})`).join('; ') || '–';
    const covSpec = (title, fs) => ({
      title, valueHead: 'Spiked (recovery)', col4: 'Status',
      rows: [...fs].sort((a, b) => (b.s.year || 0) - (a.s.year || 0)).map(f => ({
        id: f.s.study_id, study: f.s.label, matrix: `Reported: ${[...f.reported].join(', ') || '–'}`, value: spikeText(f),
        attribution: (STATUS.find(x => x[0] === f.coverage) || [, ''])[1] })),
      summary: `<b>${fs.length} studies</b>` });
    const answers = STATUS.map(([code, lab, r]) => [code, lab, r, withRec.filter(f => f.coverage === code)]);
    const row = stackRow('cov', 'Studies with recovery values', '', answers, withRec.length);
    answers.forEach(([code, lab, , fs]) => REFS.set(`cov|${code}`, () => covSpec(lab, fs)));   // after stackRow: richer popover

    const reporting = P.filter(f => f.reported.size);
    const polys = [...new Set(reporting.flatMap(f => [...f.reported]))]
      .map(p => [p, reporting.filter(f => f.reported.has(p)).length]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const cell = (p, key, fs, lab) => {
      if (!fs.length) return '<td class="num muted">–</td>';
      REFS.set(`pv|${p}|${key}`, () => covSpec(`${p}: ${lab}`, fs));
      return `<td class="num"><a href="#" data-ref="pv|${esc(p)}|${key}">${fs.length}</a></td>`;
    };
    const rowsHtml = polys.map(([p, n]) => {
      const rs = reporting.filter(f => f.reported.has(p));
      const e = f => f.spiked.get(p) || {};
      const full = rs.filter(f => e(f).full), partial = rs.filter(f => f.spiked.has(p) && !e(f).full), none = rs.filter(f => !f.spiked.has(p));
      return `<tr><td>${esc(p)} <span class="muted small">${esc(label(D, 'polymer', p))}</span></td>${cell(p, 'all', rs, 'reported in samples')}
        ${cell(p, 'full', full, 'full-workflow recovery')}${cell(p, 'partial', partial, 'partial-workflow recovery only')}${cell(p, 'none', none, 'no recovery for this polymer')}
        <td><span class="minibar"><span style="width:${(100 * full.length / n).toFixed(1)}%"></span></span> ${Math.round(100 * full.length / n)}%</td></tr>`;
    }).join('');
    const sized = withRec.filter(f => f.spikeMin != null && f.reportedMin != null);
    const larger = sized.filter(f => f.spikeMin > f.reportedMin);
    REFS.set('size|larger', () => covSpec('Spike particles larger than the smallest particles reported', larger));
    REFS.set('size|all', () => covSpec('Studies with both spike size and reported particle sizes', sized));
    out.append(h(`<div class="card" data-fold-default="open"><h3>Do recovery tests cover the polymers reported?</h3>
      <p class="muted small">A reported polymer counts as validated when the study gives a full-workflow recovery (digestion → analysis) for that polymer or its family.</p>
      ${row}
      <h4 class="sub-h">Most reported polymers</h4>
      <div class="tablewrap"><table class="small cov"><thead><tr><th>Polymer</th><th class="num">Reported in</th><th class="num">Full-workflow recovery</th>
        <th class="num">Partial only</th><th class="num">No recovery</th><th>Validated</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
      ${sized.length ? `<p class="small">Of <a href="#" data-ref="size|all">${sized.length} studies</a> with both a spike size and a reported particle size,
        <a href="#" data-ref="size|larger"><b>${larger.length}</b></a> spiked particles larger than the smallest particles they reported.</p>` : ''}</div>`));
  }

  // ---------------------------------------------------------------- reporting practices
  function practices(P) {
    const sc = quantiles(P.map(f => f.score));
    const share = item => pct(P.filter(f => good(f.qa[item])).length, P.length);
    out.append(tiles([['', P.length, 'studies'], ['', sc ? fmt(sc.median) : '–', `median practices reported (of ${itemsVocab.length})`],
      ['', share('blanks_procedural'), 'use procedural blanks'], ['', share('recovery_tested'), 'test spike recovery', null,
        `<a href="#qaqc?tab=recovery&pop=${pop}&r_scope=">${P.filter(f => f.rec.length).length} gave recovery values →</a>`],
      ['', pct(P.filter(f => f.qa.raw_data === 'full').length, P.length), 'share the full dataset']], P.length));
    const legendScale = `<p class="muted small scale"><i class="r1"></i>Yes / full <i class="r2"></i>Partial / qualitative <i class="r3"></i>Standard
      <i class="r4"></i>No <i class="r5"></i>Not reported</p>`;
    out.append(h(legendScale));
    const stack = h('<div class="stack"></div>');
    for (const [gi, grp] of [...new Set(itemsVocab.map(i => i.group))].entries()) {
      let rows = itemsVocab.filter(i => i.group === grp).map(it => {
        const vals = it.values.split('|').sort((a, b) => rank(a) - rank(b));
        return stackRow(it.code, it.label_en, it.definition, vals.map(v => [v, valueLabel(v), rank(v), P.filter(f => (f.qa[it.code] || 'nr') === v)]), P.length);
      }).join('');
      if (grp === 'Recovery and limits' && S) rows += stackRow('matrix', 'Matrix effects assessed', 'Whether the study assessed matrix interference',
        MATRIX.map(([lab, short_, r]) => [lab, short_, r, P.filter(f => f.matrix === lab)]), P.length);
      stack.append(h(`<div class="card" data-fold-default="${gi ? 'closed' : 'open'}"><h3>${esc(grp)}</h3>${rows}</div>`));
    }
    const byP = PERIODS.map(([p]) => [p, P.filter(f => f.period === p)]);
    stack.append(h(`<div class="card" data-fold-default="closed"><h3>Reporting over time</h3>
      <p class="muted small">Share of studies per publication period with a positive answer. Darker = higher share.</p>
      <div class="tablewrap"><table class="matrix trend"><thead><tr><th>Practice</th>${byP.map(([p, fs]) =>
        `<th>${esc(p)}<br><span class="muted small">n=${fs.length}</span></th>`).join('')}</tr></thead>
      <tbody>${itemsVocab.map(it => `<tr><td>${esc(it.label_en)}</td>${byP.map(([, fs]) => {
        if (!fs.length) return '<td></td>';
        const a = fs.filter(f => good(f.qa[it.code])).length / fs.length;
        return `<td class="heat" style="--a:${a.toFixed(2)}">${Math.round(100 * a)}%</td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div></div>`));
    out.append(stack);
  }

  if (toolbar) {
    root.querySelector('.toolbar').addEventListener('change', e => {
      if (e.target.name in q) q[e.target.name] = e.target.value;
      draw();
    });
    root.querySelector('#qaClear').addEventListener('click', () => {
      Object.assign(q, { group: '', design: '', tech: '' });
      draw();
    });
  }
  draw();
}
