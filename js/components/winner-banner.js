import { el } from '../utils/dom.js';
import { formatNames, formatPoints } from '../utils/text.js';

/** Several winners share the banner after a tie. */
export function createWinnerBanner({ winners, total, color }) {
  const verb = winners.length === 1 ? 'wins' : 'win';

  return el(
    'p',
    { class: 'winner-banner', 'data-game': color },
    `${formatNames(winners)} ${verb} with ${formatPoints(total)}`,
  );
}
