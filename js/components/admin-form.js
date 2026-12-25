import { el } from '../utils/dom.js';
import { getErrorMessage } from '../utils/error-messages.js';
import { createSubmitHandler } from '../utils/forms.js';
import { createButton } from './button.js';
import { createFormError } from './form-error.js';
import { createRequiredField } from './required-field.js';

/**
 * Asks for the admin's email and password. `onSubmit` gets `{ email, password }`
 * and may return a promise. If it fails, the form shows the error.
 */
export function createAdminForm({ onSubmit }) {
  const emailField = createRequiredField({
    label: 'Email',
    emptyError: 'Enter your email address.',
    attributes: { type: 'email', name: 'email', autocomplete: 'username' },
  });
  const passwordField = createRequiredField({
    label: 'Password',
    emptyError: 'Enter your password.',
    attributes: { type: 'password', name: 'password', autocomplete: 'current-password' },
  });
  const formError = createFormError();

  const handleSubmit = createSubmitHandler(async () => {
    formError.update('');

    const invalid = [emailField, passwordField].filter((field) => !field.validate());
    if (invalid.length > 0) {
      invalid[0].input.focus();
      return;
    }

    try {
      await onSubmit({ email: emailField.input.value.trim(), password: passwordField.input.value });
    } catch (error) {
      formError.update(getErrorMessage(error));
    }
  });

  const element = el(
    'form',
    { class: 'admin-form', novalidate: true, onSubmit: handleSubmit },
    emailField.element,
    passwordField.element,
    formError.element,
    createButton({ label: 'Sign in', type: 'submit', block: true }),
  );

  return { element, focus: () => emailField.input.focus() };
}
