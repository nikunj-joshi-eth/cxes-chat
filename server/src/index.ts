import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { openDb } from "./db.js";
import { authRouter } from "./auth.js";
import { roomsRouter } from "./rooms.js";
import { Hub } from "./hub.js";

const db = openDb();
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? true, credentials: true }));
app.use(express.json({ limit: "64kb" }));

app.get("/health", (_req, res) => res.json({ ok: true, service: "cxes-chat" }));
app.use("/auth", authRouter(db));
app.use("/rooms", roomsRouter(db));

const server = createServer(app);
new Hub(db, server);

const port = Number(process.env.PORT ?? 4000);
server.listen(port, () => {
  console.log(`[cxes-chat] listening on http://localhost:${port}`);
});
