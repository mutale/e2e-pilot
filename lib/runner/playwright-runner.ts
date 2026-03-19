import { TestRunner, RunResult, TestRunnerConfig } from "./types";
import { buildTestFile } from "./template";
import { spawn } from "child_process";

export class PlaywrightRunner implements TestRunner {
  name = "playwright";

  buildTestFile(opts: Parameters<TestRunner["buildTestFile"]>[0]): string {
    return buildTestFile(opts);
  }

  execute(config: TestRunnerConfig): Promise<RunResult> {
    return new Promise((resolve) => {
      // Use the project's playwright.config.ts which already configures
      // screenshot, video, and trace settings
      const args = [
        "playwright", "test", config.specPath,
        "--reporter=list",
        "--output", config.outputDir,
      ];
      if (config.headed) args.push("--headed");

      const proc = spawn("npx", args, {
        cwd: process.cwd(),
        env: {
          ...process.env,
          // Only show browser window when user explicitly requests headed mode (Watch button)
          HEADED: config.headed ? "true" : "false",
        },
      });

      let stdout = "";
      let stderr = "";

      proc.stdout.on("data", (d) => { stdout += d.toString(); });
      proc.stderr.on("data", (d) => { stderr += d.toString(); });

      proc.on("close", (code) => {
        resolve({ exitCode: code ?? 1, stdout, stderr });
      });
    });
  }
}
