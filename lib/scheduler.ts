import { prisma } from "./db";
import { executeRun } from "./runner/execute";
import { emitRunEvent } from "@/lib/events";

function parseCronToMs(cronExpr: string): number | null {
  // Simple cron parser: support "@hourly", "@daily", "@weekly", or "Xm", "Xh", "Xd" format
  if (cronExpr === "@hourly") return 60 * 60 * 1000;
  if (cronExpr === "@daily") return 24 * 60 * 60 * 1000;
  if (cronExpr === "@weekly") return 7 * 24 * 60 * 60 * 1000;
  const match = cronExpr.match(/^(\d+)(m|h|d)$/);
  if (!match) return null;
  const val = parseInt(match[1]);
  if (match[2] === "m") return val * 60 * 1000;
  if (match[2] === "h") return val * 60 * 60 * 1000;
  if (match[2] === "d") return val * 24 * 60 * 60 * 1000;
  return null;
}

export function computeNextRun(
  cronExpr: string,
  lastRunAt: Date | null
): Date | null {
  const interval = parseCronToMs(cronExpr);
  if (!interval) return null;
  const base = lastRunAt || new Date();
  return new Date(base.getTime() + interval);
}

export async function checkScheduledRuns(): Promise<void> {
  const now = new Date();
  const dueRuns = await prisma.scheduledRun.findMany({
    where: {
      enabled: true,
      nextRunAt: { lte: now },
    },
  });

  for (const scheduled of dueRuns) {
    // Execute the run
    executeRun(
      scheduled.targetType as "test" | "section" | "scope" | "block",
      scheduled.targetId,
      false,
      (evt) => {
        emitRunEvent(evt);
      }
    ).catch(console.error);

    // Update lastRunAt and compute next run
    const nextRunAt = computeNextRun(scheduled.cronExpr, now);
    await prisma.scheduledRun.update({
      where: { id: scheduled.id },
      data: { lastRunAt: now, nextRunAt },
    });
  }
}
