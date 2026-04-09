import { useState, useEffect, useRef } from 'react';
import { DamagePopup, ParticleBurst, AmbientParticles, SpeechBubble } from './BossRaidEffects.jsx';
import BossRaidBackground, { getWalkableZone } from './BossRaidBackground.jsx';

// ── Sprite definitions ────────────────────────────────────────────────────────

const SPRITE_FRAMES = {
  soldier: { idle: 6, walk: 8, attack01: 6, attack02: 6, attack03: 9, hurt: 4, death: 4 },
  orc:     { idle: 6, walk: 8, attack01: 6, attack02: 6,               hurt: 4, death: 4 },
};

const MOB_EMOJI = {
  boss:      '🐲',
  miniboss:  '👹',
  goblin:    '👺',
  mimic:     '📦',
  wraith:    '👻',
  demon:     '😈',
  lich:      '💀',
  beholder:  '👁️',
  rat:       '🐀',
  bat:       '🦇',
  vampire:   '🧛',
  zombie:    '🧟',
  skeleton:  '💀',
  critic:    '📝',
  inspector: '📋',
  npc:       '🧑',
};

// ── AnimatedSprite ────────────────────────────────────────────────────────────

// Track which sprite URLs have 404'd so we fall back cleanly without remounting.
const FAILED_SPRITES = new Set();

function AnimatedSprite({ character = 'soldier', state = 'idle', scale = 2, facing = 'right', fallback = '⚔️' }) {
  // Fall back to 'idle' if the requested state isn't defined for this character
  // (e.g. orc has no attack03). This prevents a 404 cascade.
  const availableStates = SPRITE_FRAMES[character] || {};
  const effectiveState = availableStates[state] != null ? state : 'idle';
  const frames = availableStates[effectiveState] ?? 4;

  const url = `/models/characters/tiny_rpg_clean/${character}/${effectiveState}.png`;
  const [frame, setFrame] = useState(0);
  const [isFailed, setIsFailed] = useState(() => FAILED_SPRITES.has(url));

  // Reset to frame 0 whenever we switch sheets
  useEffect(() => {
    setFrame(0);
    setIsFailed(FAILED_SPRITES.has(url));
  }, [url]);

  // Frame ticker — animation speed depends on state
  useEffect(() => {
    if (isFailed) return;
    // Faster ticks for combat actions, slower for idle/walk
    const speed =
      effectiveState.startsWith('attack') ? 70 :
      effectiveState === 'hurt'           ? 80 :
      effectiveState === 'death'          ? 110 :
      effectiveState === 'walk'           ? 100 :
                                            130;  // idle
    const id = setInterval(() => {
      setFrame(f => {
        if (effectiveState === 'death') return Math.min(f + 1, frames - 1);
        return (f + 1) % frames;
      });
    }, speed);
    return () => clearInterval(id);
  }, [frames, effectiveState, isFailed]);

  const w = 100 * scale;
  const h = 100 * scale;

  if (isFailed) {
    return (
      <div style={{
        width: w,
        height: h,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: `${60 * scale}px`,
        lineHeight: 1,
      }}>{fallback}</div>
    );
  }

  return (
    <>
      {/* Hidden sentinel — if the sheet 404s, flag THIS url only */}
      <img
        src={url}
        onError={() => {
          FAILED_SPRITES.add(url);
          setIsFailed(true);
        }}
        style={{ display: 'none' }}
        alt=""
      />
      <div style={{
        width: w,
        height: h,
        backgroundImage: `url(${url})`,
        backgroundSize: `${frames * w}px ${h}px`,
        backgroundPosition: `-${frame * w}px 0`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
        transform: facing === 'left' ? 'scaleX(-1)' : 'none',
        flexShrink: 0,
      }} />
    </>
  );
}

// ── Hero position system ──────────────────────────────────────────────────────
// x = left%, dy = vertical pixel offset from ground (positive = higher up)

// Heroes are drawn absolute-positioned with their CENTER at left=x% (via the
// translateX(-50%) wrapper below). Bases are spread so 6 heroes don't stack.
const TRAVEL_BASES = [
  { x: 12, dy: 0   },
  { x: 22, dy: 8   },
  { x: 32, dy: -5  },
  { x: 42, dy: 4   },
  { x: 17, dy: -10 },
  { x: 27, dy: 12  },
];

