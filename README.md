# Rust Studio

A desktop **studio for Tauri 2 apps** — the closest thing to an "Android Studio for Tauri"
that runs locally on Rust + web tech. The studio itself is built with Tauri 2, React 19 and
TypeScript, and it works on other Tauri projects.

---

## What is Rust Studio?

**Rust Studio** is a cross-platform desktop application that serves as an integrated development
environment (IDE) and workflow assistant for Tauri 2 projects. It provides:

- **Project scaffolding** – instantly generate a new, buildable Tauri 2 project (Vanilla HTML/CSS/JS
  or React + TypeScript + Vite).
- **File exploration** – a syntax-aware project tree that excludes `node_modules`, `target`, `dist`,
  and other build artifacts.
- **Code editing** – CodeMirror 6 editor with syntax highlighting for Rust, TypeScript/JSX, JSON,
  HTML, and CSS.
- **Tauri configuration inspector** – interactive form (and raw JSON mode) for editing
  `src-tauri/tauri.conf.json` with live preview.
- **Run & build pipeline** – streamed `npm install`, `tauri dev`, and `tauri build` output with
  one-click stop.
- **Environment detection** – shows installed `rustc`, `cargo`, `node`, and `npm` versions.
- **Task runner** – spawn long-running build/dev tasks and stream their output in real time.

### Why was it built?

Creating and managing Tauri 2 projects often involves manually editing config files,
running multiple CLI commands, and toggling between a terminal and a code editor.
Rust Studio streamlines this experience by bringing Tauri project management into a
single graphical interface, lowering the barrier for developers who want to build
native desktop apps with web technologies while still having full access to Rust's
ecosystem.

### Framework used for this project

- **Tauri 2** – minimalistic framework for building native desktop apps with a web frontend.
  The studio itself is a Tauri app, using the Rust backend to handle file system operations,
  process management, and system-level tasks, while the React frontend provides the UI.
- **React 19** – the user interface is built with React, leveraging modern hooks, concurrent
  rendering features, and the Vite build tool for fast development.
- **TypeScript** – end-to-end type safety; the frontend code (`src/`, `src/lib/api.ts`) is
  fully typed, and Rust commands exposed to the UI are typed through the Tauri bridge.
- **CodeMirror 6** – the code editor component, providing a rich editing experience with
  syntax highlighting, linting, and extensibility.
- **Node.js / npm** – used for installing dependencies and running Tauri commands
  (`npm install`, `tauri dev`, `tauri build`).

---

## How to use Rust Studio

### Prerequisites

- **Rust** (MSVC toolchain on Windows) – `rustc`, `cargo`
- **Node.js 20+** and **npm**
- **WebView2 runtime** and the **Microsoft C++ Build Tools** (required for compiling Tauri
  apps on Windows)

### Getting started

```sh
# 1. Install dependencies
npm install

# 2. Launch the studio in development mode
npm run tauri dev
```

### Production build

```sh
npm run tauri build
```

This produces installers under `src-tauri/target/release/bundle/...`.

### Daily workflow

1. **New project** – click **New Tauri project** in the header, enter a name and identifier,
   choose a template (Vanilla or React + TypeScript + Vite), and select the parent folder.
   The studio scaffolds the project and opens it automatically.
2. **Install dependencies** – press **Install** (or the *Install deps* button in the console)
   once to run `npm install` for the generated project.
3. **Run** – press **▶ Run** to launch the generated Tauri app; its console output streams
   into the Rust Studio console.
4. **Edit config** – use the **App Config** tab to edit `tauri.conf.json` via the form or
   raw JSON mode. Changes can be previewed live in the built window.
5. **Edit files** – browse the project tree, open any source file, and edit with the
   CodeMirror editor. Save with `Ctrl+S`; changes are reflected instantly.
6. **Build** – when ready, press **Build** to produce a distributable installer
   (`src-tauri/target/release/bundle/...`).

---

## Detailed file structure

### Top‑level (`/`)

| File / Directory | Purpose |
|------------------|---------|
| `.gitignore` | Ignores `node_modules`, `dist`, `target`, and other build artifacts. |
| `index.html` | HTML entry point loaded by Tauri’s webview. |
| `package.json` | npm scripts and dependencies for the frontend. |
| `vite.config.ts` | Vite configuration for fast dev server and build. |
| `tsconfig.json` | TypeScript compiler options. |
| `src/` | **React IDE shell** – the entire frontend of Rust Studio. |
| `src-tauri/` | **Rust backend** – Tauri application configuration, build scripts, and commands. |
| `assets/` | Icons and images used by the app (different resolutions for each platform). |
| `README.md` | This documentation. |

