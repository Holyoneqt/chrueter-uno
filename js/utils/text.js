import { getNextRound, getStandings, getStatus, ROUNDS_PER_GAME } from './scoring.js';

const listFormat = new Intl.ListFormat('en-GB', { type: 'conjunction' });

/** ['Mira', 'Jonas'] becomes "Mira and Jonas". */
export function formatNames(players) {
  return listFormat.format(players.map(({ name }) => name));
}

export function formatPoints(count) {
  return `${count} ${count === 1 ? 'point' : 'points'}`;
}

export function formatPlayerCount(count) {
  return `${count} ${count === 1 ? 'player' : 'players'}`;
}

/** Sums a game up in two short texts: its status, and who is leading or won. */
export function describeGame(game) {
  const status = getStatus(game);
  if (status === 'waiting') {
    return { status: 'Waiting for round 1', detail: 'Players can still join' };
  }

  const leaders = getStandings(game).filter(({ rank }) => rank === 1);
  const names = formatNames(leaders.map(({ player }) => player));
  const points = formatPoints(leaders[0].total);

  if (status === 'finished') {
    return { status: `Finished, ${names} won`, detail: `Won with ${points}` };
  }
  return {
    status: `Round ${getNextRound(game)} of ${ROUNDS_PER_GAME} next`,
    detail: `${names} ${leaders.length === 1 ? 'leads' : 'lead'} with ${points}`,
  };
}
