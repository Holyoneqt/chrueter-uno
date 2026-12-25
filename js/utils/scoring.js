/**
 * Game rules as pure functions: no DOM, no network, no changes to their arguments.
 * The game format is described in docs/product.md.
 */

export const ROUNDS_PER_GAME = 10;
export const MIN_PLAYERS = 2;

/** Returns 'waiting', 'playing' or 'finished'. */
export function getStatus({ rounds }) {
  if (rounds.length === 0) return 'waiting';
  return rounds.length < ROUNDS_PER_GAME ? 'playing' : 'finished';
}

/** Returns the number of the round to enter next, or null when the game is finished. */
export function getNextRound({ rounds }) {
  return rounds.length < ROUNDS_PER_GAME ? rounds.length + 1 : null;
}

/**
 * Returns the players from first to last place. The lowest total leads.
 * Players with the same total share a rank, and the next rank is skipped: 1, 1, 3.
 * Before round 1, `rank` and `lastScore` are null and players keep the order they joined in.
 */
export function getStandings({ players, rounds }) {
  const hasStarted = rounds.length > 0;
  const lastRound = rounds.at(-1);
  const totals = players.map(({ id }) => getTotal(rounds, id));
  const lowest = Math.min(...totals);

  return players
    .map((player, index) => {
      const total = totals[index];
      return {
        player,
        total,
        rank: hasStarted ? 1 + totals.filter((other) => other < total).length : null,
        gap: total - lowest,
        lastScore: hasStarted ? lastRound.scores[player.id] : null,
      };
    })
    .sort((a, b) => a.total - b.total);
}

/** Returns the winning players: none until the game is finished, several after a tie. */
export function getWinners(game) {
  if (getStatus(game) !== 'finished') return [];

  return getStandings(game)
    .filter(({ rank }) => rank === 1)
    .map(({ player }) => player);
}

/**
 * Returns one row for each of the 10 rounds, with one cell per player.
 * `state` is 'played', 'next' or 'upcoming'. In rounds that aren't played yet,
 * `score` and `total` are null.
 */
export function getRoundRows({ players, rounds }) {
  return Array.from({ length: ROUNDS_PER_GAME }, (_, index) => {
    const round = rounds[index];
    if (!round) {
      return {
        number: index + 1,
        state: index === rounds.length ? 'next' : 'upcoming',
        cells: players.map(({ id }) => ({ playerId: id, score: null, total: null, isBest: false })),
      };
    }

    const best = Math.min(...players.map(({ id }) => round.scores[id]));
    const playedSoFar = rounds.slice(0, index + 1);

    return {
      number: index + 1,
      state: 'played',
      cells: players.map(({ id }) => ({
        playerId: id,
        score: round.scores[id],
        total: getTotal(playedSoFar, id),
        isBest: round.scores[id] === best,
      })),
    };
  });
}

/** Turns typed text into a score, or returns null if it isn't a whole number of 0 or more. */
export function parseScore(text) {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;

  const score = Number(trimmed);
  return Number.isSafeInteger(score) ? score : null;
}

function getTotal(rounds, playerId) {
  return rounds.reduce((sum, { scores }) => sum + scores[playerId], 0);
}
