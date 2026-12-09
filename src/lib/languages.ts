import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { rust } from "@codemirror/lang-rust";
import type { Extension } from "@codemirror/state";

export function languageFor(filename: string): Extension[] {
  const name = filename.toLowerCase();

  if (name.endsWith(".json") || name.endsWith(".json5")) return [json()];
  if (name.endsWith(".rs")) return [rust()];
  if (name.endsWith(".tsx") || name.endsWith(".jsx")) {
    return [javascript({ jsx: true, typescript: true })];
  }
  if (name.endsWith(".ts") || name.endsWith(".mts")) {
    return [javascript({ typescript: true })];
  }
  if (name.endsWith(".js") || name.endsWith(".mjs") || name.endsWith(".cjs")) {
    return [javascript()];
  }
  if (name.endsWith(".html") || name.endsWith(".htm")) return [html()];
  if (name.endsWith(".css")) return [css()];

  return [];
}

export function fileBadge(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0 || dot === filename.length - 1) return "txt";
  return filename.slice(dot + 1).slice(0, 3).toLowerCase();
}
