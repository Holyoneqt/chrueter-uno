import { el } from '../utils/dom.js';

/** Sizes: small, large. Decorative, so show the code as text nearby too. */
export function createGameCard({ code, color, size = 'small' }) {
  return el(
    'span',
    { class: `game-card game-card--${size}`, 'data-game': color, 'aria-hidden': 'true' },
    el('span', { class: 'game-card__code' }, code),
  );
}
