import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { languageFor } from "../lib/languages";

type Props = {
  filename: string;
  value: string;
  onChange?: (value: string) => void;
  editable?: boolean;
};

export function CodeEditor({ filename, value, onChange, editable = true }: Props) {
  return (
    <CodeMirror
      className="code-editor"
      value={value}
      height="100%"
      theme={oneDark}
      editable={editable}
      extensions={languageFor(filename)}
      onChange={onChange}
      basicSetup={{
        foldGutter: true,
        highlightActiveLine: true,
        autocompletion: true,
      }}
    />
  );
}