### `src/` (React frontend)

```
src/
  App.tsx                # Layout, project state, task/event wiring
  components/            # UI components:
    Welcome.tsx          # Welcome screen
    NewProjectModal.tsx  # Project‑scaffolding wizard
    Explorer.tsx         # Syntax‑aware file tree browser
    CodeEditor.tsx       # CodeMirror 6 editor
    ConfigPanel.tsx      # tauri.conf.json inspector
    ConsolePanel.tsx     # Terminal output viewer
  lib/api.ts             # Typed invoke/listen wrappers for Rust commands
  styles.css             # Global CSS (Tailwind‑compatible, minimal)
  types.ts               # Shared TypeScript types used across the app
```

Key files explained:

- **`App.tsx`** – central state store (project path, active task, editor content); wires
  UI events to Rust commands via the Tauri bridge.
- **`components/`** – reusable React components, each focused on a specific UI area.
- **`lib/api.ts`** – generates TypeScript typings for every Rust command exposed through
  Tauri's `invoke`/`listen` APIs, ensuring type safety between frontend and backend.
- **`types.ts`** – central type definitions (e.g., `Project`, `TaskStatus`, `EditorAction`).

### `src-tauri/` (Rust backend)

```
src-tauri/
  tauri.conf.json   # Application configuration (app name, windows, menu, bundle).
  Cargo.toml        # Rust dependencies (tauri, serde, tokio, etc.).
  Cargo.lock        # Lockfile for reproducible builds.
  src/
    main.rs         # Entry point; sets up Tauri runtime, event listeners.
    lib.rs          # Rust commands exposed to the UI (see "Rust commands" table).
    scaffold.rs     # Embedded Tauri 2 project templates + icon assets.
    build.rs        # Build‑script logic (e.g., resource integration).
    capabilities/   # Core and dialog permission schemas.
```

Key files explained:

- **`main.rs`** – initializes the Tauri app, registers all Rust commands, and handles
  lifecycle events (window creation, exit, etc.).
- **`lib.rs`** – the command implementation layer. Each function maps to a Tauri
  `command` that the frontend can call via `invoke`. Commands cover:
  - Toolchain version detection (`studio_toolchain`)
  - Project scaffolding (`create_project`)
  - Project opening (`open_project`)
  - File tree listing (`list_tree`)
  - File read/write (`read_file`, `write_file`)
  - Task runner (`start_task`, `stop_task`)
  - Folder reveal (`reveal_in_folder`)
- **`scaffold.rs`** – contains embedded Markdown/HTML/JS templates that the
  `create_project` command writes to disk when a new project is generated.
- **`capabilities/`** – JSON schemas for Tauri permissions (dialog, file system, etc.).
- **`build.rs`** – compile‑time script that may embed assets or perform adjustments
  during the Tauri build process.

### `assets/` (Icons & images)

Contains platform‑specific icon sets:

- `android/` – mipmap layouts for Android (if exporting to mobile).
- `ios/` – AppIcon variants for iOS.
- `icons/` – generic `.ico`, `.png`, `.icns` files used by Windows, macOS, and Linux.
- `asset-source.jpg` – source asset used to generate the various resolutions.

---

## System design architecture

Rust Studio follows a **Tauri‑based client‑server architecture** where the Rust backend
acts as a privileged service and the React frontend is a privileged but sandboxed
client. The design can be decomposed into the following layers:

### 1. Presentation layer (React + CodeMirror)

- Runs in the webview window managed by Tauri.
- Communicates with the Rust backend exclusively through **Tauri commands** (`invoke`/`listen`).
- Maintains local UI state (selected project, editor content, task status) in React
  `useState`/Redux‑style stores.
- Uses **CodeMirror 6** as the core editing component, with language modes registered
  for Rust, TypeScript, JavaScript, JSON, HTML, and CSS.
- Emits **custom events** (`task://output`, `task://finished`) that the console panel
  subscribes to for live output rendering.

### 2. Application logic layer (Rust backend)

