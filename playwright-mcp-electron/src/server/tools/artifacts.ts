import { dirname } from 'path';
import { mkdir } from 'fs/promises';
import { ToolContext, ToolRegistry, ToolResult } from '../base';

interface ScreenshotParams {
  path: string;
}

export function registerArtifactTools(registry: ToolRegistry): void {
  registry.register('screenshot', async ({ path }: ScreenshotParams, context: ToolContext): Promise<ToolResult> => {
    const directory = dirname(path);
    await mkdir(directory, { recursive: true });
    await context.page.screenshot({ path, fullPage: true });
    context.logger.info(`Saved screenshot to ${path}`);
    return { ok: true, screenshotPath: path };
  });
}
