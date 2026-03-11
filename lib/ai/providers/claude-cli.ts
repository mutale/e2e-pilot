import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export async function generateWithClaudeCli(systemPrompt: string, userPrompt: string): Promise<string> {
  const fullPrompt = `${systemPrompt}\n\n---\n\nUser request:\n${userPrompt}`;
  try {
    const { stdout } = await execFileAsync("claude", ["--print", "-p", fullPrompt], {
      timeout: 120_000,
      maxBuffer: 1024 * 1024,
    });
    return stdout.trim();
  } catch (err: unknown) {
    const error = err as Error & { stderr?: string };
    throw new Error(`Claude CLI failed: ${error.stderr || error.message}`);
  }
}
