import { el } from '../utils/dom.js';
import { getStandings, getWinners } from '../utils/scoring.js';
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

/** Shows the banner once the game is finished, and tells screen readers. Pass every new version of the game to `update`. */
export function createWinnerAnnouncement() {
  const element = el('div', { role: 'status' });

  function update(game) {
    const winners = getWinners(game);
    if (winners.length === 0) {
      element.replaceChildren();
      return;
    }

    const banner = createWinnerBanner({
      winners,
      total: getStandings(game)[0].total,
      color: game.color,
    });
    // Screen readers announce every replacement, so only replace it when the result changed.
    if (element.textContent !== banner.textContent) element.replaceChildren(banner);
  }

  return { element, update };
}
