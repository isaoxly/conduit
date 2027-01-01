import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { type DrawerState, InspectorDrawer } from "./components/InspectorDrawer";
import { ServerList } from "./components/ServerList";
import { type AppStatus, Sidebar } from "./components/Sidebar";
import { TitleBar } from "./components/TitleBar";
import { DEFAULT_CLIENTS, getBackend } from "./lib/wails";
import {
  type ClientId,
  type ClientInfo,
  type DiffPreview,
  type MCPServer,
  MCPServerSchema,
  type ProbeResult,
} from "./schemas/mcp";

function addUniqueClientIds(current: ClientId[], incoming: ClientId[]): ClientId[] {
  const next = new Set(current);
  for (const id of incoming) next.add(id);
  return Array.from(next);
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function App() {
  const [clients, setClients] = useState<ClientInfo[]>(DEFAULT_CLIENTS);
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [probes, setProbes] = useState<Record<string, ProbeResult>>({});
  const [probingIds, setProbingIds] = useState<Record<string, boolean>>({});
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [activeClientFilter, setActiveClientFilter] = useState<ClientId | null>(null);
  const [pendingClientIds, setPendingClientIds] = useState<ClientId[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isApplyingSync, setIsApplyingSync] = useState(false);
  const [isSyncingPending, setIsSyncingPending] = useState(false);
  const [status, setStatus] = useState<AppStatus>({
    tone: "info",
    message: "Ready",
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isWailsRuntime = Boolean(getBackend());

  const refreshAll = useCallback(async () => {
    const api = getBackend();
    if (!api) {
      setStatus({
        tone: "info",
        message: "Run wails dev to connect Go backend.",
      });
      return;
    }
    setIsScanning(true);
    setStatus({ tone: "loading", message: "Scanning Windows clients..." });
    try {
      const [detected, reg] = await Promise.all([
        api.DetectClients(),
        api.GetRegistry(),
      ]);
      setClients(detected);
      setServers(reg.servers);
      const found = detected.filter((c) => c.detected).length;
      setStatus({
        tone: "ok",
        message: `${pluralize(reg.servers.length, "server")} · ${pluralize(found, "client")} detected`,
      });
    } catch (err) {
      setStatus({ tone: "error", message: `Load error: ${String(err)}` });
    } finally {
      setIsScanning(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && drawer) {
        e.preventDefault();
        setDrawer(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawer]);

  const filteredServers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return servers.filter((srv) => {
      if (activeClientFilter && !srv.enabledIn.includes(activeClientFilter)) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        srv.id,
        srv.name,
        srv.transport,
        srv.command ?? "",
        ...(srv.args ?? []),
        srv.url ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [servers, activeClientFilter, searchQuery]);

  async function handleImport() {
    const api = getBackend();
    if (!api) {
      setStatus({ tone: "error", message: "Import requires the Wails Go runtime." });
      return;
    }
    setIsImporting(true);
    setStatus({ tone: "loading", message: "Importing MCPs from detected clients..." });
    try {
      const summary = await api.ImportDetectedServers();
      setServers(summary.registry.servers);
      if (summary.importedCount === 0 && summary.mergedCount === 0) {
        setStatus({
          tone: "info",
          message:
            summary.clientsRead.length > 0
              ? `No changes: ${summary.clientsRead.join(", ")} already synced.`
              : "No servers found in detected clients.",
        });
      } else {
        setStatus({
          tone: "ok",
          message: `Imported ${summary.importedCount} new (${summary.mergedCount} merged) from ${summary.clientsRead.join(", ")}.`,
        });
      }
    } catch (err) {
      setStatus({ tone: "error", message: `Import failed: ${String(err)}` });
    } finally {
      setIsImporting(false);
    }
  }

  async function handleToggleClient(server: MCPServer, clientId: ClientId) {
    const enabledIn = server.enabledIn.includes(clientId)
      ? server.enabledIn.filter((c) => c !== clientId)
      : [...server.enabledIn, clientId];

    const parsed = MCPServerSchema.safeParse({ ...server, enabledIn });
    if (!parsed.success) {
      setStatus({
        tone: "error",
        message: parsed.error.issues[0]?.message ?? "Invalid server configuration",
      });
      return;
    }

    const api = getBackend();
    if (!api) {
      setServers((prev) => prev.map((s) => (s.id === server.id ? parsed.data : s)));
      setPendingClientIds((prev) => addUniqueClientIds(prev, [clientId]));
      return;
    }
    try {
      const updated = await api.SaveServer(parsed.data);
      setServers(updated.servers);
      setPendingClientIds((prev) => addUniqueClientIds(prev, [clientId]));
      setStatus({ tone: "ok", message: `Updated ${server.name}` });
    } catch (err) {
      setStatus({ tone: "error", message: `Save failed: ${String(err)}` });
    }
  }

  async function handleProbe(server: MCPServer) {
    const api = getBackend();
    if (!api) {
      setStatus({ tone: "error", message: "Health Check requires the Wails Go runtime." });
      return;
    }
    setProbingIds((prev) => ({ ...prev, [server.id]: true }));
    setStatus({ tone: "loading", message: `Probing ${server.name}...` });
    try {
      const result = await api.ProbeServer(server, 20);
      setProbes((prev) => ({ ...prev, [server.id]: result }));
      setStatus(
        result.healthy
          ? {
              tone: "ok",
              message: `${server.name}: ${pluralize(result.toolCount, "tool")} · ${result.latencyMs}ms`,
            }
          : {
              tone: "error",
              message: `${server.name} failed: ${result.errorMessage ?? "unknown error"}`,
            },
      );
    } catch (err) {
      setStatus({ tone: "error", message: `Probe failed for ${server.name}: ${String(err)}` });
    } finally {
      setProbingIds((prev) => ({ ...prev, [server.id]: false }));
    }
  }

  async function handleOpenSyncPreview(clientId: ClientId) {
    const api = getBackend();
    if (!api) {
      setStatus({ tone: "error", message: "Sync Preview requires the Wails Go runtime." });
      return;
    }
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;

    setStatus({ tone: "loading", message: `Building diff for ${client.displayName}...` });
    try {
      const preview = await api.PreviewClientSync(clientId);
      setDrawer({ kind: "sync", preview, client });
      setStatus({ tone: "info", message: `Preview ready for ${client.displayName}` });
    } catch (err) {
      setStatus({ tone: "error", message: `Preview failed: ${String(err)}` });
    }
  }

  async function handleApplySync(preview: DiffPreview) {
    const api = getBackend();
    if (!api) return;
    setIsApplyingSync(true);
    setStatus({ tone: "loading", message: `Syncing ${preview.clientId}...` });
    try {
      await api.ApplyClientSync(preview);
      setPendingClientIds((prev) => prev.filter((id) => id !== preview.clientId));
      setStatus({
        tone: "ok",
        message: `Synced ${preview.clientId} with automatic .bak backup.`,
      });
      setDrawer(null);
    } catch (err) {
      setStatus({ tone: "error", message: `Sync failed: ${String(err)}` });
    } finally {
      setIsApplyingSync(false);
    }
  }

  async function handleSyncAllPending() {
    const api = getBackend();
    if (!api) {
      setStatus({ tone: "error", message: "Sync requires the Wails Go runtime." });
      return;
    }
    if (pendingClientIds.length === 0) return;

    setIsSyncingPending(true);
    setStatus({
      tone: "loading",
      message: `Syncing ${pluralize(pendingClientIds.length, "client")}...`,
    });

    const syncedIds: ClientId[] = [];
    try {
      for (const clientId of pendingClientIds) {
        const preview = await api.PreviewClientSync(clientId);
        await api.ApplyClientSync(preview);
        syncedIds.push(clientId);
      }
      setPendingClientIds((prev) => prev.filter((id) => !syncedIds.includes(id)));
      setStatus({
        tone: "ok",
        message: `Synced ${pluralize(syncedIds.length, "client")} with automatic .bak backup.`,
      });
    } catch (err) {
      if (syncedIds.length > 0) {
        setPendingClientIds((prev) => prev.filter((id) => !syncedIds.includes(id)));
      }
      setStatus({ tone: "error", message: `Sync failed: ${String(err)}` });
    } finally {
      setIsSyncingPending(false);
    }
  }

  async function handleSaveForm(server: MCPServer) {
    const existing = servers.find((s) => s.id === server.id);
    const affectedClients = Array.from(
      new Set<ClientId>([...(existing?.enabledIn ?? []), ...server.enabledIn]),
    );

    const api = getBackend();
    if (!api) {
      setServers((prev) => {
        const exists = prev.some((s) => s.id === server.id);
        return exists ? prev.map((s) => (s.id === server.id ? server : s)) : [...prev, server];
      });
      if (affectedClients.length > 0) {
        setPendingClientIds((prev) => addUniqueClientIds(prev, affectedClients));
      }
      setDrawer({ kind: "server", serverId: server.id });
      setStatus({ tone: "ok", message: `Saved ${server.name} (preview mode)` });
      return;
    }
    const updated = await api.SaveServer(server);
    setServers(updated.servers);
    if (affectedClients.length > 0) {
      setPendingClientIds((prev) => addUniqueClientIds(prev, affectedClients));
    }
    setDrawer({ kind: "server", serverId: server.id });
    setStatus({ tone: "ok", message: `Saved ${server.name} to vault.` });
  }

  async function handleDelete(serverId: string) {
    const existing = servers.find((s) => s.id === serverId);
    const affectedClients = existing?.enabledIn ?? [];

    const api = getBackend();
    if (!api) {
      setServers((prev) => prev.filter((s) => s.id !== serverId));
      if (affectedClients.length > 0) {
        setPendingClientIds((prev) => addUniqueClientIds(prev, affectedClients));
      }
      setDrawer(null);
      return;
    }
    try {
      const updated = await api.DeleteServer(serverId);
      setServers(updated.servers);
      if (affectedClients.length > 0) {
        setPendingClientIds((prev) => addUniqueClientIds(prev, affectedClients));
      }
      setDrawer(null);
      setStatus({ tone: "ok", message: `Deleted ${serverId}` });
    } catch (err) {
      setStatus({ tone: "error", message: `Delete failed: ${String(err)}` });
    }
  }

  const selectedServerId = drawer?.kind === "server" ? drawer.serverId : null;
  const activeSyncClientId = drawer?.kind === "sync" ? drawer.client.id : null;

  return (
    <MotionConfig reducedMotion="user">
      <main className="h-screen w-screen flex flex-col overflow-hidden liquid-ambient text-zinc-100">
        <TitleBar />
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <Sidebar
            clients={clients}
            servers={servers}
            activeClientFilter={activeClientFilter}
            activeSyncClientId={activeSyncClientId}
            pendingClientIds={pendingClientIds}
            isScanning={isScanning}
            status={status}
            onScan={() => void refreshAll()}
            onSelectClientFilter={setActiveClientFilter}
            onOpenSyncPreview={(clientId) => void handleOpenSyncPreview(clientId)}
          />

          <ServerList
            clients={clients}
            servers={servers}
            filteredServers={filteredServers}
            probes={probes}
            probingIds={probingIds}
            selectedServerId={selectedServerId}
            activeClientFilter={activeClientFilter}
            pendingClientIds={pendingClientIds}
            searchQuery={searchQuery}
            isImporting={isImporting}
            isSyncingPending={isSyncingPending}
            isWailsRuntime={isWailsRuntime}
            searchInputRef={searchInputRef}
            onSearchChange={setSearchQuery}
            onClearFilters={() => {
              setActiveClientFilter(null);
              setSearchQuery("");
            }}
            onSelectServer={(serverId) =>
              setDrawer((prev) =>
                prev?.kind === "server" && prev.serverId === serverId
                  ? null
                  : { kind: "server", serverId },
              )
            }
            onToggleClient={(server, clientId) => void handleToggleClient(server, clientId)}
            onProbe={(server) => void handleProbe(server)}
            onImport={() => void handleImport()}
            onNewServer={() => setDrawer({ kind: "form", mode: "create" })}
            onPreviewPendingDiff={(clientId) => void handleOpenSyncPreview(clientId)}
            onSyncAllPending={() => void handleSyncAllPending()}
            onDismissPending={() => setPendingClientIds([])}
          />

          <InspectorDrawer
            drawer={drawer}
            clients={clients}
            servers={servers}
            probes={probes}
            probingIds={probingIds}
            pendingClientIds={pendingClientIds}
            isApplyingSync={isApplyingSync}
            onClose={() => setDrawer(null)}
            onProbe={(server) => void handleProbe(server)}
            onEdit={(server) => setDrawer({ kind: "form", mode: "edit", server })}
            onDelete={handleDelete}
            onSaveForm={handleSaveForm}
            onToggleClient={(server, clientId) => void handleToggleClient(server, clientId)}
            onSwitchSyncClient={(clientId) => void handleOpenSyncPreview(clientId)}
            onApplySync={handleApplySync}
          />
        </div>
      </main>
    </MotionConfig>
  );
}
