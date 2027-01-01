import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  GitCompareArrows,
  Layers,
  Loader2,
  RefreshCw,
  Server,
} from "lucide-react";
import type { ClientId, ClientInfo, MCPServer } from "../schemas/mcp";

export type StatusTone = "info" | "ok" | "error" | "loading";

export interface AppStatus {
  tone: StatusTone;
  message: string;
}

interface SidebarProps {
  clients: ClientInfo[];
  servers: MCPServer[];
  activeClientFilter: ClientId | null;
  activeSyncClientId: ClientId | null;
  pendingClientIds: ClientId[];
  isScanning: boolean;
  status: AppStatus;
  onScan: () => void;
  onSelectClientFilter: (clientId: ClientId | null) => void;
  onOpenSyncPreview: (clientId: ClientId) => void;
}

export function Sidebar({
  clients,
  servers,
  activeClientFilter,
  activeSyncClientId,
  pendingClientIds,
  isScanning,
  status,
  onScan,
  onSelectClientFilter,
  onOpenSyncPreview,
}: SidebarProps) {
  const detectedCount = clients.filter((c) => c.detected).length;

  return (
    <aside className="w-64 shrink-0 glass-sidebar flex flex-col select-none z-10">
      <div className="h-14 px-4 border-b border-white/[0.09] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg glass-btn flex items-center justify-center text-zinc-100 shrink-0">
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-sm font-semibold tracking-tight text-zinc-100 truncate">
              mcp-rack
            </span>
            <span className="text-[11px] font-mono text-zinc-500">v0.1</span>
          </div>
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={onScan}
          disabled={isScanning}
          title="Scan Windows Clients"
          aria-label="Scan Windows Clients"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`} />
        </motion.button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5" aria-label="Clients and filters">
        <div>
          <button
            type="button"
            onClick={() => onSelectClientFilter(null)}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeClientFilter === null
                ? "bg-white/[0.1] text-zinc-100 border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Server className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">All Servers</span>
            </span>
            <span className="tabular-nums text-[11px] text-zinc-300 bg-white/[0.07] px-1.5 py-0.5 rounded-md">
              {servers.length}
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="px-2 pb-1 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Detected Clients
            </span>
            <span className="text-[10px] font-mono tabular-nums text-zinc-500">
              {detectedCount}/{clients.length}
            </span>
          </div>

          {clients.map((client) => {
            const activeCount = servers.filter((srv) => srv.enabledIn.includes(client.id)).length;
            const isFilterActive = activeClientFilter === client.id;
            const isSyncOpen = activeSyncClientId === client.id;
            const hasPending = pendingClientIds.includes(client.id);

            return (
              <div
                key={client.id}
                className={`group flex items-center gap-1 rounded-xl border transition-colors ${
                  isFilterActive
                    ? "bg-white/[0.1] border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                    : "border-transparent hover:bg-white/[0.05]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectClientFilter(isFilterActive ? null : client.id)}
                  className="flex-1 min-w-0 flex items-center gap-2 px-2 py-2 text-left cursor-pointer"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      client.detected ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.65)]" : "bg-zinc-600"
                    }`}
                    title={client.detected ? "Detected on this Windows machine" : "Not detected"}
                  />
                  <span
                    className={`text-xs truncate ${
                      isFilterActive
                        ? "text-zinc-100 font-medium"
                        : client.detected
                          ? "text-zinc-200"
                          : "text-zinc-500"
                    }`}
                  >
                    {client.displayName}
                  </span>
                  {client.isMsix && (
                    <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wide px-1 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                      MSIX
                    </span>
                  )}
                  {hasPending && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0"
                      title="Pending changes to sync"
                    />
                  )}
                  <span className="ml-auto tabular-nums text-[11px] text-zinc-500 pl-1">
                    {activeCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenSyncPreview(client.id);
                  }}
                  title={`Sync Preview — ${client.displayName}`}
                  aria-label={`Sync Preview ${client.displayName}`}
                  className={`mr-1 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    isSyncOpen
                      ? "bg-indigo-500/25 text-indigo-200"
                      : "text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.1]"
                  }`}
                >
                  <GitCompareArrows className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </nav>

      <footer className="px-3.5 py-2.5 border-t border-white/[0.09] min-h-[42px] flex items-center gap-2">
        {status.tone === "loading" && (
          <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin shrink-0" />
        )}
        {status.tone === "ok" && (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        )}
        {status.tone === "error" && (
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
        )}
        {status.tone === "info" && (
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 shrink-0" />
        )}
        <p
          className={`text-[11px] leading-snug truncate ${
            status.tone === "error"
              ? "text-rose-300"
              : status.tone === "ok"
                ? "text-zinc-300"
                : "text-zinc-400"
          }`}
          title={status.message}
        >
          {status.message}
        </p>
      </footer>
    </aside>
  );
}
