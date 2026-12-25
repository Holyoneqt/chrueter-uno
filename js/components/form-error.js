import { el } from '../utils/dom.js';

/** Hidden while its message is empty. */
export function createFormError({ id, message = '' } = {}) {
  const element = el('p', { class: 'form-error', id, role: 'alert' }, message);

  return {
    element,
    update(newMessage) {
      element.textContent = newMessage;
    },
  };
}
