import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchRoute } from '../js/router.js';
import * as admin from '../js/views/admin.js';
import * as game from '../js/views/game.js';
import * as home from '../js/views/home.js';
import * as notFound from '../js/views/not-found.js';
import * as presentation from '../js/views/presentation.js';

test('an empty hash and #/ open the home view', () => {
  for (const hash of ['', '#', '#/']) {
    assert.equal(matchRoute(hash).view, home);
  }
});

test('a game address opens the game view with its code in capitals', () => {
  const { view, params, title } = matchRoute('#/game/kx4p');

  assert.equal(view, game);
  assert.deepEqual(params, { code: 'KX4P' });
  assert.equal(title, 'Game KX4P');
});

test('a game address ending in /present opens the presentation view', () => {
  const { view, params } = matchRoute('#/game/kx4p/present');

  assert.equal(view, presentation);
  assert.deepEqual(params, { code: 'KX4P' });
});

test('#/admin opens the admin view', () => {
  for (const hash of ['#/admin', '#/admin/']) {
    assert.equal(matchRoute(hash).view, admin);
  }
});

test('unknown addresses open the not-found view', () => {
  for (const hash of ['#/settings', '#/admin/games', '#/game', '#/game/', '#/game/KX4P/rounds', '#/game/%E0%A4']) {
    assert.equal(matchRoute(hash).view, notFound);
  }
});
