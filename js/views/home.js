import { createButton } from '../components/button.js';
import { createGameForm } from '../components/game-form.js';
import { createGameTile } from '../components/game-tile.js';
import { createInlineForm } from '../components/inline-form.js';
import { createPanel } from '../components/panel.js';
import { createGame, subscribeToGames } from '../services/api.js';
import { CODE_LENGTH } from '../utils/constants.js';
import { el, replaceChildrenKeepingFocus } from '../utils/dom.js';
import { describeUnknownCode, getErrorMessage } from '../utils/error-messages.js';
import { getStatus, ROUNDS_PER_GAME } from '../utils/scoring.js';

const GROUPS = [
  { status: 'playing', title: 'Playing now' },
  { status: 'waiting', title: 'Waiting to start' },
  { status: 'finished', title: 'Finished' },
];

export function mount(container) {
  let games = null; // Until they are loaded

  const codeForm = createInlineForm({
    field: { label: 'Game code', variant: 'code', placeholder: 'KX4P' },
    submitLabel: 'Open game',
    validate(value) {
      const code = value.toUpperCase();
      if (code.length !== CODE_LENGTH) {
        return `Codes have ${CODE_LENGTH} characters. Check the code with your host.`;
      }
      const isUnknown = games !== null && !games.some((game) => game.code === code);
      return isUnknown ? describeUnknownCode(code) : '';
    },
    onSubmit: (value) => openGame(value.toUpperCase()),
  });
  const createSection = createCreateSection();
  const list = el('div', { class: 'home__games' }, el('p', {}, 'Loading games…'));

  container.append(
    el(
      'div',
      { class: 'home' },
      el(
        'section',
        { class: 'home__intro' },
        el(
          'div',
          {},
          el('h1', {}, 'Games'),
          el(
            'p',
            { class: 'home__lead' },
            `Create a game for your table and enter the scores after each of the ${ROUNDS_PER_GAME} rounds. Everyone sees them change live.`,
          ),
        ),
        el('div', { class: 'home__actions' }, codeForm.element, createSection.toggle),
      ),
      createSection.panel,
      list,
    ),
  );

  return subscribeToGames({
    onChange(newGames) {
      games = newGames;
      renderGames(list, games);
    },
    onError(error) {
      list.replaceChildren(el('p', { role: 'alert' }, getErrorMessage(error)));
    },
  });
}

/** The form for a new game, and the button that shows and hides it. */
function createCreateSection() {
  const form = createGameForm({
    async onSubmit(values) {
      const { code } = await createGame(values);
      openGame(code);
    },
  });
  const panel = createPanel({
    title: 'Create a game',
    description: 'Players can join until you save round 1.',
    variant: 'emphasis',
    children: [form.element],
  });
  const toggle = createButton({ variant: 'link', onClick: () => setOpen(panel.hidden) });

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    toggle.textContent = isOpen ? 'Close without creating' : 'Or create a new game';
    toggle.setAttribute('aria-expanded', isOpen);
    if (isOpen) form.focus();
  }

  setOpen(false);
  return { panel, toggle };
}

function renderGames(list, games) {
  const groups = GROUPS.map(({ status, title }) => ({
    title,
    games: games.filter((game) => getStatus(game) === status),
  })).filter((group) => group.games.length > 0);

  replaceChildrenKeepingFocus(
    list,
    ...(groups.length > 0
      ? groups.map(createGroup)
      : [el('p', {}, 'No games yet. Create the first one for your table.')]),
  );
}

function createGroup({ title, games }) {
  return el(
    'section',
    {},
    el(
      'h2',
      { class: 'home__group-title' },
      `${title} `,
      el('span', { class: 'home__group-count' }, `(${games.length})`),
    ),
    el(
      'ul',
      { class: 'home__list' },
      ...games.map((game) =>
        el('li', {}, createGameTile({ game, href: getGameHref(game.code) })),
      ),
    ),
  );
}

function getGameHref(code) {
  return `#/game/${code}`;
}

function openGame(code) {
  window.location.hash = getGameHref(code);
}
