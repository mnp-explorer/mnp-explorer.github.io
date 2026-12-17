# MNP Bio-Method Explorer

**Current evidence on micro- and nanoplastics analysis methods in human and biological samples, for exposure assessment and health studies.**

An evidence map and occurrence browser built from a systematic review of 432 studies
(378 with untreated biological samples; 54 methods-only studies with spiked, exposed or model-particle samples).

The menu follows the order of the review:

- **Overview**: Who was studied, when, with which design and how methods were validated, with the studies behind every number.
- **Geography**: Sampling countries and open-sea sites of the occurrence studies, human or non-human; pick a place to see what was sampled there, how, and by which studies.
- **Samples**: Organism group → tissue and sample class → matrix, and whether each reported a count or mass concentration.
- **Workflows**: Digestion → clean-up → detection flows for non-human and human studies, complete pathways and instrument settings.
- **Occurrence**: Count and mass metrics, units and weight basis, then the reported values by organ or matrix.
- **Orthogonal**: Technique combinations, the same-sample orthogonal studies and how their results compared.
- **QA/QC**: Reference materials, spike-recovery tests and reporting practices (blanks, limits, identification, data availability).
- **Data**: The dataset in brief; the supplementary Excel file is available on request.

Values and parameters are **as reported** by the studies; they are not validated protocols or recommendations.

## Citation and licence

Son Y, Arienzo M, Kim D, Dermience M, Li Y. MNP Bio-Method Explorer: current evidence on micro- and nanoplastics analysis methods in human and biological samples, for exposure assessment and health studies. Version 2.4.4. 2026. https://mnp-explorer.github.io/

Code: MIT Licence (see `LICENSE`). Any use of the data or summary results must include the citation above.

Please also cite the review: Son Y, Arienzo M, Kim D, Dermience M, Li Y. From detection to dose in human micro- and nanoplastic exposure assessment through an evidence map of analytical workflows. In preparation.

Team (as in the review manuscript; * corresponding author):
- Yeongkwon Son* – Department of Epidemiology, Biostatistics & Environmental Health, School of Public Health, University of Nevada, Reno, Reno, NV 89557, USA
- Monica Arienzo – Division of Atmospheric Sciences, Desert Research Institute, Reno, NV 89512, USA
- David Kim – ExxonMobil Biomedical Sciences Inc., Spring, TX, USA
- Michaël Dermience – Advanced Characterization Science and Discovery, ExxonMobil Petroleum & Chemical BV, Antwerp, Belgium
- Yongcheng Li – Department of Epidemiology, Biostatistics & Environmental Health, School of Public Health, University of Nevada, Reno, Reno, NV 89557, USA

## Feedback

Questions, corrections and missing studies: please open an issue in
[GitHub Issues](https://github.com/mnp-explorer/mnp-explorer.github.io/issues). The Home page and the footer of every page
link to pre-filled forms (data error, missing study, accessibility problem, general feedback). Issues are public; please do
not include personal or unpublished data.

## Accessibility

The site aims to meet [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA: AA text contrast in light and dark themes,
colour-blind-safe chart colours (Okabe–Ito) with values also given as text, full keyboard use with visible focus and a skip
link, labelled controls and named menu groups, reflow to 320 px / 400% zoom, and 24 px click targets or equivalent controls.
Last reviewed 2026-09-29 with axe-core 4.10 (WCAG 2.0–2.2 A/AA rules, all pages, both themes; no violations) and manual
checks. Known limitations and the full statement are on the Home page.

## Version history

- **v2.4.4** (draft): menu in the order of the review (Overview, Geography, Samples, Workflows, Occurrence, Orthogonal, QA/QC); focus on human exposure assessment; every table rebuilt from the v2.4.4 release package (2026-12-15); Method finder removed (Workflows shows the pathways per sample group).
- **v2.1** (2026-09-29): Orthogonal methods page; QA/QC reference-material classes, recovery validation coverage and
  reference material log; Occurrence rebuilt by organism × organ/matrix with detection size windows and paired mass/count
  values; foldable cards; menu grouped by topic; accessibility review and statement; feedback through GitHub Issues.
- **v2.0** (2026-09-27): merged dataset of 432 studies (378 occurrence, 54 methods-only); sample groups and occurrence
  results; Home, Occurrence, QA/QC and Geography pages.
- **v1** (2026-09-22): 258 studies; method finder, workflows, instruments and validation.

## Run locally

The page loads its data with `fetch`, so open it through a local web server:

```bash
python3 -m http.server
```

Then open http://localhost:8000.

## Structure

```
index.html            page shell
css/style.css         styles (light / dark)
js/app.js             loads data, routes between views, study detail panel, foldable cards (FOLD_OPEN sets
                      which cards start open on each page), keyboard access
js/popover.js         study lists opened from chart elements
js/ui.js              small DOM helpers (bars, range plots, selects)
js/views/*.js         one file per view
script/summaries.js   data indexing, statistics and result formatting shared by views and models
script/facets.js      cross-filtering: each filter counts only studies matching the other selections
data/                 site data: mnp_public.json, sections.json, figures.json (see data/README.md)
```

There is no build step and no external library. Hidden folders (`.git`) are not part of the site; upload only the
files listed above. `data/` is generated from the curated
dataset; don't edit it by hand.

