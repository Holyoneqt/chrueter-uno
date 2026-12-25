import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createLiveUpdates } from '../js/services/live-updates.js';

const connectionError = Object.assign(new Error(), { code: 'connection-failed' });
const nextTick = () => new Promise((resolve) => setTimeout(resolve));

/** A source whose value can be changed, or set to an error to make reading fail. */
function createSource(value) {
  const source = {
    value,
    received: [],
    errors: [],
    read: async () => {
      if (source.value instanceof Error) throw source.value;
      return source.value;
    },
    handlers: {
      onChange: (data) => source.received.push(data),
      onError: (error) => source.errors.push(error.code),
    },
  };
  return source;
}

test('data is sent at once, and again only when it changed', async () => {
  const live = createLiveUpdates();
  const source = createSource('a');
  live.subscribe(source.read, source.handlers);
  await live.refresh();
  source.value = 'b';
  await live.refresh();

  assert.deepEqual(source.received, ['a', 'b']);
});

test('nothing is sent after unsubscribing, even if data was on its way', async () => {
  const live = createLiveUpdates();
  const source = createSource('a');
  live.subscribe(source.read, source.handlers)();
  await nextTick();
  await live.refresh();

  assert.deepEqual(source.received, []);
});

test('a refresh during a slow read reads once more', async () => {
  const live = createLiveUpdates();
  const answers = [];
  const received = [];
  live.subscribe(() => new Promise((resolve) => answers.push(resolve)), { onChange: (data) => received.push(data), onError: assert.fail });
  live.refresh();
  const done = live.refresh();
  assert.equal(answers.length, 1);
  answers[0]('old');
  await nextTick();
  answers[1]('new');
  await done;

  assert.deepEqual(received, ['old', 'new']);
  assert.equal(answers.length, 2);
});

test('a lost connection keeps the last data', async () => {
  const live = createLiveUpdates();
  const source = createSource('a');
  live.subscribe(source.read, source.handlers);
  await live.refresh();
  source.value = connectionError;
  await live.refresh();

  assert.deepEqual(source.errors, []);
});

test('a failed first load is reported, and data follows once it works', async () => {
  const live = createLiveUpdates();
  const source = createSource(connectionError);
  live.subscribe(source.read, source.handlers);
  await live.refresh();
  source.value = 'a';
  await live.refresh();

  assert.ok(source.errors.includes('connection-failed'));
  assert.deepEqual(source.received, ['a']);
});
