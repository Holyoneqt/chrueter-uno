import { el, uniqueId } from '../utils/dom.js';
import { createFormError } from './form-error.js';

const VARIANTS = {
  text: { type: 'text' },
  code: {
    type: 'text',
    maxlength: 4,
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
  },
  number: { type: 'number', inputmode: 'numeric', min: 0, step: 1 },
};

/**
 * Variants: text, code, number.
 * `attributes` adds native input attributes, such as `maxlength` or `autocomplete`.
 */
export function createTextField({
  label,
  variant = 'text',
  value,
  placeholder,
  help,
  error = '',
  inline = false,
  attributes = {},
  onInput,
}) {
  const id = uniqueId('field');
  const helpId = help ? `${id}-help` : null;
  const errorId = `${id}-error`;
  const formError = createFormError({ id: errorId });

  const input = el('input', {
    ...VARIANTS[variant],
    ...attributes,
    class: `field__input field__input--${variant}`,
    id,
    value,
    placeholder,
    'aria-describedby': [helpId, errorId].filter(Boolean).join(' '),
    onInput,
  });

  const element = el(
    'div',
    { class: `field${inline ? ' field--inline' : ''}` },
    el('label', { class: 'field__label', for: id }, label),
    input,
    help && el('p', { class: 'field__help', id: helpId }, help),
    formError.element,
  );

  function update({ error: message }) {
    formError.update(message);
    input.setAttribute('aria-invalid', message !== '');
  }

  update({ error });
  return { element, input, update };
}
