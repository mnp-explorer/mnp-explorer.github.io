// Workflows: digestion → clean-up → detection , complete pathways, and instrument settings.
import { h, esc } from '../ui.js';
import { page, subtabs, card, countTable, countButton, uniq, POPS } from './shared.js';
import { figurePanel, workflow, LABELS } from './figures.js';
import instruments from './instruments.js';

function details(box, F, D, st, go, pop) {
  const all = Object.entries(F.studies).filter(([, s]) => s.pop === pop && (!st.sgroup || s.sg === st.sgroup));
  const ids = f => all.filter(([, s]) => f(s)).map(([id]) => id);
  const scope = st.sgroup ? ` · ${st.sgroup}` : '';

  const paths = new Map();
  for (const [id, s] of all) { const k = [s.dig, s.cln, s.det].join('|'); (paths.get(k) || paths.set(k, []).get(k)).push(id); }
  const list = [...paths].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const once = list.filter(p => p[1].length === 1).length;
  const c = card(`Complete pathways${scope}`, `<b>${list.length}</b> distinct digestion → clean-up → detection pathways among ${all.length} studies; <b>${once}</b> were used by only one study. Select a pathway to highlight it in the figure.`, { open: false });
  const t = h(`<div class="tablewrap figtable"><table class="small"><thead><tr><th>Digestion</th><th>Clean-up / separation</th><th>Detection</th><th class="num">Studies</th><th></th></tr></thead><tbody></tbody></table></div>`);
  for (const [k, members] of list) {
    const [dig, cln, det] = k.split('|');
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(LABELS.dig(dig))}</td><td>${esc(LABELS.cln(cln))}</td><td>${esc(LABELS.det(det))}</td><td class="num"></td><td></td>`;
    tr.children[3].append(countButton(D, members, `${LABELS.dig(dig)} → ${LABELS.cln(cln)} → ${LABELS.det(det)}`, `${members.length} (${(100 * members.length / all.length).toFixed(1)}%)`));
    const b = h('<button type="button" class="ghost">Show</button>');
    b.addEventListener('click', () => { go({ dig, cln, det }, true); scrollTo({ top: 0 }); });
    tr.children[4].append(b);
    t.querySelector('tbody').append(tr);
  }
  c.append(t);
  box.append(c);

  // human and non-human side by side
  const studies = Object.entries(F.studies);
  const cols = POPS.map(([k, n]) => ({ name: n, ids: studies.filter(([, s]) => s.pop === k).map(([id]) => id) }));
  const where = f => studies.filter(([, s]) => f(s)).map(([id]) => id);
  const keys = (k, order) => order.map(v => ({ label: LABELS[k](v), ids: where(s => s[k] === v) }));
  const thermal = where(s => /Thermal MS/.test(s.combo));
  const acid = where(s => s.dig === 'acid');
  const cmp = card('Human and non-human compared', 'n (%) of all studies in each population.', { open: false });
  cmp.append(countTable(D, 'Method', [
    { section: 'Digestion' }, { label: 'Any digestion', ids: where(s => s.dig !== 'not_reported_or_none') }, ...keys('dig', LABELS.digKeys),
    { section: 'Clean-up / separation' }, ...keys('cln', LABELS.clnKeys),
    { section: 'Detection method type' }, ...keys('det', LABELS.detKeys),
    { section: 'Thermal mass spectrometry' }, { label: 'Used thermal MS (alone or combined)', ids: thermal },
    { label: 'Acid digestion studies that used thermal MS', ids: acid.filter(id => thermal.includes(id)), den: acid },
  ], cols));
  box.append(cmp);
}

export default function workflows(root, D, params) {
  const tab = params.get('tab') === 'instruments' ? 'instruments' : 'flow';
  // one chart with a Human / Non-human switch (old ?tab=human / ?tab=non_human links still work)
  const pop = params.get('pop') || (params.get('tab') === 'non_human' ? 'non_human' : 'human');
  const s = page(root, 'Workflows', `How samples were digested, cleaned up and analysed (all ${D.studies.length} studies, including methods-only studies).`);
  subtabs(s, 'workflows', [['flow', 'Sample preparation and detection', 'Digestion → clean-up → detection'], ['instruments', 'Instruments', 'Settings, sizes, polymers']], tab);
  if (tab === 'instruments') {
    instruments(s, D, params);
    return;
  }
  figurePanel(s, D, params, 'workflows', (box, F, D2, st, go) => {
    st.tab = ''; st.pop = st.pop || pop;
    workflow(box, F, D2, st, go, st.pop);
    const wrap = h('<div class="stack"></div>'); details(wrap, F, D2, st, go, st.pop);
    box.querySelector('.card.wide').after(wrap);
  });
}
