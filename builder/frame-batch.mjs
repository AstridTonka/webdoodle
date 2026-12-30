// Keep the latest geometry request and perform it once per animation frame.
export function createFrameBatch(request, run) {
  let queued = false,
    latest,
    generation = 0;
  return {
    schedule(value) {
      latest = value;
      if (queued) return;
      queued = true;
      const current = generation;
      request(() => {
        if (current !== generation) return;
        queued = false;
        run(latest);
      });
    },
    cancel() {
      generation++;
      queued = false;
      latest = undefined;
    }
  };
}
