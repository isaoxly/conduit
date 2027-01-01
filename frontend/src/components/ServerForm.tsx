import { type FormEvent, useState } from "react";
import { Eye, EyeOff, Plus, Trash2, X } from "lucide-react";
import { type ClientId, type ClientInfo, type MCPServer, MCPServerSchema } from "../schemas/mcp";

interface EnvRow {
  key: string;
  value: string;
  visible: boolean;
}

interface ServerFormProps {
  mode: "create" | "edit";
  initialServer?: MCPServer;
  clients: ClientInfo[];
  onSave: (server: MCPServer) => Promise<void>;
  onCancel: () => void;
}

function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function ServerForm({ mode, initialServer, clients, onSave, onCancel }: ServerFormProps) {
  const [name, setName] = useState(initialServer?.name ?? "");
  const [id, setId] = useState(initialServer?.id ?? "");
  const [idTouched, setIdTouched] = useState(mode === "edit");
  const [transport, setTransport] = useState<"stdio" | "http">(initialServer?.transport ?? "stdio");
  const [command, setCommand] = useState(initialServer?.command ?? "");
  const [argsText, setArgsText] = useState((initialServer?.args ?? []).join("\n"));
  const [url, setUrl] = useState(initialServer?.url ?? "");
  const [enabledIn, setEnabledIn] = useState<ClientId[]>(initialServer?.enabledIn ?? []);
  const [envRows, setEnvRows] = useState<EnvRow[]>(() =>
    Object.entries(initialServer?.env ?? {}).map(([key, value]) => ({
      key,
      value,
      visible: false,
    })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!idTouched && mode === "create") {
      setId(slugifyId(value));
    }
  }

  function toggleClient(clientId: ClientId) {
    setEnabledIn((prev) =>
      prev.includes(clientId) ? prev.filter((c) => c !== clientId) : [...prev, clientId],
    );
  }

  function updateEnvRow(index: number, patch: Partial<EnvRow>) {
    setEnvRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const env: Record<string, string> = {};
    for (const row of envRows) {
      const k = row.key.trim();
      if (k) env[k] = row.value;
    }

    const args = argsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const candidate = {
      id: id.trim(),
      name: name.trim(),
      transport,
      command: transport === "stdio" ? command.trim() : undefined,
      args: transport === "stdio" ? args : [],
      url: transport === "http" ? url.trim() || undefined : undefined,
      env,
      enabledIn,
    };

    const parsed = MCPServerSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      await onSave(parsed.data);
    } catch (err) {
      setErrors({ form: String(err) });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
        <h2 className="text-sm font-semibold text-zinc-100">
          {mode === "create" ? "Nuevo servidor MCP" : "Editar servidor"}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          title="Cerrar (Esc)"
          aria-label="Cerrar formulario"
          className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {errors.form && (
          <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {errors.form}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="srv-name" className="block text-[11px] font-medium text-zinc-400">
            Nombre
          </label>
          <input
            id="srv-name"
            type="text"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="ej. Playwright MCP"
            className="w-full h-8 px-2.5 rounded-md bg-white/[0.04] border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500/60 outline-none"
          />
          {errors.name && <p className="text-[11px] text-rose-400">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="srv-id" className="block text-[11px] font-medium text-zinc-400">
            Identificador único
          </label>
          <input
            id="srv-id"
            type="text"
            value={id}
            disabled={mode === "edit"}
            onChange={(e) => {
              setIdTouched(true);
              setId(e.target.value);
            }}
            placeholder="ej. playwright"
            className="w-full h-8 px-2.5 rounded-md bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500/60 disabled:opacity-50 outline-none"
          />
          {errors.id && <p className="text-[11px] text-rose-400">{errors.id}</p>}
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-zinc-400">Transporte</span>
          <div className="grid grid-cols-2 p-0.5 rounded-md bg-black/40 border border-white/10">
            {(["stdio", "http"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTransport(option)}
                className={`h-7 rounded text-xs font-mono transition-colors cursor-pointer ${
                  transport === option
                    ? "bg-white/[0.12] text-zinc-100 font-medium"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {transport === "stdio" ? (
          <>
            <div className="space-y-1.5">
              <label htmlFor="srv-cmd" className="block text-[11px] font-medium text-zinc-400">
                Comando
              </label>
              <input
                id="srv-cmd"
                type="text"
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="npx"
                className="w-full h-8 px-2.5 rounded-md bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500/60 outline-none"
              />
              {errors.command && <p className="text-[11px] text-rose-400">{errors.command}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="srv-args" className="block text-[11px] font-medium text-zinc-400">
                  Argumentos
                </label>
                <span className="text-[10px] text-zinc-500">Un argumento por línea</span>
              </div>
              <textarea
                id="srv-args"
                rows={4}
                value={argsText}
                onChange={(e) => setArgsText(e.target.value)}
                placeholder={"-y\n@playwright/mcp@latest"}
                className="w-full px-2.5 py-2 rounded-md bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500/60 outline-none resize-y"
              />
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="srv-url" className="block text-[11px] font-medium text-zinc-400">
              URL del servidor MCP
            </label>
            <input
              id="srv-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://mcp.example.com/mcp"
              className="w-full h-8 px-2.5 rounded-md bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500/60 outline-none"
            />
            {errors.url && <p className="text-[11px] text-rose-400">{errors.url}</p>}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-400">Variables de entorno</span>
            <button
              type="button"
              onClick={() =>
                setEnvRows((prev) => [...prev, { key: "", value: "", visible: true }])
              }
              className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Añadir variable
            </button>
          </div>

          {envRows.length === 0 ? (
            <p className="text-[11px] text-zinc-500">Sin variables configuradas.</p>
          ) : (
            <div className="space-y-2">
              {envRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) => updateEnvRow(idx, { key: e.target.value })}
                    placeholder="KEY"
                    aria-label="Nombre de variable"
                    className="w-[38%] h-7 px-2 rounded bg-white/[0.04] border border-white/10 text-[11px] font-mono text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-indigo-500/60"
                  />
                  <input
                    type={row.visible ? "text" : "password"}
                    value={row.value}
                    onChange={(e) => updateEnvRow(idx, { value: e.target.value })}
                    placeholder="valor"
                    aria-label="Valor de variable"
                    className="flex-1 min-w-0 h-7 px-2 rounded bg-white/[0.04] border border-white/10 text-[11px] font-mono text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-indigo-500/60"
                  />
                  <button
                    type="button"
                    onClick={() => updateEnvRow(idx, { visible: !row.visible })}
                    aria-label={row.visible ? "Ocultar valor" : "Revelar valor"}
                    className="w-7 h-7 rounded flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] shrink-0 cursor-pointer"
                  >
                    {row.visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnvRows((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Eliminar variable"
                    className="w-7 h-7 rounded flex items-center justify-center text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <span className="block text-[11px] font-medium text-zinc-400">Clientes activos</span>
          <div className="flex flex-wrap gap-1.5">
            {clients.map((client) => {
              const active = enabledIn.includes(client.id);
              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => toggleClient(client.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                    active
                      ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-200"
                      : "bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {client.displayName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-white/10 flex items-center justify-end gap-2 shrink-0 bg-zinc-950/60">
        <button
          type="button"
          onClick={onCancel}
          className="h-8 px-3 rounded-md bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs text-zinc-200 cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="h-8 px-3 rounded-md bg-indigo-500 hover:bg-indigo-400 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
        >
          {isSaving ? "Guardando..." : mode === "create" ? "Crear servidor" : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
