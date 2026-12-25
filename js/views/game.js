import { createButton } from '../components/button.js';
import { createConfirmation } from '../components/confirmation.js';
import { createGameCard } from '../components/game-card.js';
import { createIcon } from '../components/icon.js';
import { createLiveBadge } from '../components/live-badge.js';
import { createPanel } from '../components/panel.js';
import { createPlayerNameForm } from '../components/player-name-form.js';
import { createRoundTable, getEditRoundKey } from '../components/round-table.js';
import { createScoreForm } from '../components/score-form.js';
import { createStandings } from '../components/standings.js';
import { createToast } from '../components/toast.js';
import { createWinnerBanner } from '../components/winner-banner.js';
import {
  addPlayer,
  deleteGame,
  joinGame,
  removePlayer,
  renamePlayer,
  saveRound,
  subscribeToConnection,
  subscribeToGame,
  updateRound,
} from '../services/api.js';
import { el, findByFocusKey, replaceChildrenKeepingFocus } from '../utils/dom.js';
import { describeUnknownCode, getErrorMessage } from '../utils/error-messages.js';
import {
  getNextRound,
  getStandings,
  getStatus,
  getWinners,
  MIN_PLAYERS,
  ROUNDS_PER_GAME,
} from '../utils/scoring.js';
import { describeGame } from '../utils/text.js';

const SCORING_HELP =
  'Each player counts the cards left in their hand: number cards at face value, Skip, Reverse and Draw Two 20, wild cards 50. Whoever went out scores 0.';

export function mount(container, { code }) {
  const heading = el('h1', {}, `Game ${code}`);
  const status = el('p', { class: 'game__status' }, 'Loading game…');
  const content = el('div', { class: 'game__content' });
  const toast = createToast();
  const liveBadge = createLiveBadge();

  container.append(
    el(
      'div',
      { class: 'game' },
      createButton({ label: 'All games', variant: 'outline', href: '#/', icon: createIcon('back') }),
      el('div', {}, heading, status),
      content,
      el('div', { class: 'game__toast' }, toast.element),
    ),
  );

  let page = null;

  const unsubscribe = subscribeToGame(code, {
    onChange(game) {
      heading.textContent = game.name;
      status.textContent = `${describeGame(game).status}. The lowest total after ${ROUNDS_PER_GAME} rounds wins.`;
      if (!page) {
        page = createGamePage({ code, color: game.color, liveBadge, notify: toast.update });
        content.replaceChildren(page.element);
      }
      page.update(game);
    },
    onError(error) {
      const isUnknown = error.code === 'game-not-found';
      page = null;
      content.replaceChildren();
      heading.textContent = isUnknown ? 'Game not found' : `Game ${code}`;
      status.textContent = isUnknown ? describeUnknownCode(code) : getErrorMessage(error);
    },
  });

  const stopWatchingConnection = subscribeToConnection(liveBadge.update);

  return () => {
    unsubscribe();
    stopWatchingConnection();
    toast.update('');
  };
}

/** Everything below the heading. `notify` shows a short confirmation. */
function createGamePage({ code, color, liveBadge, notify }) {
  const note = el('p', { class: 'game__note' }, 'This game has already started, so you’re watching.');
  const winner = el('div', { role: 'status' });
  const actions = createActions({ code, notify, onCorrectionClosed: focusEditButton });

  const standings = createStandings({
    async onRename(player, name) {
      await renamePlayer(code, player.id, name);
      notify(`${player.name} is now called ${name}.`);
    },
    async onRemove(player) {
      try {
        await removePlayer(code, player.id);
        notify(`${player.name} removed.`);
      } catch (error) {
        notify(getErrorMessage(error));
      }
    },
  });
  const addPlayerForm = createPlayerNameForm({
    label: 'Player name',
    submitLabel: 'Add player',
    submitVariant: 'outline',
    clearAfterSubmit: true,
    async onSubmit(name) {
      await addPlayer(code, name);
      notify(`${name} added.`);
    },
  });
  const addPlayerPanel = createPanel({
    title: 'Add a player without a device',
    description: 'Everyone else can join with the code on their own phone.',
    children: [addPlayerForm.element],
  });
  const roundTable = createRoundTable({ onEditRound: actions.correctRound });
  const deletePanel = createDeletePanel({ code, notify });

  const element = el(
    'div',
    { class: 'game__page', 'data-game': color },
    createCodeBar({ code, color, liveBadge, notify }),
    note,
    winner,
    el(
      'div',
      { class: 'game__columns' },
      actions.element,
      el('div', { class: 'game__standings' }, standings.element, addPlayerPanel),
    ),
    roundTable.element,
    deletePanel,
  );

  function focusEditButton(roundNumber) {
    findByFocusKey(roundTable.element, getEditRoundKey(roundNumber))?.focus();
  }

  function update(game) {
    const gameStatus = getStatus(game);
    note.hidden = gameStatus !== 'playing' || game.myPlayerId !== null || game.canManage;
    addPlayerPanel.hidden = !game.canManage || gameStatus !== 'waiting';
    deletePanel.hidden = !game.canDelete;
    updateWinner(winner, game);
    actions.update(game);
    standings.update(game);
    roundTable.update(game);
  }

  return { element, update };
}

