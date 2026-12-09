import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { ProjectInfo } from "../types";

type Props = {
  onClose: () => void;
  onCreated: (info: ProjectInfo) => void;
};

function slug(name: string) {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "tauri-app"
  );
}

export function NewProjectModal({ onClose, onCreated }: Props) {
  const [name, setName] = useState("My Tauri App");
  const [identifier, setIdentifier] = useState("com.example.my-tauri-app");
  const [identifierTouched, setIdentifierTouched] = useState(false);
  const [directory, setDirectory] = useState("");
  const [template, setTemplate] = useState<"vanilla" | "react-ts">("vanilla");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const identifierValid = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(identifier);
  const canCreate =
    name.trim().length > 0 && directory.trim().length > 0 && identifierValid && !busy;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function changeName(value: string) {
    setName(value);
    if (!identifierTouched) setIdentifier(`com.example.${slug(value)}`);
  }

  async function pickFolder() {
    try {
      const picked = await api.pickDirectory();
      if (picked) setDirectory(picked);
    } catch (err) {
      setError(String(err));
    }
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const info = await api.createProject({
        name: name.trim(),
        identifier,
        directory,
        template,
      });
      onCreated(info);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <h2>New Tauri project</h2>
            <p className="muted small">Generates a complete Tauri 2 project on disk.</p>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            ×
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-row">
            <label className="label">Project name</label>
            <input className="input" value={name} onChange={(event) => changeName(event.target.value)} />
          </div>

          <div className="modal-row">
            <label className="label">Identifier</label>
            <input
              className={identifierValid ? "input mono" : "input mono invalid"}
              value={identifier}
              onChange={(event) => {
                setIdentifierTouched(true);
                setIdentifier(event.target.value);
              }}
            />
            <span className="path-preview">
              {identifierValid ? "Reverse-domain app id" : "Must look like com.example.app"}
            </span>
          </div>

          <div className="modal-row">
            <label className="label">Location</label>
            <div className="path-picker">
              <input
                className="input mono"
                value={directory}
                readOnly
                placeholder="Choose a parent folder…"
              />
              <button className="btn" onClick={pickFolder}>
                Browse
              </button>
            </div>
            <span className="path-preview">
              Project folder: {directory ? `${directory}/${slug(name)}` : "not selected"}
            </span>
          </div>

          <div className="modal-row">
            <label className="label">Template</label>
            <div className="templates">
              <button
                className={template === "vanilla" ? "template active" : "template"}
                onClick={() => setTemplate("vanilla")}
              >
                <strong>Vanilla</strong>
                <span>Plain HTML, CSS and JS served by the Tauri dev server. Smallest start.</span>
              </button>
              <button
                className={template === "react-ts" ? "template active" : "template"}
                onClick={() => setTemplate("react-ts")}
              >
                <strong>React + TypeScript</strong>
                <span>Vite dev server with React 19 and typed Tauri IPC.</span>
              </button>
            </div>
          </div>

          {error && <div className="error-box">{error}</div>}
        </div>

        <div className="modal-foot">
          <button className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={create} disabled={!canCreate}>
            {busy ? "Creating…" : "Create project"}
          </button>
        </div>
      </div>
    </div>
  );
}
