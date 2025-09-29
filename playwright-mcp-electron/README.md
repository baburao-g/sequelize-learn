# Playwright MCP Electron

An Electron-aware Model Context Protocol (MCP) server that drives end-to-end tests directly inside an Electron application window using Playwright. The server exposes a suite of automation tools (navigation, actions, assertions, artifacts) and is bundled with a JSON-driven runner plus a sample Electron host app.

## Features

- Adds `browserType = "electron"` support on top of the existing Playwright automation options.
- Launches the Electron application under test through `playwright._electron.launch({ args: ['.'] })`.
- Routes MCP tool invocations to the first Electron window so that navigation, interactions, and assertions occur inside the app.
- CLI entry point `playwright-mcp-electron` (`pnpm mcp`) starts the MCP HTTP server on `PORT` (default `1444`).
- JSON runner (`pnpm run:tests`) executes the provided SauceDemo workflow against the embedded Electron page and collects artifacts per step.
- Ships with a minimal Electron sample app that can be extended for real-world scenarios.

## Getting Started

```bash
pnpm install
pnpm build
```

### Run the MCP server

```bash
pnpm mcp
```

The server logs `Electron MCP server listening on :1444` when it is ready.

### Execute the bundled tests

```bash
pnpm run:tests
```

The runner spawns the MCP server (if not already running), executes the tests defined in `tests/tests.json`, and saves screenshots for every step beneath `.artifacts/<slugified-test-name>/`.

## Headless vs Headful

Electron headless support depends on the operating system. Set `runOptions.headless` to `true` in the JSON test spec (or export `HEADLESS=1`) to request headless mode; the Electron app forwards the flag through the `HEADLESS` environment variable. When headless is unsupported, Electron automatically falls back to headful mode.

## Project Layout

```
playwright-mcp-electron/
  src/
    cli/               # CLI entry point for the MCP server
    runner/            # JSON runner built on top of the MCP server
    server/            # MCP core (schema, router, tool registry, Electron integration)
  electron-app/        # Sample Electron host used by the server
  tests/               # JSON specifications consumed by the runner
```

## Scripts

| Script | Description |
| --- | --- |
| `pnpm build` | Compile the TypeScript sources into `dist/`. |
| `pnpm mcp` | Launch the Electron-aware MCP HTTP server. |
| `pnpm run:tests` | Run the JSON-driven test suite end-to-end via the MCP server. |

## Notes

- The MCP server exposes a simple HTTP API consumed by the runner. This makes it easy to integrate with other clients or orchestrators.
- Screenshots are written to `.artifacts` and grouped by test slug. Video and HAR capture are stubbed so the interface is ready for future enhancement.
- The sample Electron app listens to the `ELECTRON_START_URL` environment variable to allow direct navigation to external pages during tests.
