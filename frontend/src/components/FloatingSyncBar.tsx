import { AnimatePresence, motion } from "framer-motion";
import { Check, GitCompareArrows, Loader2, X } from "lucide-react";
import type { ClientId, ClientInfo } from "../schemas/mcp";

interface FloatingSyncBarProps {
  pendingClientIds: ClientId[];
  clients: ClientInfo[];
  isSyncing: boolean;
  onPreviewDiff: (clientId: ClientId) => void;
  onSyncNow: () => void;
  onDismiss: () => void;
}

export function FloatingSyncBar({
  pendingClientIds,
  clients,
  isSyncing,
  onPreviewDiff,
  onSyncNow,
  onDismiss,
}: FloatingSyncBarProps) {
  const count = pendingClientIds.length;
  const pendingNames = pendingClientIds
    .map((id) => clients.find((c) => c.id === id)?.displayName ?? id)
    .join(", ");

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center px-5">
      <AnimatePresence>
        {count > 0 && (
          <motion.div
            key="floating-sync-bar"
            initial={{ y: 24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className="pointer-events-auto glass-floating rounded-2xl pl-4 pr-2.5 py-2 flex items-center gap-3 max-w-full"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-70" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-400" />
              </span>
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-xs font-medium text-zinc-100 whitespace-nowrap">
                  Pending changes for {count} {count === 1 ? "client" : "clients"}
                </span>
                <span className="hidden sm:inline text-[11px] text-zinc-400 truncate max-w-[180px]">
                  {pendingNames}
                </span>
              </div>
            </div>

            <div className="h-5 w-px bg-white/12 shrink-0" />

            <div className="flex items-center gap-1.5 shrink-0">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onPreviewDiff(pendingClientIds[0])}
                className="h-7 px-2.5 rounded-lg glass-btn text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <GitCompareArrows className="w-3.5 h-3.5 text-zinc-300" />
                <span>Preview Diff</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                disabled={isSyncing}
                onClick={onSyncNow}
                className="h-7 px-3 rounded-lg glass-btn-primary text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Sync Now (.bak)</span>
              </motion.button>

              <button
                type="button"
                onClick={onDismiss}
                title="Dismiss"
                aria-label="Dismiss sync reminder"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
