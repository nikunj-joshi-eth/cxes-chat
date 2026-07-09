import { describe, it, expect, afterEach } from "vitest";
import { createServer } from "node:http";
import express from "express";
import { WebSocket } from "ws";
import { openDb } from "../src/db.js";
import { Hub } from "../src/hub.js";
import { signToken } from "../src/auth.js";
import { randomUUID } from "node:crypto";

async function bootHub() {
  const db = openDb(":memory:");
  const app = express();
  const server = createServer(app);
  new Hub(db, server);
  await new Promise<void>((r) => server.listen(0, r));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  return { db, server, port };
}

function seedUser(db: ReturnType<typeof openDb>, username: string) {
  const id = randomUUID();
  db.prepare("INSERT INTO users(id,username,password_hash,created_at) VALUES (?,?,?,?)")
    .run(id, username, "x", Date.now());
  return { id, token: signToken({ sub: id, username }) };
}

function connect(port: number, token: string): Promise<{ ws: WebSocket; events: any[] }> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`);
    const events: any[] = [];
    ws.on("message", (raw) => events.push(JSON.parse(String(raw))));
    ws.on("open", () => {
      ws.send(JSON.stringify({ type: "hello", token }));
      setTimeout(() => resolve({ ws, events }), 40);
    });
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let handle: Awaited<ReturnType<typeof bootHub>> | null = null;
afterEach(async () => {
  if (handle) await new Promise<void>((r) => handle!.server.close(() => r()));
  handle = null;
});

describe("hub fan-out", () => {
  it("delivers a message to sockets in the same room only", async () => {
    handle = await bootHub();
    const { db, port } = handle;
    const alice = seedUser(db, "alice");
    const bob = seedUser(db, "bob");
    const eve = seedUser(db, "eve");

    const roomA = randomUUID();
    const roomB = randomUUID();
    db.prepare("INSERT INTO rooms(id,name,is_dm,created_at) VALUES (?,?,0,?)")
      .run(roomA, "room-a", Date.now());
    db.prepare("INSERT INTO rooms(id,name,is_dm,created_at) VALUES (?,?,0,?)")
      .run(roomB, "room-b", Date.now());

    const a = await connect(port, alice.token);
    const b = await connect(port, bob.token);
    const e = await connect(port, eve.token);

    a.ws.send(JSON.stringify({ type: "join", roomId: roomA }));
    b.ws.send(JSON.stringify({ type: "join", roomId: roomA }));
    e.ws.send(JSON.stringify({ type: "join", roomId: roomB }));
    await wait(40);

    a.ws.send(JSON.stringify({ type: "message", roomId: roomA, body: "hello room A" }));
    await wait(80);

    const gotOnB = b.events.find((x) => x.type === "message" && x.message?.body === "hello room A");
    const gotOnE = e.events.find((x) => x.type === "message" && x.message?.body === "hello room A");
    expect(gotOnB).toBeTruthy();
    expect(gotOnE).toBeFalsy();

    a.ws.close();
    b.ws.close();
    e.ws.close();
  });

  it("announces presence when users connect", async () => {
    handle = await bootHub();
    const { db, port } = handle;
    const alice = seedUser(db, "alice");
    const bob = seedUser(db, "bob");

    const a = await connect(port, alice.token);
    const b = await connect(port, bob.token);
    await wait(40);

    const lastPresence = [...a.events].reverse().find((x) => x.type === "presence");
    expect(lastPresence.online.sort()).toEqual([alice.id, bob.id].sort());

    a.ws.close();
    b.ws.close();
  });
});
