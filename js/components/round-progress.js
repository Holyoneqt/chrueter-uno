import { el } from '../utils/dom.js';
import { ROUNDS_PER_GAME } from '../utils/scoring.js';

/** One segment per round. Decorative, so show the progress as text nearby too. */
export function createRoundProgress({ played }) {
  const segments = Array.from({ length: ROUNDS_PER_GAME }, (_, index) => {
    const modifier = index < played ? ' round-progress__segment--played' : '';
    return el('span', { class: `round-progress__segment${modifier}` });
  });

  return el('span', { class: 'round-progress', 'aria-hidden': 'true' }, ...segments);
}
