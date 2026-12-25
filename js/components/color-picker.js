import { GAME_COLORS } from '../utils/constants.js';
import { el } from '../utils/dom.js';

const LABELS = { red: 'Red', yellow: 'Yellow', green: 'Green', blue: 'Blue' };

/** A radio group. Its value is part of the surrounding form under `name`. */
export function createColorPicker({ label, name = 'color', value = GAME_COLORS[0] }) {
  const options = GAME_COLORS.map((color) =>
    el(
      'label',
      { class: 'color-picker__option', 'data-game': color },
      el('input', {
        class: 'color-picker__input visually-hidden',
        type: 'radio',
        name,
        value: color,
        checked: color === value,
      }),
      el('span', { class: 'color-picker__swatch' }),
      el('span', { class: 'color-picker__name' }, LABELS[color]),
    ),
  );

  return el(
    'fieldset',
    { class: 'color-picker' },
    el('legend', { class: 'color-picker__legend' }, label),
    el('div', { class: 'color-picker__options' }, ...options),
  );
}
