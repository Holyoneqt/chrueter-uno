import { el, findByFocusKey, replaceChildrenKeepingFocus } from '../utils/dom.js';
import { getStandings, getStatus, ROUNDS_PER_GAME } from '../utils/scoring.js';
import { formatPoints } from '../utils/text.js';
import { createButton } from './button.js';
import { createPanel } from './panel.js';
import { createPlayerNameForm } from './player-name-form.js';

/**
 * The ranked players of a game. Pass every new version of the game to `update`.
 *
 * With `onRename(player, name)` and `onRemove(player)`, the creator can manage
 * players until round 1 is saved. Both return promises.
 */
export function createStandings({ onRename, onRemove }) {
  const progress = el('p', { class: 'standings__progress' });
  const list = el('ol', { class: 'standings__list', tabindex: -1, 'aria-label': 'Players' });
  let game = null;
  let totals = new Map();
  let editor = null; // The open rename or remove form: { playerId, element }

  function update(newGame) {
    game = newGame;
    const isEditedPlayerGone = !game.players.some(({ id }) => id === editor?.playerId);
    if (!canManage() || isEditedPlayerGone) editor = null;

    render();
    totals = new Map(getStandings(game).map(({ player, total }) => [player.id, total]));
  }

  function canManage() {
    return game.isCreator && getStatus(game) === 'waiting';
  }

  function render() {
    const { length } = game.rounds;
    progress.textContent =
      length === 0 ? 'Not started yet' : `${length} of ${ROUNDS_PER_GAME} rounds played`;

    const standings = getStandings(game);
    const leaderCount = standings.filter(({ rank }) => rank === 1).length;
    replaceChildrenKeepingFocus(
      list,
      ...standings.map((standing) => createRow(standing, leaderCount)),
    );
  }

  function createRow({ player, rank, total, gap, lastScore }, leaderCount) {
    const isChanged = totals.has(player.id) && totals.get(player.id) !== total;
    const isMe = player.id === game.myPlayerId;
    const hasStarted = rank !== null;

    return el(
      'li',
      { class: `standings__row${isChanged ? ' standings__row--changed' : ''}` },
      hasStarted &&
        el('span', { class: `standings__rank${rank === 1 ? ' standings__rank--first' : ''}` }, rank),
      el(
        'div',
        { class: 'standings__player' },
        el('span', { class: 'standings__name' }, player.name, isMe ? ' (you)' : null),
        hasStarted && el('span', { class: 'standings__note' }, describeRank(rank, gap, leaderCount)),
      ),
      hasStarted &&
        el(
          'div',
          { class: 'standings__points' },
          el('span', { class: 'standings__total' }, total),
          el('span', { class: 'standings__note' }, `${lastScore} in round ${game.rounds.length}`),
        ),
      canManage() && (editor?.playerId === player.id ? editor.element : createActions(player, isMe)),
    );
  }

  function describeRank(rank, gap, leaderCount) {
    if (rank > 1) return `${formatPoints(gap)} behind`;
    if (getStatus(game) === 'finished') return 'Winner';
    return leaderCount === 1 ? 'Leading' : 'Tied for first';
  }

  /* Managing players */

  function createActions(player, isMe) {
    return el(
      'div',
      { class: 'standings__actions' },
      createButton({
        label: 'Rename',
        variant: 'pill',
        attributes: {
          'aria-label': `Rename ${player.name}`,
          'data-focus-key': getRenameKey(player),
        },
        onClick: () => openRename(player),
      }),
      !isMe &&
        createButton({
          label: 'Remove',
          variant: 'pill',
          attributes: { 'aria-label': `Remove ${player.name}` },
          onClick: () => openRemove(player),
        }),
    );
  }

  function openRename(player) {
    const form = createPlayerNameForm({
      label: `New name for ${player.name}`,
      value: player.name,
      submitLabel: 'Save name',
      onSubmit: async (name) => {
        await onRename(player, name);
        closeEditor(player);
      },
      onCancel: () => closeEditor(player),
    });
    openEditor(player, form.element);
    form.focus();
  }

  function openRemove(player) {
    const confirm = createButton({
      label: 'Remove',
      onClick: async () => {
        await onRemove(player);
        closeEditor(player);
      },
    });
    openEditor(
      player,
      el(
        'div',
        { class: 'standings__confirm' },
        el('p', {}, `Remove ${player.name} from this game?`),
        confirm,
        createButton({ label: 'Cancel', variant: 'link', onClick: () => closeEditor(player) }),
      ),
    );
    confirm.focus();
  }

  function openEditor(player, content) {
    editor = {
      playerId: player.id,
      element: el('div', { class: 'standings__editor' }, content),
    };
    render();
  }

  /** Returns focus to the player's row, or to the list if the player is gone. */
  function closeEditor(player) {
    editor = null;
    render();
    (findByFocusKey(list, getRenameKey(player)) ?? list).focus();
  }

  return { element: createPanel({ title: 'Standings', children: [progress, list] }), update };
}

function getRenameKey({ id }) {
  return `rename-${id}`;
}
