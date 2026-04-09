import { useState, useEffect } from 'react';

// ── Tile base path ─────────────────────────────────────────────────────────────
const T = '/models/tilesets/infernus/Infernus_Tiles/';

// ── AnimatedTile: cycles through Anim_Infernus_Lightsources_1..N at ~5fps ─────
function AnimatedTile({ frameCount = 9, frameDuration = 200, x, y, scale = 1 }) {
  const [frame, setFrame] = useState(1);

  useEffect(() => {
    const id = setInterval(() => setFrame(f => (f % frameCount) + 1), frameDuration);
    return () => clearInterval(id);
  }, [frameCount, frameDuration]);

  return (
    <img
      src={`${T}Anim_Infernus_Lightsources_${frame}.png`}
      alt=""
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        imageRendering: 'pixelated',
        pointerEvents: 'none',
      }}
    />
  );
}

// ── Static decor sprite ────────────────────────────────────────────────────────
function Decor({ src, x, y, scale = 1, flipX = false }) {
  return (
    <img
      src={`${T}${src}`}
      alt=""
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        transform: `scale(${scale})${flipX ? ' scaleX(-1)' : ''}`,
        transformOrigin: 'top left',
        imageRendering: 'pixelated',
        pointerEvents: 'none',
      }}
    />
  );
}

// ── Area configs ───────────────────────────────────────────────────────────────
// All decor y-values ≤ 55% (top 60%) — bottom 40% reserved for characters.
// Characters stand at bottom: calc(8% + dy) ≈ top 75-92%.
//
// walkableZone: { xMin, xMax } — hero x% is clamped to this range so heroes
// never clip into side decorations. yMin/yMax are implicit (bottom 8-22%).

