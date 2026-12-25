import { MAX_PLAYER_NAME_LENGTH } from '../utils/constants.js';
import { createInlineForm } from './inline-form.js';

/** An inline form for a player's name. Takes the options of an inline form, plus `label` and `value`. */
export function createPlayerNameForm({ label, value, autocomplete = 'off', ...options }) {
  return createInlineForm({
    ...options,
    field: { label, value, attributes: { maxlength: MAX_PLAYER_NAME_LENGTH, autocomplete } },
    validate: (name) => (name === '' ? 'Enter a name.' : ''),
  });
}
