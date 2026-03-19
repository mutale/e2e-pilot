#!/usr/bin/env node

const args = process.argv.slice(2);
const command = args[0];

const API_URL = process.env.E2E_PILOT_URL || "http://localhost:3000";
const API_TOKEN = process.env.E2E_PILOT_TOKEN || "";

async function apiCall(method: string, path: string, body?: any) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (API_TOKEN) headers["Authorization"] = `Bearer ${API_TOKEN}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`Error ${res.status}: ${err}`);
    process.exit(1);
  }

  return res.json();
}

async function run() {
  switch (command) {
    case "run": {
      const targetType = args[1] || "block";
      const targetId = args[2];
      if (!targetId) {
        console.error("Usage: e2e-pilot run <targetType> <targetId>");
        process.exit(1);
      }
      console.log(`Triggering ${targetType} run for ${targetId}...`);
      const result = await apiCall("POST", "/api/runs", { targetType, targetId });
      console.log("Run started:", result);
      break;
    }

    case "list": {
      const type = args[1] || "blocks";
      if (type === "blocks") {
        const blocks = await apiCall("GET", "/api/blocks");
        console.log("\nTest Blocks:");
        for (const block of blocks) {
          console.log(`  ${block.id}  ${block.name}  (${block.scopes?.length || 0} scopes)`);
        }
      }
      break;
    }

    case "status": {
      const runId = args[1];
      if (!runId) {
        console.error("Usage: e2e-pilot status <runId>");
        process.exit(1);
      }
      const run = await apiCall("GET", `/api/runs/${runId}`);
      console.log(`Run ${run.id}: ${run.status}`);
      if (run.errorMessage) console.log(`Error: ${run.errorMessage}`);
      break;
    }

    case "report": {
      const blockId = args[1];
      const format = args[2] || "json";
      if (!blockId) {
        console.error("Usage: e2e-pilot report <blockId> [json|csv]");
        process.exit(1);
      }
      const report = await apiCall("GET", `/api/blocks/${blockId}/security-report?format=${format}`);
      console.log(format === "json" ? JSON.stringify(report, null, 2) : report);
      break;
    }

    default:
      console.log(`
E2E Pilot CLI

Usage:
  e2e-pilot run <targetType> <targetId>   Trigger a test run
  e2e-pilot list blocks                    List all test blocks
  e2e-pilot status <runId>                 Check run status
  e2e-pilot report <blockId> [json|csv]    Generate security report

Environment:
  E2E_PILOT_URL    API URL (default: http://localhost:3000)
  E2E_PILOT_TOKEN  API token for authentication
      `);
  }
}

run().catch((err) => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
