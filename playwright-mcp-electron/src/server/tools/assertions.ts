import { expect } from '@playwright/test';
import { ToolContext, ToolRegistry, ToolResult } from '../base';
import { Locator } from '../schema';

interface AssertionParams {
  locator: Locator;
  value?: string;
}

export function registerAssertionTools(registry: ToolRegistry): void {
  registry.register('assert_visible', async ({ locator }: AssertionParams, context: ToolContext): Promise<ToolResult> => {
    if (!locator?.css) {
      throw new Error('Missing CSS locator for assert_visible.');
    }
    await expect(context.page.locator(locator.css)).toBeVisible();
    context.logger.info(`Asserted visible: ${locator.css}`);
    return { ok: true };
  });

  registry.register(
    'assert_textContains',
    async ({ locator, value }: AssertionParams, context: ToolContext): Promise<ToolResult> => {
      if (!locator?.css) {
        throw new Error('Missing CSS locator for assert_textContains.');
      }
      if (value === undefined) {
        throw new Error('Missing value for assert_textContains.');
      }
      await expect(context.page.locator(locator.css)).toContainText(value);
      context.logger.info(`Asserted text contains for ${locator.css}: ${value}`);
      return { ok: true };
    }
  );

  registry.register(
    'assert_textEquals',
    async ({ locator, value }: AssertionParams, context: ToolContext): Promise<ToolResult> => {
      if (!locator?.css) {
        throw new Error('Missing CSS locator for assert_textEquals.');
      }
      if (value === undefined) {
        throw new Error('Missing value for assert_textEquals.');
      }
      await expect(context.page.locator(locator.css)).toHaveText(value);
      context.logger.info(`Asserted text equals for ${locator.css}: ${value}`);
      return { ok: true };
    }
  );
}
