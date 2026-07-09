import type { WebSocket } from "ws";
import { WebSocketServer } from "ws";
import type { Server } from "node:http";
import type { DB } from "./db.js";
import type { ClientMsg, ServerMsg, WireMessage } from "./types.js";
import { verifyToken } from "./auth.js";

interface Client {
  ws: WebSocket;
  userId: string;
  username: string;
  rooms: Set<string>;
}

export class Hub {
  private wss: WebSocketServer;
  private clients = new Set<Client>();
  private byUser = new Map<string, Set<Client>>();

  constructor(private db: DB, server: Server) {
    this.wss = new WebSocketServer({ server, path: "/ws" });
    this.wss.on("connection", (ws) => this.onConnection(ws));
  }

  private onConnection(ws: WebSocket) {
    let client: Client | null = null;

    ws.on("message", (raw) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return send(ws, { type: "error", error: "invalid json" });
      }
      if (!client) {
        if (msg.type !== "hello") return send(ws, { type: "error", error: "expected hello" });
        try {
          const claims = verifyToken(msg.token);
          client = { ws, userId: claims.sub, username: claims.username, rooms: new Set() };
          this.clients.add(client);
          if (!this.byUser.has(client.userId)) this.byUser.set(client.userId, new Set());
          this.byUser.get(client.userId)!.add(client);
          send(ws, { type: "ready", userId: client.userId, username: client.username });
          this.broadcastPresence();
        } catch {
          send(ws, { type: "error", error: "invalid token" });
          ws.close();
        }
        return;
      }
      this.handle(client, msg);
    });

    ws.on("close", () => {
      if (!client) return;
      this.clients.delete(client);
      const set = this.byUser.get(client.userId);
      set?.delete(client);
      if (set && set.size === 0) this.byUser.delete(client.userId);
      this.broadcastPresence();
    });
  }

  private handle(c: Client, msg: ClientMsg) {
    switch (msg.type) {
      case "join": {
        c.rooms.add(msg.roomId);
        const rows = this.db.prepare(
          `SELECT m.id, m.room_id as roomId, m.user_id as userId, u.username, m.body, m.created_at as createdAt
           FROM messages m JOIN users u ON u.id = m.user_id
           WHERE m.room_id = ? ORDER BY m.id DESC LIMIT 50`
        ).all(msg.roomId) as WireMessage[];
        send(c.ws, { type: "history", roomId: msg.roomId, messages: rows.reverse() });
        return;
      }
      case "leave":
        c.rooms.delete(msg.roomId);
        return;
      case "message": {
        const body = String(msg.body ?? "").trim();
        if (!body || body.length > 4000) return;
        if (!c.rooms.has(msg.roomId)) return;
        const now = Date.now();
        const info = this.db.prepare(
          "INSERT INTO messages(room_id,user_id,body,created_at) VALUES (?,?,?,?)"
        ).run(msg.roomId, c.userId, body, now);
        const wire: WireMessage = {
          id: Number(info.lastInsertRowid),
          roomId: msg.roomId,
          userId: c.userId,
          username: c.username,
          body,
          createdAt: now,
        };
        this.broadcastToRoom(msg.roomId, { type: "message", message: wire });
        return;
      }
      case "typing":
        this.broadcastToRoom(
          msg.roomId,
          { type: "typing", roomId: msg.roomId, username: c.username, on: !!msg.on },
          c
        );
        return;
    }
  }

  private broadcastToRoom(roomId: string, msg: ServerMsg, except?: Client) {
    for (const c of this.clients) {
      if (c === except) continue;
      if (c.rooms.has(roomId)) send(c.ws, msg);
    }
  }

  private broadcastPresence() {
    const online = [...this.byUser.keys()];
    const payload: ServerMsg = { type: "presence", online };
    for (const c of this.clients) send(c.ws, payload);
  }
}

function send(ws: WebSocket, msg: ServerMsg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}
