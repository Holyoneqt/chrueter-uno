import { MAX_GAME_NAME_LENGTH, MAX_PLAYER_NAME_LENGTH } from '../utils/constants.js';
import { el } from '../utils/dom.js';
import { getErrorMessage } from '../utils/error-messages.js';
import { createSubmitHandler } from '../utils/forms.js';
import { createButton } from './button.js';
import { createColorPicker } from './color-picker.js';
import { createFormError } from './form-error.js';
import { createTextField } from './text-field.js';

/**
 * Asks for the details of a new game. `onSubmit` gets `{ name, playerName, color }`
 * and may return a promise. If it fails, the form shows the error.
 */
export function createGameForm({ onSubmit }) {
  const nameField = createRequiredField({
    label: 'Game name',
    placeholder: 'e.g. Table 3, semi-final',
    emptyError: 'Give the game a name so players can find it.',
    attributes: { name: 'name', maxlength: MAX_GAME_NAME_LENGTH, autocomplete: 'off' },
  });
  const playerField = createRequiredField({
    label: 'Your name',
    help: 'You’re the first player, and you enter the scores.',
    emptyError: 'Enter your name, so the others recognise you.',
    attributes: { name: 'playerName', maxlength: MAX_PLAYER_NAME_LENGTH, autocomplete: 'nickname' },
  });
  const formError = createFormError();
  const submit = createButton({ label: 'Create game', type: 'submit' });

  const handleSubmit = createSubmitHandler(async () => {
    formError.update('');

    const invalid = [nameField, playerField].filter((field) => !field.validate());
    if (invalid.length > 0) {
      invalid[0].input.focus();
      return;
    }

    try {
      await onSubmit(Object.fromEntries(new FormData(element)));
    } catch (error) {
      formError.update(getErrorMessage(error));
    }
  });

  const element = el(
    'form',
    { class: 'game-form', novalidate: true, onSubmit: handleSubmit },
    nameField.element,
    playerField.element,
    createColorPicker({ label: 'Card colour' }),
    el('div', { class: 'game-form__footer' }, formError.element, submit),
  );

  return { element, focus: () => nameField.input.focus() };
}

/** A text field that checks itself for an empty value. */
function createRequiredField({ emptyError, ...options }) {
  const field = createTextField({ ...options, onInput: () => field.update({ error: '' }) });

  return {
    ...field,
    validate() {
      const isValid = field.input.value.trim() !== '';
      field.update({ error: isValid ? '' : emptyError });
      return isValid;
    },
  };
}
