// Automatic disk backup through the local studio server.
// After a change, a backup is made once there has been no activity for a while (idleMs),
// but at most every minIntervalMs. The server does not store identical versions twice.
export function createAutoBackup({
  backup,
  snapshot,
  now = () => Date.now(),
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  idleMs = 60_000,
  minIntervalMs = 600_000,
  onState = () => {}
}) {
  let dirty = false,
    busy = false,
    timer = null,
    last = 0,
    stopped = false;
  const schedule = delay => {
    clearTimer(timer);
    timer = stopped ? null : setTimer(run, Math.max(0, delay));
  };
  async function run() {
    timer = null;
    if (!dirty || stopped) return;
    if (busy) {
      schedule(idleMs);
      return;
    }
    const wait = last + minIntervalMs - now();
    if (last && wait > 0) {
      schedule(wait);
      return;
    }
    const current = await snapshot();
    // Empty projects that have not been set up yet need no backup.
    if (!current) {
      dirty = false;
      return;
    }
    busy = true;
    dirty = false;
    onState({kind: 'saving'});
    try {
      await backup(current.content, {id: current.id, name: current.name});
      last = now();
      onState({kind: 'saved', at: last});
    } catch (error) {
      // Try again later; the change stays pending.
      dirty = true;
      onState({kind: 'failed', error});
      schedule(minIntervalMs);
    } finally {
      busy = false;
    }
    if (dirty && !timer) schedule(idleMs);
  }
  return {
    // Call on every saved change.
    changed() {
      if (stopped) return;
      dirty = true;
      schedule(idleMs);
    },
    // Back up right away if there are unsaved changes (e.g. before switching projects).
    async flush() {
      if (!dirty) return;
      clearTimer(timer);
      timer = null;
      const previous = last;
      last = 0;
      try {
        await run();
      } finally {
        if (!last) last = previous;
      }
    },
    stop() {
      stopped = true;
      clearTimer(timer);
      timer = null;
    },
    get pending() {
      return dirty;
    },
    get lastBackup() {
      return last;
    }
  };
}

export const autoBackupID = projectID =>
  `${String(projectID)
    .replace(/[^\w-]/g, '')
    .slice(0, 90)}-auto`;
