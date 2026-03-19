import { checkScheduledRuns } from "@/lib/scheduler";
import { NextResponse } from "next/server";

export async function GET() {
  await checkScheduledRuns();
  return NextResponse.json({ checked: true });
}
