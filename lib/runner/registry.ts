import { TestRunner } from "./types";
import { PlaywrightRunner } from "./playwright-runner";

const runners: Record<string, TestRunner> = {
  playwright: new PlaywrightRunner(),
};

export function getRunner(name: string = "playwright"): TestRunner {
  const runner = runners[name];
  if (!runner) throw new Error(`Unknown runner: ${name}. Available: ${Object.keys(runners).join(", ")}`);
  return runner;
}

export function registerRunner(runner: TestRunner): void {
  runners[runner.name] = runner;
}

export function getAvailableRunners(): string[] {
  return Object.keys(runners);
}
