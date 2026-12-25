import { el } from '../utils/dom.js';

/**
 * Variants: primary, outline, pill, link.
 * With `href` it renders a link that looks like a button.
 * `attributes` adds native attributes, such as `aria-label`.
 */
export function createButton({
  label,
  variant = 'primary',
  type = 'button',
  href,
  icon,
  block = false,
  disabled = false,
  attributes = {},
  onClick,
}) {
  const shared = {
    ...attributes,
    class: `button button--${variant}${block ? ' button--block' : ''}`,
    onClick,
  };

  return href
    ? el('a', { ...shared, href }, icon, label)
    : el('button', { ...shared, type, disabled }, icon, label);
}
