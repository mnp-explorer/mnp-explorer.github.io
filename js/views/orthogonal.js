// Orthogonal methods: technique combinations, the same-sample orthogonal studies, and other count–mass links.
import { h, esc } from '../ui.js';
import { page, card, countTable, withSections } from './shared.js';
import { figurePanel, fig6 } from './figures.js';

const REL = { same_specimen: 'Same specimens', overlapping_subset: 'Shared subset of samples', same_specimen_divided: 'Same specimen, divided', same_particles_estimated: 'Same particles (mass estimated)', subset_of_mass_cohort: 'Subset of the mass cohort', different_samples: 'Different samples', not_paired: 'Not paired' };
const CMP = { agreement: 'Polymer identification agreed', partial_agreement: 'Partial agreement', disagreement: 'Disagreement', no_direct_comparison: 'No direct comparison', not_recorded: 'No mass vs count comparison' };

export default function orthogonal(root, D, params) {
  const s = page(root, 'Orthogonal methods', 'Which particle and mass methods were used together, and whether on the same sample.');
  s.append(h(`<details class="defs-fold"><summary>What counts as orthogonal</summary><p class="small muted"><b>Orthogonal</b> means a mass-quantifying
    method and a chemically specific particle method (FTIR, Raman, LDIR or O-PTIR) applied to the same biological sample: divided specimens,
    aliquots, size fractions or overlapping subsets. A different batch or a pooled cohort sample does not count.</p></details>`));
  figurePanel(s, D, params, 'orthogonal', (box, F, D2, st, go) => {
    fig6(box, F, D2, st, go);
    const pop = st.pop || 'human', popName = pop === 'human' ? 'Human' : 'Non-human biota';
    const wrap = h('<div class="stack"></div>');
    box.append(wrap);   // after the figure and its selected-study list
    withSections(wrap, S => {
      const o = S.ortho.filter(r => r.pop === pop), ids = f => o.filter(f).map(r => r.id);
      const group = (title, key, names) => [{ section: title }, ...Object.entries(names).map(([v, n]) => ({ label: n, ids: ids(r => r[key] === v) })).filter(r => r.ids.length)];
      const cols = [{ name: `${popName} orthogonal studies`, ids: o.map(r => r.id) }];
      const sum = card(`The ${o.length} ${popName.toLowerCase()} orthogonal studies at a glance`, 'n (%) of these studies.', { open: false });
      sum.append(countTable(D2, 'Feature', [
        { section: 'Particle-based method paired with thermal MS' }, ...['LDIR', 'FTIR', 'Raman'].map(m => ({ label: m, ids: ids(r => r.family === m) })),
        ...group('Sample relationship', 'relationship', { same_specimen: REL.same_specimen, overlapping_subset: REL.overlapping_subset }),
        ...group('Comparison between methods', 'comparison', CMP),
        { section: 'Concentrations per sample mass or volume' },
        { label: 'Count and mass', ids: ids(r => r.count && r.mass) }, { label: 'Mass only', ids: ids(r => !r.count && r.mass) },
        { label: 'Count only', ids: ids(r => r.count && !r.mass) }, { label: 'Neither', ids: ids(r => !r.count && !r.mass) },
      ].filter(r => r.section || r.ids.length), cols));
      wrap.append(sum);
      const studyList = (title, note, rows, withComparison) => {
        const c = card(`${title} (${rows.length})`, note, { open: false });
        const t = h(`<div class="tablewrap"><table class="small ortho-table"><thead><tr><th>Study</th><th>Particle method</th><th>Sample relationship</th>${withComparison ? '<th>Comparison</th>' : ''}<th>Count conc.</th><th>Mass conc.</th><th>Note</th></tr></thead><tbody></tbody></table></div>`);
        for (const r of [...rows].sort((a, b) => D2.study[a.id].label.localeCompare(D2.study[b.id].label))) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td><button type="button" class="linklike"><b>${esc(D2.study[r.id].label)}</b></button></td><td>${esc(r.particle || '–')}</td><td>${esc(REL[r.relationship] || r.relationship || '–')}</td>${withComparison ? `<td>${esc(CMP[r.comparison] || '–')}</td>` : ''}<td>${r.count ? 'yes' : '–'}</td><td>${r.mass ? 'yes' : '–'}</td><td>${esc(r.note || '–')}</td>`;
          tr.querySelector('button').addEventListener('click', () => D2.openStudy(r.id));
          t.querySelector('tbody').append(tr);
        }
        c.append(t);
        wrap.append(c);
      };
      studyList(`${popName} orthogonal studies`, 'Select a study for its samples, results and methods.', o, true);
      // thermal MS + a particle method in one study, not on the same sample (the hollow-dot columns)
      const WHY = { different_samples: 'Different samples', same_sample_not_determinable: 'Same sample not determinable',
        thermal_MS_not_coded_mass_quantifying: 'Thermal MS not used to quantify mass', no_FTIR_Raman_LDIR_OPTIR: 'No FTIR, Raman, LDIR or O-PTIR',
        method_requirement_not_met: 'Method requirement not met', not_eligible_other: 'Other reason' };
      const link = Object.fromEntries(S.links.map(r => [r.id, r]));
      const apart = Object.entries(F.studies).filter(([, x]) => x.pop === pop && !x.orth && /^Thermal MS/.test(x.combo) && x.combo.includes(' + ')).map(([id]) => id);
      // plus studies that reported mass estimated from particle counts (no mass method), so every count + mass study is listed
      const estimated = S.links.filter(r => r.pop === pop && !apart.includes(r.id)).map(r => r.id);
      const conc = (id, k) => F.pairs.some(p => p[0] === id && (p[4] === k || p[4] === 'Both'));
      const c2 = card(`Different types, not the same sample (${apart.length})${estimated.length ? ` and mass estimated from particles (${estimated.length})` : ''}`,
        'Thermal MS and a particle method used in the same study, but not on the same sample; and studies whose mass was calculated from particle size and density. Neither meets the definition above.', { open: false });
      const t2 = h(`<div class="tablewrap"><table class="small ortho-table"><thead><tr><th>Study</th><th>Techniques</th><th>Why not orthogonal</th><th>Count conc.</th><th>Mass conc.</th><th>Note</th></tr></thead><tbody></tbody></table></div>`);
      const sortL = a => a.sort((x, y) => D2.study[x].label.localeCompare(D2.study[y].label));
      for (const id of [...sortL(apart), ...sortL(estimated)]) {
        const l = link[id], why = l ? (REL[l.relationship] || l.relationship) : WHY[((D2.flags || {})[id] || {}).orthogonal_status] || '–';
        const tr = document.createElement('tr');
        tr.innerHTML = `<td><button type="button" class="linklike"><b>${esc(D2.study[id].label)}</b></button></td><td>${esc(F.studies[id].combo)}</td><td>${esc(why)}</td><td>${conc(id, 'Count') ? 'yes' : '–'}</td><td>${conc(id, 'Mass') ? 'yes' : '–'}</td><td>${esc((l && l.note) || '–')}</td>`;
        tr.querySelector('button').addEventListener('click', () => D2.openStudy(id));
        t2.querySelector('tbody').append(tr);
      }
      c2.append(t2);
      wrap.append(c2);
    });
  });
}
