import type {
  ClientId,
  ClientInfo,
  DiffPreview,
  ImportSummary,
  MCPServer,
  ProbeResult,
  Registry,
} from "../schemas/mcp";

export interface WailsBackend {
  GetRegistry: () => Promise<Registry>;
  SaveServer: (server: MCPServer) => Promise<Registry>;
  DeleteServer: (serverId: string) => Promise<Registry>;
  DetectClients: () => Promise<ClientInfo[]>;
  ImportDetectedServers: () => Promise<ImportSummary>;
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

export function getBackend(): WailsBackend | undefined {
  return window.go?.main?.App;
}

export const DEFAULT_CLIENTS: ClientInfo[] = [
  {
    id: "antigravity",
    displayName: "Antigravity",
    configPath: "%USERPROFILE%\\.gemini\\antigravity\\mcp_config.json",
    rootKey: "mcpServers",
    detected: false,
    isMsix: false,
    needsAbsPath: false,
  },
  {
    id: "vscode",
    displayName: "VS Code",
    configPath: "%APPDATA%\\Code\\User\\mcp.json",
    rootKey: "servers",
    detected: false,
    isMsix: false,
    needsAbsPath: false,
  },
  {
    id: "cursor",
    displayName: "Cursor",
    configPath: "%USERPROFILE%\\.cursor\\mcp.json",
    rootKey: "mcpServers",
    detected: false,
    isMsix: false,
    needsAbsPath: false,
  },
  {
    id: "windsurf",
    displayName: "Windsurf",
    configPath: "%USERPROFILE%\\.codeium\\windsurf\\mcp_config.json",
    rootKey: "mcpServers",
    detected: false,
    isMsix: false,
    needsAbsPath: false,
  },
  {
    id: "claude-desktop",
    displayName: "Claude Desktop",
    configPath: "%APPDATA%\\Claude\\claude_desktop_config.json",
    rootKey: "mcpServers",
    detected: false,
    isMsix: false,
    needsAbsPath: false,
  },
];
