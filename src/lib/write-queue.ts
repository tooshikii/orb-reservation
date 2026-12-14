/**
 * Per-item write queue for optimistic saves: writes to one item run in order
 * (the last value wins); different items run in parallel.
 */
export function createWriteQueue() {
  const tails = new Map<string, Promise<unknown>>();
  return {
    enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
      const prev = tails.get(key) ?? Promise.resolve();
      const run = prev.catch(() => {}).then(task);
      tails.set(key, run);
      const clear = () => {
        if (tails.get(key) === run) tails.delete(key);
      };
      run.then(clear, clear);
      return run;
    },
    busy: () => tails.size > 0,
  };
}