- Compiles to a shared library (`tauri.conf.json` → `windows` → `api` → `commands`).
- Exposes a **finite set of typed commands** that the frontend may call. Each command
  has a well‑defined input/output schema (JSON‑serializable) to guarantee round‑trip safety.
- Commands are implemented in `src-tauri/src/lib.rs` and fall into these categories:
  - **Toolchain inspection** – queries `rustc`, `cargo`, `node`, `npm` versions.
  - **Project management** – scaffold, open, and list project files.
  - **Task execution** – spawns subprocesses (`npm install`, `tauri dev`, `tauri build`),
    captures stdout/stderr streams, and forwards them to the frontend via `task://` events.
  - **File system access** – limited read/write operations (max 2 MB per file) with
    path validation to prevent traversal attacks.
- Manages **long‑running tasks** using `tokio` async tasks and `mpsc` channels to
  stream output incrementally.
- Ensures **process tree cleanup** on stop (`stop_task` kills the entire subprocess tree
    on Windows).

### 3. Bridge layer (Tauri RPC)

- **Type‑safe** – TypeScript types are auto‑generated from the Rust command signatures
  (via `tauri generate` / `tauri build`).
- **Async** – all commands return `Promise<T>`; the frontend can `await` results or
  handle errors with `try/catch`.
- **Error handling** – Rust errors are serialized into JSON objects with `code` and
  `message` fields; the frontend maps these to user‑friendly messages.

### 4. Data persistence & project model

- **No local database** – project metadata is derived from the on‑disk file structure
  and `tauri.conf.json`.
- **Project state** is represented as a simple JSON object in memory:
  ```ts
  interface Project {
    id: string;
    name: string;
    path: string;          // absolute path to the project root
    template: 'vanilla' | 'react';
    lastOpened: number;    // timestamp
    task?: TaskStatus;
  }
  ```
- **Configuration** – `src-tauri/tauri.conf.json` is the single source of truth for
  app metadata (name, identifier, windows, icons, bundle settings). The inspector
  UI parses/serializes this file, validating known keys and preserving unknown ones.

### 5. Build & release pipeline

- **Development** – `npm run tauri dev` runs Vite in hot‑module‑replacement mode
  inside the Tauri webview, with the Rust backend compiled in debug mode.
- **Production** – `npm run tauri build` triggers `cargo tauri build`, which:
  1. Compiles the Rust binary in release mode.
  2. Runs `tauri compile` to package the web assets (`dist/` output from Vite)
     into platform‑specific installers (`.exe` for Windows, `.dmg` for macOS,
     `.AppImage` for Linux).
- **Assets** – icons from `src-tauri/assets/` and `assets/` are automatically
  included; the build script (`build.rs`) may generate platform‑specific icon sets.

### 6. Security considerations

- **Sandboxed webview** – the React app runs inside Tauri's webview with the default
  security policies; `nodeIntegration` is **off**, and `contextBridge` exposes only
  the explicitly allowed Rust commands.
- **File‑system access** – limited to the project directory and predetermined
  temporary folders; absolute paths outside the project are rejected.
- **Subprocess isolation** – build/dev tasks run as child processes with stdin/stdout
  pipes; the parent process retains the ability to kill the entire process tree,
  preventing zombie processes.

### 7. Extensibility points

- **New Rust commands** – add a function in `lib.rs`, expose it in
  `tauri.conf.json` under `[commands]`, and the TypeScript typings will be
  regenerated automatically.
- **New templates** – place scaffold files under `src-tauri/src/scaffold.rs`
  (or add a new module) and the `create_project` command will pick them up.
- **New UI components** – drop a React component under `src/components/` and
  wire it up in `App.tsx`; no rebuild of the Rust side is required.
- **New language modes for CodeMirror** – register a new mode via the
  `CodeEditor.tsx` props; the editor will automatically support the language.

---

## Quick start checklist

| ✅ | Step |
|---|------|
| 1 | Ensure Rust (MSVC) and Node 20+ are installed. |
| 2 | Run `npm install` in the repository root. |
| 3 | Run `npm run tauri dev` to launch the studio. |
| 4 | Use **New Tauri project** to create a first test project. |
| 5 | Edit config, run, and build from the GUI. |
| 6 | Check `README.md` for platform‑specific prerequisites (WebView2, C++ Build Tools). |

---
*Rust Studio is open source and contributions are welcome. See the source code and
open issues at https://github.com/moralash/rust-tauri-studio*