const BG_CONFIG = {
  // Warm hellish tavern — shelves, cabinets, lectern, candelabras
  TAVERN: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(60, 10, 0, 0.35)',
    walkableZone: { xMin: 12, xMax: 42 },  // cabinets at 4% and 74%; avoid them
    decor: [
      { src: 'Infernus_Cabinet1_1.png',   x: 4,  y: 8,  scale: 1.1 },
      { src: 'Infernus_Cabinet2_1.png',   x: 74, y: 8,  scale: 1.1 },
      { src: 'Infernus_Shelf_1.png',      x: 30, y: 10, scale: 1.0 },
      { src: 'Infernus_Shelf_2.png',      x: 55, y: 10, scale: 1.0 },
      { src: 'Infernus_Lectern1_1.png',   x: 44, y: 18, scale: 1.0 },
      { src: 'Infernus_Book1_1.png',      x: 22, y: 42, scale: 0.9 },
      { src: 'Infernus_Book2_1.png',      x: 64, y: 44, scale: 0.9 },
      { src: 'Infernus_Skull1_1.png',     x: 38, y: 50, scale: 0.8 },
      { src: 'Infernus_Candelabra_1.png', x: 14, y: 25, scale: 1.0 },
      { src: 'Infernus_Candelabra_2.png', x: 78, y: 25, scale: 1.0 },
    ],
    animated: [
      { x: 6,  y: 5,  scale: 0.55 },
      { x: 82, y: 5,  scale: 0.55 },
    ],
  },

  // Exterior hellscape — spires, broken giants, craggy rocks
  OVERLAND: {
    ground: `${T}Infernus_Hellscape_Ground_1.png`,
    groundSize: '512px 512px',
    tint: 'rgba(20, 5, 0, 0.4)',
    walkableZone: { xMin: 4, xMax: 46 },  // open ground; spires at edges
    decor: [
      { src: 'Infernus_Hellscape_StoneSpire_1.png',   x: 2,  y: 3,  scale: 1.2 },
      { src: 'Infernus_Hellscape_StoneSpire_3.png',   x: 72, y: 5,  scale: 1.0 },
      { src: 'Infernus_Hellscape_BrokenGiant_1.png',  x: 35, y: 3,  scale: 1.3 },
      { src: 'Infernus_Hellscape_Columns_1.png',      x: 18, y: 28, scale: 1.0 },
      { src: 'Infernus_Hellscape_Columns_3.png',      x: 60, y: 30, scale: 1.0 },
      { src: 'Infernus_Hellscape_Rubble1_1.png',      x: 8,  y: 48, scale: 0.9 },
      { src: 'Infernus_Hellscape_Rubble2_1.png',      x: 70, y: 50, scale: 0.9 },
    ],
    animated: [],
  },

  // Dungeon entry — pillars, bones, gore, skulls
  DUNGEON_ENTRY: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(10, 0, 0, 0.45)',
    walkableZone: { xMin: 14, xMax: 44 },  // pillars at 4% and 76%
    decor: [
      { src: 'Infernus_Pillar_1.png',     x: 4,  y: 5,  scale: 1.3 },
      { src: 'Infernus_Pillar_1.png',     x: 76, y: 5,  scale: 1.3, flipX: true },
      { src: 'Infernus_Column.png',       x: 22, y: 12, scale: 1.0 },
      { src: 'Infernus_Column.png',       x: 60, y: 12, scale: 1.0 },
      { src: 'Infernus_GorePile_1.png',   x: 14, y: 48, scale: 0.8 },
      { src: 'Infernus_Bones1_2.png',     x: 42, y: 50, scale: 0.85 },
      { src: 'Infernus_Skull2_1.png',     x: 68, y: 50, scale: 0.75 },
    ],
    animated: [
      { x: 10, y: 6,  scale: 0.5 },
      { x: 78, y: 6,  scale: 0.5 },
    ],
  },

  // Room 1 — altars, pentagrams, candelabras
  ROOM_1: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(40, 0, 10, 0.4)',
    walkableZone: { xMin: 10, xMax: 44 },  // candelabras at 8% and 78%
    decor: [
      { src: 'Infernus_Altar_1.png',        x: 16, y: 8,  scale: 1.2 },
      { src: 'Infernus_Altar_3.png',        x: 62, y: 10, scale: 1.2 },
      { src: 'Infernus_PentagramWall_1.png',x: 38, y: 5,  scale: 1.0 },
      { src: 'Infernus_Candelabra_1.png',   x: 8,  y: 28, scale: 1.0 },
      { src: 'Infernus_Candelabra_3.png',   x: 78, y: 28, scale: 1.0 },
      { src: 'Infernus_Skull3_1.png',       x: 32, y: 48, scale: 0.8 },
      { src: 'Infernus_Skull1_1.png',       x: 58, y: 50, scale: 0.75 },
      { src: 'Infernus_Bones1_4.png',       x: 46, y: 52, scale: 0.85 },
    ],
    animated: [
      { x: 3,  y: 8,  scale: 0.5 },
      { x: 84, y: 8,  scale: 0.5 },
    ],
  },

  // Room 2 — bones, corpses, hanging corpses, cages
  ROOM_2: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(0, 0, 10, 0.5)',
    walkableZone: { xMin: 12, xMax: 44 },  // cage at 4%, cage cart at 74%
    decor: [
      { src: 'Infernus_HangingCorpse1_1.png', x: 12, y: 3,  scale: 1.1 },
      { src: 'Infernus_HangingCorpse2_1.png', x: 70, y: 3,  scale: 1.1 },
      { src: 'Infernus_Cage_1.png',           x: 4,  y: 18, scale: 1.0 },
      { src: 'Infernus_CageCart_1.png',       x: 74, y: 18, scale: 1.0 },
      { src: 'Infernus_Corpse1_1.png',        x: 32, y: 42, scale: 0.9 },
      { src: 'Infernus_GorePile_3.png',       x: 56, y: 48, scale: 0.85 },
      { src: 'Infernus_Bones1_6.png',         x: 44, y: 52, scale: 0.9 },
      { src: 'Infernus_Skull4_1.png',         x: 20, y: 50, scale: 0.7 },
    ],
    animated: [],
  },

  // Miniboss 1 — rubble, broken giant, skulls
  MINIBOSS_1: {
    ground: `${T}Infernus_Hellscape_Ground_2.png`,
    groundSize: '512px 512px',
    tint: 'rgba(30, 5, 0, 0.45)',
    walkableZone: { xMin: 8, xMax: 46 },  // rubble at edges
    decor: [
      { src: 'Infernus_Hellscape_BrokenGiant_3.png', x: 38, y: 3,  scale: 1.2 },
      { src: 'Infernus_Hellscape_Rubble1_1.png',     x: 4,  y: 30, scale: 1.0 },
      { src: 'Infernus_Hellscape_Rubble3_1.png',     x: 68, y: 28, scale: 1.0 },
      { src: 'Infernus_Skull5_1.png',                x: 22, y: 48, scale: 0.8 },
      { src: 'Infernus_GorePile_5.png',              x: 58, y: 50, scale: 0.85 },
      { src: 'Infernus_Bones1_7.png',                x: 44, y: 52, scale: 0.9 },
    ],
    animated: [],
  },

  // Miniboss 2 — hellscape cliffs, spires, columns
  MINIBOSS_2: {
    ground: `${T}Infernus_Hellscape_Ground_3.png`,
    groundSize: '512px 512px',
    tint: 'rgba(20, 0, 5, 0.45)',
    walkableZone: { xMin: 14, xMax: 46 },  // cliffs at 2% and 68%
    decor: [
      { src: 'Infernus_Hellscape_Cliff1_1.png',    x: 2,  y: 5,  scale: 1.1 },
      { src: 'Infernus_Hellscape_Cliff1_3.png',    x: 68, y: 5,  scale: 1.1 },
      { src: 'Infernus_Hellscape_StoneSpire_2.png',x: 32, y: 8,  scale: 1.2 },
      { src: 'Infernus_Hellscape_BrokenGiant_5.png',x: 16, y: 18, scale: 1.0 },
      { src: 'Infernus_Hellscape_Columns_2.png',   x: 58, y: 22, scale: 1.0 },
      { src: 'Infernus_Hellscape_Rubble4_1.png',   x: 40, y: 48, scale: 0.9 },
    ],
    animated: [],
  },

  // Boss fight — throne, dual altars, pentagram, pillars
  BOSS_FIGHT: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(60, 0, 0, 0.5)',
    walkableZone: { xMin: 12, xMax: 38 },  // pillars at 4% and 80%; tighter zone
    decor: [
      { src: 'Infernus_Throne_5.png',       x: 40, y: 3,  scale: 1.5 },
      { src: 'Infernus_Altar1_1.png',       x: 16, y: 14, scale: 1.2 },
      { src: 'Infernus_Altar3_1.png',       x: 66, y: 14, scale: 1.2 },
      { src: 'Infernus_Pillar_1.png',       x: 4,  y: 5,  scale: 1.4 },
      { src: 'Infernus_Pillar_1.png',       x: 80, y: 5,  scale: 1.4, flipX: true },
      { src: 'Infernus_PentagramWall_2.png',x: 36, y: 28, scale: 1.1 },
      { src: 'Infernus_Skull5_1.png',       x: 24, y: 50, scale: 0.8 },
      { src: 'Infernus_Skull5_2.png',       x: 64, y: 50, scale: 0.8 },
    ],
    animated: [
      { x: 8,  y: 5,  scale: 0.6 },
      { x: 82, y: 5,  scale: 0.6 },
    ],
  },

  // Approach — epic hellscape, broken hand, broken head, spire
  APPROACH: {
    ground: `${T}Infernus_Hellscape_Ground_4.png`,
    groundSize: '512px 512px',
    tint: 'rgba(20, 0, 0, 0.5)',
    walkableZone: { xMin: 18, xMax: 46 },  // broken hand at 5%, spire at 74%
    decor: [
      { src: 'Infernus_Hellscape_BrokenHand1_1.png', x: 5,  y: 5,  scale: 1.3 },
      { src: 'Infernus_Hellscape_BrokenHead_1.png',  x: 52, y: 8,  scale: 1.2 },
      { src: 'Infernus_Hellscape_StoneSpire_4.png',  x: 74, y: 4,  scale: 1.1 },
      { src: 'Infernus_Hellscape_BrokenGiant_7.png', x: 28, y: 10, scale: 1.1 },
      { src: 'Infernus_Hellscape_Rubble5_1.png',     x: 14, y: 46, scale: 0.9 },
      { src: 'Infernus_GorePile_7.png',              x: 62, y: 48, scale: 0.85 },
    ],
    animated: [],
  },

  // Boss door — massive throne, altar, pillars, pentagram
  BOSS_DOOR: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(50, 0, 0, 0.55)',
    walkableZone: { xMin: 14, xMax: 38 },  // pillars at 3% and 82%; very tight
    decor: [
      { src: 'Infernus_Throne_8.png',       x: 38, y: 3,  scale: 1.6 },
      { src: 'Infernus_Altar_8.png',        x: 14, y: 16, scale: 1.3 },
      { src: 'Infernus_Altar_5.png',        x: 66, y: 16, scale: 1.3 },
      { src: 'Infernus_Pillar_1.png',       x: 3,  y: 4,  scale: 1.5 },
      { src: 'Infernus_Pillar_1.png',       x: 82, y: 4,  scale: 1.5, flipX: true },
      { src: 'Infernus_PentagramWall_3.png',x: 34, y: 26, scale: 1.2 },
      { src: 'Infernus_Skull3_1.png',       x: 18, y: 50, scale: 0.85 },
      { src: 'Infernus_DragonBones1_1.png', x: 52, y: 48, scale: 0.9 },
    ],
    animated: [
      { x: 6,  y: 4,  scale: 0.6 },
      { x: 84, y: 4,  scale: 0.6 },
    ],
  },

  // Treasure room — thrones, shelves, chalice, candelabras
  TREASURE: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(40, 20, 0, 0.35)',
    walkableZone: { xMin: 12, xMax: 44 },  // thrones at 10% and 72%
    decor: [
      { src: 'Infernus_Throne_3.png',     x: 10, y: 8,  scale: 1.1 },
      { src: 'Infernus_Throne_6.png',     x: 72, y: 8,  scale: 1.1 },
      { src: 'Infernus_Shelf_1.png',      x: 34, y: 8,  scale: 1.0 },
      { src: 'Infernus_Shelf_2.png',      x: 52, y: 8,  scale: 1.0 },
      { src: 'Infernus_Cabinet3_1.png',   x: 24, y: 20, scale: 1.0 },
      { src: 'Infernus_Chalice.png',      x: 46, y: 44, scale: 0.9 },
      { src: 'Infernus_Bottle_1.png',     x: 60, y: 46, scale: 0.85 },
      { src: 'Infernus_Candelabra_4.png', x: 18, y: 35, scale: 1.0 },
      { src: 'Infernus_Candelabra_2.png', x: 78, y: 35, scale: 1.0 },
    ],
    animated: [
      { x: 4,  y: 8,  scale: 0.5 },
      { x: 86, y: 8,  scale: 0.5 },
    ],
  },

  // Victory — treasure + extra candles + thrones
  VICTORY: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(50, 25, 0, 0.3)',
    walkableZone: { xMin: 12, xMax: 44 },
    decor: [
      { src: 'Infernus_Throne_2.png',     x: 8,  y: 6,  scale: 1.2 },
      { src: 'Infernus_Throne_7.png',     x: 74, y: 6,  scale: 1.2 },
      { src: 'Infernus_Altar_2.png',      x: 38, y: 8,  scale: 1.0 },
      { src: 'Infernus_Shelf_1.png',      x: 28, y: 18, scale: 1.0 },
      { src: 'Infernus_Chalice.png',      x: 50, y: 42, scale: 1.0 },
      { src: 'Infernus_Candelabra_1.png', x: 20, y: 30, scale: 1.0 },
      { src: 'Infernus_Candelabra_3.png', x: 76, y: 30, scale: 1.0 },
    ],
    animated: [
      { x: 4,  y: 5,  scale: 0.55 },
      { x: 88, y: 5,  scale: 0.55 },
      { x: 46, y: 3,  scale: 0.5  },
    ],
  },

  // Defeat — corpses, gore, hanging corpses, darkness
  DEFEAT: {
    ground: `${T}Infernus_Ground.png`,
    groundSize: '256px 256px',
    tint: 'rgba(0, 0, 0, 0.6)',
    walkableZone: { xMin: 10, xMax: 44 },
    decor: [
      { src: 'Infernus_HangingCorpse1_2.png', x: 8,  y: 3,  scale: 1.1 },
      { src: 'Infernus_HangingCorpse2_2.png', x: 66, y: 3,  scale: 1.1 },
      { src: 'Infernus_Corpse1_3.png',        x: 30, y: 42, scale: 1.0 },
      { src: 'Infernus_GorePile_8.png',       x: 54, y: 48, scale: 0.9 },
      { src: 'Infernus_Cage_3.png',           x: 4,  y: 20, scale: 1.0 },
      { src: 'Infernus_Skull2_1.png',         x: 46, y: 50, scale: 0.8 },
      { src: 'Infernus_DragonBones2_1.png',   x: 72, y: 20, scale: 0.9 },
    ],
    animated: [],
  },
};

