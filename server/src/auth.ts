import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { DB } from "./db.js";

const SECRET = () => process.env.JWT_SECRET ?? "dev-secret-change-me";

const cred = z.object({
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_.-]+$/),
  password: z.string().min(8).max(128),
});

export interface JwtClaims {
  sub: string;
  username: string;
}

export function signToken(claims: JwtClaims) {
  return jwt.sign(claims, SECRET(), { expiresIn: "7d" });
}

export function verifyToken(token: string): JwtClaims {
  const decoded = jwt.verify(token, SECRET());
  if (typeof decoded === "string") throw new Error("bad token");
  return { sub: String(decoded.sub), username: String((decoded as any).username) };
}

export function authRouter(db: DB) {
  const r = Router();

  r.post("/register", (req, res) => {
    const parsed = cred.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid credentials shape" });
    const { username, password } = parsed.data;
    const exists = db.prepare("SELECT 1 FROM users WHERE username = ?").get(username);
    if (exists) return res.status(409).json({ error: "username taken" });
    const id = randomUUID();
    const hash = bcrypt.hashSync(password, 12);
    db.prepare("INSERT INTO users(id,username,password_hash,created_at) VALUES (?,?,?,?)")
      .run(id, username, hash, Date.now());
    const token = signToken({ sub: id, username });
    res.json({ token, user: { id, username } });
  });

  r.post("/login", (req, res) => {
    const parsed = cred.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid credentials shape" });
    const { username, password } = parsed.data;
    const row = db.prepare("SELECT id, password_hash FROM users WHERE username = ?").get(username) as
      | { id: string; password_hash: string }
      | undefined;
    // Constant-time-ish: verify against a dummy hash if user is missing.
    const dummy = "$2a$12$" + ".".repeat(53);
    const ok = bcrypt.compareSync(password, row?.password_hash ?? dummy);
    if (!row || !ok) return res.status(401).json({ error: "invalid credentials" });
    const token = signToken({ sub: row.id, username });
    res.json({ token, user: { id: row.id, username } });
  });

  return r;
}
