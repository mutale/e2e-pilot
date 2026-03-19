export type RunResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

export type TestRunnerConfig = {
  specPath: string;
  headed: boolean;
  outputDir: string;
};

export interface TestRunner {
  name: string;
  buildTestFile(opts: {
    testName: string;
    startUrl: string;
    navigationSteps: string;
    useBridge: boolean;
    extensionPath: string;
    authStoragePath: string;
    postLoginUrl?: string;
    testBody: string;
    steps?: Array<{ name: string; generatedCode: string }>;
  }): string;
  execute(config: TestRunnerConfig): Promise<RunResult>;
}