const COMBAT_BASES = [
  { x: 14, dy: -10 },
  { x: 24, dy: 8   },
  { x: 18, dy: 18  },
  { x: 34, dy: -6  },
  { x: 42, dy: 4   },
  { x: 28, dy: -2  },
];

function useHeroPositions(heroIds, isCombat, zone) {
  const [positions, setPositions] = useState({});
  const timerRef = useRef(null);
  const heroIdsRef = useRef(heroIds);
  const zoneRef = useRef(zone);
  heroIdsRef.current = heroIds;
  zoneRef.current = zone;

  useEffect(() => {
    function recompute() {
      const ids = heroIdsRef.current;
      const { xMin, xMax } = zoneRef.current;
      const bases = isCombat ? COMBAT_BASES : TRAVEL_BASES;
      const next = {};
      ids.forEach((pid, i) => {
        const b = bases[i % bases.length];
        const rawX = b.x + (Math.random() * 8 - 4);
        next[pid] = {
          x:  Math.max(xMin, Math.min(xMax, rawX)),
          dy: b.dy + (Math.random() * 14 - 7),
        };
      });
      setPositions(next);
    }

    recompute();

    function schedule() {
      timerRef.current = setTimeout(() => {
        recompute();
        schedule();
      }, 4500 + Math.random() * 3500);
    }
    schedule();

    return () => clearTimeout(timerRef.current);
  }, [isCombat, heroIds.length]);

  return positions;
}

// ── Hero component ────────────────────────────────────────────────────────────

const SOLDIER_ATTACKS = ['attack01', 'attack02', 'attack03'];

function Hero({ hero, isCombat, isAttacking, isDamaged, isReviving, popups, onPopupDone, bubble, onBubbleDone }) {
  const hp = hero.currentHp ?? hero.hp ?? 1;
  const isDowned = hp <= 0;
  const accentColor = hero.characterConfig?.accentColor || hero.accentColor || '#e94560';

  // Pick random attack animation on attack start
  const attackAnimRef = useRef('attack01');
  const wasAttackingRef = useRef(false);
  if (isAttacking && !wasAttackingRef.current) {
    attackAnimRef.current = SOLDIER_ATTACKS[Math.floor(Math.random() * SOLDIER_ATTACKS.length)];
  }
  wasAttackingRef.current = isAttacking;

  // Derive sprite state
  let spriteState = 'idle';
  if (isDowned)       spriteState = 'death';
  else if (isDamaged) spriteState = 'hurt';
  else if (isAttacking) spriteState = attackAnimRef.current;
  else if (!isCombat) spriteState = 'walk';

  // Glow filter around the sprite
  let glowFilter = `drop-shadow(0 0 8px ${accentColor}88)`;
  if (isDowned)        glowFilter = 'grayscale(1) brightness(0.4)';
  else if (isDamaged)  glowFilter = `drop-shadow(0 0 16px #ff0000) brightness(1.6)`;
  else if (isReviving) glowFilter = `drop-shadow(0 0 24px #ffdd00) brightness(1.8)`;
  else if (isAttacking) glowFilter = `drop-shadow(0 0 12px #ffffff88) brightness(1.2)`;

  return (
    <div style={{
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
    }}>
      {/* Sprite with glow + action animation */}
      <div style={{
        filter: glowFilter,
        transform: isDowned ? 'rotate(90deg) translateX(24px)' : undefined,
        transition: 'transform 0.4s ease-out, filter 0.15s',
        animation:
          isDowned     ? undefined :
          isAttacking  ? 'heroAttackLunge 0.6s ease-in-out' :
          isDamaged    ? 'heroDamageRecoil 0.4s ease-out' :
          isReviving   ? 'heroRevive 0.5s ease-out' :
          isCombat     ? 'heroBob 2.4s ease-in-out infinite' :
                         undefined,
      }}>
        <AnimatedSprite
          character="soldier"
          state={spriteState}
          scale={2.5}
          facing="right"
          fallback="⚔️"
        />
      </div>

      {/* Name label */}
      <div style={{
        color: isDowned ? '#555' : accentColor,
        fontSize: '14px',
        fontFamily: '"Courier New", monospace',
        letterSpacing: '2px',
        marginTop: '4px',
        fontWeight: 'bold',
        textShadow: `0 0 8px ${accentColor}cc, 0 0 2px #000`,
        opacity: isDowned ? 0.4 : 1,
        whiteSpace: 'nowrap',
      }}>
        {hero.alias || hero.displayName || hero.name || 'Hero'}
      </div>

      {/* Speech bubble */}
      {bubble && (
        <SpeechBubble
          text={bubble.text}
          onDone={() => onBubbleDone(bubble.id)}
        />
      )}

      {/* Damage popups */}
      {popups.map(p => (
        <DamagePopup
          key={p.id}
          amount={p.amount}
          isCrit={p.isCrit}
          isHeal={p.isHeal}
          x="-10px"
          y="-40px"
          id={p.id}
          onDone={() => onPopupDone(p.id)}
        />
      ))}
    </div>
  );
}