function createCodeBar({ code, color, liveBadge, notify }) {
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Join code ${code} copied.`);
    } catch {
      notify(`Copying isn’t possible here. The join code is ${code}.`);
    }
  }

  return el(
    'div',
    { class: 'game__code' },
    createGameCard({ code, color, size: 'large' }),
    liveBadge.element,
    createButton({ label: `Copy join code ${code}`, variant: 'pill', onClick: copyCode }),
  );
}

/** Only the admin sees this. */
function createDeletePanel({ code, notify }) {
  const openButton = createButton({
    label: 'Delete game',
    variant: 'outline',
    onClick() {
      body.replaceChildren(confirmation.element);
      confirmation.focus();
    },
  });
  const confirmation = createConfirmation({
    question: `Delete game ${code} with all its players and scores? You can’t undo this.`,
    confirmLabel: 'Delete game',
    async onConfirm() {
      try {
        await deleteGame(code);
        window.location.hash = '#/';
      } catch (error) {
        notify(getErrorMessage(error));
      }
    },
    onCancel() {
      body.replaceChildren(openButton);
      openButton.focus();
    },
  });
  const body = el('div', {}, openButton);

  return createPanel({
    title: 'Delete this game',
    description: 'You see this because you’re signed in as admin. The game disappears for everyone.',
    children: [body],
  });
}

function updateWinner(container, game) {
  const winners = getWinners(game);
  if (winners.length === 0) {
    container.replaceChildren();
    return;
  }

  const banner = createWinnerBanner({
    winners,
    total: getStandings(game)[0].total,
    color: game.color,
  });
  // Screen readers announce every replacement, so only replace it when the result changed.
  if (container.textContent !== banner.textContent) container.replaceChildren(banner);
}

/**
 * What this visitor can do next: join, enter the next round or correct a saved one.
 * The form for the next round is kept while a correction is open, so typed scores stay.
 */
function createActions({ code, notify, onCorrectionClosed }) {
  const element = el('div', { class: 'game__actions' });
  let game = null;
  let nextRoundForm = null; // { roundNumber, playersKey, form }
  let correction = null;

  const joinPanel = createPanel({
    title: 'Join this game',
    description: 'Players can join until round 1 is saved. You can also just watch.',
    variant: 'emphasis',
    children: [
      createPlayerNameForm({
        label: 'Your name',
        submitLabel: 'Join game',
        autocomplete: 'nickname',
        async onSubmit(name) {
          await joinGame(code, name);
          notify(`You joined ${game.name}.`);
        },
      }).element,
    ],
  });
  const waitingPanel = createPanel({
    title: 'Waiting for players',
    description: `You need at least ${MIN_PLAYERS} players to start. Share the join code, or add players yourself.`,
  });

  function update(newGame) {
    game = newGame;
    render();
  }

  function render() {
    const content = getContent();
    const isShown = content ? element.firstChild === content : element.childElementCount === 0;
    if (!isShown) replaceChildrenKeepingFocus(element, ...(content ? [content] : []));
  }

  function getContent() {
    if (game.canManage) {
      if (correction) return correction.element;
      if (game.players.length < MIN_PLAYERS) return waitingPanel;
      return getNextRound(game) === null ? null : getNextRoundForm().element;
    }
    return getStatus(game) === 'waiting' && game.myPlayerId === null ? joinPanel : null;
  }

  function getNextRoundForm() {
    const roundNumber = getNextRound(game);
    const playersKey = JSON.stringify(game.players);
    const isSameRound = nextRoundForm?.roundNumber === roundNumber;
    if (isSameRound && nextRoundForm.playersKey === playersKey) return nextRoundForm.form;

    const form = createScoreForm({
      title: `Scores for round ${roundNumber} of ${ROUNDS_PER_GAME}`,
      description:
        roundNumber === 1
          ? `${SCORING_HELP} Nobody can join after you save this round.`
          : SCORING_HELP,
      players: game.players,
      // Someone may join while the creator is typing.
      values: isSameRound ? nextRoundForm.form.getValues() : {},
      submitLabel: `Save round ${roundNumber}`,
      async onSubmit(scores) {
        await saveRound(code, roundNumber, scores);
        notify(
          roundNumber === ROUNDS_PER_GAME
            ? `Round ${roundNumber} saved. The game is finished.`
            : `Round ${roundNumber} saved.`,
        );
      },
    });
    nextRoundForm = { roundNumber, playersKey, form };
    return form;
  }

  function correctRound(roundNumber) {
    const round = game.rounds[roundNumber - 1];

    correction = createScoreForm({
      title: `Correct round ${roundNumber}`,
      description: 'Totals and ranks update for everyone when you save.',
      players: game.players,
      values: round.scores,
      submitLabel: 'Save changes',
      async onSubmit(scores) {
        await updateRound(code, roundNumber, scores);
        notify(`Changes to round ${roundNumber} saved.`);
        closeCorrection(roundNumber);
      },
      onCancel: () => closeCorrection(roundNumber),
    });
    render();
    element.scrollIntoView({ block: 'nearest' });
    correction.focus();
  }

  function closeCorrection(roundNumber) {
    correction = null;
    render();
    onCorrectionClosed(roundNumber);
  }

  return { element, update, correctRound };
}
