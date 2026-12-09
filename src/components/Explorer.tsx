import { useState } from "react";
import { fileBadge } from "../lib/languages";
import type { FileNode } from "../types";

type Props = {
  nodes: FileNode[];
  activePath: string | null;
  onOpen: (node: FileNode) => void;
  onRefresh: () => void;
};

function TreeNode({
  node,
  depth,
  activePath,
  onOpen,
}: {
  node: FileNode;
  depth: number;
  activePath: string | null;
  onOpen: (node: FileNode) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const indent = { paddingLeft: 10 + depth * 13 };

  if (node.isDir) {
    return (
      <div>
        <button className="tree-row" style={indent} onClick={() => setExpanded((value) => !value)}>
          <span className="caret">{expanded ? "▾" : "▸"}</span>
          <span className="tree-name">{node.name}</span>
        </button>
        {expanded &&
          node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              onOpen={onOpen}
            />
          ))}
      </div>
    );
  }

  return (
    <button
      className={node.path === activePath ? "tree-row active" : "tree-row"}
      style={indent}
      onClick={() => onOpen(node)}
      title={node.path}
    >
      <span className="caret" />
      <span className={`ext ext-${fileBadge(node.name)}`}>{fileBadge(node.name)}</span>
      <span className="tree-name">{node.name}</span>
    </button>
  );
}

export function Explorer({ nodes, activePath, onOpen, onRefresh }: Props) {
  return (
    <div className="explorer">
      <div className="explorer-head">
        <span>Explorer</span>
        <button className="icon-btn" onClick={onRefresh} title="Refresh file tree">
          ⟳
        </button>
      </div>
      <div className="tree">
        {nodes.length === 0 ? (
          <p className="tree-empty">No files to show.</p>
        ) : (
          nodes.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              activePath={activePath}
              onOpen={onOpen}
            />
          ))
        )}
      </div>
    </div>
  );
}
