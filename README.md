# Rust Studio

A desktop **studio for Tauri 2 apps** — the closest thing to an "Android Studio for Tauri"
that runs locally on Rust + web tech. The studio itself is built with Tauri 2, React 19 and
TypeScript, and it works on other Tauri projects.

## What it does

| Area | Capability |
| --- | --- |
| **Projects** | New-project wizard that writes a complete, buildable Tauri 2 project (Vanilla HTML/CSS/JS, or React + TypeScript + Vite), recent-project dashboard, open any existing Tauri 2 folder |
| **Explorer** | Project file tree (`target`, `node_modules`, `dist`, `.git` excluded) with syntax-aware file badges |
| **Editor** | CodeMirror 6 editor with syntax highlighting for Rust, TS/TSX, JS, JSON, HTML, CSS, plus tabs and unsaved-change indicators |
| **Config inspector** | Form-based editor for `src-tauri/tauri.conf.json` (app, main window, frontend build, bundle) with a live window preview and a raw JSON mode. Unknown keys are preserved |
| **Run & build** | Streamed `npm install`, `tauri dev` and `tauri build` output, task status, one-click stop (kills the process tree on Windows) |
| **Environment** | Detects `rustc`, `cargo`, `node` and `npm` and shows them in the dashboard/status bar |

## Prerequisites

- Rust (MSVC toolchain on Windows) — `rustc`, `cargo`
- Node.js 20+ and npm
- WebView2 runtime, and the Microsoft C++ Build Tools for compiling Tauri apps on Windows

## Run the studio

```sh
npm install
npm run tauri dev
```

Production build:

```sh
npm run tauri build
```

## Using it

1. Launch Rust Studio → **New Tauri project**.
2. Pick a name, identifier, parent folder and template. The studio creates the project and opens it.
3. Press **Install** in the header (or the console's *Install deps* button) once.
4. Press **▶ Run** — the generated app launches, and its log streams into the console.
5. Edit `src-tauri/tauri.conf.json` from the **App Config** tab (GUI form or raw JSON), or open
   Rust/frontend files from the explorer and save with `Ctrl+S`.
6. Press **Build** to produce an installer (`src-tauri/target/release/bundle/...`).

## Architecture

```
src/                     React IDE shell
  App.tsx                layout, project state, task/event wiring
  components/            Welcome, NewProjectModal, Explorer, CodeEditor,
                         ConfigPanel (tauri.conf.json inspector), ConsolePanel
  lib/api.ts             typed invoke/listen wrappers for the Rust commands
src-tauri/
  src/lib.rs             commands: project IO, file tree, task runner
  src/scaffold.rs        embedded Tauri 2 templates + icon assets
  capabilities/          core + dialog permissions
```

Rust commands exposed to the UI:

| Command | Purpose |
| --- | --- |
| `studio_toolchain` | versions of rustc/cargo/node/npm |
| `create_project` | scaffold a Tauri 2 project from embedded templates |
| `open_project` | read `tauri.conf.json`, product name, deps state |
| `list_tree` | recursive, depth-limited project tree |
| `read_file` / `write_file` | UTF-8 file access (2 MB cap) |
| `start_task` | spawn `npm install` / `tauri dev` / `tauri build`, stream output |
| `stop_task` | kill the running task (process tree on Windows) |
| `reveal_in_folder` | show a path in the OS file manager |

Tasks emit `task://output` and `task://finished` events; the console renders them live.

## Known limits (v0.1)

- Scaffolding supports Vanilla and React + TypeScript templates; Vue/Svelte/Angular and
  mobile (Android/iOS) targets are not wired into the wizard yet.
- Only JSON `tauri.conf.json` is parsed (not `Tauri.toml`/JSON5).
- One build/dev task at a time; no integrated debugger or Rust Analyzer diagnostics yet.
- No plugin marketplace or capability editor yet — those are the natural next steps.
