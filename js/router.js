import * as admin from './views/admin.js';
import * as game from './views/game.js';
import * as home from './views/home.js';
import * as notFound from './views/not-found.js';
import * as presentation from './views/presentation.js';

const APP_NAME = 'Chrüter Uno';

const routes = [
  {
    pattern: /^\/$/,
    view: home,
    title: () => 'Games',
  },
  {
    pattern: /^\/game\/(?<code>[a-z0-9]+)\/?$/i,
    view: game,
    params: ({ code }) => ({ code: code.toUpperCase() }),
    title: ({ code }) => `Game ${code}`,
  },
  {
    pattern: /^\/game\/(?<code>[a-z0-9]+)\/present\/?$/i,
    view: presentation,
    params: ({ code }) => ({ code: code.toUpperCase() }),
    title: ({ code }) => `Game ${code} on a big screen`,
  },
  {
    pattern: /^\/admin\/?$/,
    view: admin,
    title: () => 'Admin',
  },
];

/** Finds the view for a URL hash such as "#/game/KX4P". */
export function matchRoute(hash) {
  const path = hash.replace(/^#/, '') || '/';

  for (const route of routes) {
    const match = path.match(route.pattern);
    if (match) {
      const params = route.params ? route.params(match.groups) : {};
      return { view: route.view, params, title: route.title(params) };
    }
  }

  return { view: notFound, params: {}, title: 'Page not found' };
}

/** Shows the view for the current URL in the container, now and on every navigation. */
export function startRouter(container) {
  let unmount = null;

  function navigate() {
    const { view, params, title } = matchRoute(window.location.hash);

    unmount?.();
    container.replaceChildren();
    unmount = view.mount(container, params);
    document.title = `${title} | ${APP_NAME}`;
  }

  window.addEventListener('hashchange', () => {
    navigate();
    window.scrollTo(0, 0);
    focusHeading(container);
  });

  navigate();
}

/** Moves focus to the new view, so screen readers announce it. */
function focusHeading(container) {
  const heading = container.querySelector('h1');
  if (!heading) return;

  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
