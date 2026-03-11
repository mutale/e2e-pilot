import { executeRun } from "@/lib/runner/execute";
import { emitRunEvent } from "@/app/api/runs/events/route";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { targetType, targetId, headed } = await request.json();

  if (!targetType || !targetId) {
    return NextResponse.json({ error: "targetType and targetId required" }, { status: 400 });
  }

  executeRun(targetType, targetId, headed ?? false, (event) => {
    emitRunEvent(event);
  }).catch((err) => {
    emitRunEvent({ type: "run-complete", error: err.message });
  });

  return NextResponse.json({ started: true });
}
