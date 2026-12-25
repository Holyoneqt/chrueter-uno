import { el, replaceChildrenKeepingFocus } from '../utils/dom.js';
import { getRoundRows, getStandings } from '../utils/scoring.js';
import { createButton } from './button.js';
import { createPanel } from './panel.js';

/**
 * All 10 rounds of a game. Pass every new version of the game to `update`.
 * With `onEditRound(number)`, the creator sees an edit button for each saved round.
 */
export function createRoundTable({ onEditRound }) {
  // Scrolls sideways when there are many players. It stays in place, so its position is kept.
  const scroller = el('div', {
    class: 'round-table__scroller',
    role: 'region',
    tabindex: 0,
    'aria-label': 'Scores of every round',
  });

  function update(game) {
    replaceChildrenKeepingFocus(
      scroller,
      el(
        'table',
        { class: 'round-table', style: `--player-count: ${game.players.length}` },
        createHead(game),
        el('tbody', {}, ...getRoundRows(game).map((row) => createRow(row, game.isCreator))),
        createFoot(game),
      ),
    );
  }

  function createRow({ number, state, cells }, isCreator) {
    return el(
      'tr',
      { class: `round-table__row round-table__row--${state}` },
      el(
        'th',
        { class: 'round-table__round', scope: 'row' },
        number,
        state === 'next' ? el('span', { class: 'visually-hidden' }, ' (next)') : null,
      ),
      ...cells.map(createCell),
      isCreator && createEditCell(state === 'played' ? createEditButton(number) : null),
    );
  }

  function createEditButton(number) {
    return createButton({
      label: 'Edit',
      variant: 'link',
      attributes: {
        'aria-label': `Edit round ${number}`,
        'data-focus-key': getEditRoundKey(number),
      },
      onClick: () => onEditRound(number),
    });
  }

  const element = createPanel({
    title: 'Scoreboard',
    children: [scroller],
  });
  return { element, update };
}

/** The `data-focus-key` of a round's edit button. */
export function getEditRoundKey(number) {
  return `edit-round-${number}`;
}

/** The last column, which only the creator sees. */
function createEditCell(button = null) {
  return el('td', { class: 'round-table__edit' }, button);
}

function createHead({ players, isCreator }) {
  return el(
    'thead',
    {},
    el(
      'tr',
      {},
      el(
        'th',
        { class: 'round-table__round', scope: 'col' },
        el('span', { class: 'visually-hidden' }, 'Round'),
      ),
      ...players.map(({ name }) => el('th', { class: 'round-table__player', scope: 'col' }, name)),
      isCreator && createEditCell(),
    ),
  );
}

function createCell({ score, total, isBest }) {
  if (score === null) return el('td', { class: 'round-table__player' }, '–');

  return el(
    'td',
    { class: 'round-table__player' },
    el(
      'span',
      { class: `round-table__cell${isBest ? ' round-table__cell--best' : ''}` },
      el('span', { class: 'round-table__score' }, score),
      el('span', { class: 'round-table__note' }, `= ${total}`),
    ),
  );
}

function createFoot(game) {
  const totals = new Map(getStandings(game).map(({ player, total }) => [player.id, total]));

  return el(
    'tfoot',
    {},
    el(
      'tr',
      {},
      el('th', { class: 'round-table__round', scope: 'row' }, 'Total'),
      ...game.players.map(({ id }) => el('td', { class: 'round-table__player' }, totals.get(id))),
      game.isCreator && createEditCell(),
    ),
  );
}
