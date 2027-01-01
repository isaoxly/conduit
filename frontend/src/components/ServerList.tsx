import { type RefObject, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  Loader2,
  Plus,
  Search,
  Server,
  Terminal,
  X,
} from "lucide-react";
import type { ClientId, ClientInfo, MCPServer, ProbeResult } from "../schemas/mcp";
import { FloatingSyncBar } from "./FloatingSyncBar";
import { GlassSwitch } from "./GlassSwitch";

interface ServerListProps {
  clients: ClientInfo[];
  servers: MCPServer[];
  filteredServers: MCPServer[];
  probes: Record<string, ProbeResult>;
  probingIds: Record<string, boolean>;
  selectedServerId: string | null;
  activeClientFilter: ClientId | null;
  pendingClientIds: ClientId[];
  searchQuery: string;
  isImporting: boolean;
  isSyncingPending: boolean;
  isWailsRuntime: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onClearFilters: () => void;
  onSelectServer: (serverId: string) => void;
  onToggleClient: (server: MCPServer, clientId: ClientId) => void;
  onProbe: (server: MCPServer) => void;
  onImport: () => void;
  onNewServer: () => void;
  onPreviewPendingDiff: (clientId: ClientId) => void;
  onSyncAllPending: () => void;
  onDismissPending: () => void;
}

function getEndpointSummary(server: MCPServer): string {
  if (server.transport === "http") {
    return server.url ?? "";
  }
  const parts = [server.command ?? "", ...(server.args ?? [])].filter(Boolean);
  return parts.join(" ");
}

function formatProbeError(errorMessage?: string): string {
  if (!errorMessage) return "Connection failed";
  const compact = errorMessage.replace(/\s+/g, " ").trim();
  return compact.length > 42 ? `${compact.slice(0, 42)}…` : compact;
}

