// Shared data helpers: indexing the public dataset and small statistics.
// Used by the views. No DOM code here.

export const split = v => (v == null || v === '' ? [] : String(v).split(';').map(s => s.trim()).filter(Boolean));
export const num = v => (v === '' || v == null || isNaN(+v) ? null : +v);

export function countBy(items, key) {
  const m = new Map();
  for (const it of items) for (const k of [].concat(key(it)).filter(x => x != null && x !== '')) m.set(k, (m.get(k) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export function quantiles(values) {
  const v = values.filter(x => x != null && isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const at = p => {
    const i = (v.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
    return v[lo] + (v[hi] - v[lo]) * (i - lo);
  };
  return { n: v.length, min: v[0], q1: at(0.25), median: at(0.5), q3: at(0.75), max: v[v.length - 1] };
}

export function fmt(x, digits = 3) {
  if (x == null || !isFinite(x)) return '–';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1000) return Math.round(x).toLocaleString('en-US');
  return String(+x.toPrecision(digits));
}

export function fmtRange(q) {
  if (!q) return '–';
  return q.n >= 4 ? `${fmt(q.median)} (${fmt(q.q1)}–${fmt(q.q3)})` : `${fmt(q.median)}`;
}

// Build lookups once. `db` is the parsed mnp_public.json.
export function indexData(db) {
  const vocab = {};
  for (const [name, rows] of Object.entries(db.vocab)) vocab[name] = Object.fromEntries(rows.map(r => [r.code, r]));
  const byStudy = key => {
    const m = new Map();
    for (const r of db[key]) (m.get(r.study_id) || m.set(r.study_id, []).get(r.study_id)).push(r);
    return m;
  };
  const studies = db.studies.map(s => ({ ...s, year: num(s.year) }));
  // method_step codes are unique only within a stage (NONE exists for several stages)
  const stepVocab = {};
  for (const r of db.vocab.method_step) (stepVocab[r.stage] = stepVocab[r.stage] || {})[r.code] = r;
  return {
    meta: db.meta, vocab, stepVocab, studies,
    study: Object.fromEntries(studies.map(s => [s.study_id, s])),
    runs: db.instrument_runs, params: db.instrument_parameters, results: db.instrument_results,
    findings: db.polymer_findings, recovery: db.recovery_points, spans: db.spans,
    runsBy: byStudy('instrument_runs'), findingsBy: byStudy('polymer_findings'), recoveryBy: byStudy('recovery_points'),
    spansBy: byStudy('spans'), flags: Object.fromEntries(db.flags.map(f => [f.study_id, f])),
    groups: db.groups, occ: db.results, qaqc: db.qaqc,
    group: Object.fromEntries(db.groups.map(g => [g.group_id, g])),
    groupsBy: byStudy('groups'), resultsBy: byStudy('results'), qaqcBy: byStudy('qaqc'),
    refmat: db.reference_materials, refmatBy: byStudy('reference_materials'),
  };
}

// Human-readable label for a code in a vocabulary.
export function label(D, vocabName, code) {
  const r = D.vocab[vocabName] && D.vocab[vocabName][code];
  return r ? (r.label_en || code) : code;
}

// Label of a pipeline step within its stage: physical / removal / separation / analysis.
export function stepLabel(D, stage, code) {
  const r = D.stepVocab[stage] && D.stepVocab[stage][code];
  return r ? r.label_en : label(D, 'method_step', code);
}

// Short label (e.g. "µ-FTIR") where the vocabulary has one.
export function short(D, vocabName, code) {
  const r = D.vocab[vocabName] && D.vocab[vocabName][code];
  return r ? (r.short_label || r.label_en || code) : code;
}

// Compact axis numbers: 0.01, 0.1, 1, 10, 100, 1k, 10k, 100k.
export function tick(x) {
  if (x >= 1e6) return `${x / 1e6}M`;
  if (x >= 1e3) return `${x / 1e3}k`;
  return String(+x.toPrecision(3));
}

// Polymer codes a study counts as present in its samples (unqualified detections).
export const samplePolymers = s => split(s.polymers_in_samples);

// A polymer query matches a code or any of its descendants (PE matches PE-LD, PE-HD ...).
export function polymerMatches(D, code, wanted) {
  let c = code;
  while (c) {
    if (c === wanted) return true;
    c = D.vocab.polymer[c] && D.vocab.polymer[c].parent;
  }
  return false;
}

// ---------------------------------------------------------------- occurrence results
// Non-detects and below-limit results never contribute a value (a blank or non-detect is not zero).
export const NON_DETECT = new Set(['not_detected', 'below_detection', 'below_quantification']);

// Central value of a result and which statistic it is: median > mean > geometric mean > reported value.
// Detection frequency (% of samples) uses pct_positive when no central value is given.
export function centralValue(r) {
  if (NON_DETECT.has(r.evidence_status)) return null;
  for (const [k, stat] of [['median', 'median'], ['mean', 'mean'], ['geometric_mean', 'geometric mean'], ['reported_value', 'reported value']]) {
    const v = num(r[k]);
    if (v != null) return { v, stat };
  }
  if (r.unit === 'pct_of_samples' && num(r.pct_positive) != null) return { v: num(r.pct_positive), stat: '% positive' };
  return null;
}

// Short text of a result as reported: "12.3 ± 4.1 (mean ± SD)", "5.2 (1.1–9.8, median, IQR)", "3/10 positive" …
export function resultText(r) {
  const n = k => num(r[k]);
  const parts = [];
  if (NON_DETECT.has(r.evidence_status)) parts.push(r.evidence_status === 'not_detected' ? 'not detected' : r.evidence_status.replace(/_/g, ' '));
  if (n('mean') != null) parts.push(`${fmt(n('mean'))}${n('sd') != null ? ' ± ' + fmt(n('sd')) + ' SD' : n('se') != null ? ' ± ' + fmt(n('se')) + ' SE' : ''} (mean)`);
  if (n('median') != null) parts.push(`${fmt(n('median'))}${n('q1') != null && n('q3') != null ? ` (IQR ${fmt(n('q1'))}–${fmt(n('q3'))})` : ''} (median)`);
  if (n('geometric_mean') != null) parts.push(`${fmt(n('geometric_mean'))} (geometric mean)`);
  if (n('reported_value') != null && !parts.length) parts.push(`${fmt(n('reported_value'))} (reported)`);
  if (n('min') != null && n('max') != null) parts.push(`range ${fmt(n('min'))}–${fmt(n('max'))}`);
  else if (n('max') != null) parts.push(`max ${fmt(n('max'))}`);
  else if (n('min') != null) parts.push(`min ${fmt(n('min'))}`);
  if (n('n_positive') != null && n('n_analysed') != null) parts.push(`${n('n_positive')}/${n('n_analysed')} positive`);
  else if (n('pct_positive') != null) parts.push(`${fmt(n('pct_positive'))}% positive`);
  return parts.join(' · ') || '–';
}

// Qualifier tags shown next to a value (paper-reported qualifiers and how the value was obtained).
export function resultTags(r) {
  const t = [];
  if (r.evidence_status && !['confirmed', ...NON_DETECT].includes(r.evidence_status)) t.push(r.evidence_status.replace(/_/g, ' '));
  if (r.source_type === 'paper_figure' || /approximate/.test(r.summary_level)) t.push('from figure');
  if (r.source_type === 'computed') t.push('computed');
  if (r.blank_corrected === 'yes') t.push('blank-corrected');
  return t;
}
