// Home: what the platform is, what each page answers, the evidence base at a glance, and the
// citation strip, and a folded About section (scope, team, feedback, accessibility, licence, versions).
import { split } from '../../script/summaries.js';
import { esc, h } from '../ui.js';

const PAGES = [   // same order as the main menu: [hash, name, question, what it shows]
  ['overview', 'Overview', 'What does the evidence base cover?', 'Who was studied, when, with which design, and how methods were validated.'],
  ['geography', 'Geography', 'Where were specimens collected?', 'Sampling countries of human and non-human studies, by region.'],
  ['samples', 'Samples', 'Which human matrices and organisms were studied?', 'Sample class → matrix and organism → tissue, with count or mass reporting.'],
  ['workflows', 'Workflows', 'How were samples digested, cleaned up and analysed?', 'Digestion → clean-up → detection, complete pathways and instrument settings.'],
  ['occurrence', 'Occurrence', 'What concentrations were reported, and in which units?', 'Count and mass metrics, units and weight basis, and the values by organ or matrix.'],
  ['orthogonal', 'Orthogonal', 'Were particle and mass methods applied to the same sample?', 'Technique combinations and the same-sample orthogonal studies.'],
  ['qaqc', 'QA/QC', 'How were methods validated and quality controlled?', 'Reference materials, spike recovery, blanks, limits and data availability.'],
  ['data', 'Data', 'What is the site built from?', 'The dataset in brief, and how to request the data.'],
];

const SITE = 'https://mnp-explorer.github.io/';
export const REPO = 'https://github.com/mnp-explorer/mnp-explorer.github.io';
// Feedback goes to public GitHub Issues through pre-filled forms (a GitHub account is needed; no e-mail address is published)
export const issueLink = (title, body) => `${REPO}/issues/new?${new URLSearchParams({ title, body })}`;
const FEEDBACK = [
  ['Report a data error', '[Data] ', 'Study (DOI or label):\nPage and section:\nWhat looks wrong:\nWhat the paper reports (page or table):\n'],
  ['Suggest a missing study', '[Study] ', 'DOI:\nWhy it fits the scope (biological samples, MNP analysis):\n'],
  ['Accessibility problem', '[Accessibility] ', 'Page and section:\nWhat you tried to do:\nBrowser, device and assistive technology (if any):\n'],
  ['General feedback or question', '[Feedback] ', ''],
];
// authors and affiliations as in the review manuscript (* corresponding author)
const TEAM = [
  ['Yeongkwon Son*', 'Department of Epidemiology, Biostatistics & Environmental Health, School of Public Health, University of Nevada, Reno, Reno, NV 89557, USA'],
  ['Monica Arienzo', 'Division of Atmospheric Sciences, Desert Research Institute, Reno, NV 89512, USA'],
  ['David Kim', 'ExxonMobil Biomedical Sciences Inc., Spring, TX, USA'],
  ['Michaël Dermience', 'Advanced Characterization Science and Discovery, ExxonMobil Petroleum & Chemical BV, Antwerp, Belgium'],
  ['Yongcheng Li', 'Department of Epidemiology, Biostatistics & Environmental Health, School of Public Health, University of Nevada, Reno, Reno, NV 89557, USA'],
];
const REVIEW_CITATION = 'Son Y, Arienzo M, Kim D, Dermience M, Li Y. From detection to dose in human micro- and nanoplastic exposure assessment through an evidence map of analytical workflows. In preparation.';
const CITATION = D => `Son Y, Arienzo M, Kim D, Dermience M, Li Y. MNP Bio-Method Explorer: current evidence on micro- and nanoplastics analysis methods in human and biological samples, for exposure assessment and health studies. Version ${D.meta.dataset_version}. ${String(D.meta.built).slice(0, 4)}. ${SITE}`;

