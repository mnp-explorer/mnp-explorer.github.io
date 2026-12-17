// Data: what the site is built from, in brief, and how to get the data behind it.
// No tables, code lists or download links: the supplementary Excel file is available on request until it is finalised.
import { esc, h } from '../ui.js';
import { issueLink } from './home.js';
import { page } from './shared.js';

export default function data(root, D) {
  const v = D.meta.dataset_version;
  const n = x => x.toLocaleString('en-US');
  const human = D.studies.filter(s => s.population === 'human').length;
  const occ = D.studies.filter(s => s.evidence_scope !== 'methods_only').length;
  const rec = D.recovery.filter(r => r.value_pct !== '' && r.value_pct != null && isFinite(+r.value_pct)).length;
  const request = issueLink('[Data request] ', 'Please send the supplementary Excel file (dataset version ' + v + ').\nName and affiliation:\nIntended use:\n');
  const s = page(root, 'Data', `Every chart and number on this site comes from one dataset (version ${esc(v)}), extracted from
    ${n(D.studies.length)} studies on micro- and nanoplastics in human and biological samples.`);
  s.append(h(`<div class="stack">
    <div class="card">
      <ul class="reading">
        <li><b>${n(D.studies.length)} studies</b>: ${n(human)} human and ${n(D.studies.length - human)} non-human; ${n(occ)} reported occurrence data.</li>
        <li><b>${n(D.occ.length)} occurrence results</b>: concentrations, detection frequencies and particle statistics per sample group.</li>
        <li><b>${n(rec)} recovery values</b>, plus reference materials and QA/QC reporting for every study.</li>
      </ul>
      <p class="small muted">Values are as reported by the studies. Values from different methods, size ranges and units are not directly comparable.</p>
    </div>
    <div class="card">
      <h3>Getting the data</h3>
      <p>The supplementary Excel file of the review is available on request from the team:
        <a href="${esc(request)}" target="_blank" rel="noopener">send a data request<span class="sr-only"> (opens GitHub in a new tab)</span></a>
        or see <a href="#home?show=team">Team</a>. A download link will be added here once the file is final.</p>
      <p class="small muted">Any use of the data or summary results must cite the review (citation on the <a href="#home">Home</a> page).</p>
    </div>
  </div>`));
}
