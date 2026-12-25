/**
 * Wraps the submit action of a form: the page doesn't reload, and a second
 * press is ignored while the first one is still being saved.
 */
export function createSubmitHandler(action) {
  let isBusy = false;

  return async (event) => {
    event.preventDefault();
    if (isBusy) return;

    isBusy = true;
    try {
      await action();
    } finally {
      isBusy = false;
    }
  };
}
