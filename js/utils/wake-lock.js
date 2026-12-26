/**
 * Keeps the screen from switching off while the page is visible, where the browser allows it.
 * Returns a function that stops it.
 */
export function keepScreenAwake() {
  let lock = null;
  let isStopped = false;

  async function request() {
    if (document.hidden || !navigator.wakeLock) return;
    try {
      const newLock = await navigator.wakeLock.request('screen');
      if (isStopped) newLock.release();
      else lock = newLock;
    } catch {
      // Refused, for example to save battery. The presentation works without it.
    }
  }

  // The browser drops the lock whenever the page is hidden.
  document.addEventListener('visibilitychange', request);
  request();

  return () => {
    isStopped = true;
    document.removeEventListener('visibilitychange', request);
    lock?.release();
  };
}
