import { useCallback, useState } from "react";

export function McPanel({
  onClose,
}: {
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);

  const handleConnect = useCallback(async () => {
    if (!url.trim()) {
      setMessage("Please enter an MCP server URL.");
      return;
    }
    // Call the Tauri command via the api bridge
    try {
      const resp: any = await (window as any).invoke("mcp_connect", { url });
      setMessage(resp?.message || "Unknown response");
      setConnected(true);
    } catch (e: any) {
      setMessage(`Error: ${e.message}`);
    }
  }, [url]);

  return (
    <div className="mc-panel">
      <h3>MCP Console</h3>
      <div className="mc-input-group">
        <input
          type="text"
          placeholder="MCP server URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={connected}
        />
        <button className="btn" onClick={handleConnect} disabled={connected}>
          Connect
        </button>
      </div>
      {connected && (
        <div className="mc-response">
          <strong>{message}</strong>
        </div>
      )}
      <button className="btn btn-danger" onClick={onClose}>Close</button>
    </div>
  );
}