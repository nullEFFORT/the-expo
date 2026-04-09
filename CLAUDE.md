# Shake N Bake

Real-time retro racing game dashboard for ForkLift Restaurant (Tupelo, MS).
Toast POS webhooks feed order data into a game engine that moves pixel-art cars on a TV.

## Quick Start (Dev)

```bash
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```

Server runs on :3001, client on :5173 (proxies /api to server).

## Architecture

- **Backend**: Express.js + SQLite (better-sqlite3) + SSE
- **Frontend**: React 18 + Vite + HTML5 Canvas
- **Real-time**: Server-Sent Events (NOT WebSockets)
- **Deploy**: Docker on proxynet → SWAG → shakenbake.0effort.io

## Key Files

| File | Purpose |
|------|---------|
| `server/db.js` | SQLite schema + all queries |
| `server/sse.js` | SSE client manager (TV + mobile) |
| `server/game-engine.js` | Scoring, power-ups, announcer |
| `server/routes/webhook.js` | Toast order webhook receiver |
| `client/src/tv/RaceCanvas.jsx` | Canvas race renderer |
| `client/src/mobile/Dashboard.jsx` | Phone companion |

## Toast API

- Restaurant GUID: `d71a5a30-bec9-4152-ace3-394cbb79a227`
- Auth: OAuth2 client credentials → Bearer JWT (24hr)
- Webhook sends full order payload per closed check
- Secrets: `/secrets/toast_client_id`, `/secrets/toast_client_secret`

## Race-Scoped QR

Each race gets a unique `join_token`. QR encodes `/join/{token}`.
Token dies when race ends → only on-shift staff can play.

## SSE Event Flow

```
Toast Webhook → game-engine.processOrder() → SSE broadcast
  → TV: race_update, power_up, spinout, announcer
  → Mobile: race_update, power_up, trash_talk, personal stats
```
