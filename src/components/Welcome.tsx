import type { RecentProject, Toolchain } from "../types";
import { Logo } from "./Logo";

type Props = {
  toolchain: Toolchain | null;
  recents: RecentProject[];
  onNew: () => void;
  onOpen: () => void;
  onOpenRecent: (root: string) => void;
  onRemoveRecent: (root: string) => void;
};

function shortVersion(value: string) {
  const match = value.match(/\d+\.\d+\.\d+/);
  return match ? match[0] : value;
}

export function Welcome({
  toolchain,
  recents,
  onNew,
  onOpen,
  onOpenRecent,
  onRemoveRecent,
}: Props) {
  return (
    <div className="welcome">
      <div className="welcome-card">
        <Logo size={60} />
        <h1>Rust Studio</h1>
        <p className="muted">
          A focused desktop studio for Tauri 2: scaffold a project, tune its native config,
          edit Rust and web code, then run or package it — all in one window.
        </p>

        <div className="welcome-actions">
          <button className="btn btn-primary btn-large" onClick={onNew}>
            New Tauri project
          </button>
          <button className="btn btn-large" onClick={onOpen}>
            Open project folder
          </button>
        </div>

        {recents.length > 0 && (
          <section className="recent-list">
            <div className="recent-heading">Recent projects</div>
            {recents.map((recent) => (
              <button
                key={recent.root}
                className="recent-item"
                onClick={() => onOpenRecent(recent.root)}
                title={recent.root}
              >
                <span className="recent-mark">▣</span>
                <span className="recent-name">
                  <strong>{recent.name}</strong>
                  <span className="mono root">{recent.root}</span>
                </span>
                <span
                  className="recent-remove"
                  role="button"
                  tabIndex={-1}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemoveRecent(recent.root);
                  }}
                  title="Remove from recents"
                >
                  ×
                </span>
              </button>
            ))}
          </section>
        )}

        <div className="toolchain-row">
          {toolchain ? (
            <>
              <span className="chip">rustc {shortVersion(toolchain.rustc)}</span>
              <span className="chip">cargo {shortVersion(toolchain.cargo)}</span>
              <span className="chip">node {shortVersion(toolchain.node)}</span>
              <span className="chip">npm {shortVersion(toolchain.npm)}</span>
            </>
          ) : (
            <span className="muted">Checking local toolchain…</span>
          )}
        </div>
      </div>
    </div>
  );
}
