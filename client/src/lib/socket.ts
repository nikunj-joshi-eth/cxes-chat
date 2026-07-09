export type Handler = (msg: any) => void;

export class ChatSocket {
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  private closed = false;
  private backoff = 500;

  constructor(private token: string, private url = wsUrl()) {
    this.connect();
  }

  private connect() {
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.addEventListener("open", () => {
      this.backoff = 500;
      ws.send(JSON.stringify({ type: "hello", token: this.token }));
    });
    ws.addEventListener("message", (e) => {
      try {
        const parsed = JSON.parse(e.data);
        this.handlers.forEach((h) => h(parsed));
      } catch { /* ignore */ }
    });
    ws.addEventListener("close", () => {
      if (this.closed) return;
      setTimeout(() => this.connect(), this.backoff);
      this.backoff = Math.min(this.backoff * 2, 8000);
    });
  }

  on(h: Handler) { this.handlers.add(h); return () => this.handlers.delete(h); }
  send(msg: any) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg)); }
  close() { this.closed = true; this.ws?.close(); }
}

function wsUrl() {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const host = location.hostname;
  // dev: server runs on 4000
  const port = location.port === "5173" ? "4000" : location.port;
  return `${proto}//${host}${port ? ":" + port : ""}/ws`;
}
