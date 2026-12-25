import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getNextRound,
  getRoundRows,
  getStandings,
  getStatus,
  getWinners,
  parseScore,
} from '../js/utils/scoring.js';

const PLAYERS = [
  { id: 'p1', name: 'Mira' },
  { id: 'p2', name: 'Jonas' },
  { id: 'p3', name: 'Lea' },
];

/** Each row holds the scores of one round, in the order of PLAYERS. */
function createGame(...rows) {
  return {
    players: PLAYERS,
    rounds: rows.map(([p1, p2, p3], index) => ({ number: index + 1, scores: { p1, p2, p3 } })),
  };
}

function repeatRound(times, row) {
  return Array.from({ length: times }, () => row);
}

function summarise(game) {
  return getStandings(game).map(({ player, rank, total }) => [player.name, rank, total]);
}

test('status and next round follow the number of saved rounds', () => {
  const cases = [
    [0, 'waiting', 1],
    [1, 'playing', 2],
    [9, 'playing', 10],
    [10, 'finished', null],
  ];

  for (const [played, status, next] of cases) {
    const game = createGame(...repeatRound(played, [0, 5, 10]));
    assert.equal(getStatus(game), status);
    assert.equal(getNextRound(game), next);
  }
});

test('the lowest total leads', () => {
  const game = createGame([20, 0, 41], [18, 9, 0]);

  assert.deepEqual(summarise(game), [['Jonas', 1, 9], ['Mira', 2, 38], ['Lea', 3, 41]]);
});

test('standings include the gap to the leader and the last score', () => {
  const [leader, second] = getStandings(createGame([20, 0, 41], [18, 9, 0]));

  assert.deepEqual([leader.gap, leader.lastScore], [0, 9]);
  assert.deepEqual([second.gap, second.lastScore], [29, 18]);
});

test('tied players share a rank and the next rank is skipped', () => {
  assert.deepEqual(summarise(createGame([10, 0, 10], [0, 10, 20])), [
    ['Mira', 1, 10],
    ['Jonas', 1, 10],
    ['Lea', 3, 30],
  ]);
});

test('before round 1, players have no rank and keep the order they joined in', () => {
  assert.deepEqual(summarise(createGame()), [
    ['Mira', null, 0],
    ['Jonas', null, 0],
    ['Lea', null, 0],
  ]);
});

test('there is no winner before round 10 is saved', () => {
  assert.deepEqual(getWinners(createGame(...repeatRound(9, [0, 5, 10]))), []);
});

test('the lowest total after 10 rounds wins', () => {
  const winners = getWinners(createGame(...repeatRound(10, [5, 0, 10])));

  assert.deepEqual(winners.map(({ name }) => name), ['Jonas']);
});

test('a tie for first place has several winners', () => {
  const winners = getWinners(createGame(...repeatRound(10, [0, 0, 10])));

  assert.deepEqual(winners.map(({ name }) => name), ['Mira', 'Jonas']);
});

test('correcting a round can change the winner', () => {
  const game = createGame(...repeatRound(9, [0, 1, 10]), [0, 30, 10]);
  assert.equal(getWinners(game)[0].name, 'Mira');

  const corrected = {
    ...game,
    rounds: game.rounds.with(2, { number: 3, scores: { p1: 50, p2: 0, p3: 10 } }),
  };
  assert.equal(getWinners(corrected)[0].name, 'Jonas');
});

test('the round table has 10 rows with running totals', () => {
  const rows = getRoundRows(createGame([0, 23, 41], [18, 0, 35]));

  assert.equal(rows.length, 10);
  assert.deepEqual(rows.map(({ number }) => number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(rows[1].cells.map(({ score, total }) => [score, total]), [[18, 18], [0, 23], [35, 76]]);
});

test('the round table marks played, next and upcoming rounds', () => {
  const rows = getRoundRows(createGame([0, 23, 41]));

  assert.deepEqual(rows.slice(0, 3).map(({ state }) => state), ['played', 'next', 'upcoming']);
  assert.deepEqual(rows[1].cells[0], { playerId: 'p1', score: null, total: null, isBest: false });
});

test('the round table marks every player with the best score of a round', () => {
  const [round] = getRoundRows(createGame([4, 23, 4]));

  assert.deepEqual(round.cells.map(({ isBest }) => isBest), [true, false, true]);
});

test('scores are whole numbers of 0 or more', () => {
  for (const [text, score] of [['0', 0], ['46', 46], [' 7 ', 7], ['007', 7]]) {
    assert.equal(parseScore(text), score);
  }
  for (const text of ['', ' ', '-5', '1.5', '1e3', '12a', '9'.repeat(20)]) {
    assert.equal(parseScore(text), null);
  }
});
