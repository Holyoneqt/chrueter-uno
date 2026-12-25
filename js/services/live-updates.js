/**
 * Keeps subscribers up to date with data that is read from a server.
 * It doesn't know where the data comes from: call `refresh` whenever it may have changed.
 */
export function createLiveUpdates() {
  const refreshers = new Set();

  /**
   * Sends the result of `read` now, and again after a refresh if it changed.
   * Returns `unsubscribe`.
   */
  function subscribe(read, { onChange, onError }) {
    let lastSent = null;
    let isOutdated = false;
    let loading = null;

    function send(data) {
      const serialized = JSON.stringify(data);
      if (serialized === lastSent) return;
      lastSent = serialized;
      onChange(data);
    }

    function fail(error) {
      // Keep showing the last data while the connection is down.
      if (error.code === 'connection-failed' && lastSent !== null) return;
      lastSent = null;
      onError(error);
    }

    // One read at a time, so an older answer can't replace a newer one.
    async function load() {
      while (isOutdated && refreshers.has(refreshThis)) {
        isOutdated = false;
        const [data, error] = await read().then((result) => [result, null], (reason) => [null, reason]);
        if (!refreshers.has(refreshThis)) break;
        if (error) fail(error);
        else send(data);
      }
      loading = null;
    }

    function refreshThis() {
      isOutdated = true;
      loading ??= load();
      return loading;
    }

    refreshers.add(refreshThis);
    refreshThis();
    return () => refreshers.delete(refreshThis);
  }

  /** Reads everything again. Resolves once all subscribers have the current data. */
  async function refresh() {
    await Promise.all([...refreshers].map((refreshOne) => refreshOne()));
  }

  return { subscribe, refresh };
}
