import { createButton } from '../components/button.js';
import { createLiveBadge } from '../components/live-badge.js';
import { createRoundTable } from '../components/round-table.js';
import { createStandings } from '../components/standings.js';
import { createWinnerAnnouncement } from '../components/winner-banner.js';
import { subscribeToConnection, subscribeToGame } from '../services/api.js';
import { el } from '../utils/dom.js';
import { describeUnknownCode, getErrorMessage } from '../utils/error-messages.js';
import { describeGame } from '../utils/text.js';
import { keepScreenAwake } from '../utils/wake-lock.js';

/** The standings and the scoreboard for a big screen. Read-only, and fits without scrolling. */
export function mount(container, { code }) {
  const heading = el('h1', {}, `Game ${code}`);
  const status = el('p', { class: 'presentation__status' }, 'Loading game…');
  const content = el('div', { class: 'presentation__content' });
  const liveBadge = createLiveBadge();
  const controls = createControls(code);
  const joinCode = el('p', { class: 'presentation__code' }, 'Join code ', el('strong', {}, code));

  function setKnown(isKnown) {
    controls.hidden = !isKnown;
    joinCode.hidden = !isKnown;
  }

  const element = el(
    'div',
    { class: 'presentation', 'data-scale': 'screen' },
    el(
      'div',
      { class: 'presentation__header' },
      el('div', { class: 'presentation__title' }, heading, status),
      controls,
      liveBadge.element,
      joinCode,
    ),
    content,
  );
  container.append(element);

  let page = null;

  const unsubscribe = subscribeToGame(code, {
    onChange(game) {
      setKnown(true);
      heading.textContent = game.name;
      status.textContent = describeGame(game).status;
      element.dataset.game = game.color;
      if (!page) {
        page = createPage();
        content.replaceChildren(...page.elements);
      }
      page.update(game);
    },
    onError(error) {
      const isUnknown = error.code === 'game-not-found';
      page = null;
      setKnown(!isUnknown);
      delete element.dataset.game;
      heading.textContent = isUnknown ? 'Game not found' : `Game ${code}`;
      status.textContent = isUnknown ? describeUnknownCode(code) : getErrorMessage(error);
      content.replaceChildren(createButton({ label: 'All games', variant: 'outline', href: '#/' }));
    },
  });
  const stopWatchingConnection = subscribeToConnection(liveBadge.update);
  const letScreenSleep = keepScreenAwake();

  return () => {
    unsubscribe();
    stopWatchingConnection();
    letScreenSleep();
    if (document.fullscreenElement) document.exitFullscreen();
  };
}

/** The style sheet hides these in full screen. The Esc key brings them back. */
function createControls(code) {
  return el(
    'div',
    { class: 'presentation__controls' },
    createButton({ label: 'Back to game', variant: 'pill', href: `#/game/${code}` }),
    document.fullscreenEnabled &&
      createButton({
        label: 'Full screen',
        variant: 'pill',
        // Refusing is up to the browser. The view works the same in a window.
        onClick: () => document.documentElement.requestFullscreen().catch(() => {}),
      }),
  );
}

function createPage() {
  const winner = createWinnerAnnouncement();
  const standings = createStandings({ variant: 'fit' });
  const roundTable = createRoundTable({ variant: 'fit' });

  function update(game) {
    // Everyone in the room sees the same, whoever opened the view.
    const publicGame = { ...game, canManage: false, myPlayerId: null };
    winner.update(publicGame);
    standings.update(publicGame);
    roundTable.update(publicGame);
  }

  return {
    elements: [
      winner.element,
      el('div', { class: 'presentation__columns' }, standings.element, roundTable.element),
    ],
    update,
  };
}
