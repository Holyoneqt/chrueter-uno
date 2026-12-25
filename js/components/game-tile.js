import { el } from '../utils/dom.js';
import { describeGame, formatPlayerCount } from '../utils/text.js';
import { createGameCard } from './game-card.js';
import { createRoundProgress } from './round-progress.js';

/** A link to one game, with its progress and who is leading. */
export function createGameTile({ game, href }) {
  const { status, detail } = describeGame(game);

  return el(
    'a',
    { class: 'game-tile', href, 'data-game': game.color, 'data-focus-key': game.code },
    createGameCard({ code: game.code, color: game.color }),
    el(
      'span',
      { class: 'game-tile__content' },
      el('span', { class: 'game-tile__name' }, game.name),
      el('span', { class: 'game-tile__status' }, status),
      createRoundProgress({ played: game.rounds.length }),
      el('span', { class: 'game-tile__detail' }, detail),
      el(
        'span',
        { class: 'game-tile__detail' },
        `Code ${game.code}, ${formatPlayerCount(game.players.length)}`,
      ),
    ),
  );
}