export function ServerList({
  clients,
  servers,
  filteredServers,
  probes,
  probingIds,
  selectedServerId,
  activeClientFilter,
  pendingClientIds,
  searchQuery,
  isImporting,
  isSyncingPending,
  isWailsRuntime,
  searchInputRef,
  onSearchChange,
  onClearFilters,
  onSelectServer,
  onToggleClient,
  onProbe,
  onImport,
  onNewServer,
  onPreviewPendingDiff,
  onSyncAllPending,
  onDismissPending,
}: ServerListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const activeClient = activeClientFilter
    ? clients.find((c) => c.id === activeClientFilter)
    : undefined;

  async function copyEndpoint(serverId: string, text: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(serverId);
      setTimeout(() => setCopiedId((prev) => (prev === serverId ? null : prev)), 1400);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  return (
    <section className="relative flex-1 min-w-0 flex flex-col bg-transparent">
      <header className="h-14 px-5 border-b border-white/[0.1] bg-zinc-950/35 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0 z-10">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search servers... (Ctrl+K)"
            aria-label="Search servers"
            className="w-full h-8 pl-8 pr-8 rounded-lg bg-white/[0.05] border border-white/[0.11] text-xs text-zinc-100 placeholder:text-zinc-500 hover:border-white/20 focus:border-indigo-400/60 focus:bg-white/[0.08] transition-colors outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onImport}
            disabled={isImporting}
            className="h-8 px-3 rounded-lg glass-btn text-xs font-medium text-zinc-100 flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Import MCPs</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onNewServer}
            className="h-8 px-3 rounded-lg glass-btn-primary text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Server</span>
          </motion.button>
        </div>
      </header>

      <AnimatePresence initial={false}>
        {activeClient && (
          <motion.div
            key="filter-banner"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden border-b border-white/[0.08] bg-white/[0.03] shrink-0"
          >
            <div className="px-5 py-2 flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                Filtering by{" "}
                <strong className="font-medium text-zinc-100">{activeClient.displayName}</strong>
                <span className="ml-1.5 text-zinc-500 font-mono text-[11px]">
                  ({filteredServers.length})
                </span>
              </span>
              <button
                type="button"
                onClick={onClearFilters}
                className="text-indigo-300 hover:text-indigo-200 font-medium cursor-pointer"
              >
                Show all
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={`flex-1 overflow-y-auto px-5 py-4 space-y-3 ${
          pendingClientIds.length > 0 ? "pb-24" : "pb-6"
        }`}
      >
        {!isWailsRuntime && (
          <div className="glass-surface rounded-xl border-amber-400/25 px-3.5 py-2.5 text-xs text-amber-200">
            Preview mode without Wails runtime. Run <code className="font-mono">wails dev</code>{" "}
            to connect to the Go backend.
          </div>
        )}

        {servers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6"
          >
            <div className="w-12 h-12 rounded-2xl glass-surface flex items-center justify-center text-zinc-300 mb-3.5">
              <Server className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <h2 className="text-sm font-semibold text-zinc-100">Your vault is empty</h2>
            <p className="mt-1.5 max-w-sm text-xs text-zinc-400 leading-relaxed">
              Import MCP servers already configured in Antigravity, VS Code, or other Windows
              clients, or add a new server to{" "}
              <code className="font-mono text-zinc-300">~/.conduit/registry.json</code>.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={onImport}
                disabled={isImporting}
                className="h-8 px-3 rounded-lg glass-btn text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isImporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Import MCPs</span>
              </button>
              <button
                type="button"
                onClick={onNewServer}
                className="h-8 px-3 rounded-lg glass-btn-primary text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Server</span>
              </button>
            </div>
          </motion.div>
        ) : filteredServers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6"
          >
            <p className="text-sm font-medium text-zinc-200">No matching servers</p>
            <p className="mt-1 text-xs text-zinc-400">
              Try another search term or clear the active client filter.
            </p>
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-3 h-7 px-3 rounded-lg glass-btn text-xs text-zinc-100 cursor-pointer"
            >
              Clear filters
            </button>
          </motion.div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredServers.map((server) => {
              const probe = probes[server.id];
              const isProbing = Boolean(probingIds[server.id]);
              const isSelected = selectedServerId === server.id;
              const endpoint = getEndpointSummary(server);
              const isCopied = copiedId === server.id;

              return (
                <motion.article
                  key={server.id}
                  layout
                  initial={{ opacity: 0, y: 10, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                  transition={{
                    layout: { type: "spring", stiffness: 420, damping: 34 },
                    opacity: { duration: 0.18 },
                    y: { duration: 0.2 },
                  }}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectServer(server.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectServer(server.id);
                    }
                  }}
                  className={`rounded-2xl px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? "glass-card-selected" : "glass-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-100 truncate">
                        {server.name}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wide bg-white/[0.06] text-zinc-400 border border-white/[0.09] shrink-0">
                        {server.transport === "http" ? (
                          <Globe className="w-2.5 h-2.5" />
                        ) : (
                          <Terminal className="w-2.5 h-2.5" />
                        )}
                        {server.transport}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <AnimatePresence mode="wait" initial={false}>
                        {isProbing ? (
                          <motion.span
                            key="probing"
                            initial={{ opacity: 0, scale: 0.92 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.92 }}
                            transition={{ duration: 0.15 }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/15 text-indigo-200 border border-indigo-400/30"
                          >
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Probing...</span>
                          </motion.span>
                        ) : probe ? (
                          <motion.span
                            key={probe.healthy ? `ok-${probe.latencyMs}-${probe.toolCount}` : `err-${probe.errorMessage}`}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            title={
                              probe.healthy
                                ? `${probe.toolCount} tools discovered`
                                : probe.errorMessage
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums border ${
                              probe.healthy
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                : "bg-rose-500/15 text-rose-300 border-rose-400/30 max-w-[220px] truncate"
                            }`}
                          >
                            {probe.healthy ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>
                                  {probe.toolCount} {probe.toolCount === 1 ? "tool" : "tools"} ·{" "}
                                  {probe.latencyMs}ms
                                </span>
                              </>
                            ) : (
                              <>
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {formatProbeError(probe.errorMessage)}
                                </span>
                              </>
                            )}
                          </motion.span>
                        ) : null}
                      </AnimatePresence>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        disabled={isProbing}
                        onClick={(e) => {
                          e.stopPropagation();
                          onProbe(server);
                        }}
                        className="h-7 px-2.5 rounded-lg glass-btn text-[11px] font-medium text-zinc-100 flex items-center gap-1.5 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {isProbing ? (
                          <Loader2 className="w-3 h-3 animate-spin text-indigo-300" />
                        ) : (
                          <Activity className="w-3 h-3 text-zinc-400" />
                        )}
                        <span>Health Check</span>
                      </motion.button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg bg-black/30 border border-white/[0.07]">
                    <span
                      className="flex-1 min-w-0 font-mono text-[11.5px] text-zinc-300 truncate"
                      title={endpoint}
                    >
                      {endpoint || "(no command or URL)"}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void copyEndpoint(server.id, endpoint);
                      }}
                      title={isCopied ? "Copied" : "Copy command"}
                      aria-label={isCopied ? "Command copied" : `Copy command for ${server.name}`}
                      className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.09] shrink-0 transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center gap-x-4 gap-y-2">
                    {clients.map((client) => {
                      const enabled = server.enabledIn.includes(client.id);
                      return (
                        <div
                          key={client.id}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-2 select-none"
                        >
                          <GlassSwitch
                            checked={enabled}
                            label={`${enabled ? "Disable" : "Enable"} ${server.name} in ${client.displayName}`}
                            onToggle={() => onToggleClient(server, client.id)}
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleClient(server, client.id);
                            }}
                            className={`text-[11.5px] cursor-pointer transition-colors ${
                              enabled
                                ? "text-zinc-100 font-medium"
                                : client.detected
                                  ? "text-zinc-400 hover:text-zinc-200"
                                  : "text-zinc-500 hover:text-zinc-300"
                            }`}
                          >
                            {client.displayName}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      <FloatingSyncBar
        pendingClientIds={pendingClientIds}
        clients={clients}
        isSyncing={isSyncingPending}
        onPreviewDiff={onPreviewPendingDiff}
        onSyncNow={onSyncAllPending}
        onDismiss={onDismissPending}
      />
    </section>
  );
}
