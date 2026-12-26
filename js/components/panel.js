import { el, uniqueId } from '../utils/dom.js';

/**
 * Variants: default, emphasis, fit (fills the height it is given on a big screen).
 * `children` is a list of elements for the panel body.
 */
export function createPanel({ title, description, variant = 'default', children = [] }) {
  const titleId = uniqueId('panel');

  return el(
    'section',
    { class: `panel panel--${variant}`, 'aria-labelledby': titleId },
    el('h2', { class: 'panel__title', id: titleId }, title),
    description && el('p', { class: 'panel__description' }, description),
    children.length > 0 ? el('div', { class: 'panel__body' }, ...children) : null,
  );
}
