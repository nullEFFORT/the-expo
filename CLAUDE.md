# The Expo

Restaurant gamification platform for ForkLift Restaurant (Tupelo, MS).
Toast POS data drives competitive games on a back-of-house TV.

## Game Modes

- **Shake N Bake** — Racing game. Sales velocity = speed. Split-screen 3D viewports per player.

## Quick Start (Dev)

```bash
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```

Server runs on :3005, client on :5173 (proxies /api to server).

## Architecture

- **Backend**: Express.js + SQLite (better-sqlite3) + SSE
- **Frontend**: React 18 + Vite + Three.js (3D renderer)
- **Real-time**: Server-Sent Events (NOT WebSockets)
- **Deploy**: Docker on br0 at 192.168.1.40:3005

## Key Files

| File | Purpose |
|------|---------|
| `server/db.js` | SQLite schema + all queries |
| `server/sse.js` | SSE client manager (TV + mobile) |
| `server/game-engine.js` | Scoring, power-ups, announcer |
| `server/routes/webhook.js` | Toast order webhook receiver |
| `server/routes/admin.js` | Admin API (PIN-protected) |
| `client/src/tv/SplitScreenGame.jsx` | Three.js split-screen renderer |
| `client/src/tv/LayoutManager.js` | Viewport grid calculator |
| `client/src/tv/PlayerHUD.jsx` | Per-player overlay (progress, stats) |
| `client/src/mobile/Dashboard.jsx` | Phone companion |
| `client/src/admin/AdminApp.jsx` | Admin panel (/hnic) |

## Routes

- `/tv` — TV display (Three.js split-screen game)
- `/hnic` — Admin panel (start/stop races, config)
- `/join/:token` — Player registration via QR
- `/` — Mobile companion (stats, trash talk)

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
