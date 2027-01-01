import { useState } from "react";
import {
  ClientId,
  ClientInfo,
  DiffPreview,
  MCPServer,
  MCPServerSchema,
  ProbeResult,
} from "./schemas/mcp";

interface WailsBackend {
  GetRegistry: () => Promise<{ version: number; servers: MCPServer[] }>;
  SaveServer: (server: MCPServer) => Promise<{ version: number; servers: MCPServer[] }>;
  DeleteServer: (serverId: string) => Promise<{ version: number; servers: MCPServer[] }>;
  DetectClients: () => Promise<ClientInfo[]>;
  PreviewClientSync: (clientId: ClientId) => Promise<DiffPreview>;
  ApplyClientSync: (preview: DiffPreview) => Promise<void>;
  ProbeServer: (server: MCPServer, timeoutSeconds: number) => Promise<ProbeResult>;
}

declare global {
  interface Window {
    go?: {
      main?: {
        App?: WailsBackend;
      };
    };
  }
}

const DEFAULT_CLIENTS: ClientInfo[] = [
  { id: "claude-desktop", displayName: "Claude Desktop", configPath: "%APPDATA%\\Claude\\claude_desktop_config.json", rootKey: "mcpServers", detected: false, isMsix: false, needsAbsPath: false },
  { id: "cursor", displayName: "Cursor", configPath: "%USERPROFILE%\\.cursor\\mcp.json", rootKey: "mcpServers", detected: false, isMsix: false, needsAbsPath: false },
  { id: "windsurf", displayName: "Windsurf", configPath: "%USERPROFILE%\\.codeium\\windsurf\\mcp_config.json", rootKey: "mcpServers", detected: false, isMsix: false, needsAbsPath: false },
  { id: "vscode", displayName: "VS Code", configPath: "%APPDATA%\\Code\\User\\mcp.json", rootKey: "servers", detected: false, isMsix: false, needsAbsPath: false },
  { id: "antigravity", displayName: "Antigravity", configPath: "%USERPROFILE%\\.gemini\\antigravity\\mcp_config.json", rootKey: "mcpServers", detected: false, isMsix: false, needsAbsPath: false },
];

export function App() {
  const [clients, setClients] = useState<ClientInfo[]>(DEFAULT_CLIENTS);
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [probes, setProbes] = useState<Record<string, ProbeResult>>({});
  const [preview, setPreview] = useState<DiffPreview | null>(null);
  const [status, setStatus] = useState<string>("Ready");

  const backend = window.go?.main?.App;

  async function refreshAll() {
    if (!backend) {
      setStatus("Run inside Wails (wails dev) to connect to the Go backend.");
      return;
    }
    try {
      const [detected, reg] = await Promise.all([
        backend.DetectClients(),
        backend.GetRegistry(),
      ]);
      setClients(detected);
      setServers(reg.servers);
      setStatus(`Loaded ${reg.servers.length} servers across ${detected.filter((c) => c.detected).length} detected clients.`);
    } catch (err) {
      setStatus(`Load error: ${String(err)}`);
    }
  }

  async function toggleClient(server: MCPServer, clientId: ClientId) {
    const enabledIn = server.enabledIn.includes(clientId)
      ? server.enabledIn.filter((c) => c !== clientId)
      : [...server.enabledIn, clientId];

    const parsed = MCPServerSchema.safeParse({ ...server, enabledIn });
    if (!parsed.success) {
      setStatus(parsed.error.issues[0]?.message ?? "Invalid server config");
      return;
    }

    if (!backend) {
      setServers((prev) => prev.map((s) => (s.id === server.id ? parsed.data : s)));
      return;
    }
    const updated = await backend.SaveServer(parsed.data);
    setServers(updated.servers);
  }

  async function runProbe(server: MCPServer) {
    if (!backend) {
      setStatus("Health check requires the Wails Go runtime.");
      return;
    }
    setStatus(`Probing ${server.name}...`);
    const result = await backend.ProbeServer(server, 20);
    setProbes((prev) => ({ ...prev, [server.id]: result }));
    setStatus(result.healthy ? `${server.name}: ${result.toolCount} tools (${result.latencyMs}ms)` : `${server.name} failed: ${result.errorMessage}`);
  }

  async function openSyncPreview(clientId: ClientId) {
    if (!backend) return;
    try {
      const diff = await backend.PreviewClientSync(clientId);
      setPreview(diff);
    } catch (err) {
      setStatus(`Preview failed: ${String(err)}`);
    }
  }

  async function confirmSync() {
    if (!backend || !preview) return;
    try {
      await backend.ApplyClientSync(preview);
      setStatus(`Synced ${preview.clientId} with automatic .bak backup.`);
      setPreview(null);
    } catch (err) {
      setStatus(`Sync failed: ${String(err)}`);
    }
  }

  return (
    <main className="layout">
      <header className="row">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>mcp-rack</h1>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>{status}</p>
        </div>
        <button className="btn btn-primary" onClick={refreshAll}>
          Scan Windows Clients
        </button>
      </header>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: 15 }}>Detected AI Clients</h2>
        <div className="row">
          {clients.map((c) => (
            <div key={c.id} className="row" style={{ gap: 8 }}>
              <span className={`pill ${c.detected ? "pill-ok" : ""}`}>
                {c.displayName} {c.isMsix ? "(MSIX)" : ""}
              </span>
              <button className="btn" onClick={() => openSyncPreview(c.id)}>
                Sync Preview
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: 15 }}>MCP Server Vault ({servers.length})</h2>
        {servers.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            No servers in ~/.mcp-rack/registry.json yet.
          </p>
        ) : (
          servers.map((srv) => {
            const probe = probes[srv.id];
            return (
              <div key={srv.id} className="card" style={{ marginTop: 10 }}>
                <div className="row">
                  <strong>{srv.name}</strong>
                  <div className="row">
                    {probe && (
                      <span className={`pill ${probe.healthy ? "pill-ok" : "pill-err"}`}>
                        {probe.healthy ? `${probe.toolCount} tools · ${probe.latencyMs}ms` : "Unhealthy"}
                      </span>
                    )}
                    <button className="btn" onClick={() => runProbe(srv)}>
                      Health Check
                    </button>
                  </div>
                </div>
                <div className="row" style={{ marginTop: 10, justifyContent: "flex-start" }}>
                  {clients.map((c) => (
                    <label key={c.id} style={{ fontSize: 12, display: "flex", gap: 4 }}>
                      <input
                        type="checkbox"
                        checked={srv.enabledIn.includes(c.id)}
                        onChange={() => toggleClient(srv, c.id)}
                      />
                      {c.displayName}
                    </label>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      {preview && (
        <section className="card">
          <div className="row">
            <h2 style={{ margin: 0, fontSize: 15 }}>Diff Preview — {preview.clientId}</h2>
            <div className="row">
              <button className="btn" onClick={() => setPreview(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={confirmSync}>Apply Sync (.bak)</button>
            </div>
          </div>
          <p style={{ fontSize: 12, color: "var(--muted)" }}>{preview.configPath}</p>
          <pre>{preview.afterJson}</pre>
        </section>
      )}
    </main>
  );
}
