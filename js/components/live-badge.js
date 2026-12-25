import { el } from '../utils/dom.js';

/** Shows whether scores update by themselves. Pass true to `update` while connected. */
export function createLiveBadge() {
  const label = el('span', {});
  const element = el(
    'span',
    { class: 'live-badge' },
    el('span', { class: 'live-badge__dot', 'aria-hidden': 'true' }),
    label,
  );

  function update(isLive) {
    label.textContent = isLive ? 'Updates live' : 'Connecting…';
    element.classList.toggle('live-badge--offline', !isLive);
  }

  update(false);
  return { element, update };
}
