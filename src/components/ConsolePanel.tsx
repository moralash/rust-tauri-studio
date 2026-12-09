import { useEffect, useRef, useState } from "react";
import type { LogLine, TaskKind } from "../types";

type Props = {
  lines: LogLine[];
  running: TaskKind | null;
  depsInstalled: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onInstall: () => void;
  onStop: () => void;
  onClear: () => void;
};

export function ConsolePanel({
  lines,
  running,
  depsInstalled,
  collapsed,
  onToggle,
  onInstall,
  onStop,
  onClear,
}: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (!autoScroll || collapsed) return;
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [lines, autoScroll, collapsed]);

  return (
    <section className={collapsed ? "console collapsed" : "console"}>
      <header className="console-head">
        <button className="icon-btn" onClick={onToggle} title={collapsed ? "Expand" : "Collapse"}>
          {collapsed ? "▴" : "▾"}
        </button>
        <span className="console-title">Build &amp; Run</span>
        <span className={running ? "status-pill running" : "status-pill"}>
          {running ? `${running}…` : "idle"}
        </span>
        {!depsInstalled && <span className="status-pill">deps missing</span>}
        <div className="console-actions">
          <label className="auto-scroll">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(event) => setAutoScroll(event.target.checked)}
            />
            auto-scroll
          </label>
          {!depsInstalled && (
            <button className="btn btn-small btn-primary" onClick={onInstall} disabled={!!running}>
              Install deps
            </button>
          )}
          <button className="btn btn-small" onClick={onClear}>
            Clear
          </button>
          <button className="btn btn-small btn-danger" onClick={onStop} disabled={!running}>
            Stop
          </button>
        </div>
      </header>
      {!collapsed && (
        <div className="console-body" ref={bodyRef}>
          {lines.length === 0 ? (
            <p className="console-empty">
              Run <strong>Install</strong> to fetch dependencies, then <strong>Run</strong> to launch
              your app or <strong>Build</strong> to produce an installer. Output streams here.
            </p>
          ) : (
            lines.map((line) => (
              <div key={line.id} className={`log-line ${line.stream}`}>
                {line.text}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
