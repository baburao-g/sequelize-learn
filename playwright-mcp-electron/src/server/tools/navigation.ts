import { ToolContext, ToolRegistry, ToolResult } from '../base';

interface GotoParams {
  url: string;
}

export function registerNavigationTools(registry: ToolRegistry): void {
  registry.register('goto', async ({ url }: GotoParams, context: ToolContext): Promise<ToolResult> => {
    if (!url) {
      throw new Error('Missing URL for goto action.');
    }
    await context.page.goto(url, { waitUntil: 'load' });
    context.logger.info(`Navigated to ${url}`);
    return { ok: true };
  });
}
