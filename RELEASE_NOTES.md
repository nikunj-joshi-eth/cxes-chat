# Release v1.0.0 — CXES Chat

**Tag:** `v1.0.0`
**Title:** CXES Chat v1.0.0 — Initial Stable Release

## Description

First stable release of **CXES Chat** — a compact, real-time chat platform
built on a single WebSocket connection with JWT auth, presence, typing
indicators, and SQLite-backed history. Server and client live in one
TypeScript monorepo and boot with two `npm run dev` commands.

## Features Added

- JWT auth (`/auth/register`, `/auth/login`) with bcrypt password hashing
- Public rooms REST API (`/rooms`) with slug validation and auth guard
- WebSocket hub: `hello` → `join` → `message` / `typing` / `leave`
- Presence broadcast across every connected client on join / drop
- Per-room typing indicators with automatic clear on disconnect
- SQLite persistence via `better-sqlite3` (WAL mode, FK constraints)
- History replay: last N messages sent on room join
- React + Vite + Tailwind client with sidebar, room list, and login flow
- Exponential-backoff reconnect on the client socket
- Vitest suite: auth flow, hub broadcast, persistence roundtrip
- GitHub Actions CI running the server test suite on push / PR

## Known Limitations

- Single-node only — the hub keeps presence in memory (no Redis fan-out)
- No message editing, deletion, or reactions in this release
- DM tables exist in schema but no DM UI yet (rooms-only in `1.0`)
- No file / image uploads
- SQLite file is local; no managed Postgres option

## Upgrade Path

Initial release — nothing to upgrade from. The `1.x` line will preserve:

- REST shape of `/auth/*` and `/rooms`
- WebSocket wire protocol in `server/src/types.ts` (`ClientMsg` / `ServerMsg`)
- SQLite schema in `server/src/db.ts` (additive migrations only)

## Install

```bash
git clone https://github.com/nikunj-joshi-eth/cxes-chat.git
cd cxes-chat

# server
cd server && npm install && npm run dev

# client (new terminal)
cd ../client && npm install && npm run dev
```

Server: http://localhost:4000 · Client: http://localhost:5173