// ── Enemy component ───────────────────────────────────────────────────────────

function Enemy({ enemy, isHit, isAttacking, isDying, isBossEntry, popups, onPopupDone, theme, bubble, onBubbleDone }) {
  const [patrolOffset, setPatrolOffset] = useState({ x: 0, y: 0 });
  const patrolTimerRef = useRef(null);

  // Patrol drift
  useEffect(() => {
    if (!enemy) return;
    const spread  = enemy.isBoss ? 50 : 28;
    const ySpread = enemy.isBoss ? 30 : 14;

    function drift() {
      setPatrolOffset({
        x: (Math.random() * 2 - 1) * spread,
        y: (Math.random() * 2 - 1) * ySpread,
      });
      patrolTimerRef.current = setTimeout(drift, 2200 + Math.random() * 2800);
    }
    drift();
    return () => clearTimeout(patrolTimerRef.current);
  }, [enemy?.id]);

  // Knockback on hit
  useEffect(() => {
    if (!isHit) return;
    setPatrolOffset(prev => ({
      x: Math.min(90, prev.x + 30 + Math.random() * 20),
      y: prev.y,
    }));
  }, [isHit]);

  if (!enemy) return null;

  const hpPct = enemy.maxHp > 0 ? (enemy.hp / enemy.maxHp) * 100 : 0;
  const isLowHp = hpPct < 25 && hpPct > 0;
  const isBoss = enemy.isBoss;
  // Fallback emoji for when sprite fails
  const fallbackEmoji = enemy.emoji || MOB_EMOJI[enemy.type] || (isBoss ? '🐲' : enemy.isMiniboss ? '👹' : '👺');

  // Pick attack animation once per attack start
  const enemyAttackAnimRef = useRef('attack01');
  const wasEnemyAttackingRef = useRef(false);
  if (isAttacking && !wasEnemyAttackingRef.current) {
    enemyAttackAnimRef.current = Math.random() < 0.5 ? 'attack01' : 'attack02';
  }
  wasEnemyAttackingRef.current = isAttacking;

  // Derive sprite state
  let spriteState = 'idle';
  if (isDying)          spriteState = 'death';
  else if (isHit)       spriteState = 'hurt';
  else if (isAttacking) spriteState = enemyAttackAnimRef.current;
  else if (isLowHp)     spriteState = 'walk'; // frantic movement on low HP

  // Container animation (outer motion — lunge, bob, death)
  let containerAnim;
  if (isBossEntry)   containerAnim = 'bossEntry 0.8s ease-out forwards';
  else if (isAttacking) containerAnim = 'enemyLunge 0.5s ease-in-out';
  else if (isDying)  containerAnim = 'enemyDeath 0.6s ease-out forwards';
  else if (isBoss)   containerAnim = 'bossHover 4s ease-in-out infinite';
  else if (isLowHp)  containerAnim = 'enemyPanic 0.3s ease-in-out infinite';
  else               containerAnim = 'enemyBob 2.5s ease-in-out infinite';

  // Glow filter around sprite
  let spriteGlow = `drop-shadow(0 0 15px ${theme.border})`;
  if (isHit)   spriteGlow = 'brightness(4) saturate(0)';
  if (isDying) spriteGlow = 'brightness(0.4) saturate(0)';

  const spriteScale = isBoss ? 5.5 : enemy.isMiniboss ? 4.5 : 3.8;

  return (
    <div style={{
      position: 'absolute',
      top: isBoss ? '8%' : '15%',
      right: '14%',
      transform: `translate(${patrolOffset.x}px, ${patrolOffset.y}px)`,
      transition: isAttacking ? 'transform 0.1s' : 'transform 2.2s ease-in-out',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '6px',
      zIndex: 8,
    }}>
      {/* Inner: sprite + state animations */}
      <div style={{
        animation: containerAnim,
        filter: spriteGlow,
        transition: 'filter 0.15s',
      }}>
        <AnimatedSprite
          character="orc"
          state={spriteState}
          scale={spriteScale}
          facing="left"
          fallback={fallbackEmoji}
        />
      </div>

      {isHit && (
        <div style={{
          position: 'absolute', top: '30%', left: '50%',
          transform: 'translate(-50%, -50%)',
          fontSize: '32px',
          animation: 'slashEffect 0.3s ease-out forwards',
          pointerEvents: 'none', zIndex: 50,
        }}>💥</div>
      )}

      {bubble && (
        <SpeechBubble text={bubble.text} onDone={() => onBubbleDone(bubble.id)} />
      )}

      {popups.map(p => (
        <DamagePopup
          key={p.id}
          amount={p.amount}
          isCrit={p.isCrit}
          isHeal={p.isHeal}
          x="10px"
          y="-30px"
          id={p.id}
          onDone={() => onPopupDone(p.id)}
        />
      ))}
    </div>
  );
}

