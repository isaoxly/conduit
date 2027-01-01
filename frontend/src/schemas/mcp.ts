import { z } from "zod";

export const ClientIdSchema = z.enum([
  "claude-desktop",
  "cursor",
  "windsurf",
  "vscode",
  "antigravity",
]);

export const ClientInfoSchema = z.object({
  id: ClientIdSchema,
  displayName: z.string(),
  configPath: z.string(),
  rootKey: z.string(),
  detected: z.boolean(),
  isMsix: z.boolean(),
  needsAbsPath: z.boolean(),
});

export const MCPServerSchema = z
  .object({
    id: z
      .string()
      .min(2, "Usa al menos 2 caracteres")
      .regex(/^[a-zA-Z0-9._-]+$/, "Solo letras, números, puntos, guiones y guiones bajos"),
    name: z.string().min(1, "El nombre es obligatorio"),
    transport: z.enum(["stdio", "http"]),
    command: z.string().optional(),
    args: z.array(z.string()).default([]),
    url: z.string().url("URL inválida").optional(),
    env: z.record(z.string(), z.string()).default({}),
    enabledIn: z.array(ClientIdSchema).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.transport === "stdio" && !data.command?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["command"],
        message: "El comando es obligatorio para servidores stdio",
      });
    }
    if (data.transport === "http" && !data.url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["url"],
        message: "La URL es obligatoria para servidores HTTP",
      });
    }
  });

export const ProbeResultSchema = z.object({
  serverId: z.string(),
  healthy: z.boolean(),
  latencyMs: z.number().nonnegative(),
  toolCount: z.number().int().nonnegative(),
  toolNames: z.array(z.string()),
  resolvedCommand: z.string().optional(),
  errorMessage: z.string().optional(),
});

export const DiffPreviewSchema = z.object({
  clientId: ClientIdSchema,
  configPath: z.string(),
  beforeJson: z.string(),
  afterJson: z.string(),
});

export const RegistrySchema = z.object({
  version: z.number().int(),
  servers: z.array(MCPServerSchema),
});

export const ImportSummarySchema = z.object({
  importedCount: z.number().int().nonnegative(),
  mergedCount: z.number().int().nonnegative(),
  clientsRead: z.array(z.string()),
  registry: RegistrySchema,
});

export type ClientId = z.infer<typeof ClientIdSchema>;
export type ClientInfo = z.infer<typeof ClientInfoSchema>;
export type MCPServer = z.infer<typeof MCPServerSchema>;
export type ProbeResult = z.infer<typeof ProbeResultSchema>;
export type DiffPreview = z.infer<typeof DiffPreviewSchema>;
export type Registry = z.infer<typeof RegistrySchema>;
export type ImportSummary = z.infer<typeof ImportSummarySchema>;
