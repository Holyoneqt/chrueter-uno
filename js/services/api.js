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
  return changeAsVisitor('create_game', { p_name: name, p_color: color, p_player_name: playerName });
}

export function joinGame(code, playerName) {
  return changeAsVisitor('join_game', { p_code: code, p_name: playerName });
}

/** Adds a player who has no device. Only for the creator and the admin. */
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

/* Admin */

/** Signs in the owner of the Supabase project, who may manage and delete every game. */
export async function signInAsAdmin({ email, password }) {
  const client = await connect(getAdminClient);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw toAdminSignInError(error);

  try {
    if (!(await run(client, 'is_admin'))) throw new ApiError('not-admin');
  } catch (error) {
    await client.auth.signOut({ scope: 'local' });
    throw error;
  }
  await liveUpdates.refresh();
}

/** Asks the database, because a remembered account may no longer be the admin. */
export async function isSignedInAsAdmin() {
  const client = await findSignedInAdminClient();
  if (!client) return false;

  const isAdmin = await run(client, 'is_admin');
  if (!isAdmin) await signOutAdmin();
  return isAdmin;
}

/** Afterwards this browser is the same visitor as before. */
export async function signOutAdmin() {
  const client = await connect(getAdminClient);
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (error) throw new ApiError(error.status ? 'unexpected' : 'connection-failed', error);
  await liveUpdates.refresh();
}

/** Deletes a game with its players and rounds. Only for the admin. */
export function deleteGame(code) {
  return change('delete_game', { p_code: code });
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

  getVisitorClient().then(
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

// The admin's account is kept apart from the visitor's, which can't be recovered once it is replaced.
const getVisitorClient = once(() => createSupabaseClient('visitor'));
const getAdminClient = once(() => createSupabaseClient('admin'));

async function createSupabaseClient(role) {
  const { createClient } = await import(LIBRARY_URL);
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { storageKey: getStorageKey(role) },
  });
}

/** Adding ?visitor=anna to the address acts as another person, to try the app alone. */
function getStorageKey(role) {
  const testVisitor = new URLSearchParams(window.location.search).get('visitor');
  return testVisitor ? `chrueter-uno.${role}.${testVisitor}` : `chrueter-uno.${role}`;
}

async function connect(getClient) {
  try {
    return await getClient();
  } catch (error) {
    throw new ApiError('connection-failed', error);
  }
}

async function findSignedInAdminClient() {
  const client = await connect(getAdminClient);
  const { data } = await client.auth.getSession();
  return data.session ? client : null;
}

/** Calls a database function as the admin if they are signed in, or else as the visitor. */
async function call(functionName, parameters) {
  const client = (await findSignedInAdminClient()) ?? (await connect(getVisitorClient));
  return run(client, functionName, parameters);
}

async function run(client, functionName, parameters) {
  const { data, error } = await client.rpc(functionName, parameters);
  if (error) throw toApiError(error);
  return data;
}

/** Changes are shown on this device without waiting for the live update. */
async function change(functionName, parameters) {
  const result = await call(functionName, parameters);
  await liveUpdates.refresh();
  return result;
}

/** Creating and joining belong to the visitor, also while the admin is signed in. */
async function changeAsVisitor(functionName, parameters) {
  const client = await connect(getVisitorClient);
  await signInVisitor(client);
  const game = await run(client, functionName, parameters);
  await liveUpdates.refresh();
  return game;
}

/** Visitors get an anonymous account when they first create or join a game. The browser remembers it. */
async function signInVisitor({ auth }) {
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

function toAdminSignInError(error) {
  if (error.status === 429) return new ApiError('too-many-attempts', error);
  if (error.code === 'invalid_credentials') return new ApiError('wrong-credentials', error);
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
