# The Expo

**Restaurant gamification platform powered by real POS data.**

Turn your sales floor into a competitive arena. The Expo connects your Toast POS system to a suite of games played on a back-of-house TV. Your staff doesn't just play a game — they play *their shift*. Earn coins, redeem prizes, compete across the entire restaurant.

---

## Platform Overview

The Expo is a **modular game platform**. The backend — Toast integration, player profiles, coin economy, prize shop — stays the same. The **games are swappable skins** that visualize the same sales data in different ways.

```
Toast POS → Webhook → Game Engine → Active Game → TV + Phones
                            ↓
                      Coin Economy → Prize Shop
```

Every closed check feeds the current game. Every race/match awards coins. Coins persist across shifts. Players redeem coins for real-world prizes — gift cards, premium section picks, day-off priority, whatever the manager stocks the shop with.

## Game Modes

### 🏎️ Shake N Bake (Racing) — **Live**
Split-screen 3D racing in a shared world. Each player gets their own camera viewpoint of the same scene — like Mario Kart multiplayer. Position is rank-based (leader out front, others behind by constant gaps). The road scrolls underneath to create forward motion. Score drives speed. Power-ups from dessert sales, big checks, and combo orders. Spinouts from voids and comps.

**Race types:**
- **Dollar Dash** — total revenue
- **The Coke 500** — soft drink units
- **Dessert Derby** — most desserts sold
- **Check Race** — most checks closed
- **Item Rush** — total items sold

### 🥊 Coming Soon
- **Fighter** — 1v1 bracket tournaments, sales = damage, HP bars
- **RPG Quest** — level up through a shift, unlock abilities, boss fights at milestones
- **Battle Royale** — lowest seller gets eliminated every 30 minutes, last one standing wins
- **Boss Raid** — whole team vs a shared sales goal, each order does damage

More game skins can be added without touching the backend. The game engine is decoupled from the renderer.

---

## Features

### Player Accounts
- **One profile per employee** — tied to their Toast employee GUID
- **Character builder** — dress your avatar from a modular sprite kit (skin tone, hair, shirt, eyes, pants, accessories)
- **Alias** — pick a racing/fighting name that shows up in every game
- **4-digit PIN** — log back in between shifts to check balance and redeem prizes
- **Persistent coins** — earn from every game, spend whenever you want

### Coin Economy
- **Earn coins** from game results and achievements
  - 🥇 1st place: 100 coins
  - 🥈 2nd place: 50 coins
  - 🥉 3rd place: 25 coins
  - Participation: 10 coins
  - Big check ($200+): +10 coins
  - First dessert of the race: +5 coins
- **Spend coins** in the prize shop
- **Admin controls prize inventory** — custom names, costs, quantities

### Prize Shop
- Browse available prizes from your phone
- Redeem with one tap
- Track redemption status (pending / fulfilled)
- Manager fulfills redemptions from the admin panel

### TV Display (Three.js 3D)
- Split-screen viewports — hero layout (P1 big) or auto-grid
- 3D models (FBX/GLTF) — swap in any kart/character pack
- Shared world rendering — what you see is what everyone sees
- Real collision detection between players
- Scrolling scenery — trees, barriers, light poles, buildings
- Power-up effects — boosts, particles, scale pops
- Sale pop animations — big floating "+$X" when a check closes
- Proximity warnings when competitors are close
- Announcer bar with play-by-play
- QR code overlay for mid-game joining
- Winner podium screen on game end

### Mobile Companion (PWA)
- **Onboarding**: Pick your employee → create character → set PIN → done
- **During race**: Clean pit-board view (position, score, leaderboard)
- **Between races**: Shop, history, profile
- **Tab nav**: 🏁 Race | 🛒 Shop
- Scan QR to join an active race
- Trash talk engine (30+ pre-made messages)
- Add-to-homescreen (PWA)

### Admin Panel (`/hnic`)
- PIN-protected
- Start/stop games with configurable type and parameters
- Layout mode selector (hero grid vs auto grid)
- Toast POS configuration (client ID, secret, restaurant GUID)
- Webhook URL display for Toast setup
- **Prize management** — CRUD for gift card inventory
- **Redemption fulfillment** — mark redemptions as delivered
- **Employee sync** — pull roster from Toast API
- Live connection stats (TV screens, phones connected)

