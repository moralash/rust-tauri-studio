import { useCallback, useEffect, useRef, useState } from "react";
import { CodeEditor } from "./components/CodeEditor";
import { ConfigPanel } from "./components/ConfigPanel";
import { ConsolePanel } from "./components/ConsolePanel";
import { Explorer } from "./components/Explorer";
import { Logo } from "./components/Logo";
import { NewProjectModal } from "./components/NewProjectModal";
import { McPanel } from "./components/McPanel";
import { Welcome } from "./components/Welcome";
import { api } from "./lib/api";
import type {
  FileNode,
  LogLine,
  OpenTab,
  ProjectInfo,
  RecentProject,
  TaskKind,
  Toolchain,
} from "./types";

const CONFIG_TAB = "__config__";
const RECENTS_KEY = "ruststudio.recents";

function loadRecents(): RecentProject[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentProject =>
          !!item &&
          typeof (item as RecentProject).root === "string" &&
          typeof (item as RecentProject).name === "string"
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

function shortVersion(value?: string) {
  if (!value) return "—";
  const match = value.match(/\d+\.\d+\.\d+/);
  return match ? match[0] : value;
}

export default function App() {
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [tree, setTree] = useState<FileNode[]>([]);
  const [tabs, setTabs] = useState<OpenTab[]>([]);
  const [activePath, setActivePath] = useState<string>(CONFIG_TAB);
  const [toolchain, setToolchain] = useState<Toolchain | null>(null);
  const [lines, setLines] = useState<LogLine[]>([]);
  const [running, setRunning] = useState<TaskKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [recents, setRecents] = useState<RecentProject[]>(loadRecents);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: "ok" | "error" } | null>(null);
  const [showMcPanel, setShowMcPanel] = useState(false);

  const toastTimer = useRef<number | undefined>(undefined);
  const logId = useRef(0);
  const projectRef = useRef<ProjectInfo | null>(null);
  projectRef.current = project;

  const notify = useCallback((message: string, kind: "ok" | "error" = "ok") => {
    setToast({ message, kind });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);

  const appendLog = useCallback((stream: string, text: string) => {
    setLines((prev) => [...prev.slice(-1500), { id: ++logId.current, stream, text }]);
  }, []);

  function addRecent(info: ProjectInfo) {
    setRecents((prev) => {
      const next = [{ root: info.root, name: info.name }, ...prev.filter((item) => item.root !== info.root)]
        .slice(0, 8);
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      return next;
    });
  }

  function removeRecent(root: string) {
    setRecents((prev) => {
      const next = prev.filter((item) => item.root !== root);
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      return next;
    });
  }

  async function openProjectAt(root: string) {
    setBusy(true);
    try {
      const info = await api.openProject(root);
      const nodes = await api.tree(info.root);
      setProject(info);
      setTree(nodes);
      setTabs([]);
      setActivePath(CONFIG_TAB);
      setLines([]);
      addRecent(info);
    } catch (error) {
      notify(String(error), "error");
      removeRecent(root);
    } finally {
      setBusy(false);
    }
  }

  async function openFolder() {
    try {
      const picked = await api.pickDirectory();
      if (picked) await openProjectAt(picked);
    } catch (error) {
      notify(String(error), "error");
    }
  }

  async function refresh() {
    if (!project) return;
    setBusy(true);
    try {
      const info = await api.openProject(project.root);
      setProject(info);
      setTree(await api.tree(info.root));
    } catch (error) {
      notify(String(error), "error");
    } finally {
      setBusy(false);
    }
  }

  async function openFile(node: FileNode) {
    if (node.isDir) return;
    const existing = tabs.find((tab) => tab.path === node.path);
    if (existing) {
      setActivePath(node.path);
      return;
    }
    try {
      const content = await api.read(node.path);
      setTabs((prev) => [
        ...prev,
        { path: node.path, name: node.name, content, savedContent: content },
      ]);
      setActivePath(node.path);
    } catch (error) {
      notify(String(error), "error");
    }
  }

  function updateTab(path: string, content: string) {
    setTabs((prev) =>
      prev.map((tab) => (tab.path === path ? { ...tab, content } : tab))
    );
  }

  async function closeTab(path: string) {
    const tab = tabs.find((item) => item.path === path);
    if (!tab) return;
    if (tab.content !== tab.savedContent && !window.confirm(`Discard unsaved changes in ${tab.name}?`)) {
      return;
    }
    setTabs((prev) => prev.filter((item) => item.path !== path));
    if (activePath === path) {
      const remaining = tabs.filter((item) => item.path !== path);
      setActivePath(remaining.length > 0 ? remaining[remaining.length - 1].path : CONFIG_TAB);
    }
  }

  const saveActive = useCallback(async () => {
    const tab = tabs.find((item) => item.path === activePath);
    if (!tab || tab.content === tab.savedContent) return;
    try {
      await api.write(tab.path, tab.content);
      setTabs((prev) =>
        prev.map((item) =>
          item.path === tab.path ? { ...item, savedContent: tab.content } : item
        )
      );
      notify(`Saved ${tab.name}`);
    } catch (error) {
      notify(String(error), "error");
    }
  }, [tabs, activePath, notify]);

  async function start(kind: TaskKind) {
    if (!project) return;
    setRunning(kind);
    if (kind !== "install") setLines([]);
    try {
      await api.startTask(project.root, kind);
    } catch (error) {
      setRunning(null);
      notify(String(error), "error");
    }
  }

  async function stop() {
    try {
      await api.stopTask();
    } catch (error) {
      notify(String(error), "error");
    }
  }

  function handleCreated(info: ProjectInfo) {
    setModalOpen(false);
    setProject(info);
    setTabs([]);
    setActivePath(CONFIG_TAB);
    setLines([]);
    addRecent(info);
    api.tree(info.root).then(setTree).catch(() => setTree([]));
    notify(`Created ${info.name}`);
  }

  useEffect(() => {
    api.toolchain().then(setToolchain).catch(() => undefined);
  }, []);

  useEffect(() => {
    let disposed = false;
    const unlisteners: Array<() => void> = [];

    Promise.all([
      api.onTaskOutput((payload) => {
        appendLog(payload.stream, payload.line.replace(/\r/g, ""));
      }),
      api.onTaskFinished((payload) => {
        setRunning(null);
        appendLog(
          "system",
          payload.code === null ? "Process finished." : `Process finished with exit code ${payload.code}.`
        );
        const current = projectRef.current;
        if (current) {
          api
            .openProject(current.root)
            .then((info) => {
              setProject(info);
              return api.tree(info.root);
            })
            .then(setTree)
            .catch(() => undefined);
        }
      }),
    ]).then((fns) => {
      if (disposed) fns.forEach((fn) => fn());
      else unlisteners.push(...fns);
    });

    return () => {
      disposed = true;
      unlisteners.forEach((fn) => fn());
    };
  }, [appendLog]);

  useEffect(() => {
    function handler(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        if (activePath === CONFIG_TAB) return;
        event.preventDefault();
        void saveActive();
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [activePath, saveActive]);

  const activeTab = tabs.find((tab) => tab.path === activePath);

  return (
    <div className="app">
      <header className="titlebar">
        <div className="brand">
          <Logo size={28} />
          <div className="brand-text">
            <strong>Rust Studio</strong>
            <span>Tauri 2</span>
          </div>
        </div>

        {project && (
          <div className="project-chip" title={project.root}>
            <strong>{project.name}</strong>
            <span>{project.identifier || "no identifier"}</span>
          </div>
        )}

        <div className="actions">
          <button className="btn btn-ghost" onClick={() => setModalOpen(true)}>
            New
          </button>
          <button className="btn btn-ghost" onClick={openFolder} disabled={busy}>
            Open
          </button>
          {project && (
            <>
              <button className="btn btn-ghost" onClick={refresh} disabled={busy}>
                Refresh
              </button>
              <span className="divider" />
              <button className="btn" onClick={() => start("install")} disabled={!!running}>
                Install
              </button>
              <button className="btn btn-run" onClick={() => start("dev")} disabled={!!running}>
                ▶ Run
              </button>
              <button className="btn" onClick={() => start("build")} disabled={!!running}>
                Build
              </button>
              <button className="btn btn-danger" onClick={stop} disabled={!running}>
                Stop
              </button>
              <button className="btn btn-ghost" onClick={() => setShowMcPanel(true)}>
                MCP
              </button>
            </>
          )}
        </div>
      </header>

      {project ? (
        <div className="workspace">
          <aside className="sidebar">
            <Explorer
              nodes={tree}
              activePath={activePath === CONFIG_TAB ? null : activePath}
              onOpen={openFile}
              onRefresh={refresh}
            />
          </aside>

          <main className="main">
            <div className="tabbar">
              <button
                className={activePath === CONFIG_TAB ? "tab active" : "tab"}
                onClick={() => setActivePath(CONFIG_TAB)}
              >
                <span className="tab-icon">⚙</span>
                App Config
              </button>
              {tabs.map((tab) => (
                <div
                  key={tab.path}
                  className={activePath === tab.path ? "tab active" : "tab"}
                  onClick={() => setActivePath(tab.path)}
                  title={tab.path}
                >
                  <span className="tab-file">{tab.name}</span>
                  {tab.content !== tab.savedContent && <span className="tab-dirty" />}
                  <button
                    className="tab-close"
                    onClick={(event) => {
                      event.stopPropagation();
                      void closeTab(tab.path);
                    }}
                    title="Close"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="editor-area">
              {activePath === CONFIG_TAB ? (
                <ConfigPanel
                  key={project.root}
                  project={project}
                  onSaved={setProject}
                  notify={notify}
                />
              ) : activeTab ? (
                <div className="editor-wrap">
                  <CodeEditor
                    filename={activeTab.name}
                    value={activeTab.content}
                    onChange={(value) => updateTab(activeTab.path, value)}
                  />
                </div>
              ) : (
                <div className="empty-editor">Select a file from the explorer.</div>
              )}
            </div>

            <ConsolePanel
              lines={lines}
              running={running}
              depsInstalled={project.depsInstalled}
              collapsed={consoleCollapsed}
              onToggle={() => setConsoleCollapsed((value) => !value)}
              onInstall={() => start("install")}
              onStop={stop}
              onClear={() => setLines([])}
            />
          </main>
        </div>
      ) : (
        <Welcome
          toolchain={toolchain}
          recents={recents}
          onNew={() => setModalOpen(true)}
          onOpen={openFolder}
          onOpenRecent={openProjectAt}
          onRemoveRecent={removeRecent}
        />
      )}

      {project && (
        <footer className="statusbar">
          <span className="mono status-path" title={project.root}>
            {project.root}
          </span>
          <span className="status-spacer" />
          <span>rust {shortVersion(toolchain?.rustc)}</span>
          <span>cargo {shortVersion(toolchain?.cargo)}</span>
          <span>node {shortVersion(toolchain?.node)}</span>
          <span>npm {shortVersion(toolchain?.npm)}</span>
          <span className={project.depsInstalled ? "ok" : "warn"}>
            {project.depsInstalled ? "deps installed" : "deps missing"}
          </span>
        </footer>
      )}

      {modalOpen && (
        <NewProjectModal onClose={() => setModalOpen(false)} onCreated={handleCreated} />
      )}

      {showMcPanel && (
        <McPanel onClose={() => setShowMcPanel(false)} />
      )}

      {toast && <div className={`toast ${toast.kind}`}>{toast.message}</div>}
    </div>
  );
}
