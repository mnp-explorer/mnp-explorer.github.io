// Geography: sampling locations of the occurrence studies (as in the review).
import { page } from './shared.js';
import { figurePanel, fig1 } from './figures.js';

export default function geography(root, D, params) {
  const s = page(root, 'Geography', 'Where occurrence studies collected their samples. Select a circle to see what was sampled there.');
  figurePanel(s, D, params, 'geography', fig1);
}
