import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  CreateProjectOptions,
  FileNode,
  ProjectInfo,
  TaskFinished,
  TaskKind,
  TaskOutput,
  Toolchain,
} from "../types";

export const api = {
  toolchain: () => invoke<Toolchain>("studio_toolchain"),

  createProject: (options: CreateProjectOptions) =>
    invoke<ProjectInfo>("create_project", { opts: options }),

  openProject: (root: string) => invoke<ProjectInfo>("open_project", { root }),

  tree: (root: string) => invoke<FileNode[]>("list_tree", { root }),

  read: (path: string) => invoke<string>("read_file", { path }),

  write: (path: string, contents: string) =>
    invoke<void>("write_file", { path, contents }),

  startTask: (root: string, kind: TaskKind) =>
    invoke<string>("start_task", { root, kind }),

  stopTask: () => invoke<void>("stop_task"),

  reveal: (path: string) => invoke<void>("reveal_in_folder", { path }),

  mcpConnect: (url: string) => invoke("mcp_connect", { url }),

  launchEmulator: (avdName: string) => invoke("launch_android_emulator", { avd_name: avdName }),

  pickDirectory: async (): Promise<string | null> => {
    const result = await open({ directory: true, multiple: false, title: "Choose a folder" });
    return typeof result === "string" ? result : null;
  },

  onTaskOutput: (handler: (payload: TaskOutput) => void): Promise<UnlistenFn> =>
    listen<TaskOutput>("task://output", (event) => handler(event.payload)),

  onTaskFinished: (handler: (payload: TaskFinished) => void): Promise<UnlistenFn> =>
    listen<TaskFinished>("task://finished", (event) => handler(event.payload)),
};
