import { type CSSProperties, useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import conduitLogo from "../assets/logo.png";
import {
  Quit,
  WindowIsMaximised,
  WindowMinimise,
  WindowToggleMaximise,
} from "../../wailsjs/runtime/runtime";

function hasWailsRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean((window as unknown as { runtime?: unknown }).runtime)
  );
}

const DRAG_STYLE = { "--wails-draggable": "drag" } as CSSProperties;
const NO_DRAG_STYLE = { "--wails-draggable": "no-drag" } as CSSProperties;

export function TitleBar() {
  const [isMaximised, setIsMaximised] = useState(false);

  useEffect(() => {
    if (!hasWailsRuntime()) return;

    const syncMaximisedState = () => {
      void WindowIsMaximised()
        .then((value) => setIsMaximised(value))
        .catch(() => {});
    };

    syncMaximisedState();
    window.addEventListener("resize", syncMaximisedState);
    return () => window.removeEventListener("resize", syncMaximisedState);
  }, []);

  function handleMinimise() {
    if (!hasWailsRuntime()) return;
    WindowMinimise();
  }

  function handleToggleMaximise() {
    if (!hasWailsRuntime()) return;
    WindowToggleMaximise();
    window.setTimeout(() => {
      void WindowIsMaximised()
        .then((value) => setIsMaximised(value))
        .catch(() => {});
    }, 60);
  }

  function handleClose() {
    if (!hasWailsRuntime()) return;
    Quit();
  }

  return (
    <header
      style={DRAG_STYLE}
      onDoubleClick={handleToggleMaximise}
      className="h-10 shrink-0 glass-titlebar flex items-center justify-between pl-3.5 pr-1 select-none z-30"
    >
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={conduitLogo}
          alt="Conduit logo"
          className="w-5 h-5 rounded-md object-contain shrink-0"
          draggable={false}
        />
        <span className="text-xs font-semibold tracking-tight text-zinc-100 truncate">
          Conduit
        </span>
        <span className="text-[10px] font-mono text-zinc-400 px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.09] leading-none">
          v0.1
        </span>
      </div>

      <div style={NO_DRAG_STYLE} className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={handleMinimise}
          title="Minimize"
          aria-label="Minimize"
          className="w-9 h-7 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={handleToggleMaximise}
          title={isMaximised ? "Restore" : "Maximize"}
          aria-label={isMaximised ? "Restore" : "Maximize"}
          className="w-9 h-7 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          {isMaximised ? (
            <Copy className="w-3 h-3 rotate-90" strokeWidth={1.75} />
          ) : (
            <Square className="w-3 h-3" strokeWidth={1.75} />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          title="Close"
          aria-label="Close"
          className="w-9 h-7 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-rose-500/80 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
