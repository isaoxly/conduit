import type { RefObject } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Search,
  Server,
  Terminal,
  Globe,
  X,
} from "lucide-react";
import type { ClientId, ClientInfo, MCPServer, ProbeResult } from "../schemas/mcp";

interface ServerListProps {
  clients: ClientInfo[];
  servers: MCPServer[];
  filteredServers: MCPServer[];
  probes: Record<string, ProbeResult>;
  probingIds: Record<string, boolean>;
  selectedServerId: string | null;
  activeClientFilter: ClientId | null;
  searchQuery: string;
  isImporting: boolean;
  isWailsRuntime: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onClearFilters: () => void;
  onSelectServer: (serverId: string) => void;
  onToggleClient: (server: MCPServer, clientId: ClientId) => void;
  onProbe: (server: MCPServer) => void;
  onImport: () => void;
  onNewServer: () => void;
}

function getEndpointSummary(server: MCPServer): string {
  if (server.transport === "http") {
    return server.url ?? "";
  }
  const parts = [server.command ?? "", ...(server.args ?? [])].filter(Boolean);
  return parts.join(" ");
}

function formatProbeError(errorMessage?: string): string {
  if (!errorMessage) return "Error al conectar";
  const compact = errorMessage.replace(/\s+/g, " ").trim();
  return compact.length > 44 ? `${compact.slice(0, 44)}…` : compact;
}

export function ServerList({
  clients,
  servers,
  filteredServers,
  probes,
  probingIds,
  selectedServerId,
  activeClientFilter,
  searchQuery,
  isImporting,
  isWailsRuntime,
  searchInputRef,
  onSearchChange,
  onClearFilters,
  onSelectServer,
  onToggleClient,
  onProbe,
  onImport,
  onNewServer,
}: ServerListProps) {
  const activeClient = activeClientFilter
    ? clients.find((c) => c.id === activeClientFilter)
    : undefined;

  return (
    <section className="flex-1 min-w-0 flex flex-col bg-zinc-950/50">
      <header className="h-14 px-5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar servidores... (Ctrl+K)"
            aria-label="Buscar servidores"
            className="w-full h-8 pl-8 pr-8 rounded-md bg-white/[0.04] border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 hover:border-white/20 focus:border-indigo-500/60 focus:bg-white/[0.06] transition-colors outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onImport}
            disabled={isImporting}
            className="h-8 px-3 rounded-md bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Importar MCPs</span>
          </button>

          <button
            type="button"
            onClick={onNewServer}
            className="h-8 px-3 rounded-md bg-indigo-500 hover:bg-indigo-400 active:bg-indigo-600 text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo servidor</span>
          </button>
        </div>
      </header>

      {activeClient && (
        <div className="px-5 py-2 border-b border-white/[0.07] bg-white/[0.02] flex items-center justify-between text-xs">
          <span className="text-zinc-400">
            Filtrando por{" "}
            <strong className="font-medium text-zinc-200">{activeClient.displayName}</strong>
            <span className="ml-1.5 text-zinc-500 font-mono text-[11px]">
              ({filteredServers.length})
            </span>
          </span>
          <button
            type="button"
            onClick={onClearFilters}
            className="text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
          >
            Ver todos
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
        {!isWailsRuntime && (
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Vista previa sin runtime de Wails. Ejecuta <code className="font-mono">wails dev</code>{" "}
            para conectar con el backend en Go.
          </div>
        )}

        {servers.length === 0 ? (
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-6">
            <div className="w-11 h-11 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-400 mb-3">
              <Server className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <h2 className="text-sm font-semibold text-zinc-100">Tu vault está vacío</h2>
            <p className="mt-1.5 max-w-sm text-xs text-zinc-400 leading-relaxed">
              Importa los servidores MCP ya configurados en Antigravity, VS Code u otros clientes
              de Windows, o crea uno nuevo en{" "}
              <code className="font-mono text-zinc-300">~/.mcp-rack/registry.json</code>.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={onImport}
                disabled={isImporting}
                className="h-8 px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isImporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Importar MCPs</span>
              </button>
              <button
                type="button"
                onClick={onNewServer}
                className="h-8 px-3 rounded-md bg-indigo-500 hover:bg-indigo-400 text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuevo servidor</span>
              </button>
            </div>
          </div>
        ) : filteredServers.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6">
            <p className="text-sm font-medium text-zinc-200">Sin coincidencias</p>
            <p className="mt-1 text-xs text-zinc-400">
              No hay servidores que coincidan con el filtro actual.
            </p>
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-3 h-7 px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs text-zinc-200 cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          filteredServers.map((server) => {
            const probe = probes[server.id];
            const isProbing = Boolean(probingIds[server.id]);
            const isSelected = selectedServerId === server.id;
            const endpoint = getEndpointSummary(server);

            return (
              <article
                key={server.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectServer(server.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectServer(server.id);
                  }
                }}
                className={`rounded-lg border px-4 py-3.5 transition-colors cursor-pointer ${
                  isSelected
                    ? "border-indigo-500/50 bg-white/[0.06]"
                    : "border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.045] hover:border-white/[0.14]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="text-sm font-medium text-zinc-100 truncate">{server.name}</h3>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono uppercase tracking-wide bg-white/[0.05] text-zinc-400 border border-white/[0.08] shrink-0">
                      {server.transport === "http" ? (
                        <Globe className="w-2.5 h-2.5" />
                      ) : (
                        <Terminal className="w-2.5 h-2.5" />
                      )}
                      {server.transport}
                    </span>
                    {server.id !== server.name && (
                      <span className="hidden sm:inline text-[11px] font-mono text-zinc-500 truncate">
                        {server.id}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {probe && (
                      <span
                        title={probe.healthy ? `${probe.toolCount} tools descubiertas` : probe.errorMessage}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums border ${
                          probe.healthy
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                            : "bg-rose-500/10 text-rose-300 border-rose-500/25 max-w-[220px] truncate"
                        }`}
                      >
                        {probe.healthy ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>
                              {probe.toolCount} tools · {probe.latencyMs}ms
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span className="truncate">{formatProbeError(probe.errorMessage)}</span>
                          </>
                        )}
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={isProbing}
                      onClick={(e) => {
                        e.stopPropagation();
                        onProbe(server);
                      }}
                      className="h-7 px-2.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {isProbing ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Activity className="w-3 h-3 text-zinc-400" />
                      )}
                      <span>Health Check</span>
                    </button>
                  </div>
                </div>

                <div
                  className="mt-2.5 px-2.5 py-1.5 rounded-md bg-black/35 border border-white/[0.06] font-mono text-[11.5px] text-zinc-300 truncate"
                  title={endpoint}
                >
                  {endpoint || "(sin comando ni URL)"}
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center gap-x-4 gap-y-2">
                  {clients.map((client) => {
                    const enabled = server.enabledIn.includes(client.id);
                    return (
                      <label
                        key={client.id}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-2 cursor-pointer select-none"
                      >
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${enabled ? "Desactivar" : "Activar"} ${server.name} en ${client.displayName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleClient(server, client.id);
                          }}
                          className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                            enabled
                              ? "bg-indigo-500 border-indigo-400/50"
                              : "bg-zinc-800 border-white/10 hover:bg-zinc-700"
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 rounded-full bg-white transition-transform duration-150 ${
                              enabled ? "translate-x-3.5" : "translate-x-0.5"
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[11.5px] ${
                            enabled
                              ? "text-zinc-200 font-medium"
                              : client.detected
                                ? "text-zinc-400"
                                : "text-zinc-500"
                          }`}
                        >
                          {client.displayName}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
