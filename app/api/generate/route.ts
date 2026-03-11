import { generateTestCode } from "@/lib/ai/generate";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { testCaseId } = await request.json();
  if (!testCaseId) {
    return NextResponse.json({ error: "testCaseId required" }, { status: 400 });
  }
  try {
    const code = await generateTestCode(testCaseId);
    return NextResponse.json({ code });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
