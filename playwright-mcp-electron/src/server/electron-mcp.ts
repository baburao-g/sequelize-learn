import { _electron as electron, ElectronApplication, Page } from 'playwright';
import path from 'path';
import { Logger } from './base';
import { RunOptions, TestSpec } from './schema';

export interface ElectronSession {
  type: 'electron';
  app: ElectronApplication;
  page: Page;
}

export class ElectronController {
  private electronApp: ElectronApplication | null = null;
  private electronPage: Page | null = null;
  private readonly projectRoot: string;

  constructor(private readonly logger: Logger) {
    this.projectRoot = path.resolve(__dirname, '../../..');
  }

  async ensureLaunched(spec: TestSpec, runOptions?: RunOptions): Promise<Page> {
    if (this.electronPage) {
      return this.electronPage;
    }

    const env: NodeJS.ProcessEnv = { ...process.env };
    if (runOptions?.headless) {
      env.HEADLESS = '1';
    }
    const electronAppDir = path.join(this.projectRoot, 'electron-app');
    const args = ['.'];

    this.logger.info('Launching Electron application via Playwright.');
    const app = await electron.launch({
      args,
      cwd: electronAppDir,
      env,
      timeout: 120_000
    });

    const page = await app.firstWindow();
    this.logger.info('Electron application ready; acquired first window.');

    this.electronApp = app;
    this.electronPage = page;
    return page;
  }

  get page(): Page {
    if (!this.electronPage) {
      throw new Error('Electron page is not available. Launch has not been called yet.');
    }
    return this.electronPage;
  }

  async dispose(): Promise<void> {
    if (this.electronApp) {
      await this.electronApp.close();
      this.electronApp = null;
      this.electronPage = null;
    }
  }
}

export async function launchElectronApp(
  args: string[] = ['.'],
  env: Record<string, string> = {}
): Promise<ElectronSession> {
  const cwd = path.resolve(__dirname, '../../..', 'electron-app');
  const app = await electron.launch({ args, env: { ...process.env, ...env }, cwd });
  const page = await app.firstWindow();
  return { type: 'electron', app, page };
}
