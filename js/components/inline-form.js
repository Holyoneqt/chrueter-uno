import { el } from '../utils/dom.js';
import { getErrorMessage } from '../utils/error-messages.js';
import { createSubmitHandler } from '../utils/forms.js';
import { createButton } from './button.js';
import { createTextField } from './text-field.js';

/**
 * A form with one field.
 *
 * - `field` takes the options of a text field.
 * - `validate` gets the trimmed value and returns an error message, or '' if it's fine.
 * - `onSubmit` gets the trimmed value and may return a promise. If it fails, the form shows the error.
 * - `clearAfterSubmit` empties the field for the next entry.
 * - With `onCancel`, the buttons go below the field.
 */
export function createInlineForm({
  field: fieldOptions,
  submitLabel,
  submitVariant = 'primary',
  validate,
  onSubmit,
  onCancel,
  clearAfterSubmit = false,
}) {
  const field = createTextField({
    ...fieldOptions,
    onInput: () => field.update({ error: '' }),
  });

  function showError(error) {
    field.update({ error });
    field.input.focus();
  }

  const handleSubmit = createSubmitHandler(async () => {
    const value = field.input.value.trim();
    const problem = validate(value);
    if (problem) {
      showError(problem);
      return;
    }

    try {
      await onSubmit(value);
      if (clearAfterSubmit) field.input.value = '';
    } catch (error) {
      showError(getErrorMessage(error));
    }
  });

  const element = el(
    'form',
    {
      class: `inline-form${onCancel ? ' inline-form--stacked' : ''}`,
      novalidate: true,
      onSubmit: handleSubmit,
    },
    field.element,
    el(
      'div',
      { class: 'inline-form__buttons' },
      createButton({ label: submitLabel, variant: submitVariant, type: 'submit' }),
      onCancel && createButton({ label: 'Cancel', variant: 'link', onClick: onCancel }),
    ),
  );

  return { element, focus: () => field.input.focus() };
}
