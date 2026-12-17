// Occurrence: the reported values by organ, matrix and polymer, then reporting metrics and units.
import { h } from '../ui.js';
import { page, subtabs, card, countTable, popColumns, withSections } from './shared.js';
import values from './occurrence.js';

export default function occurrencePage(root, D, params) {
  const tab = params.get('tab') === 'units' ? 'units' : 'values';   // reported values first
  const s = page(root, 'Occurrence', 'What the occurrence studies reported, in which units, and the values themselves.');
  subtabs(s, 'occurrence', [['values', 'Reported values', 'By organ, matrix and polymer'], ['units', 'Metrics and units', 'Count, mass, units, weight basis']], tab);
  if (tab === 'values') { values(s, D, params); return; }
  const stack = h('<div class="stack"></div>');
  s.append(stack);
  withSections(stack, S => {
    const occ = popColumns(D).map(c => ({ ...c, ids: c.ids.filter(i => D.study[i].evidence_scope !== 'methods_only') }));
    stack.append(h('<p class="small more-link">The count / mass / both / neither split for each matrix and tissue is on <a href="#samples">Samples →</a></p>'));
    S.units.forEach((t, i) => {
      const c = card(t.title, t.note, { open: i === 0 });
      const cols = t.den ? occ.map(o => ({ ...o, ids: o.ids.filter(i => t.den.includes(i)) })) : occ;
      c.append(countTable(D, t.first, t.rows, cols));
      stack.append(c);
    });
  });
}
