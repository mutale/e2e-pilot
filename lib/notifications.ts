import { prisma } from "./db";

type NotificationEvent = {
  type: "run-complete" | "test-pass" | "test-fail" | "test-error";
  testName?: string;
  blockName?: string;
  status?: string;
  message?: string;
  url?: string;
};

export async function sendNotifications(workspaceId: string | null, event: NotificationEvent): Promise<void> {
  if (!workspaceId) return;

  const configs = await prisma.notificationConfig.findMany({
    where: { workspaceId, enabled: true },
  });

  for (const config of configs) {
    const allowedEvents = config.events.split(",").map(e => e.trim());
    if (!allowedEvents.includes(event.type)) continue;

    try {
      if (config.type === "slack") {
        await sendSlackNotification(config.webhookUrl, event);
      } else if (config.type === "email") {
        // Email not implemented yet — placeholder
        console.log(`Email notification: ${event.type} — ${event.message}`);
      } else if (config.type === "webhook") {
        await sendGenericWebhook(config.webhookUrl, event);
      }
    } catch (err) {
      console.error(`Notification failed for ${config.type}:`, err);
    }
  }
}

async function sendSlackNotification(webhookUrl: string, event: NotificationEvent): Promise<void> {
  const emoji = event.type === "test-pass" ? "\u2705" : event.type === "test-fail" ? "\u274C" : event.type === "test-error" ? "\u26A0\uFE0F" : "\uD83D\uDCCB";
  const color = event.type === "test-pass" ? "#22c55e" : event.type === "test-fail" ? "#ef4444" : event.type === "test-error" ? "#f97316" : "#3b82f6";

  const payload = {
    attachments: [{
      color,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `${emoji} *E2E Pilot \u2014 ${event.type.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}*\n${event.testName ? `Test: ${event.testName}\n` : ""}${event.blockName ? `Block: ${event.blockName}\n` : ""}${event.message || ""}`,
          },
        },
      ],
    }],
  };

  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function sendGenericWebhook(webhookUrl: string, event: NotificationEvent): Promise<void> {
  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: event.type,
      test: event.testName,
      block: event.blockName,
      status: event.status,
      message: event.message,
      timestamp: new Date().toISOString(),
    }),
  });
}
