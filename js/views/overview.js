// Overview: who was studied, in what kind of study, how large, and when. Methods, samples, places and QA/QC
// have their own pages; this page only links to them.
import { page, card, countTable, popColumns, withSections, opensStudies, POPS } from './shared.js';
import { esc, h } from '../ui.js';

const SIZE_BINS = [['1–9 samples', 1, 9], ['10–29 samples', 10, 29], ['30–99 samples', 30, 99], ['100 or more samples', 100, Infinity]];

// Largest sample group of each study (samples analysed); '' when no group states its size.
function largestGroup(D) {
  const out = {};
  for (const g of D.groups) {
    const n = Number(g.n_samples);
    if (g.n_samples !== '' && isFinite(n) && n > 0) out[g.study_id] = Math.max(out[g.study_id] || 0, n);
  }
  return out;
}

function yearChart(D) {
  const S = D.studies.filter(s => s.year);
  const y0 = Math.min(...S.map(s => s.year)), y1 = Math.max(...S.map(s => s.year)), FROM = 2016;
  // one bar for the few early studies, then one bar per year
  const years = [FROM - 1, ...Array.from({ length: y1 - FROM + 1 }, (_, i) => FROM + i)];
  const name = y => (y < FROM ? `${y0}–${FROM - 1}` : String(y));
  const inBar = (s, y) => (y < FROM ? s.year < FROM : s.year === y);
  const by = (y, p) => S.filter(s => inBar(s, y) && s.population === p).map(s => s.study_id);
  const max = Math.max(...years.map(y => S.filter(s => inBar(s, y)).length));
  const c = card('Publication year', `Studies per year, ${y0}–${y1} (${y1} until September). Select a bar segment to list its studies.`, { open: false });
  c.append(h(`<div class="figlegend"><span><i style="background:var(--oi-human)"></i>Human</span><span><i style="background:var(--oi-nonhuman)"></i>Non-human biota</span></div>`));
  const chart = h('<div class="yearbars" role="group" aria-label="Studies per publication year"></div>');
  for (const y of years) {
    const col = h(`<div class="yb"><div class="stack-col"></div><span class="yl">${name(y)}</span></div>`);
    const st = col.querySelector('.stack-col');
    const total = by(y, 'human').length + by(y, 'non_human').length;
    st.title = `${name(y)}: ${total} studies`;
    for (const [p, pname] of [...POPS].reverse()) {
      const ids = by(y, p);
      if (!ids.length) continue;
      const seg = h(`<button type="button" class="seg ${p}" style="height:${(100 * ids.length / max).toFixed(2)}%" title="${name(y)} · ${esc(pname)}: ${ids.length}"
        aria-label="${name(y)}, ${esc(pname)}: ${ids.length} studies"></button>`);
      st.append(opensStudies(D, seg, ids, `${name(y)} · ${pname}`));
    }
    if (total) st.prepend(h(`<span class="yn">${total}</span>`));
    chart.append(col);
  }
  c.append(chart);
  return c;
}

export default function overview(root, D) {
  const S = D.studies, human = S.filter(s => s.population === 'human');
  const humanOcc = human.filter(s => s.evidence_scope === 'occurrence').length;
  const s = page(root, 'Overview', `Who was studied, in what kind of study, how large, and when. Human studies make up
    <b>${human.length} of ${S.length}</b> (${Math.round(100 * human.length / S.length)}%), and ${humanOcc} of them reported occurrence data.
    <span class="ref-hint">Click any number to list its studies.</span>`);
  const stack = h('<div class="stack"></div>');
  s.append(stack);
  withSections(stack, X => {
    const cols = popColumns(D);
    const role = X.table1.slice(X.table1.findIndex(r => r.section === 'Role in this review'), X.table1.findIndex(r => r.section === 'Publication year'));
    const d = Object.fromEntries(X.design.map(r => [r.label, r.ids]));
    const field = [...new Set([...(d['Human biomonitoring'] || []), ...(d['Environmental survey'] || [])])];
    const size = largestGroup(D);
    const occ = S.filter(x => x.evidence_scope === 'occurrence').map(x => x.study_id);
    const rows = [
      { section: 'Role in this review' }, ...role.filter(r => !r.section),
      { section: 'Study design (a study can have more than one)' },
      { label: 'Field sampling (human biomonitoring or environmental survey)', ids: field },
      ...['Method development', 'Spiked sample study', 'Validation', 'Other'].map(k => ({ label: k, ids: d[k] || [] })),
      { section: 'Size of the largest sample group (occurrence studies)' },
      ...SIZE_BINS.map(([label, lo, hi]) => ({ label, ids: occ.filter(id => size[id] >= lo && size[id] <= hi), den: occ })),
      { label: 'Not stated', ids: occ.filter(id => !size[id]), den: occ },
    ];
    const t = card('Studies in the review', 'n (%) of the studies in each column; sample-group sizes as a share of the occurrence studies.');
    t.append(countTable(D, 'Characteristic', rows, cols));
    t.append(h(`<details class="defs-fold"><summary>What the rows mean</summary><dl class="defs">
      <dt>Occurrence and methods analysis</dt><dd>Untreated biological samples: the study gives occurrence values and method evidence.</dd>
      <dt>Methods analysis only</dt><dd>Spiked, dosed or exposed samples, or model particles: method evidence only.</dd>
      <dt>Field sampling</dt><dd>Samples collected from people (biomonitoring) or from organisms in the environment or food (survey).</dd>
      <dt>Spiked sample study / Validation</dt><dd>Known particles added to samples to test a method, or a formal method validation.</dd>
      <dt>Largest sample group</dt><dd>Number of samples analysed in the study's largest sample group, as reported; groups of one study can overlap, so they are not summed.</dd></dl></details>`));
    t.append(h(`<p class="small more-link">How methods were validated (recovery tests, reference materials, blanks and limits): <a href="#qaqc">QA/QC →</a></p>`));
    stack.append(t);
    stack.append(yearChart(D));
  });
}
