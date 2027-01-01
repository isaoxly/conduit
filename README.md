<div align="center">

<img src="./docs/logo.png" width="88" alt="Conduit logo" />

# Conduit

**The native Windows-first control center for your Model Context Protocol (MCP) servers.**

Manage every MCP server from one local vault, toggle them per AI client with spring animations, preview JSON diffs before writing, and run real JSON-RPC health checks — wrapped in a lightweight **Liquid Glass** desktop app.

<p>
  <strong>English</strong> · <a href="./README.es.md">Español</a>
</p>

<p>
  <kbd>Go 1.23+</kbd>
  <kbd>Wails v2 (WebView2)</kbd>
  <kbd>React + TypeScript</kbd>
  <kbd>Tailwind CSS</kbd>
  <kbd>Windows 11 Acrylic</kbd>
  <kbd>MIT License</kbd>
</p>

</div>

---

## Why Conduit?

If you use more than one AI coding assistant on Windows, your MCP configs are scattered across hidden folders with different JSON schemas — and on Microsoft Store (MSIX) installs of Claude Desktop, sandboxed `PATH` rules silently break `npx` and `uvx`.

**Conduit** replaces manual JSON editing with a fast, single-binary (~10 MB) desktop interface built with Go and WebView2.

> [!TIP]
> **Zero cloud, zero telemetry.** Your registry and environment tokens stay strictly on your machine in `~/.conduit/registry.json`, and every sync writes a timestamped `.bak` backup before touching any client file.

## Features

| Feature | What it solves |
| :--- | :--- |
| **Central MCP Vault** | Toggle servers on/off per client without deleting commands or API keys. |
| **Windows Auto-Detection** | Detects standard & **MSIX** Claude Desktop, Cursor, Windsurf, VS Code, and Antigravity automatically. |
| **MSIX `PATH` Auto-Fix** | Resolves `npx`, `uvx`, and `node` to absolute paths for sandboxed Windows installs. |
| **Live JSON-RPC Health Check** | Runs a real `initialize` + `tools/list` handshake over `stdio` or HTTP, reporting latency and exact tool counts. |
| **Diff Preview & Atomic Backups** | Shows the exact JSON diff before applying, preserves unrelated client keys, and creates `.bak` files. |
| **1-Click MCP Presets** | Add popular servers (GitHub, Playwright, Context7, Filesystem, Fetch) in seconds. |
| **Liquid Glass Desktop UI** | Native Windows 11 Acrylic translucency, frameless glass titlebar, and Framer Motion spring animations. |

## Supported Clients (Windows)

| Client | Config Path | Root Key |
| :--- | :--- | :--- |
| **Claude Desktop (Standard)** | `%APPDATA%\Claude\claude_desktop_config.json` | `mcpServers` |
| **Claude Desktop (MSIX)** | `%LOCALAPPDATA%\Packages\Claude_*\LocalCache\Roaming\Claude\claude_desktop_config.json` | `mcpServers` |
| **Cursor** | `%USERPROFILE%\.cursor\mcp.json` | `mcpServers` |
| **Windsurf** | `%USERPROFILE%\.codeium\windsurf\mcp_config.json` | `mcpServers` |
| **VS Code** | `%APPDATA%\Code\User\mcp.json` | `servers` |
| **Antigravity** | `%USERPROFILE%\.gemini\antigravity\mcp_config.json` | `mcpServers` |

## Architecture

```mermaid
flowchart LR
  UI["React + TypeScript UI\n(Tailwind + Framer Motion + Zod)"] -->|Wails IPC| App["Go Backend (app.go)"]
  App --> Vault["Central Vault\n~/.conduit/registry.json"]
  App --> Probe["MCP Health Probe\nJSON-RPC 2.0 stdio / HTTP"]
  App --> Adapters["Windows Adapters\nAtomic Write + .bak"]
  Adapters --> Clients["Claude Desktop · Cursor · Windsurf\nVS Code · Antigravity"]
```

## Quick Start (Development)

### Prerequisites
- **Go 1.23+**
- **Node.js 20+**
- **Wails CLI v2** (`go install` from Wails v2 CLI)

### Run locally

```bash
# 1. Run Go unit tests
go test -v ./internal/...

# 2. Typecheck frontend
cd frontend && npm install && npm run typecheck && cd ..

# 3. Start native desktop app in dev mode
wails dev

# 4. Build standalone Windows binary (build/bin/conduit.exe)
wails build
```

## Contributing

Adding support for a new AI client only requires a small adapter entry in `internal/adapters/windows.go`. Pull requests and issues are welcome.

## License

Released under the [MIT License](./LICENSE) — Copyright © 2027 **Luis Rojas** (`isaoxly`).
