import { useEffect, useMemo, useState } from "react";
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
  isApplyingSync: boolean;
  onClose: () => void;
  onProbe: (server: MCPServer) => void;
  onEdit: (server: MCPServer) => void;
  onDelete: (serverId: string) => Promise<void>;
  onSaveForm: (server: MCPServer) => Promise<void>;
  onToggleClient: (server: MCPServer, clientId: ClientId) => void;
  onApplySync: (preview: DiffPreview) => Promise<void>;
}

export function InspectorDrawer({
  drawer,
  clients,
  servers,
  probes,
  probingIds,
  isApplyingSync,
  onClose,
  onProbe,
  onEdit,
  onDelete,
  onSaveForm,
  onToggleClient,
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

  if (!drawer) return null;

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  return (
    <aside className="w-96 shrink-0 border-l border-white/10 bg-zinc-950/80 flex flex-col min-h-0">
      {drawer.kind === "form" && (
        <ServerForm
          key={drawer.mode === "edit" ? drawer.server.id : "create"}
          mode={drawer.mode}
          initialServer={drawer.mode === "edit" ? drawer.server : undefined}
          clients={clients}
          onSave={onSaveForm}
          onCancel={onClose}
        />
      )}

      {drawer.kind === "sync" && (
        <>
          <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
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
              title="Cerrar (Esc)"
              aria-label="Cerrar Sync Preview"
              className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 py-3 border-b border-white/[0.07] space-y-2.5 shrink-0">
            <p className="font-mono text-[11px] text-zinc-400 break-all bg-black/35 border border-white/[0.06] rounded-md px-2.5 py-1.5">
              {drawer.preview.configPath}
            </p>
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 rounded-md bg-black/40 border border-white/10">
                <button
                  type="button"
                  onClick={() => setSyncTab("diff")}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    syncTab === "diff"
                      ? "bg-white/[0.12] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Diff
                </button>
                <button
                  type="button"
                  onClick={() => setSyncTab("json")}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    syncTab === "json"
                      ? "bg-white/[0.12] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  JSON final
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
                    Sin cambios pendientes. La configuración ya coincide con tu vault.
                  </p>
                </div>
              ) : (
                <div className="rounded-md border border-white/[0.08] bg-black/40 overflow-x-auto font-mono text-[11px] leading-5">
                  {diffLines.map((line, idx) => (
                    <div
                      key={idx}
                      className={`flex px-2 whitespace-pre ${
                        line.type === "add"
                          ? "bg-emerald-500/12 text-emerald-200"
                          : line.type === "remove"
                            ? "bg-rose-500/12 text-rose-200"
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
              <pre className="rounded-md border border-white/[0.08] bg-black/40 p-3 font-mono text-[11px] leading-5 text-zinc-200 overflow-x-auto">
                {drawer.preview.afterJson}
              </pre>
            )}
          </div>

          <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2 shrink-0 bg-zinc-950/60">
            <span className="text-[11px] text-zinc-500">Esc para cerrar</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-md bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs text-zinc-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isApplyingSync}
                onClick={() => onApplySync(drawer.preview)}
                className="h-8 px-3 rounded-md bg-indigo-500 hover:bg-indigo-400 text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isApplyingSync && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Aplicar cambios (.bak)</span>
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
              <span>Servidor no encontrado.</span>
              <button
                type="button"
                onClick={onClose}
                className="text-zinc-200 hover:underline cursor-pointer"
              >
                Cerrar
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
            <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-zinc-100 truncate">{server.name}</h2>
                <p className="text-[11px] font-mono text-zinc-500 truncate">
                  {server.id} · {server.transport}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                title="Cerrar (Esc)"
                aria-label="Cerrar inspector"
                className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isProbing}
                onClick={() => onProbe(server)}
                className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs text-zinc-100 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isProbing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Activity className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span>Health Check</span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(server)}
                className="h-7 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>

              {confirmDeleteId === server.id ? (
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="h-7 px-2 rounded-md text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(server.id)}
                    className="h-7 px-2.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-[11px] font-medium text-rose-200 cursor-pointer"
                  >
                    Confirmar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(server.id)}
                  className="ml-auto h-7 px-2.5 rounded-md bg-transparent hover:bg-rose-500/10 border border-transparent hover:border-rose-500/25 text-xs text-zinc-400 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              <section className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {server.transport === "http" ? "Endpoint HTTP" : "Comando"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => copyText("cmd", fullCommand)}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {copiedKey === "cmd" ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="rounded-md bg-black/40 border border-white/[0.08] px-3 py-2 font-mono text-[11.5px] text-zinc-200 break-all leading-relaxed">
                  {fullCommand}
                </div>
                {probe?.resolvedCommand && probe.resolvedCommand !== server.command && (
                  <p className="text-[11px] text-zinc-500 font-mono break-all">
                    Resuelto: {probe.resolvedCommand}
                  </p>
                )}
              </section>

              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Tools descubiertas
                  </h3>
                  {probe && (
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

                {!probe ? (
                  <p className="text-xs text-zinc-500">
                    Ejecuta <strong className="text-zinc-300 font-medium">Health Check</strong> para
                    listar las tools disponibles.
                  </p>
                ) : !probe.healthy ? (
                  <div className="rounded-md border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>No respondió correctamente</span>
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
                    <span>Saludable, sin tools reportadas.</span>
                  </div>
                ) : (
                  <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                    {probe.toolNames.map((tool) => (
                      <div
                        key={tool}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.06] font-mono text-[11px] text-zinc-200"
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
                  Variables de entorno ({envEntries.length})
                </h3>
                {envEntries.length === 0 ? (
                  <p className="text-xs text-zinc-500">Sin variables de entorno.</p>
                ) : (
                  <div className="space-y-1.5">
                    {envEntries.map(([key, value]) => {
                      const revealed = Boolean(revealedEnvKeys[key]);
                      return (
                        <div
                          key={key}
                          className="rounded-md bg-white/[0.03] border border-white/[0.07] px-2.5 py-2 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-zinc-300 truncate">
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
                                title={revealed ? "Ocultar valor" : "Revelar valor"}
                                aria-label={revealed ? `Ocultar ${key}` : `Revelar ${key}`}
                                className="w-6 h-6 rounded flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] cursor-pointer"
                              >
                                {revealed ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => copyText(`env-${key}`, value)}
                                title="Copiar valor"
                                aria-label={`Copiar ${key}`}
                                className="w-6 h-6 rounded flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] cursor-pointer"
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
                            {revealed ? value || "(vacío)" : "••••••••••••"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="space-y-2">
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Clientes habilitados
                </h3>
                <div className="space-y-1">
                  {clients.map((client) => {
                    const enabled = server.enabledIn.includes(client.id);
                    return (
                      <div
                        key={client.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-white/[0.025] border border-white/[0.06]"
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
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${enabled ? "Desactivar" : "Activar"} en ${client.displayName}`}
                          onClick={() => onToggleClient(server, client.id)}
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
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        );
      })()}
    </aside>
  );
}