// ── Area background ───────────────────────────────────────────────────────────

function AreaBackground({ area, theme, isCombat }) {
  const isBoss    = area === 'BOSS_FIGHT';
  const isDungeon = ['DUNGEON_ENTRY', 'ROOM_1', 'ROOM_2', 'APPROACH', 'BOSS_DOOR'].includes(area);

  return (
    <>
      {/* Infernus tile background — bottommost layer (zIndex 0) */}
      <BossRaidBackground area={area} />

      {/* Ground line */}
      <div style={{
        position: 'absolute', bottom: '88px', left: 0, right: 0, height: '2px',
        background: `linear-gradient(90deg, transparent, ${theme.border}44, ${theme.border}88, ${theme.border}44, transparent)`,
        zIndex: 2,
        animation: isCombat ? 'none' : 'groundScroll 18s linear infinite',
      }} />

      {/* Dungeon torches */}
      {isDungeon && (
        <>
          <div style={{ position: 'absolute', top: '10%', left: '5%',  fontSize: '30px', animation: 'torchFlicker 1.2s ease-in-out infinite', zIndex: 2 }}>🔦</div>
          <div style={{ position: 'absolute', top: '10%', right: '5%', fontSize: '30px', animation: 'torchFlicker 1.5s ease-in-out infinite 0.3s', zIndex: 2 }}>🔦</div>
        </>
      )}

      {/* Boss room lightning */}
      {isBoss && (
        <div style={{
          position: 'absolute', inset: 0,
          animation: 'bossRoomLightning 4s ease-in-out infinite',
          background: 'transparent', pointerEvents: 'none', zIndex: 3,
        }} />
      )}

      <AmbientParticles area={area} />
    </>
  );
}

// ── Area key normalizer ───────────────────────────────────────────────────────
// The engine sends lowercase area ids like 'tavern', 'room_1'. BG_CONFIG and
// AREA_THEME both use UPPERCASE keys, so we normalize here and in the
// background component to keep them interchangeable.
function normalizeArea(area) {
  return (area || 'TAVERN').toString().toUpperCase();
}

// ── Main BossRaidScene ────────────────────────────────────────────────────────

