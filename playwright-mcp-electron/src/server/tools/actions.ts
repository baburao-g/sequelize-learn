import { ToolContext, ToolRegistry, ToolResult } from '../base';
import { Locator } from '../schema';

interface ActionParams {
  locator: Locator;
  value?: string;
}

export function registerActionTools(registry: ToolRegistry): void {
  registry.register('click', async ({ locator }: ActionParams, context: ToolContext): Promise<ToolResult> => {
    if (!locator?.css) {
      throw new Error('Missing CSS locator for click action.');
    }
    await context.page.click(locator.css);
    context.logger.info(`Clicked ${locator.css}`);
    return { ok: true };
  });

  registry.register('fill', async ({ locator, value }: ActionParams, context: ToolContext): Promise<ToolResult> => {
    if (!locator?.css) {
      throw new Error('Missing CSS locator for fill action.');
    }
    await context.page.fill(locator.css, value ?? '');
    context.logger.info(`Filled ${locator.css}`);
    return { ok: true };
  });
}
