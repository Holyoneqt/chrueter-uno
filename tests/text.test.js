import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatNames, formatPlayerCount, formatPoints } from '../js/utils/text.js';

test('names are joined into a readable list', () => {
  const players = [{ name: 'Mira' }, { name: 'Jonas' }, { name: 'Lea' }];

  assert.equal(formatNames(players.slice(0, 1)), 'Mira');
  assert.equal(formatNames(players.slice(0, 2)), 'Mira and Jonas');
  assert.equal(formatNames(players), 'Mira, Jonas and Lea');
});

test('counts use the singular for 1', () => {
  assert.deepEqual([0, 1, 2].map(formatPoints), ['0 points', '1 point', '2 points']);
  assert.deepEqual([1, 5].map(formatPlayerCount), ['1 player', '5 players']);
});
