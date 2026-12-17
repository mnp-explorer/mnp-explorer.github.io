// Small shared pieces of the V5 pages: sub-tabs, study-count tables and the study popover.
import { split, label, short } from '../../script/summaries.js';
import { esc, h } from '../ui.js';
import { showPopover, closePopover, smallScreen } from '../popover.js';

export const POPS = [['human', 'Human'], ['non_human', 'Non-human biota']];
export const uniq = a => [...new Set(a)];
export const pct = (n, d) => (d ? `${(100 * n / d).toFixed(1)}%` : '–');

export function page(root, title, intro) {
  const s = h(`<section class="v5"><h2>${esc(title)}</h2><p class="muted">${intro}</p></section>`);
  root.append(s);
  return s;
}

export function subtabs(root, base, tabs, current) {
  root.append(h(`<nav class="figtabs subtabs" aria-label="Sections">${tabs.map(([k, t, sub]) =>
    `<a href="#${base}?tab=${k}"${k === current ? ' aria-current="true"' : ''}><b>${esc(t)}</b><span>${esc(sub)}</span></a>`).join('')}</nav>`));
}

const studyRows = (D, ids) => ids.map(id => D.study[id]).filter(Boolean)
  .sort((a, b) => (b.year || 0) - (a.year || 0) || a.label.localeCompare(b.label))
  .map(s => ({ id: s.study_id, study: s.label, matrix: split(s.finder_groups).join(', '),
    value: split(s.techniques).map(c => short(D, 'method_step', c)).join(', ') || '–', attribution: '' }));

// Make an element open the list of the given studies when clicked.
export function opensStudies(D, el, ids, title) {
  el.addEventListener('click', e => {
    e.stopPropagation();
    closePopover();
    if (smallScreen()) return;
    showPopover(el, { title, rows: studyRows(D, ids), valueHead: 'Analysis', summary: `<b>${ids.length} studies</b>` }, D.openStudy);
  });
  return el;
}

// A button showing a study count; it opens the list of those studies.
export function countButton(D, ids, title, text) {
  const b = h(`<button type="button" class="linklike count">${esc(text)}</button>`);
  if (!ids.length) b.disabled = true;
  return opensStudies(D, b, ids, title);
}

// rows: [{label, ids} | {section}] ; columns: [{name, ids (denominator set)}]
export function countTable(D, first, rows, columns, { percent = true, heads = true } = {}) {
  const sets = columns.map(c => new Set(c.ids));
  const wrap = h(`<div class="tablewrap"><table class="counts"><thead><tr><th>${esc(first)}</th>${columns.map(c =>
    `<th class="num">${esc(c.name)}${heads ? `<br><span class="muted small">n = ${c.ids.length}</span>` : ''}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`);
  const body = wrap.querySelector('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    if (r.section) { tr.className = 'sec'; tr.innerHTML = `<th colspan="${columns.length + 1}">${esc(r.section)}</th>`; body.append(tr); continue; }
    tr.innerHTML = `<td>${esc(r.label)}</td>`;
    columns.forEach((c, i) => {
      const hit = r.ids.filter(id => sets[i].has(id));
      const td = document.createElement('td');
      td.className = 'num';
      const den = r.den ? r.den.filter(id => sets[i].has(id)).length : c.ids.length;
      const text = percent ? `${hit.length} (${pct(hit.length, den)})` : String(hit.length);
      if (hit.length) td.append(countButton(D, hit, `${r.label} · ${c.name}`, text));
      else td.innerHTML = '<span class="muted">–</span>';
      tr.append(td);
    });
    body.append(tr);
  }
  return wrap;
}

export function card(title, note, { open = true, wide = false } = {}) {
  return h(`<div class="card${wide ? ' wide' : ''}" data-fold-default="${open ? 'open' : 'closed'}"><h3>${esc(title)}</h3>${note ? `<p class="muted small">${note}</p>` : ''}</div>`);
}

export const popColumns = D => {
  const ids = D.studies.map(s => s.study_id);
  return [{ name: 'All studies', ids }, ...POPS.map(([k, n]) => ({ name: n, ids: ids.filter(i => D.study[i].population === k) }))];
};

let sections;
export function withSections(box, fn) {
  if (sections) return fn(sections);
  fetch('data/sections.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { sections = j; fn(j); })
    .catch(e => { box.append(h(`<div class="note">Could not load the section tables (${esc(e.message)}).</div>`)); });
}
