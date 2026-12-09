import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { ProjectInfo, TauriConfig } from "../types";
import { CodeEditor } from "./CodeEditor";

type Props = {
  project: ProjectInfo;
  onSaved: (info: ProjectInfo) => void;
  notify: (message: string, kind?: "ok" | "error") => void;
};

function ensureShape(config: TauriConfig) {
  config.app = config.app ?? {};
  config.app.windows = config.app.windows ?? [{}];
  if (config.app.windows.length === 0) config.app.windows.push({});
  config.build = config.build ?? {};
  config.bundle = config.bundle ?? {};
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h3>{title}</h3>
      <div className="section-body">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function ConfigPanel({ project, onSaved, notify }: Props) {
  const [draft, setDraft] = useState<TauriConfig>(() => structuredClone(project.config));
  const [raw, setRaw] = useState(() => JSON.stringify(project.config, null, 2));
  const [mode, setMode] = useState<"form" | "json">("form");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const win = draft.app?.windows?.[0] ?? {};
  const build = draft.build ?? {};
  const bundle = draft.bundle ?? {};
  const targets = Array.isArray(bundle.targets)
    ? bundle.targets.join(", ")
    : String(bundle.targets ?? "");

  const identifierValid = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(draft.identifier ?? "");
  const productNameValid = (draft.productName ?? "").trim().length > 0;

  function apply(mutator: (next: TauriConfig) => void) {
    const next = structuredClone(draft);
    ensureShape(next);
    mutator(next);
    setDraft(next);
    setRaw(JSON.stringify(next, null, 2));
    setDirty(true);
  }

  function setWindow(key: string, value: unknown) {
    apply((next) => {
      next.app!.windows![0][key] = value;
    });
  }

  function switchMode(next: "form" | "json") {
    if (next === mode) return;
    if (next === "json") {
      setMode("json");
      return;
    }
    try {
      const parsed = JSON.parse(raw) as TauriConfig;
      ensureShape(parsed);
      setDraft(parsed);
      setRaw(JSON.stringify(parsed, null, 2));
      setMode("form");
    } catch (error) {
      notify(`Cannot show the form: ${(error as Error).message}`, "error");
    }
  }

  async function save() {
    let parsed: TauriConfig;
    try {
      parsed = JSON.parse(raw) as TauriConfig;
    } catch (error) {
      notify(`Invalid JSON: ${(error as Error).message}`, "error");
      return;
    }

    ensureShape(parsed);
    if (!parsed.identifier || !/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(parsed.identifier)) {
      notify("Identifier must look like com.example.app", "error");
      return;
    }
    if (!parsed.productName || !parsed.productName.trim()) {
      notify("Product name cannot be empty.", "error");
      return;
    }

    setSaving(true);
    try {
      await api.write(project.configPath, `${JSON.stringify(parsed, null, 2)}\n`);
      const refreshed = await api.openProject(project.root);
      setDraft(structuredClone(refreshed.config));
      setRaw(JSON.stringify(refreshed.config, null, 2));
      setDirty(false);
      onSaved(refreshed);
      notify("tauri.conf.json saved");
    } catch (error) {
      notify(String(error), "error");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    function handler(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  return (
    <div className="config-panel">
      <div className="config-head">
        <div>
          <h2>App configuration</h2>
          <p className="mono">{project.configPath}</p>
        </div>
        <div className="config-modes">
          <button className={mode === "form" ? "seg active" : "seg"} onClick={() => switchMode("form")}>
            Form
          </button>
          <button className={mode === "json" ? "seg active" : "seg"} onClick={() => switchMode("json")}>
            JSON
          </button>
          <span className={dirty ? "dot-dirty" : "dot-saved"}>{dirty ? "● Unsaved" : "Saved"}</span>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {mode === "json" ? (
        <div className="config-json">
          <CodeEditor
            filename="tauri.conf.json"
            value={raw}
            onChange={(value) => {
              setRaw(value);
              setDirty(true);
            }}
          />
        </div>
      ) : (
        <div className="config-body">
          <div className="config-form">
            <Section title="Application">
              <Field label="Product name">
                <input
                  className={productNameValid ? "input" : "input invalid"}
                  value={draft.productName ?? ""}
                  onChange={(event) => apply((next) => (next.productName = event.target.value))}
                />
              </Field>
              <Field label="Version" hint="Semantic version shown in installers.">
                <input
                  className="input mono"
                  value={draft.version ?? ""}
                  onChange={(event) => apply((next) => (next.version = event.target.value))}
                />
              </Field>
              <Field
                label="Identifier"
                hint={identifierValid ? "Reverse-domain app id, e.g. com.example.app" : "Must look like com.example.app"}
              >
                <input
                  className={identifierValid ? "input mono" : "input mono invalid"}
                  value={draft.identifier ?? ""}
                  onChange={(event) => apply((next) => (next.identifier = event.target.value))}
                />
              </Field>
              <Field label="Binary name" hint="Optional. Defaults to the product name.">
                <input
                  className="input mono"
                  value={draft.mainBinaryName ?? ""}
                  placeholder="my-app"
                  onChange={(event) =>
                    apply((next) => {
                      next.mainBinaryName = event.target.value || undefined;
                    })
                  }
                />
              </Field>
            </Section>

            <Section title="Main window">
              <Field label="Title">
                <input
                  className="input"
                  value={win.title ?? ""}
                  onChange={(event) => setWindow("title", event.target.value)}
                />
              </Field>
              <Field label="Label" hint="Used to target the window from Rust and JS.">
                <input
                  className="input mono"
                  value={win.label ?? "main"}
                  onChange={(event) => setWindow("label", event.target.value)}
                />
              </Field>
              <div className="grid-2">
                <Field label="Width">
                  <input
                    className="input"
                    type="number"
                    min={200}
                    value={win.width ?? 900}
                    onChange={(event) => setWindow("width", Number(event.target.value) || 0)}
                  />
                </Field>
                <Field label="Height">
                  <input
                    className="input"
                    type="number"
                    min={200}
                    value={win.height ?? 660}
                    onChange={(event) => setWindow("height", Number(event.target.value) || 0)}
                  />
                </Field>
              </div>
              <div className="grid-2">
                <Field label="Min width">
                  <input
                    className="input"
                    type="number"
                    value={win.minWidth ?? 480}
                    onChange={(event) => setWindow("minWidth", Number(event.target.value) || 0)}
                  />
                </Field>
                <Field label="Min height">
                  <input
                    className="input"
                    type="number"
                    value={win.minHeight ?? 400}
                    onChange={(event) => setWindow("minHeight", Number(event.target.value) || 0)}
                  />
                </Field>
              </div>
              <div className="toggle-grid">
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={win.resizable ?? true}
                    onChange={(event) => setWindow("resizable", event.target.checked)}
                  />
                  Resizable
                </label>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={win.fullscreen ?? false}
                    onChange={(event) => setWindow("fullscreen", event.target.checked)}
                  />
                  Fullscreen
                </label>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={win.center ?? true}
                    onChange={(event) => setWindow("center", event.target.checked)}
                  />
                  Centered
                </label>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={win.decorations ?? true}
                    onChange={(event) => setWindow("decorations", event.target.checked)}
                  />
                  Decorations
                </label>
              </div>
              <Field label="Theme">
                <select
                  className="input"
                  value={win.theme ?? "System"}
                  onChange={(event) => setWindow("theme", event.target.value)}
                >
                  <option>System</option>
                  <option>Light</option>
                  <option>Dark</option>
                </select>
              </Field>
            </Section>

            <Section title="Frontend build">
              <Field label="Frontend dist" hint="Folder (or URL) Tauri embeds into the binary.">
                <input
                  className="input mono"
                  value={String(build.frontendDist ?? "")}
                  onChange={(event) =>
                    apply((next) => {
                      next.build!.frontendDist = event.target.value || null;
                    })
                  }
                />
              </Field>
              <Field label="Dev URL" hint="Leave empty to let the Tauri CLI serve frontendDist.">
                <input
                  className="input mono"
                  value={build.devUrl ?? ""}
                  placeholder="http://localhost:1420"
                  onChange={(event) =>
                    apply((next) => {
                      next.build!.devUrl = event.target.value || null;
                    })
                  }
                />
              </Field>
              <Field label="Before dev">
                <input
                  className="input mono"
                  value={build.beforeDevCommand ?? ""}
                  placeholder="npm run dev"
                  onChange={(event) =>
                    apply((next) => {
                      next.build!.beforeDevCommand = event.target.value || null;
                    })
                  }
                />
              </Field>
              <Field label="Before build">
                <input
                  className="input mono"
                  value={build.beforeBuildCommand ?? ""}
                  placeholder="npm run build"
                  onChange={(event) =>
                    apply((next) => {
                      next.build!.beforeBuildCommand = event.target.value || null;
                    })
                  }
                />
              </Field>
            </Section>

            <Section title="Bundle">
              <div className="toggle-grid">
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={bundle.active ?? true}
                    onChange={(event) =>
                      apply((next) => {
                        next.bundle!.active = event.target.checked;
                      })
                    }
                  />
                  Bundle installers on build
                </label>
              </div>
              <Field label="Targets" hint="Comma separated: nsis, msi, deb, appimage, dmg… or all.">
                <input
                  className="input mono"
                  value={targets}
                  onChange={(event) => {
                    const list = event.target.value
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean);
                    apply((next) => {
                      next.bundle!.targets =
                        list.length === 1 && list[0].toLowerCase() === "all"
                          ? "all"
                          : list.length > 0
                            ? list
                            : "all";
                    });
                  }}
                />
              </Field>
              <Field label="Icons">
                <span className="read-only mono">
                  {(bundle.icon ?? []).length > 0
                    ? (bundle.icon ?? []).join(", ")
                    : "No icons configured"}
                </span>
              </Field>
            </Section>
          </div>

          <aside className="config-preview">
            <span className="preview-label">Window preview</span>
            <div
              className="window-mock"
              style={{ aspectRatio: `${win.width || 900} / ${win.height || 660}` }}
            >
              <div className="window-mock-bar">
                <span className="window-mock-dot" />
                <span className="window-mock-dot" />
                <span className="window-mock-dot" />
                <span className="window-mock-title">{win.title || draft.productName || "Window"}</span>
              </div>
              <div className="window-mock-body">
                <span>{win.width || 900} × {win.height || 660}</span>
              </div>
            </div>
            <div className="preview-meta">
              <span>{win.resizable === false ? "Fixed size" : "Resizable"}</span>
              <span>{win.decorations === false ? "Undecorated" : "Decorated"}</span>
              <span>{win.theme ?? "System"} theme</span>
            </div>
            <p className="preview-note">
              Config changes apply the next time the app starts. Press <kbd>Ctrl</kbd>+
              <kbd>S</kbd> to save.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
