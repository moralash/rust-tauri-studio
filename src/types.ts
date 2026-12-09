export type FileNode = {
  name: string;
  path: string;
  isDir: boolean;
  children: FileNode[];
};

export type WindowConfig = {
  label?: string;
  title?: string;
  width?: number;
  height?: number;
  minWidth?: number;
  minHeight?: number;
  resizable?: boolean;
  fullscreen?: boolean;
  center?: boolean;
  decorations?: boolean;
  alwaysOnTop?: boolean;
  theme?: string;
  [key: string]: unknown;
};

export type BuildConfig = {
  devUrl?: string | null;
  frontendDist?: string | null;
  beforeDevCommand?: string | null;
  beforeBuildCommand?: string | null;
  [key: string]: unknown;
};

export type TauriConfig = {
  $schema?: string;
  productName?: string;
  version?: string;
  identifier?: string;
  mainBinaryName?: string;
  build?: BuildConfig;
  app?: {
    windows?: WindowConfig[];
    security?: { csp?: string | null; [key: string]: unknown };
    withGlobalTauri?: boolean;
    [key: string]: unknown;
  };
  bundle?: {
    active?: boolean;
    targets?: string | string[];
    icon?: string[];
    [key: string]: unknown;
  };
  plugins?: Record<string, unknown>;
  [key: string]: unknown;
};

export type ProjectInfo = {
  root: string;
  name: string;
  identifier: string;
  configPath: string;
  config: TauriConfig;
  depsInstalled: boolean;
};

export type Toolchain = {
  rustc: string;
  cargo: string;
  node: string;
  npm: string;
};

export type TaskKind = "install" | "dev" | "build";

export type TaskOutput = {
  task: string;
  kind: string;
  stream: "stdout" | "stderr" | "system";
  line: string;
};

export type TaskFinished = {
  task: string;
  code: number | null;
};

export type CreateProjectOptions = {
  name: string;
  identifier: string;
  directory: string;
  template: "vanilla" | "react-ts";
};

export type OpenTab = {
  path: string;
  name: string;
  content: string;
  savedContent: string;
};

export type RecentProject = {
  root: string;
  name: string;
};

export type LogLine = {
  id: number;
  stream: string;
  text: string;
};
