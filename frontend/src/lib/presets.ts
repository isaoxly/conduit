export interface MCPPreset {
  id: string;
  label: string;
  name: string;
  transport: "stdio" | "http";
  command: string;
  args: string[];
  env: Record<string, string>;
}

export const MCP_PRESETS: MCPPreset[] = [
  {
    id: "github",
    label: "GitHub",
    name: "GitHub",
    transport: "stdio",
    command: "npx",
    args: ["-y", "@modelcontextprotocol/server-github"],
    env: {
      GITHUB_PERSONAL_ACCESS_TOKEN: "",
    },
  },
  {
    id: "playwright",
    label: "Playwright",
    name: "Playwright",
    transport: "stdio",
    command: "npx",
    args: ["-y", "@playwright/mcp@latest"],
    env: {},
  },
  {
    id: "context7",
    label: "Context7",
    name: "Context7",
    transport: "stdio",
    command: "npx",
    args: ["-y", "@upstash/context7-mcp"],
    env: {},
  },
  {
    id: "filesystem",
    label: "Filesystem",
    name: "Filesystem",
    transport: "stdio",
    command: "npx",
    args: ["-y", "@modelcontextprotocol/server-filesystem", "C:\\Users"],
    env: {},
  },
  {
    id: "fetch",
    label: "Fetch",
    name: "Fetch",
    transport: "stdio",
    command: "uvx",
    args: ["mcp-server-fetch"],
    env: {},
  },
  {
    id: "sequential-thinking",
    label: "Sequential Thinking",
    name: "Sequential Thinking",
    transport: "stdio",
    command: "npx",
    args: ["-y", "@modelcontextprotocol/server-sequential-thinking"],
    env: {},
  },
];
