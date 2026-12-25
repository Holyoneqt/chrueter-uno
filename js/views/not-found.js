import { createButton } from '../components/button.js';
import { createIcon } from '../components/icon.js';
import { el } from '../utils/dom.js';

export function mount(container) {
  container.append(
    el('h1', {}, 'Page not found'),
    el('p', {}, 'This address doesn’t match any page. Check the link, or find the game in the list.'),
    createButton({ label: 'All games', variant: 'outline', href: '#/', icon: createIcon('back') }),
  );

  return () => {};
}