export default function BossRaidScene({
  heroes,
  enemy,
  theme,
  area: rawArea,
  sharedFrame,       // kept for API compat — not used with AnimatedSprite
  attackingHeroId,
  damagedHeroIds,
  revivingHeroIds,
  enemyIsHit,
  enemyIsAttacking,
  enemyIsDying,
  isBossEntry,
  heroPopups,
  enemyPopups,
  onHeroPopupDone,
  onEnemyPopupDone,
  heroBubbles,
  enemyBubble,
  onHeroBubbleDone,
  onEnemyBubbleDone,
  deathBursts,
  onBurstDone,
  shakeKey,
  isCombat,
  fallingHeroId = null,  // hero who falls through a pit (slow-pace punishment)
}) {
  const area = normalizeArea(rawArea);

  const heroList = Array.isArray(heroes)
    ? heroes
    : Object.entries(heroes || {}).map(([id, h]) => ({ id, ...h }));

  const heroIds = heroList.map(h => h.id || h.playerId);
  const walkableZone = getWalkableZone(area);
  const heroPositions = useHeroPositions(heroIds, isCombat, walkableZone);

  return (
    <div
      key={shakeKey}
      style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        background: theme.bg,
        animation: shakeKey > 0 ? 'screenShakeMedium 0.4s ease-out' : 'none',
      }}
    >
      <AreaBackground area={area} theme={theme} isCombat={isCombat} />

      {/* Enemy */}
      <Enemy
        enemy={enemy}
        isHit={enemyIsHit}
        isAttacking={enemyIsAttacking}
        isDying={enemyIsDying}
        isBossEntry={isBossEntry}
        popups={enemyPopups}
        onPopupDone={onEnemyPopupDone}
        theme={theme}
        bubble={enemyBubble}
        onBubbleDone={onEnemyBubbleDone}
      />

      {/* Death bursts */}
      {deathBursts.map(burst => (
        <ParticleBurst
          key={burst.id}
          x={burst.x}
          y={burst.y}
          count={12}
          onDone={() => onBurstDone(burst.id)}
        />
      ))}

      {/* Travel hint */}
      {!enemy && heroList.length > 0 && (
        <div style={{
          position: 'absolute', top: '28%', left: '50%',
          transform: 'translateX(-50%)',
          color: '#444', fontSize: '13px',
          fontFamily: '"Courier New", monospace',
          letterSpacing: '3px', textAlign: 'center',
          animation: 'advancingPulse 2s ease-in-out infinite',
          zIndex: 10, pointerEvents: 'none',
        }}>
          ADVANCING...
        </div>
      )}
      {heroList.length === 0 && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#333', fontSize: '14px',
          fontFamily: '"Courier New", monospace',
          textAlign: 'center', letterSpacing: '2px', zIndex: 10,
        }}>
          AWAITING ADVENTURERS
        </div>
      )}

      {/* Absolutely-positioned heroes (x% refers to horizontal CENTER) */}
      {heroList.map((hero, i) => {
        const pid = hero.id || hero.playerId;
        const pos = heroPositions[pid] || { x: TRAVEL_BASES[i % TRAVEL_BASES.length].x, dy: 0 };
        const isFalling = pid === fallingHeroId;

        return (
          <div
            key={pid}
            style={{
              position: 'absolute',
              left: `${pos.x}%`,
              bottom: `calc(8% + ${pos.dy}px)`,
              transform: 'translateX(-50%)',
              transition: isFalling ? 'none' : 'left 2s ease-in-out, bottom 2s ease-in-out',
              zIndex: isFalling ? 9 : 10,
              animation: isFalling ? 'heroFallIntoHole 1.2s ease-in forwards' : undefined,
            }}
          >
            {/* Scream emoji floats up when falling */}
            {isFalling && (
              <div style={{
                position: 'absolute',
                bottom: '100%',
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: '20px',
                animation: 'screamFloat 1.0s ease-out forwards',
                pointerEvents: 'none',
                zIndex: 20,
              }}>😱</div>
            )}
            <Hero
              hero={hero}
              isCombat={isCombat}
              isAttacking={!isFalling && attackingHeroId === pid}
              isDamaged={!isFalling && damagedHeroIds.has(pid)}
              isReviving={!isFalling && revivingHeroIds.has(pid)}
              popups={heroPopups[pid] || []}
              onPopupDone={(id) => onHeroPopupDone(pid, id)}
              bubble={heroBubbles?.[pid] || null}
              onBubbleDone={(id) => onHeroBubbleDone?.(pid, id)}
            />
          </div>
        );
      })}
    </div>
  );
}
