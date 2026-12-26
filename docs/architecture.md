# Architecture

How the parts fit together, with the pattern to follow for each kind of file.

## CSS layers

`css/main.css` is the only stylesheet linked from `index.html`. It sets the layer order and imports every file. A later layer wins over an earlier one, whatever the selector.

```css
@layer reset, tokens, base, layout, components, views, utilities;

@import url('reset.css') layer(reset);
@import url('tokens.css') layer(tokens);
@import url('base.css') layer(base);
@import url('layout.css') layer(layout);
@import url('components/button.css') layer(components);
@import url('views/home.css') layer(views);
@import url('utilities.css') layer(utilities);
```

Add an import line for each new component or view file.

Where the code in `design-reference.html` goes:

| In the reference | In the app |
|---|---|
| `<style id="tokens">`, including the `[data-game]` rules | `css/tokens.css` |
| `box-sizing` rule | `css/reset.css` |
| `body`, `:focus-visible` and reduced-motion rules | `css/base.css` |
| Each component block in `<style id="components">` | `css/components/<name>.css` |
| Google Fonts `<link>` tags | `<head>` of `index.html` |
| `<style id="docs">` and the script | Not used in the app |

## Routes

| URL | View | Shows |
|---|---|---|
| `#/` | `home.js` | Code form, create form, games grouped by status |
| `#/game/:code` | `game.js` | Game header, join panel, standings, score entry, round table |
| `#/game/:code/present` | `presentation.js` | Standings and round table for a big screen, read-only |
| `#/admin` | `admin.js` | Sign-in for the admin, or the button to sign out |
| Anything else | `not-found.js` | Short message and a link home |

An empty hash counts as `#/`.

## Views

A view exports one `mount` function. It renders into the container and returns a cleanup function.

```js
// js/views/game.js
export function mount(container, { code }) {
  const unsubscribe = subscribeToGame(code, {
    onChange: (game) => render(container, game),
    onError: () => renderError(container),
  });

  return () => unsubscribe();
}
```

On each navigation, the router:

1. Calls the cleanup function of the current view.
2. Empties `<main id="app">`.
3. Mounts the new view with the parameters from the URL.
4. Updates `document.title` and moves focus to the new view's heading.

A view that loads data asynchronously must ignore results that arrive after it has unmounted.

When an update replaces buttons or fields, use `replaceChildrenKeepingFocus` from `dom.js`, and give those elements a `data-focus-key`.

**Live updates must not disturb typing.** When new data arrives, update the standings and the table, but keep the score form's elements, values and focus. Reset the form only when the round it is for has been saved.

## Components

A component is a function that takes one options object and returns a DOM element. Its name is `create` plus the component name.

```js
// js/components/button.js
import { el } from '../utils/dom.js';

export function createButton({ label, variant = 'primary', onClick }) {
  return el('button', { class: `button button--${variant}`, type: 'button', onClick }, label);
}
```

This is shortened; the real file supports every prop.

- File names match in both folders: `js/components/button.js` and `css/components/button.css`.
- Variants and props match the tables in `design-reference.html`.
- If a component has to change after it is created, return `{ element, update }` instead of the element alone.

`js/utils/dom.js` exports `el(tag, props, ...children)`. It sets attributes, properties and `on…` listeners, and adds strings as text nodes, so user input can't become HTML.

### Component list

`panel`, `standings` and `round-table` have a `fit` variant for big screens, which fills the height it is given without scrolling. It works inside `data-scale="screen"`, which scales the size tokens to the screen. Both apply from 860px width in a 4:3 or wider window; below that the normal styles are used. The condition is repeated in each of these files, so change it everywhere.

Base, built and specified in `design-reference.html`:

| Component | Returns | `update` takes |
|---|---|---|
| `createButton` | element | |
| `createTextField` | `{ element, input, update }` | `{ error }`; an empty string clears it |
| `createFormError` | `{ element, update }` | message; an empty string hides it |
| `createPanel` | element | |
| `createToast` | `{ element, update }` | message; an empty string hides it |
| `createIcon` | SVG element, decorative | |

