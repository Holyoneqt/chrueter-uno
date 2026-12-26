# Chrüter Uno

Web app that tracks Uno tournaments played with physical cards. People create a game or join one, the creator enters the scores after each of 10 rounds, and everyone sees them change live. The app never deals or plays cards.

## Read before you work

| When you are about to | Read |
|---|---|
| Build or change any UI | `docs/design-reference.html` |
| Add a file, view, component or service | `docs/architecture.md` |
| Touch scoring, rounds, joining or stored data | `docs/product.md` |
| Build a screen or a game component | `docs/prototype.dc.html`, for layout, content and behaviour |

If they disagree, `product.md` decides behaviour and `design-reference.html` decides styling. The prototype comes last: it has older sizes, inline styles and its own template syntax, so never copy its code.

## Stack

- Plain HTML, CSS and JavaScript (ES modules). No framework, bundler, TypeScript or CSS preprocessor.
- Supabase for data and live updates, reached only through `js/services/api.js`.
- Static hosting. Routes use the URL hash, so no server rewrites are needed.

Ask before adding a dependency or a build step.

## Commands

- `npm run dev` serves the app at http://localhost:3000. ES modules don't load from `file://`.
- `npm test` runs the tests in `tests/` with Node's built-in runner.

## Structure

```
index.html          app shell: header, <main id="app">, footer
css/
  main.css          layer order and imports only
  reset.css  tokens.css  base.css  layout.css  utilities.css
  components/       one file per component
  views/            styles specific to one view
js/
  main.js           entry point: starts the router
  router.js         maps URL to view, handles mount and unmount
  views/            home.js  game.js  presentation.js  admin.js  not-found.js
  components/       reusable UI, used by views
  services/         api.js: all data access  live-updates.js: subscriptions
  config.js         public Supabase address and key
  utils/            dom.js (element helper)  scoring.js (pure game rules)
                    text.js (wording)  error-messages.js  forms.js  constants.js
                    wake-lock.js (keeps the screen on)
assets/             app-icon.svg: favicon and header icon
supabase/           schema.sql: tables, access rules, functions  tests.sql
                    changes/: numbered updates for the live database
tests/
docs/
```

## Rules

**Dependencies point one way:** views → components → utils, and views → services. Components never import services or views, and never read the URL. They get data and callbacks as arguments.

**CSS**
- Use tokens for every colour, size, radius and duration. If a value is missing, add a token instead of hard-coding it.
- Each file goes in its own layer. Don't use `!important` or ID selectors to win a conflict.
- Name classes `.block`, `.block__part`, `.block--variant`, as in the design reference.
- Style a component only in its own file. Views may position components, not restyle them.

**JavaScript**
- Use named exports, `const` by default, and small functions that do one thing.
- Set text with `textContent`. Never put game names, player names or codes into `innerHTML`.
- Every subscription, timer or global listener a view starts must be stopped when it unmounts.
- Keep scoring and ranking in `js/utils/scoring.js`, without DOM or network access, and cover it with tests.
- Calculate totals and ranks from the round scores. Don't store them.

**Reuse:** look in `js/components/` and `js/utils/` before writing something new. Extract a component when a pattern appears a second time, not before.

**Accessibility:** use real buttons, links and labels, keep focus visible, and make everything work by keyboard and at 360px width.

## Before you call a change done

1. `npm test` passes.
2. The changed screen works in the browser with no console errors, at 360px and at desktop width.
3. For anything live: a change made in one tab appears in a second tab without a reload.
4. Loading, empty and error states are handled.
5. If you changed the structure, a rule or a token, the matching doc is updated too.
