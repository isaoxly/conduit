import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type DrawerState, InspectorDrawer } from "./components/InspectorDrawer";
import { ServerList } from "./components/ServerList";
import { type AppStatus, Sidebar } from "./components/Sidebar";
import { DEFAULT_CLIENTS, getBackend } from "./lib/wails";
import {
  type ClientId,
  type ClientInfo,
  type DiffPreview,
  type MCPServer,
  MCPServerSchema,
  type ProbeResult,
} from "./schemas/mcp";

export function App() {
  const [clients, setClients] = useState<ClientInfo[]>(DEFAULT_CLIENTS);
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [probes, setProbes] = useState<Record<string, ProbeResult>>({});
  const [probingIds, setProbingIds] = useState<Record<string, boolean>>({});
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [activeClientFilter, setActiveClientFilter] = useState<ClientId | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isApplyingSync, setIsApplyingSync] = useState(false);
  const [status, setStatus] = useState<AppStatus>({
    tone: "info",
    message: "Listo",
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const backend = getBackend();
  const isWailsRuntime = Boolean(backend);

  const refreshAll = useCallback(async () => {
    const api = getBackend();
    if (!api) {
      setStatus({
        tone: "info",
        message: "Ejecuta wails dev para conectar con Go.",
      });
      return;
    }
    setIsScanning(true);
    setStatus({ tone: "loading", message: "Escaneando clientes de Windows..." });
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
        message: `${reg.servers.length} servidores · ${found} clientes detectados`,
      });
    } catch (err) {
      setStatus({ tone: "error", message: `Error al cargar: ${String(err)}` });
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
      setStatus({ tone: "error", message: "Importar requiere el runtime de Wails." });
      return;
    }
    setIsImporting(true);
    setStatus({ tone: "loading", message: "Importando MCPs desde clientes..." });
    try {
      const summary = await api.ImportDetectedServers();
      setServers(summary.registry.servers);
      if (summary.importedCount === 0 && summary.mergedCount === 0) {
        setStatus({
          tone: "info",
          message:
            summary.clientsRead.length > 0
              ? `Sin cambios: ${summary.clientsRead.join(", ")} ya sincronizados.`
              : "No se encontraron servidores en los clientes detectados.",
        });
      } else {
        setStatus({
          tone: "ok",
          message: `Importados ${summary.importedCount} nuevos (${summary.mergedCount} fusionados) desde ${summary.clientsRead.join(", ")}.`,
        });
      }
    } catch (err) {
      setStatus({ tone: "error", message: `Error al importar: ${String(err)}` });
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
        message: parsed.error.issues[0]?.message ?? "Configuración inválida",
      });
      return;
    }

    const api = getBackend();
    if (!api) {
      setServers((prev) => prev.map((s) => (s.id === server.id ? parsed.data : s)));
      return;
    }
    try {
      const updated = await api.SaveServer(parsed.data);
      setServers(updated.servers);
      setStatus({ tone: "ok", message: `${server.name} actualizado` });
    } catch (err) {
      setStatus({ tone: "error", message: `No se pudo guardar: ${String(err)}` });
    }
  }

  async function handleProbe(server: MCPServer) {
    const api = getBackend();
    if (!api) {
      setStatus({ tone: "error", message: "Health Check requiere el runtime de Wails." });
      return;
    }
    setProbingIds((prev) => ({ ...prev, [server.id]: true }));
    setStatus({ tone: "loading", message: `Probando ${server.name}...` });
    try {
      const result = await api.ProbeServer(server, 20);
      setProbes((prev) => ({ ...prev, [server.id]: result }));
      setStatus(
        result.healthy
          ? {
              tone: "ok",
              message: `${server.name}: ${result.toolCount} tools · ${result.latencyMs}ms`,
            }
          : {
              tone: "error",
              message: `${server.name} falló: ${result.errorMessage ?? "error desconocido"}`,
            },
      );
    } catch (err) {
      setStatus({ tone: "error", message: `Error al probar ${server.name}: ${String(err)}` });
    } finally {
      setProbingIds((prev) => ({ ...prev, [server.id]: false }));
    }
  }

  async function handleOpenSyncPreview(clientId: ClientId) {
    const api = getBackend();
    if (!api) {
      setStatus({ tone: "error", message: "Sync Preview requiere el runtime de Wails." });
      return;
    }
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;

    setStatus({ tone: "loading", message: `Generando diff de ${client.displayName}...` });
    try {
      const preview = await api.PreviewClientSync(clientId);
      setDrawer({ kind: "sync", preview, client });
      setStatus({ tone: "info", message: `Vista previa de ${client.displayName} lista` });
    } catch (err) {
      setStatus({ tone: "error", message: `Error en Sync Preview: ${String(err)}` });
    }
  }

  async function handleApplySync(preview: DiffPreview) {
    const api = getBackend();
    if (!api) return;
    setIsApplyingSync(true);
    setStatus({ tone: "loading", message: `Aplicando cambios en ${preview.clientId}...` });
    try {
      await api.ApplyClientSync(preview);
      setStatus({
        tone: "ok",
        message: `${preview.clientId} sincronizado con respaldo .bak`,
      });
      setDrawer(null);
    } catch (err) {
      setStatus({ tone: "error", message: `Error al sincronizar: ${String(err)}` });
    } finally {
      setIsApplyingSync(false);
    }
  }

  async function handleSaveForm(server: MCPServer) {
    const api = getBackend();
    if (!api) {
      setServers((prev) => {
        const exists = prev.some((s) => s.id === server.id);
        return exists ? prev.map((s) => (s.id === server.id ? server : s)) : [...prev, server];
      });
      setDrawer({ kind: "server", serverId: server.id });
      setStatus({ tone: "ok", message: `${server.name} guardado (modo vista previa)` });
      return;
    }
    const updated = await api.SaveServer(server);
    setServers(updated.servers);
    setDrawer({ kind: "server", serverId: server.id });
    setStatus({ tone: "ok", message: `${server.name} guardado en el vault` });
  }

  async function handleDelete(serverId: string) {
    const api = getBackend();
    if (!api) {
      setServers((prev) => prev.filter((s) => s.id !== serverId));
      setDrawer(null);
      return;
    }
    try {
      const updated = await api.DeleteServer(serverId);
      setServers(updated.servers);
      setDrawer(null);
      setStatus({ tone: "ok", message: `Servidor ${serverId} eliminado` });
    } catch (err) {
      setStatus({ tone: "error", message: `Error al eliminar: ${String(err)}` });
    }
  }

  const selectedServerId = drawer?.kind === "server" ? drawer.serverId : null;
  const activeSyncClientId = drawer?.kind === "sync" ? drawer.client.id : null;

  return (
    <main className="h-screen w-screen flex overflow-hidden bg-transparent text-zinc-100">
      <Sidebar
        clients={clients}
        servers={servers}
        activeClientFilter={activeClientFilter}
        activeSyncClientId={activeSyncClientId}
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
        searchQuery={searchQuery}
        isImporting={isImporting}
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
      />

      <InspectorDrawer
        drawer={drawer}
        clients={clients}
        servers={servers}
        probes={probes}
        probingIds={probingIds}
        isApplyingSync={isApplyingSync}
        onClose={() => setDrawer(null)}
        onProbe={(server) => void handleProbe(server)}
        onEdit={(server) => setDrawer({ kind: "form", mode: "edit", server })}
        onDelete={handleDelete}
        onSaveForm={handleSaveForm}
        onToggleClient={(server, clientId) => void handleToggleClient(server, clientId)}
        onApplySync={handleApplySync}
      />
    </main>
  );
}
