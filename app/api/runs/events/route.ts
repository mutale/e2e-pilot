import { NextRequest } from "next/server";

type Listener = (data: string) => void;
const listeners = new Set<Listener>();

export function emitRunEvent(event: Record<string, unknown>) {
  const data = JSON.stringify(event);
  listeners.forEach((fn) => fn(data));
}

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const listener: Listener = (data: string) => {
        controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      };
      listeners.add(listener);

      const keepalive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          clearInterval(keepalive);
        }
      }, 30_000);

      req.signal.addEventListener("abort", () => {
        listeners.delete(listener);
        clearInterval(keepalive);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