Game, built:

| Component | Purpose |
|---|---|
| `game-card` | Coloured card with the join code, small or large |
| `game-tile` | One game in the home list |
| `round-progress` | 10-segment strip |
| `color-picker` | Card colour in the create form |
| `game-form` | Form for a new game |
| `inline-form` | Form with one field: game code, player names |
| `player-name-form` | Inline form set up for a player's name |
| `required-field` | Text field that checks itself for an empty value |
| `admin-form` | Email and password of the admin |
| `confirmation` | Question with a confirm and a cancel button, before removing something |
| `score-form` | One score per player, for the next round or a correction |
| `standings` | Ranked players; the creator and the admin rename and remove players here |
| `round-table` | All 10 rounds with running totals; edit buttons for the creator and the admin |
| `winner-banner` | Result after round 10; `createWinnerAnnouncement` shows it when the game finishes |
| `live-badge` | Shows whether live updates are arriving; `update(true)` while connected |

Leave out the prototype's viewer count for now; it needs Supabase Presence.

Forms catch errors from `onSubmit` themselves and show the message from `js/utils/error-messages.js`.

When you build a game component, add its specification to `design-reference.html`.

## Game rules

`js/utils/scoring.js` works everything out from a game's `players` and `rounds`. Views and components show the results and never calculate their own.

| Function | Returns |
|---|---|
| `getStatus(game)` | `waiting`, `playing` or `finished` |
| `getNextRound(game)` | Number of the round to enter next, or `null` |
| `getStandings(game)` | Players in order, with rank, total and gap to the leader |
| `getWinners(game)` | Winning players; empty until round 10 is saved |
| `getRoundRows(game)` | 10 rows for the round table, with scores, running totals and best scores |
| `parseScore(text)` | The score, or `null` if the text isn't valid |

It also exports `ROUNDS_PER_GAME` and `MIN_PLAYERS`.

## Services

`js/services/api.js` is the only file that knows about Supabase. `live-updates.js` keeps subscribers current and has no idea where the data comes from. It returns plain objects in the shape described in `product.md`.

| Function | Does |
|---|---|
| `subscribeToGames({ onChange, onError })` | Sends all games, then every change; returns `unsubscribe` |
| `createGame({ name, color, playerName })` | Creates a game and returns it with its code |
| `joinGame(code, playerName)` | Adds a player and returns the game; fails with `joining-closed` once round 1 is saved, `name-taken`, or `already-joined` |
| `addPlayer(code, name)` | Lets the creator add a player without a device; fails with `name-taken`, or `players-locked` once round 1 is saved |
| `renamePlayer(code, playerId, name)` | Changes a player's name; fails with `name-taken`, or `players-locked` once round 1 is saved |
| `removePlayer(code, playerId)` | Removes a player; fails with `players-locked` once round 1 is saved |
| `saveRound(code, roundNumber, scores)` | Adds a new round with all its scores; fails if that round exists |
| `updateRound(code, roundNumber, scores)` | Replaces the scores of a saved round; fails with `round-not-found` if there is none |
| `signInAsAdmin({ email, password })` | Signs in the admin; fails with `wrong-credentials`, `too-many-attempts`, or `not-admin` for any other account |
| `isSignedInAsAdmin()` | Checks with the database whether the admin is signed in |
| `signOutAdmin()` | Signs the admin out; the browser is its earlier visitor again |
| `deleteGame(code)` | Deletes a game with its players and rounds; fails with `not-admin` for anyone else |
| `subscribeToGame(code, { onChange, onError })` | Sends the current game, then every change; returns `unsubscribe` |
| `subscribeToConnection(onChange)` | Tells whether live updates are arriving, now and when that changes; returns `unsubscribe` |

