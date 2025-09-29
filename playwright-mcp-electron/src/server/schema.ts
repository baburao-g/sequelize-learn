export type BrowserType = 'chromium' | 'firefox' | 'webkit' | 'electron';

export interface Locator {
  css: string;
}

export type StepAction = 'goto' | 'click' | 'fill';
export type StepAssertion = 'visible' | 'textContains' | 'textEquals';

export interface StepDefinition {
  action?: StepAction;
  assert?: StepAssertion;
  locator?: Locator;
  url?: string;
  value?: string;
}

export interface AssetsConfig {
  screenshotOn?: 'always' | 'onFailure' | 'never';
  video?: boolean;
  har?: boolean;
}

export interface TargetConfig {
  type: 'web';
  browser: BrowserType;
}

export interface TestSpec {
  meta: {
    name: string;
    description?: string;
    tags?: string[];
  };
  target: TargetConfig;
  variables?: Record<string, string>;
  secrets?: Record<string, string>;
  assets?: AssetsConfig;
  steps: StepDefinition[];
}

export interface TestCase {
  spec: TestSpec;
  runOptions?: RunOptions;
}

export interface TestSuite {
  tests: TestCase[];
}

export interface RunOptions {
  headless?: boolean;
}

export interface StepResult {
  ok: boolean;
  message?: string;
  screenshotPath?: string;
}

export interface SessionStartRequest {
  spec: TestSpec;
  runOptions?: RunOptions;
}

export interface StepRequest {
  step: StepDefinition;
}

export interface SessionResponse {
  ok: boolean;
  error?: string;
  screenshotPath?: string;
}
