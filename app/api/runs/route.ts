import { executeRun } from "@/lib/runner/execute";
import { emitRunEvent } from "@/lib/events";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { targetType, targetId, headed, skipAuth, runMode } = await request.json();

  if (!targetType || !targetId) {
    return NextResponse.json({ error: "targetType and targetId required" }, { status: 400 });
  }

  const VALID_TARGET_TYPES = ["test", "section", "scope", "block"];
  if (!VALID_TARGET_TYPES.includes(targetType)) {
    return NextResponse.json({ error: "Invalid targetType. Must be: test, section, scope, or block" }, { status: 400 });
  }

  executeRun(targetType, targetId, headed ?? false, (event) => {
    emitRunEvent(event);
  }, skipAuth ?? false, runMode).catch((err) => {
    emitRunEvent({ type: "run-complete", error: err.message });
  });

  return NextResponse.json({ started: true });
}
