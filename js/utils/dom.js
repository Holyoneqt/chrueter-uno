/**
 * Creates an element.
 *
 * - `class` sets the class name.
 * - `on…` functions, such as `onClick`, become event listeners.
 * - Booleans turn an attribute on or off, except for `aria-*`, which needs "true" or "false".
 * - Properties that are null or undefined are skipped. So are children, and false.
 * - Strings are added as text, never parsed as HTML.
 */
export function el(tag, props = {}, ...children) {
  const element = document.createElement(tag);

  for (const [name, value] of Object.entries(props)) {
    if (value != null) setProp(element, name, value);
  }

  element.append(...children.flat().filter((child) => child != null && child !== false));
  return element;
}

/**
 * Replaces the children of an element without losing keyboard focus.
 * Focus stays on a child that is reused, or moves to the new one with the same `data-focus-key`.
 */
export function replaceChildrenKeepingFocus(element, ...children) {
  const focused = element.contains(document.activeElement) ? document.activeElement : null;
  element.replaceChildren(...children);
  if (!focused) return;

  const target = element.contains(focused)
    ? focused
    : findByFocusKey(element, focused.dataset.focusKey);
  target?.focus({ preventScroll: true });
}

export function findByFocusKey(element, key) {
  return key ? element.querySelector(`[data-focus-key="${CSS.escape(key)}"]`) : null;
}

let lastId = 0;

/** Returns an id that is unique on the page, for linking labels and descriptions. */
export function uniqueId(prefix) {
  lastId += 1;
  return `${prefix}-${lastId}`;
}

function setProp(element, name, value) {
  if (name.startsWith('on') && typeof value === 'function') {
    element.addEventListener(name.slice(2).toLowerCase(), value);
  } else if (typeof value === 'boolean' && !name.startsWith('aria-')) {
    element.toggleAttribute(name, value);
  } else {
    element.setAttribute(name, value);
  }
}
