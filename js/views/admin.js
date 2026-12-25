import { createAdminForm } from '../components/admin-form.js';
import { createButton } from '../components/button.js';
import { createIcon } from '../components/icon.js';
import { createPanel } from '../components/panel.js';
import { createToast } from '../components/toast.js';
import { isSignedInAsAdmin, signInAsAdmin, signOutAdmin } from '../services/api.js';
import { el } from '../utils/dom.js';
import { getErrorMessage } from '../utils/error-messages.js';

export function mount(container) {
  const content = el('div', {}, el('p', {}, 'Checking whether you’re signed in…'));
  const toast = createToast();
  let isMounted = true;

  container.append(
    el(
      'div',
      { class: 'admin' },
      createButton({ label: 'All games', variant: 'outline', href: '#/', icon: createIcon('back') }),
      el('h1', {}, 'Admin'),
      content,
      toast.element,
    ),
  );

  const signInForm = createAdminForm({
    async onSubmit(credentials) {
      await signInAsAdmin(credentials);
      if (!isMounted) return;
      showSignedIn().focus();
      toast.update('Signed in.');
    },
  });

  function showSignedOut() {
    signInForm.element.reset();
    content.replaceChildren(
      createPanel({
        title: 'Sign in',
        description:
          'Only for the owner of the app’s Supabase project. You don’t need this to create, join or watch games.',
        variant: 'emphasis',
        children: [signInForm.element],
      }),
    );
  }

  function showSignedIn() {
    const signOut = createButton({ label: 'Sign out', variant: 'outline', onClick: handleSignOut });
    content.replaceChildren(
      createPanel({
        title: 'You’re signed in as admin',
        description:
          'Open any game to enter or correct its scores, manage its players or delete it. Sign out to join a game as a player.',
        children: [signOut],
      }),
    );
    return signOut;
  }

  async function handleSignOut() {
    try {
      await signOutAdmin();
      if (!isMounted) return;
      showSignedOut();
      signInForm.focus();
      toast.update('Signed out.');
    } catch (error) {
      if (isMounted) toast.update(getErrorMessage(error));
    }
  }

  isSignedInAsAdmin().then(
    (isSignedIn) => {
      if (!isMounted) return;
      if (isSignedIn) showSignedIn();
      else showSignedOut();
    },
    (error) => {
      if (isMounted) content.replaceChildren(el('p', { role: 'alert' }, getErrorMessage(error)));
    },
  );

  return () => {
    isMounted = false;
    toast.update('');
  };
}