- Failed calls throw an `ApiError` with a stable `code`. Views turn the code into a message.
- Besides the codes in the table, calls can fail with `game-not-found`, `player-not-found`, `creator-not-removable`, `not-creator`, `not-enough-players`, `invalid-name`, `invalid-color`, `invalid-round`, `invalid-scores`, `connection-failed`, `sign-in-disabled`, `too-many-visitors` and `unexpected`.
- After a lost connection, load the full game again, because changes may have been missed.
- `supabase-js` is loaded as an ES module from a CDN, pinned to an exact version in `api.js`.
- The project URL and the publishable (anon) key go in `js/config.js`. They are visible to every visitor, so row level security has to protect the data. The secret `service_role` key must never be in this repository.

### Supabase

`supabase/schema.sql` holds the whole database: tables, access rules and functions. After changing it, run `supabase/tests.sql` in the SQL editor; it checks every rule and keeps no test data.

The live project was set up with this file. Running it again fails because everything exists, so write later changes as a numbered file in `supabase/changes/`, run it once in the SQL editor, and update `schema.sql` to match. Run a change before publishing the app version that needs it.

- Every change goes through a database function, such as `save_round`, which checks the rules in `product.md`. Nobody can write to the tables directly.
- Reading needs no sign-in. Visitors are signed in anonymously only when they first create or join a game, because Supabase limits anonymous sign-ins per hour and network.
- Changes to the tables arrive through Supabase Realtime. Use them as a signal to load the data again with `get_games` or `get_game`.

To set up a project:

1. Create a project at supabase.com, in a region close to the players.
2. Under Authentication, allow anonymous sign-ins.
3. Open the SQL editor, paste `supabase/schema.sql` and run it once.
4. Copy the project URL and the publishable key into `js/config.js`.
5. Name the admin, as described below.

### Admin

The app can't see who owns the Supabase project, so the owner names their own account in the database. The table `private.admins` can't be reached through the API and holds at most one row, so only someone who can open the project's SQL editor can change it.

1. Under Authentication > Users, choose "Add user" > "Create new user". Enter an email and a strong password, and turn on "Auto confirm user".
2. Run this in the SQL editor with that email:

   ```sql
   insert into private.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

3. Sign in at `#/admin`.

To name another account, run `delete from private.admins;` first. This also takes the rights away at once. Never commit the email or password.

`api.js` keeps the admin's session apart from the visitor's, because an anonymous account can't be recovered once it is replaced. While the admin is signed in, everything runs as the admin except `createGame` and `joinGame`.

### Trying the app as several people

All tabs of a browser count as the same visitor. Add `?visitor=anna` before the `#` to act as someone else: `http://localhost:3000/?visitor=anna#/game/KX4P`. Any name works. Each new name uses one anonymous sign-in, and the games are real: everyone sees them.

### Recognising visitors

Visitors don't need an account, but the app has to recognise who created a game and which player someone is.

- Visitors get an anonymous Supabase account. Its user id is stored on the game for its creator, and on each player who joined themselves.
- Players added by the creator have no visitor id.
- The database compares the ids and returns `isCreator`, `canManage`, `canDelete` and `myPlayerId`. Visitor ids never leave it.
- `saveRound`, `updateRound`, `addPlayer`, `renamePlayer` and `removePlayer` fail with `not-creator` for anyone but the creator and the admin, even though they don't see those controls.
- The identity belongs to one browser. If the creator clears its data or switches device, they can no longer enter scores or manage players. A player who does so can still watch.

## Hosting

GitHub Pages serves the root of the `main` branch at https://holyoneqt.github.io/chrueter-uno/. Every push to `main` goes online after a minute or two, so run the tests first.

- The app lives in a subfolder there, so keep all addresses relative: `css/main.css`, not `/css/main.css`.
- `.nojekyll` makes GitHub serve the files as they are.
- Changes to the database don't go online with a push. Run them in Supabase yourself.
