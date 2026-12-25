import { el } from '../utils/dom.js';
import { createSubmitHandler } from '../utils/forms.js';
import { createButton } from './button.js';

/**
 * Asks before something is removed for good. `onConfirm` may return a promise;
 * a second press is ignored until it is done.
 */
export function createConfirmation({ question, confirmLabel, onConfirm, onCancel }) {
  const confirm = createButton({ label: confirmLabel, onClick: createSubmitHandler(onConfirm) });

  const element = el(
    'div',
    { class: 'confirmation' },
    el('p', { class: 'confirmation__question' }, question),
    confirm,
    createButton({ label: 'Cancel', variant: 'link', onClick: onCancel }),
  );

  return { element, focus: () => confirm.focus() };
}
