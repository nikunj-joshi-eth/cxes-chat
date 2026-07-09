import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { DB } from "./db.js";
import { verifyToken } from "./auth.js";

export function roomsRouter(db: DB) {
  const r = Router();

  r.use((req, res, next) => {
    const header = req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    try {
      (req as any).user = verifyToken(token);
      next();
    } catch {
      res.status(401).json({ error: "unauthorized" });
    }
  });

  r.get("/", (_req, res) => {
    const rows = db.prepare(
      "SELECT id, name, is_dm as isDm, created_at as createdAt FROM rooms WHERE is_dm = 0 ORDER BY created_at ASC"
    ).all();
    res.json({ rooms: rows });
  });

  r.post("/", (req, res) => {
    const name = z.string().min(2).max(32).regex(/^[a-z0-9-]+$/).safeParse(req.body?.name);
    if (!name.success) return res.status(400).json({ error: "invalid room name (lowercase, digits, dashes)" });
    const exists = db.prepare("SELECT 1 FROM rooms WHERE name = ?").get(name.data);
    if (exists) return res.status(409).json({ error: "room exists" });
    const id = randomUUID();
    db.prepare("INSERT INTO rooms(id,name,is_dm,created_at) VALUES (?,?,0,?)").run(id, name.data, Date.now());
    res.json({ id, name: name.data });
  });

  return r;
}
