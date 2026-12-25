import { MAX_PLAYER_NAME_LENGTH } from './constants.js';
import { MIN_PLAYERS } from './scoring.js';

const MESSAGES = {
  'already-joined': 'You’ve already joined this game. Reload the page to see it.',
  'connection-failed': 'No connection. Check your internet connection and try again.',
  'invalid-name': `Enter a name. Player names can have up to ${MAX_PLAYER_NAME_LENGTH} characters.`,
  'joining-closed': 'This game has already started, so you can only watch.',
  'name-taken': 'Someone in this game already has this name. Add an initial or use another name.',
  'not-creator': 'Only the person who created this game can change it.',
  'not-enough-players': `Add at least ${MIN_PLAYERS} players before you save round 1.`,
  'player-not-found': 'This player is no longer in the game.',
  'players-locked': 'The game has started, so its players can’t change any more.',
  'round-already-saved': 'This round is already saved. To change it, use “Edit” in the round table.',
  'sign-in-disabled':
    'Creating and joining games is turned off. The host has to allow anonymous sign-ins in Supabase.',
  'too-many-visitors':
    'Too many people joined from this network in the last hour. Use mobile data, or ask the creator to add you.',
};

/** Turns an error from the API into a message that says what to do. */
export function getErrorMessage(error) {
  if (MESSAGES[error.code]) return MESSAGES[error.code];

  console.error(error);
  return 'Something went wrong. Reload the page and try again.';
}

export function describeUnknownCode(code) {
  return `No game uses code ${code}. Check the code with your host.`;
}