// ── Area key normalizer ────────────────────────────────────────────────────────
// The engine sends lowercase area ids like 'tavern', 'room_1'. BG_CONFIG uses
// UPPERCASE keys, so normalize before lookup. Treat the raw id as case-insensitive.
function normKey(area) {
  return (area || 'TAVERN').toString().toUpperCase();
}

// ── Walkable zone accessor ─────────────────────────────────────────────────────
// Returns { xMin, xMax } for the given area (hero x% is clamped to this range).
const DEFAULT_ZONE = { xMin: 5, xMax: 45 };
export function getWalkableZone(area) {
  return BG_CONFIG[normKey(area)]?.walkableZone || DEFAULT_ZONE;
}

// ── BossRaidBackground ─────────────────────────────────────────────────────────
export default function BossRaidBackground({ area }) {
  const cfg = BG_CONFIG[normKey(area)] || BG_CONFIG.TAVERN;

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', zIndex: 0 }}>
      {/* Tiled ground layer */}
      <div style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `url(${cfg.ground})`,
        backgroundRepeat: 'repeat',
        backgroundSize: cfg.groundSize || '256px 256px',
        imageRendering: 'pixelated',
      }} />

      {/* Atmosphere tint overlay */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: cfg.tint || 'rgba(0,0,0,0.3)',
        pointerEvents: 'none',
      }} />

      {/* Static decor sprites — all in top 60% */}
      {cfg.decor.map((d, i) => (
        <Decor
          key={i}
          src={d.src}
          x={d.x}
          y={d.y}
          scale={d.scale}
          flipX={d.flipX}
        />
      ))}

      {/* Animated light sources */}
      {cfg.animated.map((a, i) => (
        <AnimatedTile
          key={i}
          x={a.x}
          y={a.y}
          scale={a.scale}
          frameDuration={200}
        />
      ))}
    </div>
  );
}
