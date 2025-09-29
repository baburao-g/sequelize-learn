#!/usr/bin/env node
import express from 'express';
import path from 'path';
import { createLogger, slugify, ToolRegistry } from '../server/base';
import { ElectronController } from '../server/electron-mcp';
import { StepRouter } from '../server/router';
import {
  AssetsConfig,
  SessionResponse,
  SessionStartRequest,
  StepDefinition,
  TestSpec
} from '../server/schema';
import { registerNavigationTools } from '../server/tools/navigation';
import { registerActionTools } from '../server/tools/actions';
import { registerAssertionTools } from '../server/tools/assertions';
import { registerArtifactTools } from '../server/tools/artifacts';

const app = express();
app.use(express.json({ limit: '1mb' }));

const logger = createLogger();
const registry = new ToolRegistry();
registerNavigationTools(registry);
registerActionTools(registry);
registerAssertionTools(registry);
registerArtifactTools(registry);

const electronController = new ElectronController(logger);
const stepRouter = new StepRouter({ registry, logger });

let currentSpec: TestSpec | null = null;
let currentAssets: AssetsConfig = { screenshotOn: 'never' };
let artifactRoot = '';
let stepIndex = 0;

function normalizeAssets(assets?: AssetsConfig): AssetsConfig {
  return {
    screenshotOn: assets?.screenshotOn ?? 'never',
    video: assets?.video ?? false,
    har: assets?.har ?? false
  };
}

function ensureElectronBrowserType(spec: TestSpec): TestSpec {
  const browser = spec.target.browser === 'chromium' ? 'electron' : spec.target.browser;
  if (browser !== 'electron') {
    throw new Error(`Unsupported browser type: ${spec.target.browser}. Use electron.`);
  }
  return {
    ...spec,
    target: {
      ...spec.target,
      browser: 'electron'
    }
  };
}

app.post('/session/start', async (req, res) => {
  try {
    const payload = req.body as SessionStartRequest;
    const normalizedSpec = ensureElectronBrowserType(payload.spec);
    await electronController.ensureLaunched(normalizedSpec, payload.runOptions);
    currentSpec = normalizedSpec;
    currentAssets = normalizeAssets(normalizedSpec.assets);
    const slug = slugify(normalizedSpec.meta.name);
    artifactRoot = path.resolve(process.cwd(), '.artifacts', slug);
    stepIndex = 0;
    logger.info(`Session started for test: ${normalizedSpec.meta.name}`);
    res.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Failed to start session: ${message}`);
    res.status(500).json({ ok: false, error: message });
  }
});

app.post('/session/step', async (req, res) => {
  if (!currentSpec) {
    res.status(400).json({ ok: false, error: 'Session not started' });
    return;
  }

  const payload = req.body as { step: StepDefinition };
  try {
    const response: SessionResponse = await stepRouter.execute(payload.step, {
      spec: currentSpec,
      page: electronController.page,
      assets: currentAssets,
      stepIndex,
      artifactRoot
    });
    stepIndex += 1;
    res.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Error while executing step: ${message}`);
    res.status(500).json({ ok: false, error: message });
  }
});

app.post('/session/end', async (_req, res) => {
  logger.info('Ending current session.');
  currentSpec = null;
  stepIndex = 0;
  res.json({ ok: true });
});

const port = Number(process.env.PORT ?? 1444);
app.listen(port, () => {
  logger.info(`Electron MCP server listening on :${port}`);
});

const shutdown = async () => {
  logger.info('Shutting down MCP server.');
  await electronController.dispose();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
