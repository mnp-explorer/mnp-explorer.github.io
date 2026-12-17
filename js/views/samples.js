// Samples: organisms and tissues, and human sample classes and matrices.
import { page, subtabs } from './shared.js';
import { figurePanel, fig2, fig3 } from './figures.js';

export default function samples(root, D, params) {
  const tab = params.get('tab') === 'non_human' ? 'non_human' : 'human';   // human first: the site is about human exposure
  const s = page(root, 'Samples', 'Which human matrices and organism tissues were sampled, and whether results were given as particle counts, polymer mass, both or neither. Occurrence studies only.');
  subtabs(s, 'samples', [['human', 'Human', 'Sample class → matrix'], ['non_human', 'Non-human biota', 'Organism group → tissue']], tab);
  figurePanel(s, D, params, 'samples', (box, F, D2, st, go) => {
    st.tab = tab;
    if (tab === 'human') fig3(box, F, D2, st, go); else fig2(box, F, D2, st, go);
  });
}
