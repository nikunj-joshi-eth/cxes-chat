# CXES Chat

[![ci](https://github.com/nikunj-joshi-eth/cxes-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/nikunj-joshi-eth/cxes-chat/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/nikunj-joshi-eth/cxes-chat?color=blue)](https://github.com/nikunj-joshi-eth/cxes-chat/releases)
[![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)
[![typescript](https://img.shields.io/badge/typescript-5.6-3178c6)](https://www.typescriptlang.org)

A compact, real-time chat platform built on a **single WebSocket connection** with JWT auth, presence, typing indicators, and SQLite-backed history. Server and client live in one TypeScript monorepo and boot with two `npm run dev` commands.

> `CXES` — a personal brand for small, sharp, full-stack builds.

## Highlights

- **JWT auth** — `/auth/register` and `/auth/login` with bcrypt-hashed passwords (cost 12) and constant-time-ish lookup for missing users
- **Public rooms** — REST-created rooms with slug validation, seeded with `general` and `random` on first boot
- **Single WebSocket** — every non-auth operation (`join`, `message`, `typing`, `leave`) flows over one connection at `/ws`
- **Presence** — the hub rebroadcasts the online-user list on every connect and disconnect
- **Typing indicators** — per-room, scoped to the sender's current room, cleared automatically on disconnect
- **Persistent history** — `better-sqlite3` (WAL mode, foreign keys on) stores every message and replays the last 50 on room join
- **Reconnect-safe client** — exponential backoff (500 ms → 8 s cap) with token replay on every reconnect
- **Type-safe wire protocol** — `ClientMsg` / `ServerMsg` discriminated unions shared between server and client
- **CI on every push** — GitHub Actions runs the server build + Vitest suite and the client build

## Stack

| Layer  | Tech                                                             |
| ------ | ---------------------------------------------------------------- |
| Server | Node 20 · TypeScript · Express 4 · `ws` · `better-sqlite3` · JWT |
| Client | React 18 · Vite 5 · TypeScript · Tailwind 3                      |
| Tests  | Vitest — auth flow, hub broadcast, persistence roundtrip         |
| CI     | GitHub Actions (`.github/workflows/ci.yml`)                      |

## Architecture

```text
 ┌───────────┐   HTTP   ┌────────────┐  SQLite  ┌────────────┐
 │  React UI │ ───────► │  Express   │ ───────► │  cxes.db   │
 │  (Vite)   │          │  /auth     │          │  users     │
 └─────┬─────┘          │  /rooms    │          │  rooms     │
       │  WS /ws        └─────┬──────┘          │  members   │
       ▼                      │                 │  messages  │
 ┌───────────┐  events  ┌─────▼──────┐          └────────────┘
 │ ws client │ ◄──────► │  Hub (ws)  │
 │           │          │  presence  │
 └───────────┘          │  typing    │
                        │  broadcast │
                        └────────────┘
```

Every client opens exactly one WebSocket. The **hub** authenticates the socket with the JWT, tracks presence per user, fans out messages by room, and persists every message before broadcast. REST is used only for signup/login and the room list — everything else flows over the socket.

## Quick start

**Prereqs:** Node 20+, npm 10+.

```bash
git clone https://github.com/nikunj-joshi-eth/cxes-chat.git
cd cxes-chat

# 1. server
cd server
export JWT_SECRET=$(node -p "require('node:crypto').randomBytes(32).toString('hex')")
npm ci
npm run dev                   # http://localhost:4000

# 2. client (new terminal from the repository root)
cd client
npm ci
npm run dev                   # http://localhost:5173
```

In PowerShell, replace the export line with `$env:JWT_SECRET = node -p "require('node:crypto').randomBytes(32).toString('hex')"`. The server reads process variables and does not automatically load .env. Use a stable secret from your deployment environment outside local development.

Open two browser windows, register two users, and watch messages, presence, and typing indicators sync live in `general`.

## Configuration

Server env vars (see `server/.env.example`):

| Var             | Default                | Purpose                                     |
| --------------- | ---------------------- | ------------------------------------------- |
| `PORT`          | `4000`                 | HTTP + WebSocket port                       |
| `JWT_SECRET`    | `dev-secret-change-me` | HMAC secret for JWTs — **override in prod** |
| `DATABASE_FILE` | `cxes.db`              | SQLite file path (WAL mode)                 |
| `CLIENT_ORIGIN` | `*` (dev)              | CORS allow-list for the REST endpoints      |

## HTTP API

| Method | Path             | Auth   | Body / Notes                                            |
| ------ | ---------------- | ------ | ------------------------------------------------------- |
| GET    | `/health`        | none   | `{ ok: true, service: "cxes-chat" }`                    |
| POST   | `/auth/register` | none   | `{ username, password }` → `{ token, user }`            |
| POST   | `/auth/login`    | none   | `{ username, password }` → `{ token, user }`            |
| GET    | `/rooms`         | Bearer | `{ rooms: [{ id, name }] }`                             |
| POST   | `/rooms`         | Bearer | `{ name }` (lowercase, digits, dashes) → `{ id, name }` |

## WebSocket protocol

Connect to `ws://<host>/ws`. Send `hello` first, then `join` a room before sending `message` or `typing`.

**Client → Server** (`ClientMsg`):

```ts
{ type: "hello",   token: string }
{ type: "join",    roomId: string }
{ type: "leave",   roomId: string }
{ type: "message", roomId: string, body: string }   // trimmed, max 4000 chars
{ type: "typing",  roomId: string, on: boolean }
```

**Server → Client** (`ServerMsg`):

```ts
{ type: "ready",    userId, username }
{ type: "error",    error }
{ type: "history",  roomId, messages: WireMessage[] }   // last 50, chronological
{ type: "message",  message: WireMessage }
{ type: "presence", online: string[] }                  // userIds of connected users
{ type: "typing",   roomId, username, on }
```

Full types live in [`server/src/types.ts`](./server/src/types.ts) and are the source of truth for both sides.

## Tests

```bash
cd server && npm test
```

Vitest covers:

- **Auth** — bcrypt hashing, JWT signing, register/login roundtrip, wrong-password rejection
- **Persistence** — message insert order, per-room history filtering
- **Hub broadcast** — a `message` sent by socket A in room `X` lands on socket B in room `X`, and never on socket C in room `Y`

CI runs the same suite plus both `npm run build` targets on every push and pull request.

## Project layout

```text
cxes-chat/
  server/                 Node + Express + ws
    src/
      index.ts            HTTP + WS bootstrap
      db.ts               SQLite schema + prepared queries
      auth.ts             /register /login, bcrypt, JWT
      rooms.ts            /rooms REST endpoints
      hub.ts              WebSocket hub (presence, typing, broadcast)
      types.ts            Shared wire types
    tests/                Vitest suite
  client/                 React + Vite
    src/
      lib/api.ts          fetch wrapper with bearer token
      lib/socket.ts       reconnecting WS client
      components/         Login, Sidebar, Chat
      App.tsx main.tsx
  .github/workflows/      CI pipeline
  scripts/                release automation
  RELEASE_NOTES.md
```

## Roadmap

`1.0` is intentionally small. Planned for the `1.x` line (schema and wire protocol will stay backwards-compatible):

- 1:1 direct-message UI (DM tables already exist in `server/src/db.ts`)
- Message editing, deletion, and emoji reactions
- File / image uploads with signed URLs
- Redis fan-out for multi-node deployment
- Optional Postgres backend

## Contributing

PRs welcome — please keep changes small and add or update a Vitest case for anything that touches `server/src/hub.ts`, `auth.ts`, or `db.ts`. Run `npm run build && npm test` in `server/` and `npm run build` in `client/` before opening the PR.

## License

MIT © [Nikunj Joshi](https://github.com/nikunj-joshi-eth) — see [LICENSE](./LICENSE).