### Game Engine
- Processes Toast order webhooks in real time
- Configurable scoring by game type
- Power-up detection: desserts, big checks ($100+), combos (5+ items), wine bottles
- Spinout detection: voids, comps
- Position recalculation with announcer text generation
- Game-scoped join tokens — new QR per game, dead when game ends
- **BOH partner abilities** — pair FOH server with kitchen staff for buffs

### BOH Partner System
FOH server picks a kitchen partner at race start. Each BOH role has a special ability:

| Role | Ability | Mechanic |
|------|---------|----------|
| 🍳 Line Cook | Dessert Dynamo | Dessert boost lasts 2x longer |
| 🥘 Sous Chef | Saucier Special | Wine/cocktail sales give extra boost |
| 🧼 Dishwasher | Clean Machine | Immune to one void spinout per race |
| 🥬 Prep Cook | Appetizer Ace | Appetizer sales give speed boost |
| 📢 Expo | Combo King | Combo bonus at 3 items instead of 5 |

Both FOH and BOH share in the coin winnings — kitchen staff gets rewarded too.

---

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
│       ├── races.js          # Race CRUD + QR + SSE
│       ├── players.js        # Registration, profiles
│       ├── coins.js          # Balance, transactions, redemption
│       ├── trashtalk.js      # Pre-made message system
│       └── admin.js          # Admin API (PIN-protected)
├── client/
│   └── src/
│       ├── tv/TVApp.jsx                     # TV display shell
│       ├── games/
│       │   └── shake-n-bake/                # Racing game mode
│       │       ├── SplitScreenGame.jsx      # Three.js renderer
│       │       ├── LayoutManager.js         # Viewport grid calculator
│       │       ├── PlayerHUD.jsx            # Per-player overlay
│       │       └── AnnouncerBar.jsx         # Play-by-play ticker
│       ├── mobile/                          # Phone companion
│       │   ├── Register.jsx                 # Multi-step onboarding
│       │   ├── Dashboard.jsx                # Race view (simplified)
│       │   ├── CoinShop.jsx                 # Prize shop
│       │   ├── TrashTalk.jsx                # Message sender
│       │   └── MobileApp.jsx                # Tab navigation
│       └── admin/AdminApp.jsx               # Admin panel
├── Dockerfile                # Multi-stage (alpine build + slim runtime)
├── docker-compose.yml        # br0 macvlan deployment
└── CLAUDE.md                 # Dev reference
```

## Quick Start

### Development
```bash
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```
Server: `http://localhost:3005` — Client: `http://localhost:5173`

### Docker
```bash
docker compose build && docker compose up -d
```

### 3D Models
Drop `.fbx` or `.glb` files into `client/public/models/`. The renderer loads them automatically and assigns different models to each player.

### Character Assets
Sprite sheets in `client/public/models/characters/` power the avatar builder. Each sheet should be arranged in rows (skin tones, hair, shirts, etc.) with constant cell dimensions.

## Toast POS Setup

1. Get API credentials from Toast Web (Standard API access)
2. Enter client ID + secret in admin panel (`/hnic`)
3. Sync employee roster from the admin panel
4. Configure Toast to send order webhooks to your `/api/webhook/orders` endpoint
5. Each closed check fires the active game

## Roadmap

**Phase 1: Foundation** ✅
- Toast integration + webhook receiver
- Game engine with power-ups/spinouts
- TV display + mobile companion
- Race-scoped QR code joining

**Phase 2: Shake N Bake Polish** ✅
- Three.js 3D rendering with FBX models
- Split-screen shared world
- BOH partner system
- Coin economy + prize shop
- Admin panel with prize management
- Sale pop animations

**Phase 3: Player Accounts** (next)
- [ ] Persistent player profiles tied to Toast employee GUIDs
- [ ] Manager-triggered employee roster sync
- [ ] First-login onboarding: pick employee → character builder → PIN
- [ ] PIN login for returning players
- [ ] Full modular character builder (every part of the sprite kit)
- [ ] Race registration skips character creation for returning players

**Phase 4: More Games**
- [ ] Fighter (1v1 tournament bracket)
- [ ] RPG Quest (level up through the shift)
- [ ] Battle Royale (elimination mode)
- [ ] Boss Raid (team vs sales goal)

**Phase 5: Multi-Restaurant**
- [ ] Multiple Toast restaurants per install
- [ ] Cross-location tournaments
- [ ] Franchise leaderboards

## License

Private. Built for ForkLift Restaurant (Tupelo, MS).

---

*"If you ain't first, you're last." — Ricky Bobby*
