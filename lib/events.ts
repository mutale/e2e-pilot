/**
 * Global event emitter for SSE run events.
 * Uses globalThis to survive HMR and module re-evaluation in Next.js.
 */

type Listener = (data: string) => void;

const globalForEvents = globalThis as unknown as {
  __e2ePilotListeners?: Set<Listener>;
};

function getListeners(): Set<Listener> {
  if (!globalForEvents.__e2ePilotListeners) {
    globalForEvents.__e2ePilotListeners = new Set();
  }
  return globalForEvents.__e2ePilotListeners;
}

export function emitRunEvent(event: Record<string, unknown>) {
  const data = JSON.stringify(event);
  getListeners().forEach((fn) => {
    try { fn(data); } catch {}
  });
}

export function addRunListener(listener: Listener): () => void {
  const listeners = getListeners();
  listeners.add(listener);
  return () => listeners.delete(listener);
}
