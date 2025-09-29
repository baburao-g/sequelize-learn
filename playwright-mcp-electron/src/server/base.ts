import { mkdir } from 'fs/promises';
import path from 'path';
import { Page } from 'playwright';
import { AssetsConfig } from './schema';

export type LogLevel = 'info' | 'warn' | 'error';

export interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export function createLogger(): Logger {
  return {
    info: (message: string) => console.log(`[INFO] ${message}`),
    warn: (message: string) => console.warn(`[WARN] ${message}`),
    error: (message: string) => console.error(`[ERROR] ${message}`)
  };
}

export interface ToolContext {
  page: Page;
  logger: Logger;
  testName: string;
  slug: string;
  assets: AssetsConfig;
  artifactRoot: string;
  stepIndex: number;
}

export interface ToolResult {
  ok: boolean;
  message?: string;
  screenshotPath?: string;
}

export type ToolHandler<TParams = any> = (
  params: TParams,
  context: ToolContext
) => Promise<ToolResult>;

export class ToolRegistry {
  private readonly tools = new Map<string, ToolHandler>();

  register(name: string, handler: ToolHandler): void {
    this.tools.set(name, handler);
  }

  get(name: string): ToolHandler {
    const handler = this.tools.get(name);
    if (!handler) {
      throw new Error(`Tool not registered: ${name}`);
    }
    return handler;
  }
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') || 'test';
}

export async function ensureArtifactsDir(root: string): Promise<void> {
  await mkdir(root, { recursive: true });
}

export function resolveArtifactPath(
  artifactRoot: string,
  stepIndex: number,
  label: string
): string {
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const fileName = `${String(stepIndex + 1).padStart(2, '0')}-${safeLabel}.png`;
  return path.join(artifactRoot, fileName);
}
