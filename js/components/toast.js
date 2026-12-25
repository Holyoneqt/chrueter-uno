import { el } from '../utils/dom.js';

const VISIBLE_MS = 6000;

/**
 * Add the element to the page before the first message.
 * Screen readers only announce changes to a region that is already there.
 * A message disappears after a few seconds; an empty string removes it at once.
 */
export function createToast() {
  const element = el('div', { class: 'toast-region', role: 'status' });
  let timer = null;

  function update(message) {
    clearTimeout(timer);
    element.replaceChildren(...(message ? [el('p', { class: 'toast' }, message)] : []));
    if (message) timer = setTimeout(update, VISIBLE_MS, '');
  }

  return { element, update };
}
