/**
 * All data access and live updates. Nothing else in the app knows about Supabase.
 *
 * The rules are checked by the database functions in supabase/schema.sql.
 * Failed calls throw an ApiError; views turn its `code` into a message.
 */

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config.js';
import { createLiveUpdates } from './live-updates.js';

const LIBRARY_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';

export class ApiError extends Error {
  constructor(code, cause) {
    super(code, { cause });
    this.name = 'ApiError';
    this.code = code;
  }
}

/* Games and players */

export function createGame({ name, color, playerName }) {
  return change('create_game', { p_name: name, p_color: color, p_player_name: playerName });
}

export function joinGame(code, playerName) {
  return change('join_game', { p_code: code, p_name: playerName });
}

/** Adds a player who has no device. Only for the creator. */
export function addPlayer(code, name) {
  return change('add_player', { p_code: code, p_name: name });
}

export function renamePlayer(code, playerId, name) {
  return change('rename_player', { p_code: code, p_player_id: playerId, p_name: name });
}

export function removePlayer(code, playerId) {
  return change('remove_player', { p_code: code, p_player_id: playerId });
}

/* Rounds */

/** Adds the next round. `scores` maps every player id to a score. */
export function saveRound(code, roundNumber, scores) {
  return change('save_round', { p_code: code, p_number: roundNumber, p_scores: scores });
}

/** Replaces the scores of a saved round. */
export function updateRound(code, roundNumber, scores) {
  return change('update_round', { p_code: code, p_number: roundNumber, p_scores: scores });
}

/* Live updates */

const liveUpdates = createLiveUpdates();
const connectionListeners = new Set();
let isConnected = false;

/** Sends all games, newest first, now and after every change. Returns `unsubscribe`. */
export function subscribeToGames(handlers) {
  startListening();
  return liveUpdates.subscribe(() => call('get_games'), handlers);
}

/** Sends one game, now and after every change. Returns `unsubscribe`. */
export function subscribeToGame(code, handlers) {
  startListening();
  return liveUpdates.subscribe(() => call('get_game', { p_code: code }), handlers);
}

/** Tells `onChange` whether updates are arriving, now and when that changes. Returns `unsubscribe`. */
export function subscribeToConnection(onChange) {
  connectionListeners.add(onChange);
  onChange(isConnected);
  return () => connectionListeners.delete(onChange);
}

function setConnected(value) {
  if (value === isConnected) return;
  isConnected = value;
  for (const onChange of connectionListeners) onChange(isConnected);
}

/** Opens one connection for the whole app, which stays open until the page is closed. */
const startListening = once(() => {
  // Phones pause pages in the background, so changes may have been missed.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) liveUpdates.refresh();
  });
  window.addEventListener('online', () => liveUpdates.refresh());

  getClient().then(
    (client) =>
      client
        .channel('games')
        .on('postgres_changes', { event: '*', schema: 'public' }, () => liveUpdates.refresh())
        .subscribe((status) => {
          setConnected(status === 'SUBSCRIBED');
          // Also after a lost connection: load what was missed in the meantime.
          if (isConnected) liveUpdates.refresh();
        }),
    () => {}, // The subscribers report that the library couldn't be loaded.
  );
});

/* Supabase */

const getClient = once(async () => {
  const { createClient } = await import(LIBRARY_URL);
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { storageKey: getStorageKey() } });
});

/** Adding ?visitor=anna to the address acts as another person, to try the app alone. */
function getStorageKey() {
  const testVisitor = new URLSearchParams(window.location.search).get('visitor');
  return testVisitor ? `chrueter-uno.visitor.${testVisitor}` : 'chrueter-uno.visitor';
}

async function call(functionName, parameters) {
  const client = await getClient().catch((error) => {
    throw new ApiError('connection-failed', error);
  });
  const { data, error } = await client.rpc(functionName, parameters);
  if (error) throw toApiError(error);
  return data;
}

/** Changes need a visitor, and are shown on this device without waiting for the live update. */
async function change(functionName, parameters) {
  await signIn();
  const game = await call(functionName, parameters);
  await liveUpdates.refresh();
  return game;
}

/** Visitors get an anonymous account when they first create or join a game. The browser remembers it. */
async function signIn() {
  const { auth } = await getClient().catch((error) => {
    throw new ApiError('connection-failed', error);
  });
  const { data } = await auth.getSession();
  if (data.session) return;

  const { error } = await auth.signInAnonymously();
  if (error) throw toSignInError(error);
}

function toApiError(error) {
  // Our database functions raise errors with one of our own codes as the message.
  if (error.code === 'P0001') return new ApiError(error.message);
  // Without an answer from the server there is no error code.
  return new ApiError(error.code ? 'unexpected' : 'connection-failed', error);
}

function toSignInError(error) {
  if (error.status === 429) return new ApiError('too-many-visitors', error);
  if (error.code === 'anonymous_provider_disabled') return new ApiError('sign-in-disabled', error);
  return new ApiError(error.status ? 'unexpected' : 'connection-failed', error);
}

function once(action) {
  let result;
  let isDone = false;
  return () => {
    if (!isDone) {
      isDone = true;
      result = action();
    }
    return result;
  };
}
