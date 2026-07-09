# CXES Chat

A real-time chat platform built with WebSockets. Accounts, public rooms, private DMs, presence indicators, typing state, and persistent chat history — all in a compact TypeScript monorepo.

> `CXES` — a personal brand for small, sharp, full-stack builds.

## Features

- JWT auth (register / login) with bcrypt-hashed passwords
- Public chat rooms plus 1:1 direct messages
- Real-time delivery over a single WebSocket connection
- **Presence indicators** — see who is online across every room
- **Typing indicators** — see who is typing in the current channel
- **Persistent history** — messages are stored in SQLite and replayed on join
- Reconnect-safe: server rebroadcasts presence on drop; client reconnects with exponential backoff

## Stack

| Layer     | Tech                                                             |
| --------- | ---------------------------------------------------------------- |
| Server    | Node 20 · TypeScript · Express · `ws` · `better-sqlite3` · JWT   |
| Client    | React 18 · Vite · TypeScript · Tailwind                          |
| Tests     | Vitest (server: auth, persistence, hub broadcast)                |

## Architecture

```text
 ┌───────────┐   HTTPS  ┌────────────┐  SQLite  ┌────────────┐
 │  React UI │ ───────► │  Express   │ ───────► │  cxes.db   │
 │  (Vite)   │          │  REST auth │          │  users     │
 └─────┬─────┘          │  + rooms   │          │  rooms     │
       │  WSS           └─────┬──────┘          │  members   │
       ▼                      │                 │  messages  │
 ┌───────────┐  events  ┌─────▼──────┐          └────────────┘
 │  ws hub   │ ◄──────► │  Hub (ws)  │
 │  client   │          │  presence  │
 └───────────┘          │  typing    │
                        │  broadcast │
                        └────────────┘
```

Every client opens exactly one WebSocket. The **hub** authenticates the socket with the JWT, tracks presence per user, fans out messages by room, and persists every message before ack. REST is only used for signup/login and the initial room list — everything else flows over the socket.

## Quick start

```bash
# 1. server
cd server
npm install
npm run dev            # http://localhost:4000

# 2. client (separate terminal)
cd client
npm install
npm run dev            # http://localhost:5173
```

Open two browser windows, register two users, and chat in real time.

## Tests

```bash
cd server && npm test
```

Covers password hashing, JWT round-trip, message persistence + ordering, and hub fan-out (a message sent by one socket lands on the other socket in the same room, and never on a socket in a different room).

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
    tests/
  client/                 React + Vite
    src/
      lib/api.ts          fetch wrapper
      lib/socket.ts       reconnecting WS client
      components/         Login, Sidebar, ChatWindow, Composer, Presence
      App.tsx main.tsx
```

## License

MIT © Nikunj Joshi