export default function home(root, D, params) {
  const S = D.studies;
  const occ = S.filter(s => s.evidence_scope !== 'methods_only').length;
  const human = S.filter(s => s.population === 'human').length;
  const years = S.map(s => s.year).filter(Boolean);
  const countries = new Set(S.flatMap(s => split(s.countries)).filter(c => c !== 'INTL'));
  const n = v => Number(v).toLocaleString('en-US');
  // each tile opens the page that shows the same number
  const stat = (v, t, href, where, sub = '') => `<a class="kpi" href="${href}" title="${esc(where)}"><b>${esc(v)}</b><span>${esc(t)}</span>${sub ? `<span class="split">${esc(sub)}</span>` : ''}<span class="go">${esc(where)} →</span></a>`;
  const show = params && params.get('show');

  root.append(h(`<section class="home">
    <h2 class="sr-only">Home</h2>
    <div class="hero card">
      <p class="lead">The <b>MNP Bio-Method Explorer</b> shares the current evidence on how micro- and nanoplastics (MNPs) are
        measured in human tissues and fluids — sample preparation, analysis, quality control and the concentrations reported —
        to support <b>exposure assessment and health studies</b>.</p>
      <p>Studies of animals, plants and food are included as supporting evidence: their methods carry over to human samples,
        and they show exposure through the diet and the food chain.</p>
      <p class="disclaimer">Methods and values are summarised as reported by the studies. They are not validated protocols,
        regulatory references or health-risk estimates; read them with the original publications.</p>
    </div>

    <h3>Evidence at a glance</h3>
    <div class="kpis home-kpis">
      ${stat(S.length, 'studies', '#overview', 'Overview', `${human} human · ${S.length - human} non-human`)}
      ${stat(occ, 'with occurrence data', '#occurrence', 'Occurrence')}
      ${stat(n(D.occ.length), 'occurrence results', '#data', 'Data')}
      ${(() => { const rv = D.recovery.filter(r => r.value_pct !== '' && r.value_pct != null && isFinite(+r.value_pct)), hv = rv.filter(r => D.study[r.study_id].population === 'human').length;
        return stat(n(rv.length), 'recovery values', '#qaqc?tab=recovery&r_scope=', 'QA/QC: recovery', `${n(hv)} human · ${n(rv.length - hv)} non-human`); })()}
      ${stat(countries.size, 'countries', '#geography', 'Geography')}
      ${stat(years.length ? `${Math.min(...years)}–${Math.max(...years)}` : '–', 'publication years', '#overview', 'Overview')}
    </div>

    <h3>What you can explore</h3>
    <div class="pages">${PAGES.map(([k, name, q, what]) => `
      <a class="card page-card" href="#${k}"><b>${esc(name)}</b>
        <span class="q">${esc(q)}</span><span class="muted small">${esc(what)}</span></a>`).join('')}
    </div>

    <div class="card home-strip">
      <p class="cite"><span class="muted small">Cite as:</span> ${esc(CITATION(D))}</p>
      <p class="cite small"><span class="muted">and the review:</span> ${esc(REVIEW_CITATION)}</p>
      <p class="small"><a href="#home?show=team" data-about="team">Team</a> · <a href="#home?show=feedback" data-about="feedback">Feedback</a> ·
        <a href="#home?show=accessibility" data-about="accessibility">Accessibility</a> · <a href="#home?show=licence" data-about="licence">Licence</a> ·
        <a href="#home?show=versions" data-about="versions">Version history</a></p>
    </div>

    <details class="card about" id="about"><summary><b>About this site</b> <span class="muted small">· scope, team, feedback, accessibility, licence, versions</span></summary>
      <h4 class="sub-h">Scope</h4>
      <p>Primary studies that analysed MNPs in biological samples, published up to September 2026. Studies with untreated samples
        (${occ}) give method and occurrence evidence; studies of spiked, dosed or exposed samples or model particles (${S.length - occ})
        give method evidence only and are marked <span class="badge">Methods only</span>.</p>

      <h4 class="sub-h" id="about-team">Team</h4>
      <ul class="team">${TEAM.map(([nm, a]) => `<li><b>${esc(nm)}</b> <span class="muted">${esc(a)}</span></li>`).join('')}</ul>
      <p class="small muted">* Corresponding author.</p>

      <h4 class="sub-h" id="about-feedback">Feedback</h4>
      <p>Corrections and suggestions are welcome through pre-filled forms on <a href="${REPO}/issues" target="_blank" rel="noopener">GitHub Issues<span class="sr-only"> (opens in a new tab)</span></a>
        (free account needed; messages are public). Please include the DOI of the study.</p>
      <p class="feedback">${FEEDBACK.map(([t, pre, body]) =>
        `<a class="btn" href="${esc(issueLink(pre, body))}" target="_blank" rel="noopener">${esc(t)}<span class="sr-only"> (opens GitHub in a new tab)</span></a>`).join(' ')}</p>

      <h4 class="sub-h" id="about-accessibility">Accessibility</h4>
      <p>The site aims to meet <a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener">WCAG 2.2<span class="sr-only"> (opens in a new tab)</span></a> level AA: it works with a
        keyboard and screen readers, reflows to narrow screens and 400% zoom, and uses a colour-blind-safe palette (Okabe–Ito) with values
        also given as text. Every chart element opens a list of its studies. On phones some
        charts show general trends only. Please report problems with the
        <a href="${esc(issueLink('[Accessibility] ', FEEDBACK[2][2]))}" target="_blank" rel="noopener">accessibility form<span class="sr-only"> (opens in a new tab)</span></a>.</p>

      <h4 class="sub-h" id="about-licence">Licence</h4>
      <p>Code: <a href="LICENSE" target="_blank" rel="noopener">MIT Licence<span class="sr-only"> (opens in a new tab)</span></a>. Any use of the data or summary results must include the citation above.</p>

      <h4 class="sub-h" id="about-versions">Version history</h4>
      <ul class="versions">
        <li><b>v2.4.4</b> (2026-12-15) — organised like the review (one page per section, table or figure); focus on human exposure
          assessment; data from the locked v2.4.4 release only; Method finder removed (Workflows shows the pathways per sample group).</li>
        <li><b>v2.1</b> (2026-09-29) — Orthogonal methods page; QA/QC reference-material classes and recovery coverage; Occurrence by
          organism and organ; accessibility review; feedback through GitHub Issues.</li>
        <li><b>v2.0</b> (2026-09-27) — merged dataset of 432 studies; sample groups and occurrence results; methods-only studies marked.</li>
        <li><b>v1</b> (2026-09-22) — 258 studies; method finder, workflows, instruments and validation.</li>
      </ul>
    </details>
  </section>`));
  const open = key => {
    const d = root.querySelector('#about'); d.open = true;
    requestAnimationFrame(() => root.querySelector(`#about-${key}`)?.scrollIntoView({ block: 'start' }));
  };
  root.querySelectorAll('[data-about]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(a.dataset.about); }));
  if (show) { open(show); history.replaceState(null, '', '#home'); }   // a link opened it; the next visit starts folded again
}
