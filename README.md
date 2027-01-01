# Conduit

A lightweight, native **Windows-first** desktop manager for Model Context Protocol (MCP) servers, built with **Wails (Go + WebView2 + React + TypeScript)**.

Stop hand-editing JSON configs across multiple AI clients. Manage all your MCP servers in one central vault, toggle them per client without losing credentials, preview diffs before writing, and run live JSON-RPC health checks.

## Key Features

- **Central MCP Vault (`~/.conduit/registry.json`)**: Toggle servers on/off per client without deleting commands or environment variables. Automatically migrates legacy `~/.mcp-rack/registry.json` on first launch.
- **Windows-First Auto-Detection**: Automatically locates standard and **Microsoft Store (MSIX)** Claude Desktop configs, plus Cursor, Windsurf, VS Code, and Antigravity.
- **MSIX `PATH` Auto-Fix**: Resolves short commands (`npx`, `uvx`, `node`) to absolute paths when syncing to sandboxed MSIX installs.
- **Live MCP Health Check**: Runs a real `initialize` + `tools/list` JSON-RPC 2.0 handshake over `stdio` (or HTTP reachability check), reporting latency and exact tool counts.
- **Safe Atomic Sync**: Previews the exact JSON diff before applying, preserves unrelated client settings, and creates timestamped `.bak` backups automatically.

## Supported Clients (Windows)

| Client | Config Path | Root Key |
| :--- | :--- | :--- |
| Claude Desktop (Standard) | `%APPDATA%\Claude\claude_desktop_config.json` | `mcpServers` |
| Claude Desktop (MSIX) | `%LOCALAPPDATA%\Packages\Claude_*\LocalCache\Roaming\Claude\claude_desktop_config.json` | `mcpServers` |
| Cursor | `%USERPROFILE%\.cursor\mcp.json` | `mcpServers` |
| Windsurf | `%USERPROFILE%\.codeium\windsurf\mcp_config.json` | `mcpServers` |
| VS Code | `%APPDATA%\Code\User\mcp.json` | `servers` |
| Antigravity | `%USERPROFILE%\.gemini\antigravity\mcp_config.json` | `mcpServers` |

## Architecture

```text
conduit/
├── main.go                    # Wails v2 entry point
├── app.go                     # Exposed Go bindings for the frontend
├── internal/
│   ├── registry/              # Central registry.json store & atomic backups
│   ├── adapters/              # Per-client Windows detection, diff preview & sync
│   └── health/                # JSON-RPC 2.0 stdio & HTTP health probe
├── frontend/                  # React + TypeScript + Zod UI
└── .github/workflows/         # CI tests & automated Windows .exe releases
```

## Development

### Prerequisites

- Go 1.23+
- Node.js 20+
- [Wails CLI v2](https://wails.io/docs/gettingstarted/installation) (`go install github.com/wailsapp/wails/v2/cmd/wails@latest`)

### Run locally

```bash
# Run Go unit tests
go test ./internal/...

# Start Wails dev mode (Go + Vite hot reload)
wails dev

# Build production Windows binary
wails build
```

## License

MIT © 2027 Luis Rojas (`isaoxly`)
