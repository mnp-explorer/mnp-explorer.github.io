// QA/QC: reference materials, recovery tests and reporting practices. Each tab has one filter bar and one summary row
// at the top; colours follow the review figures (Okabe-Ito, see css .qaqc).
import { h } from '../ui.js';
import { page, subtabs, withSections } from './shared.js';
import validation from './validation.js';
import qaqc from './qaqc.js';

export default function qa(root, D, params) {
  const tab = ['recovery', 'practices'].includes(params.get('tab')) ? params.get('tab') : 'materials';
  const s = page(root, 'QA/QC', 'How methods were validated and quality was controlled. <span class="ref-hint">Click any number, bar or segment to list its studies.</span>');
  s.classList.add('qaqc');
  subtabs(s, 'qaqc', [['materials', 'Reference materials', 'What was used, and for what'], ['recovery', 'Recovery', 'Spike tests and coverage'], ['practices', 'Reporting practices', 'Blanks, limits, identification']], tab);
  // Human / non-human switch, shared by all three tabs (as on the other pages); human first
  const pop = params.get('pop') === 'non_human' ? 'non_human' : 'human';
  const sw = h('<div class="figctl"><div class="figchips" role="group" aria-label="Studies"><span class="muted small">Studies</span></div></div>');
  for (const [v, t] of [['human', 'Human'], ['non_human', 'Non-human biota']]) {
    const b = h(`<button type="button" class="${v === pop ? '' : 'ghost'}" aria-pressed="${v === pop}">${t}</button>`);
    b.addEventListener('click', () => { const u = new URLSearchParams(location.hash.split('?')[1] || ''); u.set('pop', v); u.set('tab', tab); location.hash = `qaqc?${u}`; });
    sw.firstChild.append(b);
  }
  s.append(sw);
  const body = h('<div></div>');
  s.append(body);
  withSections(body, S => {
    if (tab === 'recovery') {
      // coverage first (open), then the recovery values with their own filters (box plots folded)
      const values = h('<div></div>'), coverage = h('<div></div>');
      body.append(coverage, values);
      qaqc(coverage, D, params, 'recovery', { toolbar: false, S, pop });
      validation(values, D, params, { pop });
    }
    else qaqc(body, D, params, tab, { S, pop });
  });
}
