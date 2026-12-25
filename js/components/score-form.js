import { el } from '../utils/dom.js';
import { getErrorMessage } from '../utils/error-messages.js';
import { createSubmitHandler } from '../utils/forms.js';
import { parseScore } from '../utils/scoring.js';
import { createButton } from './button.js';
import { createFormError } from './form-error.js';
import { createPanel } from './panel.js';
import { createTextField } from './text-field.js';

/**
 * One score per player, for a new round or to correct a saved one.
 *
 * - `values` fills the fields: player id → score or typed text.
 * - `onSubmit` gets player id → score, and may return a promise. If it fails, the form shows the error.
 * - `getValues` returns what is typed at the moment, to carry it over to a new form.
 */
export function createScoreForm({
  title,
  description,
  players,
  values = {},
  submitLabel,
  onSubmit,
  onCancel,
}) {
  const fields = players.map(({ id, name }) => {
    const field = createTextField({
      label: name,
      variant: 'number',
      inline: true,
      value: values[id],
      attributes: { 'data-focus-key': `score-${id}` },
      onInput: () => field.update({ error: '' }),
    });
    return { id, ...field };
  });
  const formError = createFormError();

  const handleSubmit = createSubmitHandler(async () => {
    formError.update('');

    const entries = fields.map((field) => ({ field, score: parseScore(field.input.value) }));
    for (const { field, score } of entries) {
      field.update({ error: score === null ? 'Enter a whole number, 0 or more.' : '' });
    }
    const firstInvalid = entries.find(({ score }) => score === null);
    if (firstInvalid) {
      firstInvalid.field.input.focus();
      return;
    }

    try {
      await onSubmit(Object.fromEntries(entries.map(({ field, score }) => [field.id, score])));
    } catch (error) {
      formError.update(getErrorMessage(error));
    }
  });

  const form = el(
    'form',
    { class: 'score-form', novalidate: true, onSubmit: handleSubmit },
    ...fields.map(({ element }) => element),
    formError.element,
    createButton({
      label: submitLabel,
      type: 'submit',
      block: true,
      attributes: { 'data-focus-key': 'save-scores' },
    }),
    onCancel && createButton({ label: 'Cancel', variant: 'outline', block: true, onClick: onCancel }),
  );

  return {
    element: createPanel({ title, description, variant: 'emphasis', children: [form] }),
    getValues: () => Object.fromEntries(fields.map(({ id, input }) => [id, input.value])),
    focus: () => fields[0].input.focus(),
  };
}
