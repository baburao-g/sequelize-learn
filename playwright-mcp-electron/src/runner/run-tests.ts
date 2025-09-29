import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import { readFile } from 'fs/promises';
import path from 'path';
import process from 'process';
import chalk from 'chalk';
import {
  SessionStartRequest,
  StepDefinition,
  TestCase,
  TestSuite
} from '../server/schema';

const projectRoot = path.resolve(__dirname, '..', '..');
const testsPath = path.join(projectRoot, 'tests', 'tests.json');
const port = Number(process.env.PORT ?? 1444);

interface StepSummary {
  name: string;
  ok: boolean;
  error?: string;
  screenshotPath?: string;
}

interface TestSummary {
  name: string;
  steps: StepSummary[];
  ok: boolean;
}

async function readSuite(): Promise<TestSuite> {
  const raw = await readFile(testsPath, 'utf-8');
  return JSON.parse(raw) as TestSuite;
}

async function startServer(): Promise<ChildProcessWithoutNullStreams> {
  const cliPath = path.join(projectRoot, 'src', 'cli', 'index.ts');
  const tsNodeRegister = require.resolve('ts-node/register');
  const child = spawn('node', ['-r', tsNodeRegister, cliPath], {
    cwd: projectRoot,
    env: { ...process.env, PORT: String(port) },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  return await new Promise((resolve, reject) => {
    let resolved = false;

    const onData = (data: Buffer) => {
      const text = data.toString();
      process.stdout.write(chalk.gray(`[server] ${text}`));
      if (!resolved && text.includes('Electron MCP server listening')) {
        resolved = true;
        resolve(child);
      }
    };

    child.stdout.on('data', onData);
    child.stderr.on('data', (data) => {
      const text = data.toString();
      process.stderr.write(chalk.gray(`[server] ${text}`));
    });

    child.on('exit', (code) => {
      if (!resolved) {
        reject(new Error(`Server exited before startup (code ${code ?? 'unknown'})`));
      }
    });
  });
}

async function stopServer(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve) => {
    child.once('exit', () => resolve());
    child.kill('SIGINT');
  });
}

async function postJSON<T>(endpoint: string, body: unknown): Promise<T> {
  const response = await fetch(`http://127.0.0.1:${port}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Request failed (${response.status}): ${text}`);
  }

  return (await response.json()) as T;
}

function stepLabel(step: StepDefinition, index: number): string {
  if (step.action) {
    return `${index + 1}. action:${step.action}`;
  }
  if (step.assert) {
    return `${index + 1}. assert:${step.assert}`;
  }
  return `${index + 1}. step`;
}

function relativePath(filePath?: string): string | undefined {
  if (!filePath) {
    return undefined;
  }
  return path.relative(projectRoot, filePath);
}

async function runTest(caseItem: TestCase): Promise<TestSummary> {
  const { spec, runOptions } = caseItem;
  console.log(chalk.bold(`\nRunning test: ${spec.meta.name}`));
  const summary: TestSummary = { name: spec.meta.name, steps: [], ok: true };

  try {
    const startPayload: SessionStartRequest = { spec, runOptions };
    await postJSON('/session/start', startPayload);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(chalk.red(`Failed to start session: ${message}`));
    summary.ok = false;
    return summary;
  }

  for (let index = 0; index < spec.steps.length; index += 1) {
    const step = spec.steps[index];
    const label = stepLabel(step, index);
    process.stdout.write(`  ${label} ... `);
    try {
      const response = await postJSON<{ ok: boolean; error?: string; screenshotPath?: string }>(
        '/session/step',
        { step }
      );
      const screenshotRelative = relativePath(response.screenshotPath);
      if (response.ok) {
        process.stdout.write(chalk.green('ok'));
      } else {
        summary.ok = false;
        process.stdout.write(chalk.red('failed'));
      }
      if (screenshotRelative) {
        process.stdout.write(chalk.gray(` [${screenshotRelative}]`));
      }
      process.stdout.write('\n');
      summary.steps.push({
        name: label,
        ok: response.ok,
        error: response.error,
        screenshotPath: screenshotRelative
      });
      if (!response.ok) {
        break;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      process.stdout.write(chalk.red('error') + '\n');
      summary.ok = false;
      summary.steps.push({ name: label, ok: false, error: message });
      break;
    }
  }

  try {
    await postJSON('/session/end', {});
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(chalk.yellow(`Warning: failed to end session cleanly (${message})`));
  }

  return summary;
}

async function main(): Promise<void> {
  const suite = await readSuite();
  const server = await startServer();
  const summaries: TestSummary[] = [];

  try {
    for (const testCase of suite.tests) {
      const summary = await runTest(testCase);
      summaries.push(summary);
    }
  } finally {
    await stopServer(server);
  }

  console.log(chalk.bold('\nSummary')); 
  for (const summary of summaries) {
    const indicator = summary.ok ? chalk.green('✔') : chalk.red('✖');
    const artifactHint = summary.ok
      ? summary.steps[summary.steps.length - 1]?.screenshotPath
      : summary.steps.find((step) => !step.ok)?.screenshotPath;
    const line = `${indicator} ${summary.name}`;
    if (artifactHint) {
      console.log(`${line} ${chalk.gray(`(${artifactHint})`)}`);
    } else {
      console.log(line);
    }
  }

  const allPassed = summaries.every((summary) => summary.ok);
  process.exitCode = allPassed ? 0 : 1;
}

main().catch((error) => {
  console.error(chalk.red(`Fatal runner error: ${error instanceof Error ? error.message : String(error)}`));
  process.exitCode = 1;
});
