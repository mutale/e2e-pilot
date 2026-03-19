import { prisma } from "@/lib/db";
import { executeRun } from "@/lib/runner/execute";
import { emitRunEvent } from "@/lib/events";
import { NextResponse } from "next/server";
import { createHmac } from "crypto";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const event = request.headers.get("x-github-event");

  if (!event)
    return NextResponse.json(
      { error: "Missing event header" },
      { status: 400 }
    );

  // Find matching webhook configs
  const configs = await prisma.webhookConfig.findMany({
    where: { provider: "github", enabled: true },
  });

  for (const config of configs) {
    // Verify signature
    if (config.secret) {
      const expected =
        "sha256=" +
        createHmac("sha256", config.secret).update(body).digest("hex");
      if (signature !== expected) continue;
    }

    // Check if event is in the configured events
    const allowedEvents = config.events.split(",").map((e) => e.trim());
    if (!allowedEvents.includes(event)) continue;

    // Parse payload
    const payload = JSON.parse(body);

    // For pull_request, only trigger on opened/synchronize
    if (
      event === "pull_request" &&
      !["opened", "synchronize"].includes(payload.action)
    )
      continue;

    // Check repo URL matches if configured
    if (config.repoUrl && payload.repository?.html_url !== config.repoUrl)
      continue;

    // Trigger test run
    if (config.targetId) {
      executeRun(
        config.targetType as "test" | "section" | "scope" | "block",
        config.targetId,
        false,
        (evt) => {
          emitRunEvent(evt);
        }
      ).catch(console.error);
    }
  }

  return NextResponse.json({ received: true });
}
