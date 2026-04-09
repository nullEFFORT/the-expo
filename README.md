# The Expo

**Restaurant gamification platform powered by real POS data.**

Turn your sales floor into a competitive arena. The Expo connects to your Toast POS system and transforms every ticket, every check, every dessert upsell into real-time gameplay on a back-of-house TV. Your staff doesn't play a game — they play *their shift*.

---

## How It Works

```
Toast POS → Webhook → Game Engine → TV + Phones
```

1. **Manager starts a race** from the admin panel
2. **QR code appears on the TV** — unique per race, expires when the race ends
3. **Staff scan the QR** on their phones to register — pick a name, pick a car
4. **Every closed check fires a webhook** — the game engine scores it in real time
5. **Cars move on the TV** — faster when you're selling, slower when you're not
6. **Staff watch each other's cars** — ghost cars appear on your road when competitors are close

## Game Modes

### 🏎️ Shake N Bake
Split-screen 3D racing. Each player gets their own viewport showing their car driving down an endless road. Sales velocity = speed. Score determines position. Power-ups from dessert sales, big checks, and combo orders. Spinouts from voids and comps.

**Race types:**
- **Dollar Dash** — total revenue
- **The Coke 500** — soft drink units
- **Dessert Derby** — most desserts sold
- **Check Race** — most checks closed
- **Item Rush** — total items sold

*More game modes coming — the platform is built to support swappable game skins over the same data engine.*

## Features

### TV Display (Three.js 3D)
- Split-screen viewports — hero layout (P1 big) or auto-grid
- 3D car models (FBX/GLTF) driving on infinite scrolling roads
- Ghost cars show competitors on your road, positioned by score gap
- Road scenery — trees, barriers, light poles scrolling past
- Power-up effects — speed boost, scale pop, particle trails
- Spinout effects — smoke, kart spin animation
- Proximity warnings when someone's about to overtake
- Announcer bar with play-by-play commentary
- QR code overlay for joining mid-race
- Winner podium screen on race end

### Mobile Companion (PWA)
- QR scan to join — no app store needed
- Pick your driver name, car, and color
- Live position, score, and leaderboard during the race
- Trash talk engine — 30+ pre-made messages (Ricky Bobby approved)
- Messages appear on the TV and target player's phone

### Admin Panel (`/hnic`)
- PIN-protected
- Start/stop races with configurable type and lap threshold
- Layout mode selector (hero grid vs auto grid)
- Toast POS configuration (client ID, secret, restaurant GUID)
- Webhook URL display for Toast setup
- Live connection stats (TV screens, phones connected)

### Game Engine
- Processes Toast order webhooks in real time
- Configurable scoring by race type
- Power-up detection: desserts, big checks ($100+), combos (5+ items), wine bottles
- Spinout detection: voids, comps
- Auto-enrolls unregistered servers as placeholder racers
- Position recalculation with announcer text generation
- Race-scoped join tokens — new QR per race, dead when race ends

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express, SQLite (better-sqlite3) |
| Frontend | React 18, Vite |
| 3D Engine | Three.js with FBXLoader |
| Real-time | Server-Sent Events (SSE) |
| Mobile | Progressive Web App (PWA) |
| Deploy | Docker on macvlan (br0) |
| POS | Toast API (OAuth2, webhooks) |

## Project Structure

```
the-expo/
├── server/
│   ├── index.js              # Express entry point
│   ├── db.js                 # SQLite schema + queries
│   ├── sse.js                # SSE client manager
│   ├── game-engine.js        # Scoring, power-ups, announcer
│   ├── toast-auth.js         # Toast OAuth token manager
│   └── routes/
│       ├── webhook.js        # Toast order receiver
│       ├── races.js          # Race CRUD + QR + SSE endpoint
│       ├── players.js        # Registration, profiles
│       ├── trashtalk.js      # Pre-made message system
│       └── admin.js          # Admin API (PIN-protected)
├── client/
│   └── src/
│       ├── tv/TVApp.jsx                     # TV display shell
│       ├── games/shake-n-bake/              # Racing game mode
│       │   ├── SplitScreenGame.jsx          # Three.js renderer
│       │   ├── LayoutManager.js             # Viewport grid calculator
│       │   ├── PlayerHUD.jsx                # Per-player overlay
│       │   └── AnnouncerBar.jsx             # Play-by-play ticker
│       ├── mobile/                          # Phone companion
│       │   ├── Register.jsx                 # QR join + car picker
│       │   ├── Dashboard.jsx                # Live stats
│       │   └── TrashTalk.jsx                # Message sender
│       └── admin/AdminApp.jsx               # Admin panel
├── Dockerfile                # Multi-stage (alpine build + slim runtime)
├── docker-compose.yml        # br0 macvlan deployment
└── CLAUDE.md                 # Dev reference
```

## Quick Start

### Development
```bash
# Server
cd server && npm install && npm run dev

# Client (separate terminal)
cd client && npm install && npm run dev
```
Server: `http://localhost:3005` — Client: `http://localhost:5173` (proxies `/api`)

### Docker
```bash
docker compose build && docker compose up -d
```

### 3D Models
Drop `.fbx` or `.glb` files into `client/public/models/`. The renderer loads them automatically and assigns different cars to each player.

## Toast POS Setup

1. Get API credentials from Toast Web (Standard API access)
2. Enter client ID + secret in admin panel (`/hnic`)
3. Configure Toast to send order webhooks to your `/api/webhook/orders` endpoint
4. Each closed check fires the game engine

## Screenshots

*Coming soon — the game is actively being developed and tested at ForkLift Restaurant in Tupelo, MS.*

## Roadmap

- [ ] BOH partner system — kitchen staff as co-pilots with special abilities
- [ ] Coin economy — earn gold from wins, spend on real prizes
- [ ] Prize shop — gift cards, shift perks, redeemable rewards
- [ ] Character avatars — custom sprites on phone and TV
- [ ] Additional game modes — fighting/RPG, battle royale, boss raids
- [ ] GLTF model support — higher quality 3D assets
- [ ] Sound effects and music
- [ ] Multi-restaurant support

## License

Private. Built for ForkLift Restaurant.

---

*"If you ain't first, you're last." — Ricky Bobby*
