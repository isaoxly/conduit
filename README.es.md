<div align="center">

<img src="./docs/logo.png" width="88" alt="Conduit logo" />

# Conduit

**El centro de control nativo, pensado primero para Windows, para tus servidores Model Context Protocol (MCP).**

Administra cada servidor MCP desde un único vault local, actívalos o desactívalos por cliente de IA con animaciones spring, previsualiza los diffs de JSON antes de escribir y ejecuta health checks reales por JSON-RPC — todo dentro de una app de escritorio ligera con estilo **Liquid Glass**.

<p>
  <a href="./README.md">English</a> · <strong>Español</strong>
</p>

<p>
  <kbd>Go 1.23+</kbd>
  <kbd>Wails v2 (WebView2)</kbd>
  <kbd>React + TypeScript</kbd>
  <kbd>Tailwind CSS</kbd>
  <kbd>Windows 11 Acrylic</kbd>
  <kbd>Licencia MIT</kbd>
</p>

</div>

---

## ¿Por qué Conduit?

Si usas más de un asistente de código con IA en Windows, tus configuraciones MCP terminan repartidas en carpetas ocultas con distintos esquemas JSON — y en instalaciones de Claude Desktop desde Microsoft Store (MSIX), las reglas del `PATH` en sandbox rompen silenciosamente `npx` y `uvx`.

**Conduit** reemplaza la edición manual de JSON por una interfaz de escritorio rápida en un único binario (~10 MB), construida con Go y WebView2.

> [!TIP]
> **Sin nube y sin telemetría.** Tu registro y tus tokens de entorno permanecen estrictamente en tu equipo en `~/.conduit/registry.json`, y cada sincronización guarda un respaldo `.bak` con marca de tiempo antes de tocar cualquier archivo de cliente.

## Características

| Característica | Qué resuelve |
| :--- | :--- |
| **Vault central de MCPs** | Activa o desactiva servidores por cliente sin borrar comandos ni API keys. |
| **Auto-detección en Windows** | Detecta automáticamente Claude Desktop estándar y **MSIX**, Cursor, Windsurf, VS Code y Antigravity. |
| **Auto-fix de `PATH` en MSIX** | Resuelve `npx`, `uvx` y `node` a rutas absolutas para instalaciones Windows en sandbox. |
| **Health Check JSON-RPC en vivo** | Ejecuta un handshake real `initialize` + `tools/list` sobre `stdio` o HTTP, reportando latencia y número exacto de tools. |
| **Vista previa de diffs y respaldos atómicos** | Muestra el diff exacto de JSON antes de aplicar, preserva claves ajenas de cada cliente y crea archivos `.bak`. |
| **Presets de MCPs en 1 clic** | Añade servidores populares (GitHub, Playwright, Context7, Filesystem, Fetch, Sequential Thinking) en segundos. |
| **UI de escritorio Liquid Glass** | Translucidez nativa Windows 11 Acrylic, barra superior sin bordes de vidrio y animaciones spring con Framer Motion. |

## Clientes compatibles (Windows)

| Cliente | Ruta de configuración | Clave raíz |
| :--- | :--- | :--- |
| **Claude Desktop (Estándar)** | `%APPDATA%\Claude\claude_desktop_config.json` | `mcpServers` |
| **Claude Desktop (MSIX)** | `%LOCALAPPDATA%\Packages\Claude_*\LocalCache\Roaming\Claude\claude_desktop_config.json` | `mcpServers` |
| **Cursor** | `%USERPROFILE%\.cursor\mcp.json` | `mcpServers` |
| **Windsurf** | `%USERPROFILE%\.codeium\windsurf\mcp_config.json` | `mcpServers` |
| **VS Code** | `%APPDATA%\Code\User\mcp.json` | `servers` |
| **Antigravity** | `%USERPROFILE%\.gemini\antigravity\mcp_config.json` | `mcpServers` |

## Arquitectura

```mermaid
flowchart LR
  UI["UI React + TypeScript\n(Tailwind + Framer Motion + Zod)"] -->|Wails IPC| App["Backend Go (app.go)"]
  App --> Vault["Vault central\n~/.conduit/registry.json"]
  App --> Probe["Health Probe MCP\nJSON-RPC 2.0 stdio / HTTP"]
  App --> Adapters["Adaptadores Windows\nEscritura atómica + .bak"]
  Adapters --> Clients["Claude Desktop · Cursor · Windsurf\nVS Code · Antigravity"]
```

## Inicio rápido (Desarrollo)

### Prerrequisitos
- **Go 1.23+**
- **Node.js 20+**
- **Wails CLI v2** (`go install` desde Wails v2 CLI)

### Ejecutar en local

```bash
# 1. Ejecutar tests unitarios de Go
go test -v ./internal/...

# 2. Verificar tipos del frontend
cd frontend && npm install && npm run typecheck && cd ..

# 3. Iniciar la app de escritorio nativa en modo desarrollo
wails dev

# 4. Compilar el binario independiente para Windows (build/bin/conduit.exe)
wails build
```

## Contribuir

Añadir soporte para un nuevo cliente de IA solo requiere agregar una pequeña entrada de adaptador en `internal/adapters/windows.go`. Los pull requests e issues son bienvenidos.

## Licencia

Distribuido bajo la [Licencia MIT](./LICENSE) — Copyright © 2027 **Luis Rojas** (`isaoxly`).
