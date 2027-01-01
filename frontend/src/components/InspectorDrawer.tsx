import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { computeLineDiff } from "../lib/diff";
import type { ClientId, ClientInfo, DiffPreview, MCPServer, ProbeResult } from "../schemas/mcp";
import { GlassSwitch } from "./GlassSwitch";
import { ServerForm } from "./ServerForm";

export type DrawerState =
  | null
  | { kind: "server"; serverId: string }
  | { kind: "sync"; preview: DiffPreview; client: ClientInfo }
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; server: MCPServer };

interface InspectorDrawerProps {
  drawer: DrawerState;
  clients: ClientInfo[];
  servers: MCPServer[];
  probes: Record<string, ProbeResult>;
  probingIds: Record<string, boolean>;
  pendingClientIds: ClientId[];
  isApplyingSync: boolean;
  onClose: () => void;
  onProbe: (server: MCPServer) => void;
  onEdit: (server: MCPServer) => void;
  onDelete: (serverId: string) => Promise<void>;
  onSaveForm: (server: MCPServer) => Promise<void>;
  onToggleClient: (server: MCPServer, clientId: ClientId) => void;
  onSwitchSyncClient: (clientId: ClientId) => void;
  onApplySync: (preview: DiffPreview) => Promise<void>;
}

export function InspectorDrawer({
  drawer,
  clients,
  servers,
  probes,
  probingIds,
  pendingClientIds,
  isApplyingSync,
  onClose,
  onProbe,
  onEdit,
  onDelete,
  onSaveForm,
  onToggleClient,
  onSwitchSyncClient,
  onApplySync,
}: InspectorDrawerProps) {
  const [revealedEnvKeys, setRevealedEnvKeys] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [syncTab, setSyncTab] = useState<"diff" | "json">("diff");

  const activeServerId = drawer?.kind === "server" ? drawer.serverId : null;
  useEffect(() => {
    setRevealedEnvKeys({});
    setConfirmDeleteId(null);
    setCopiedKey(null);
  }, [activeServerId]);

  const syncPreview = drawer?.kind === "sync" ? drawer.preview : null;
  useEffect(() => {
    if (syncPreview) setSyncTab("diff");
  }, [syncPreview?.clientId, syncPreview?.afterJson]);

  const diffLines = useMemo(() => {
    if (!syncPreview) return [];
    return computeLineDiff(syncPreview.beforeJson, syncPreview.afterJson);
  }, [syncPreview]);

  const diffCounts = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of diffLines) {
      if (line.type === "add") added++;
      if (line.type === "remove") removed++;
    }
    return { added, removed };
  }, [diffLines]);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 1400);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  const contentKey =
    drawer?.kind === "form"
      ? `form-${drawer.mode}-${drawer.mode === "edit" ? drawer.server.id : "new"}`
      : drawer?.kind === "sync"
        ? `sync-${drawer.client.id}`
        : drawer?.kind === "server"
          ? `server-${drawer.serverId}`
          : "none";

  return (
    <AnimatePresence>
      {drawer && (
        <motion.aside
          key="inspector-drawer"
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 36 }}
          className="w-96 shrink-0 glass-panel flex flex-col min-h-0 z-20"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={contentKey}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="flex flex-col h-full min-h-0"
            >
              {drawer.kind === "form" && (
                <ServerForm
                  mode={drawer.mode}
                  initialServer={drawer.mode === "edit" ? drawer.server : undefined}
                  clients={clients}
                  onSave={onSaveForm}
                  onCancel={onClose}
                />
              )}

              {drawer.kind === "sync" && (
                <>
                  <div className="h-14 px-4 border-b border-white/[0.1] flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="text-sm font-semibold text-zinc-100 truncate">
                        Sync Preview · {drawer.client.displayName}
                      </h2>
                      {drawer.client.isMsix && (
                        <span className="text-[9px] font-semibold uppercase px-1 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 shrink-0">
                          MSIX
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      title="Close (Esc)"
                      aria-label="Close Sync Preview"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="px-4 py-3 border-b border-white/[0.08] space-y-2.5 shrink-0">
                    {pendingClientIds.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pendingClientIds.map((pid) => {
                          const pClient = clients.find((c) => c.id === pid);
                          if (!pClient) return null;
                          const isCurrent = pid === drawer.client.id;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => onSwitchSyncClient(pid)}
                              className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors cursor-pointer ${
                                isCurrent
                                  ? "bg-indigo-500/25 border-indigo-400/50 text-indigo-100 font-medium"
                                  : "bg-white/[0.04] border-white/[0.1] text-zinc-400 hover:text-zinc-100"
                              }`}
                            >
                              {pClient.displayName}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <p className="font-mono text-[11px] text-zinc-400 break-all bg-black/30 border border-white/[0.07] rounded-lg px-2.5 py-1.5">
                      {drawer.preview.configPath}
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex p-0.5 rounded-lg bg-black/35 border border-white/[0.1]">
                        <button
                          type="button"
                          onClick={() => setSyncTab("diff")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            syncTab === "diff"
                              ? "bg-white/[0.14] text-zinc-100"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          Diff
                        </button>
                        <button
                          type="button"
                          onClick={() => setSyncTab("json")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            syncTab === "json"
                              ? "bg-white/[0.14] text-zinc-100"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          Final JSON
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                        <span className="text-emerald-400">+{diffCounts.added}</span>
                        <span className="text-rose-400">-{diffCounts.removed}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto p-3">
                    {syncTab === "diff" ? (
                      diffCounts.added === 0 && diffCounts.removed === 0 ? (
                        <div className="h-full flex items-center justify-center text-center px-4">
                          <p className="text-xs text-zinc-400">
                            No pending changes. Client config already matches your vault.
                          </p>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-white/[0.09] bg-black/35 overflow-x-auto font-mono text-[11px] leading-5">
                          {diffLines.map((line, idx) => (
                            <div
                              key={idx}
                              className={`flex px-2 whitespace-pre ${
                                line.type === "add"
                                  ? "bg-emerald-500/15 text-emerald-200"
                                  : line.type === "remove"
                                    ? "bg-rose-500/15 text-rose-200"
                                    : "text-zinc-400"
                              }`}
                            >
                              <span className="w-4 shrink-0 select-none opacity-70">
                                {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                              </span>
                              <span className="pr-3">{line.text}</span>
                            </div>
                          ))}
                        </div>
                      )
                    ) : (
                      <pre className="rounded-xl border border-white/[0.09] bg-black/35 p-3 font-mono text-[11px] leading-5 text-zinc-200 overflow-x-auto">
                        {drawer.preview.afterJson}
                      </pre>
                    )}
                  </div>

                  <div className="px-4 py-3 border-t border-white/[0.1] flex items-center justify-between gap-2 shrink-0 bg-zinc-950/40">
                    <span className="text-[11px] text-zinc-500">Esc to close</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onClose}
                        className="h-8 px-3 rounded-lg glass-btn text-xs text-zinc-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isApplyingSync}
                        onClick={() => void onApplySync(drawer.preview)}
                        className="h-8 px-3 rounded-lg glass-btn-primary text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {isApplyingSync && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Apply Sync (.bak)</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {drawer.kind === "server" && (() => {
                const server = servers.find((s) => s.id === drawer.serverId);
                if (!server) {
                  return (
                    <div className="p-5 text-xs text-zinc-400 flex items-center justify-between">
                      <span>Server not found.</span>
                      <button
                        type="button"
                        onClick={onClose}
                        className="text-zinc-200 hover:underline cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  );
                }

                const probe = probes[server.id];
                const isProbing = Boolean(probingIds[server.id]);
                const envEntries = Object.entries(server.env ?? {});
                const fullCommand =
                  server.transport === "http"
                    ? (server.url ?? "")
                    : [server.command ?? "", ...(server.args ?? [])].filter(Boolean).join(" ");

                return (
                  <>
                    <div className="h-14 px-4 border-b border-white/[0.1] flex items-center justify-between gap-2 shrink-0">
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-zinc-100 truncate">
                          {server.name}
                        </h2>
                        <p className="text-[11px] font-mono text-zinc-500 truncate">
                          {server.id} · {server.transport}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        title="Close (Esc)"
                        aria-label="Close inspector"
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isProbing}
                        onClick={() => onProbe(server)}
                        className="h-7 px-2.5 rounded-lg glass-btn text-xs text-zinc-100 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {isProbing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-300" />
                        ) : (
                          <Activity className="w-3.5 h-3.5 text-zinc-300" />
                        )}
                        <span>Health Check</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(server)}
                        className="h-7 px-2.5 rounded-lg glass-btn text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === server.id ? (
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 px-2 rounded-md text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDelete(server.id)}
                            className="h-7 px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-[11px] font-medium text-rose-200 cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(server.id)}
                          className="ml-auto h-7 px-2.5 rounded-lg bg-transparent hover:bg-rose-500/15 border border-transparent hover:border-rose-400/30 text-xs text-zinc-400 hover:text-rose-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                      <section className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            {server.transport === "http" ? "HTTP Endpoint" : "Command"}
                          </h3>
                          <button
                            type="button"
                            onClick={() => void copyText("cmd", fullCommand)}
                            className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                          >
                            {copiedKey === "cmd" ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="rounded-xl bg-black/35 border border-white/[0.08] px-3 py-2 font-mono text-[11.5px] text-zinc-200 break-all leading-relaxed">
                          {fullCommand}
                        </div>
                        {probe?.resolvedCommand && probe.resolvedCommand !== server.command && (
                          <p className="text-[11px] text-zinc-500 font-mono break-all">
                            Resolved: {probe.resolvedCommand}
                          </p>
                        )}
                      </section>

                      <section className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Discovered Tools
                          </h3>
                          {probe && !isProbing && (
                            <span
                              className={`text-[11px] font-mono tabular-nums ${
                                probe.healthy ? "text-emerald-400" : "text-rose-400"
                              }`}
                            >
                              {probe.healthy
                                ? `${probe.toolCount} · ${probe.latencyMs}ms`
                                : `${probe.latencyMs}ms`}
                            </span>
                          )}
                        </div>

                        {isProbing ? (
                          <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-3 py-2.5 flex items-center gap-2 text-xs text-indigo-200">
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            <span>Running JSON-RPC handshake...</span>
                          </div>
                        ) : !probe ? (
                          <p className="text-xs text-zinc-500">
                            Run <strong className="text-zinc-300 font-medium">Health Check</strong>{" "}
                            to inspect available tools.
                          </p>
                        ) : !probe.healthy ? (
                          <div className="rounded-xl border border-rose-400/30 bg-rose-500/12 px-3 py-2.5 text-xs text-rose-200 space-y-1">
                            <div className="flex items-center gap-1.5 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>Health check failed</span>
                            </div>
                            {probe.errorMessage && (
                              <p className="font-mono text-[11px] text-rose-200/90 break-words leading-relaxed">
                                {probe.errorMessage}
                              </p>
                            )}
                          </div>
                        ) : probe.toolNames.length === 0 ? (
                          <div className="flex items-center gap-2 text-xs text-zinc-400">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Healthy, no tools reported.</span>
                          </div>
                        ) : (
                          <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                            {probe.toolNames.map((tool) => (
                              <div
                                key={tool}
                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] font-mono text-[11px] text-zinc-200"
                              >
                                <Wrench className="w-3 h-3 text-zinc-500 shrink-0" />
                                <span className="truncate">{tool}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>

                      <section className="space-y-2">
                        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Environment Variables ({envEntries.length})
                        </h3>
                        {envEntries.length === 0 ? (
                          <p className="text-xs text-zinc-500">No environment variables.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {envEntries.map(([key, value]) => {
                              const revealed = Boolean(revealedEnvKeys[key]);
                              return (
                                <div
                                  key={key}
                                  className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-2.5 py-2 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] text-zinc-200 truncate">
                                      {key}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRevealedEnvKeys((prev) => ({
                                            ...prev,
                                            [key]: !prev[key],
                                          }))
                                        }
                                        title={revealed ? "Hide value" : "Reveal value"}
                                        aria-label={revealed ? `Hide ${key}` : `Reveal ${key}`}
                                        className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.09] cursor-pointer"
                                      >
                                        {revealed ? (
                                          <EyeOff className="w-3.5 h-3.5" />
                                        ) : (
                                          <Eye className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void copyText(`env-${key}`, value)}
                                        title="Copy value"
                                        aria-label={`Copy ${key}`}
                                        className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.09] cursor-pointer"
                                      >
                                        {copiedKey === `env-${key}` ? (
                                          <Check className="w-3 h-3 text-emerald-400" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                  <p className="font-mono text-[11px] text-zinc-400 break-all">
                                    {revealed ? value || "(empty)" : "••••••••••••"}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>

                      <section className="space-y-2">
                        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Enabled Clients
                        </h3>
                        <div className="space-y-1.5">
                          {clients.map((client) => {
                            const enabled = server.enabledIn.includes(client.id);
                            return (
                              <div
                                key={client.id}
                                className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-white/[0.035] border border-white/[0.07]"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                      client.detected ? "bg-emerald-400" : "bg-zinc-600"
                                    }`}
                                  />
                                  <span className="text-xs text-zinc-200 truncate">
                                    {client.displayName}
                                  </span>
                                  {client.isMsix && (
                                    <span className="text-[9px] font-semibold uppercase px-1 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                      MSIX
                                    </span>
                                  )}
                                </div>
                                <GlassSwitch
                                  checked={enabled}
                                  label={`${enabled ? "Disable" : "Enable"} in ${client.displayName}`}
                                  onToggle={() => onToggleClient(server, client.id)}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </AnimatePresence>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
