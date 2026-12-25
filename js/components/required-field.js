import { createTextField } from './text-field.js';

/**
 * A text field that checks itself for an empty value. Takes the options of a text field,
 * plus `emptyError`. `validate` shows or clears that error and returns whether the field is filled in.
 */
export function createRequiredField({ emptyError, ...options }) {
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
