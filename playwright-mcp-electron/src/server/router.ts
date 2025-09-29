import { Page } from 'playwright';
import {
  ToolRegistry,
  ToolContext,
  ensureArtifactsDir,
  resolveArtifactPath,
  slugify
} from './base';
import {
  AssetsConfig,
  SessionResponse,
  StepDefinition,
  TestSpec
} from './schema';

interface ExecutionContext {
  spec: TestSpec;
  page: Page;
  assets: AssetsConfig;
  stepIndex: number;
  artifactRoot: string;
}

interface RouterDeps {
  registry: ToolRegistry;
  logger: ToolContext['logger'];
}

const ACTION_TOOL_MAP: Record<string, string> = {
  goto: 'goto',
  click: 'click',
  fill: 'fill'
};

const ASSERT_TOOL_MAP: Record<string, string> = {
  visible: 'assert_visible',
  textContains: 'assert_textContains',
  textEquals: 'assert_textEquals'
};

function resolvePlaceholders(value: string | undefined, replacements: Record<string, string>): string | undefined {
  if (typeof value !== 'string') {
    return value;
  }
  return value.replace(/\$\{([^}]+)\}/g, (_, key) => {
    if (key in replacements) {
      return replacements[key];
    }
    return '';
  });
}

function hydrateStep(step: StepDefinition, replacements: Record<string, string>): StepDefinition {
  return {
    action: step.action,
    assert: step.assert,
    locator: step.locator ? { css: resolvePlaceholders(step.locator.css, replacements) ?? '' } : undefined,
    url: resolvePlaceholders(step.url, replacements),
    value: resolvePlaceholders(step.value, replacements)
  };
}

export class StepRouter {
  private readonly registry: ToolRegistry;
  private readonly logger: ToolContext['logger'];

  constructor({ registry, logger }: RouterDeps) {
    this.registry = registry;
    this.logger = logger;
  }

  async execute(step: StepDefinition, context: ExecutionContext): Promise<SessionResponse> {
    const slug = slugify(context.spec.meta.name);
    const assets = context.assets;
    const replacements = {
      ...(context.spec.variables ?? {}),
      ...(context.spec.secrets ?? {})
    };
    const resolvedStep = hydrateStep(step, replacements);
    const label = resolvedStep.action ?? resolvedStep.assert ?? `step-${context.stepIndex + 1}`;

    await ensureArtifactsDir(context.artifactRoot);

    try {
      const toolName = this.resolveToolName(resolvedStep);
      const params = this.buildParams(resolvedStep);
      const toolContext: ToolContext = {
        page: context.page,
        logger: this.logger,
        testName: context.spec.meta.name,
        slug,
        assets,
        artifactRoot: context.artifactRoot,
        stepIndex: context.stepIndex
      };
      const handler = this.registry.get(toolName);
      const result = await handler(params, toolContext);

      let screenshotPath = result.screenshotPath;
      if (assets.screenshotOn === 'always') {
        screenshotPath = await this.captureScreenshot(toolContext, label);
      }

      return {
        ok: result.ok,
        screenshotPath
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Step failed: ${message}`);

      let screenshotPath: string | undefined;
      if (assets.screenshotOn === 'always' || assets.screenshotOn === 'onFailure') {
        const toolContext: ToolContext = {
          page: context.page,
          logger: this.logger,
          testName: context.spec.meta.name,
          slug,
          assets,
          artifactRoot: context.artifactRoot,
          stepIndex: context.stepIndex
        };
        screenshotPath = await this.captureScreenshot(toolContext, `${label}-failure`);
      }

      return {
        ok: false,
        error: message,
        screenshotPath
      };
    }
  }

  private resolveToolName(step: StepDefinition): string {
    if (step.action) {
      const tool = ACTION_TOOL_MAP[step.action];
      if (!tool) {
        throw new Error(`Unsupported action: ${step.action}`);
      }
      return tool;
    }
    if (step.assert) {
      const tool = ASSERT_TOOL_MAP[step.assert];
      if (!tool) {
        throw new Error(`Unsupported assertion: ${step.assert}`);
      }
      return tool;
    }
    throw new Error('Step must include either an action or an assert.');
  }

  private buildParams(step: StepDefinition): Record<string, unknown> {
    const params: Record<string, unknown> = {};
    if (step.url) {
      params.url = step.url;
    }
    if (step.locator) {
      params.locator = step.locator;
    }
    if (step.value !== undefined) {
      params.value = step.value;
    }
    return params;
  }

  private async captureScreenshot(context: ToolContext, label: string): Promise<string> {
    const screenshotTool = this.registry.get('screenshot');
    const artifactPath = resolveArtifactPath(context.artifactRoot, context.stepIndex, label);
    const result = await screenshotTool({ path: artifactPath }, context);
    return result.screenshotPath ?? artifactPath;
  }
}
