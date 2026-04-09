import { useState, useEffect, useCallback, useRef } from 'react';
import useSSE from '../hooks/useSSE.js';
import { api } from '../utils/api.js';
import { CharacterAvatar, useSharedWalkFrame } from '../mobile/CharacterBuilder.jsx';
import BossRaidScene from './BossRaidScene.jsx';
import { FlashOverlay, BossNameCard, PhaseBanner, SceneCard } from './BossRaidEffects.jsx';

// ── Area theming ─────────────────────────────────────────────────────────────
const AREA_THEME = {
  TAVERN:        { bg: '#1a0e05', border: '#8b5e3c', label: 'THE TAVERN',       emoji: '🍺  🪨  🍖  🕯️  🍺' },
  OVERLAND:      { bg: '#061208', border: '#2d6b1b', label: 'OVERLAND ROADS',   emoji: '🌲  🌿  🦎  🌲  🌿' },
  DUNGEON_ENTRY: { bg: '#08080f', border: '#5a5aaa', label: 'DUNGEON GATE',     emoji: '🏰  ⚔️  💀  ⚔️  🏰' },
  ROOM_1:        { bg: '#07070e', border: '#2a2a5a', label: 'FIRST CHAMBER',    emoji: '🗡️  🛡️  🕯️  🛡️  🗡️' },
  MINIBOSS_1:    { bg: '#110505', border: '#7a1515', label: 'MINIBOSS LAIR',    emoji: '⚡  💥  👹  💥  ⚡' },
  ROOM_2:        { bg: '#07070e', border: '#2a2a5a', label: 'DARK CORRIDOR',    emoji: '🗡️  🕸️  🕯️  🕸️  🗡️' },
  MINIBOSS_2:    { bg: '#110505', border: '#7a1515', label: 'MINIBOSS LAIR',    emoji: '⚡  💥  👹  💥  ⚡' },
  TREASURE:      { bg: '#0d0900', border: '#7a5f00', label: 'TREASURE VAULT',   emoji: '💰  🪙  ✨  🪙  💰' },
  APPROACH:      { bg: '#110308', border: '#7a0030', label: 'FINAL APPROACH',   emoji: '🩸  💀  🔥  💀  🩸' },
  BOSS_DOOR:     { bg: '#110308', border: '#aa0000', label: 'BOSS DOOR',        emoji: '🚪  💀  🔒  💀  🚪' },
  BOSS_FIGHT:    { bg: '#160000', border: '#ff2020', label: 'BOSS CHAMBER',     emoji: '🐲  🔥  ⚡  🔥  🐲' },
  VICTORY:       { bg: '#001106', border: '#00ff66', label: 'VICTORY!',         emoji: '🏆  🎉  ✨  🎉  🏆' },
  DEFEAT:        { bg: '#060606', border: '#444444', label: 'DEFEAT',           emoji: '💀  😢  🪦  😢  💀' },
};

const DEFAULT_THEME = { bg: '#0d0d1a', border: '#333', label: 'DUNGEON', emoji: '🏰  ⚔️  🕯️  ⚔️  🏰' };

const CLASS_ICONS = {
  Warrior: '⚔️',
  Mage:    '🔮',
  Cleric:  '✨',
  Rogue:   '🗡️',
  Paladin: '🛡️',
  Bard:    '🎵',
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

// ── HP Bar ────────────────────────────────────────────────────────────────────

function HPBar({ current, max, color = '#e94560', height = 8 }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
  const barColor = color === 'enemy'
    ? (pct > 50 ? '#44cc44' : pct > 25 ? '#cccc00' : '#cc2222')
    : color;
  return (
    <div style={{
      height,
      background: 'rgba(0,0,0,0.5)',
      border: '1px solid rgba(255,255,255,0.1)',
      overflow: 'hidden',
    }}>
      <div style={{
        height: '100%',
        width: `${pct}%`,
        background: barColor,
        transition: 'width 0.5s ease-out',
      }} />
    </div>
  );
}

// ── Top Bar ───────────────────────────────────────────────────────────────────

function TopBar({ questName, areaName, shiftClock, progressPercent, theme, progressPulse }) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const displayTime = shiftClock || time.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  });

  return (
    <div style={{
      background: 'rgba(0,0,0,0.7)',
      borderBottom: `3px solid ${theme.border}`,
      padding: '10px 20px 0',
      flexShrink: 0,
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '8px',
      }}>
        <div style={{
          color: '#e94560',
          fontSize: '18px',
          fontFamily: '"Courier New", monospace',
          fontWeight: 'bold',
          letterSpacing: '2px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          <span>🏰</span>
          <span>{questName || 'BOSS RAID'}</span>
        </div>

        <div style={{
          color: '#fff',
          fontSize: '22px',
          fontFamily: '"Courier New", monospace',
          fontWeight: 'bold',
          letterSpacing: '4px',
          textShadow: `0 0 12px ${theme.border}`,
          textAlign: 'center',
          flex: 1,
        }}>
          {areaName || theme.label}
        </div>

        <div style={{
          color: '#aaa',
          fontSize: '18px',
          fontFamily: '"Courier New", monospace',
          minWidth: '120px',
          textAlign: 'right',
        }}>
          {displayTime}
        </div>
      </div>

      <div style={{
        height: '8px',
        background: 'rgba(255,255,255,0.08)',
        overflow: 'hidden',
        animation: progressPulse ? 'progressPulse 0.5s ease-out' : 'none',
      }}>
        <div style={{
          height: '100%',
          width: `${Math.max(0, Math.min(100, progressPercent || 0))}%`,
          background: `linear-gradient(90deg, ${theme.border}, #fff)`,
          transition: 'width 1.5s ease-out',
          boxShadow: `0 0 8px ${theme.border}`,
        }} />
      </div>
      <div style={{
        color: '#666',
        fontSize: '9px',
        fontFamily: '"Courier New", monospace',
        letterSpacing: '2px',
        marginTop: '2px',
        marginBottom: '6px',
        textAlign: 'right',
      }}>
        {(progressPercent || 0).toFixed(0)}% TO NEXT AREA
      </div>
    </div>
  );
}

// ── Enemy Card (side panel) ───────────────────────────────────────────────────

function EnemyCard({ enemy, enemyIsHit }) {
  if (!enemy) {
    // No enemy — don't show a card at all. The scene handles "traveling" visuals.
    return null;
  }

  const emoji = enemy.emoji || MOB_EMOJI[enemy.type] || (enemy.isBoss ? '🐲' : enemy.isMiniboss ? '👹' : '👺');
  const hp = Math.max(0, enemy.hp || 0);
  const maxHp = enemy.maxHp || 100;
  const hpPct = maxHp > 0 ? (hp / maxHp) * 100 : 0;
  const isLowHp = hpPct < 25 && hpPct > 0;

  return (
    <div style={{
      width: '220px',
      flexShrink: 0,
      background: 'rgba(0,0,0,0.5)',
      borderRight: '2px solid rgba(255,255,255,0.08)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '20px 16px',
      gap: '10px',
    }}>
      <div style={{
        color: '#888',
        fontSize: '9px',
        letterSpacing: '3px',
        fontFamily: '"Courier New", monospace',
      }}>
        {enemy.isBoss ? '● BOSS' : enemy.isMiniboss ? '◆ MINIBOSS' : '▸ ENCOUNTER'}
      </div>

      <div style={{
        fontSize: enemy.isBoss ? '96px' : '80px',
        lineHeight: 1,
        filter: enemyIsHit
          ? 'brightness(10) saturate(0)'
          : `drop-shadow(0 0 20px #ffff00) drop-shadow(0 0 40px #ffaa00)`,
        transition: 'filter 0.15s',
        textAlign: 'center',
        animation: isLowHp
          ? 'enemyPanic 0.3s ease-in-out infinite'
          : 'enemyBob 2.5s ease-in-out infinite',
      }}>
        {emoji}
      </div>

      <div style={{
        color: '#fff',
        fontSize: '14px',
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        textAlign: 'center',
        letterSpacing: '1px',
      }}>
        {enemy.name || enemy.type || 'UNKNOWN'}
      </div>

      <div style={{ width: '100%' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          color: '#888',
          fontSize: '10px',
          fontFamily: '"Courier New", monospace',
          marginBottom: '4px',
        }}>
          <span>HP</span>
          <span style={{ color: hpPct < 25 ? '#cc2222' : hpPct < 50 ? '#cccc00' : '#44cc44' }}>
            {hp}/{maxHp}
          </span>
        </div>
        <HPBar current={hp} max={maxHp} color="enemy" height={10} />
      </div>

      {enemy.weaknesses && enemy.weaknesses.length > 0 && (
        <div style={{
          color: '#888',
          fontSize: '10px',
          fontFamily: '"Courier New", monospace',
          textAlign: 'center',
          fontStyle: 'italic',
          lineHeight: 1.4,
        }}>
          <span style={{ color: '#aaa' }}>Weak to: </span>
          {enemy.weaknesses.join(', ')}
        </div>
      )}

      {enemy.flavorText && (
        <div style={{
          color: '#555',
          fontSize: '10px',
          fontFamily: 'Georgia, serif',
          fontStyle: 'italic',
          textAlign: 'center',
          lineHeight: 1.4,
          marginTop: 'auto',
        }}>
          "{enemy.flavorText}"
        </div>
      )}
    </div>
  );
}

// ── Party Status Panel ────────────────────────────────────────────────────────

function PartyStatusPanel({ heroes }) {
  const heroList = Array.isArray(heroes)
    ? heroes
    : Object.entries(heroes || {}).map(([id, h]) => ({ id, ...h }));

  if (heroList.length === 0) {
    return (
      <div style={{
        width: '260px',
        flexShrink: 0,
        background: 'rgba(0,0,0,0.4)',
        borderLeft: '2px solid rgba(255,255,255,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#333',
        fontSize: '12px',
        fontFamily: '"Courier New", monospace',
        letterSpacing: '2px',
      }}>
        NO PARTY
      </div>
    );
  }

  return (
    <div style={{
      width: '260px',
      flexShrink: 0,
      background: 'rgba(0,0,0,0.4)',
      borderLeft: '2px solid rgba(255,255,255,0.08)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '10px 14px 8px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        color: '#e94560',
        fontSize: '10px',
        fontFamily: '"Courier New", monospace',
        letterSpacing: '3px',
        fontWeight: 'bold',
      }}>
        PARTY ({heroList.length})
      </div>

      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}>
        {heroList.map(hero => {
          const hp = hero.currentHp ?? hero.hp ?? 0;
          const maxHp = hero.maxHp ?? 100;
          const isDowned = hp <= 0;
          const accentColor = hero.characterConfig?.accentColor || hero.accentColor || '#e94560';
          const heroClass = hero.class || 'Bard';
          const buffs = hero.buffs || [];
          const debuffs = hero.debuffs || [];

          return (
            <div key={hero.id || hero.playerId} style={{
              background: isDowned
                ? 'rgba(100,0,0,0.3)'
                : `linear-gradient(135deg, rgba(0,0,0,0.6), ${accentColor}11)`,
              border: isDowned
                ? '1px solid #660000'
                : `1px solid ${accentColor}44`,
              padding: '8px 10px',
              position: 'relative',
              opacity: isDowned ? 0.7 : 1,
              transition: 'all 0.3s',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ flexShrink: 0, opacity: isDowned ? 0.4 : 1 }}>
                  <CharacterAvatar
                    config={hero.characterConfig || {}}
                    scale={1.5}
                    sharedFrame={isDowned ? 0 : undefined}
                  />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '2px',
                  }}>
                    <div style={{
                      color: isDowned ? '#666' : '#fff',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      fontFamily: '"Courier New", monospace',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      flex: 1,
                    }}>
                      {hero.alias || hero.name || `Hero ${hero.id}`}
                    </div>
                    <span style={{ fontSize: '14px', flexShrink: 0 }}>
                      {CLASS_ICONS[heroClass] || '🎵'}
                    </span>
                  </div>

                  {isDowned ? (
                    <div style={{
                      color: '#cc2222',
                      fontSize: '10px',
                      fontFamily: '"Courier New", monospace',
                      letterSpacing: '2px',
                      fontWeight: 'bold',
                    }}>
                      ✕ DOWN
                    </div>
                  ) : (
                    <>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: '#666',
                        fontSize: '9px',
                        fontFamily: '"Courier New", monospace',
                        marginBottom: '3px',
                      }}>
                        <span>HP</span>
                        <span style={{
                          color: hp / maxHp < 0.25 ? '#cc2222' : hp / maxHp < 0.5 ? '#cccc00' : '#44cc44',
                        }}>
                          {hp}/{maxHp}
                        </span>
                      </div>
                      <HPBar current={hp} max={maxHp} color={accentColor} height={5} />
                    </>
                  )}

                  {(buffs.length > 0 || debuffs.length > 0) && (
                    <div style={{
                      display: 'flex',
                      gap: '3px',
                      marginTop: '4px',
                      flexWrap: 'wrap',
                    }}>
                      {buffs.slice(0, 3).map((buff, i) => {
                        const label = typeof buff === 'string' ? buff : (buff.emoji ? `${buff.emoji}${buff.name || ''}` : buff.name || '?');
                        return (
                          <div key={`b${i}`} style={{
                            background: 'rgba(255,215,0,0.15)',
                            border: '1px solid #aa8800',
                            padding: '1px 4px',
                            fontSize: '9px',
                            fontFamily: '"Courier New", monospace',
                            color: '#ccaa00',
                            whiteSpace: 'nowrap',
                          }}>
                            {label}
                          </div>
                        );
                      })}
                      {debuffs.slice(0, 3).map((debuff, i) => {
                        const label = typeof debuff === 'string' ? debuff : (debuff.emoji ? `${debuff.emoji}${debuff.name || ''}` : debuff.name || '?');
                        return (
                          <div key={`d${i}`} style={{
                            background: 'rgba(180,0,60,0.18)',
                            border: '1px solid #880033',
                            padding: '1px 4px',
                            fontSize: '9px',
                            fontFamily: '"Courier New", monospace',
                            color: '#cc4466',
                            whiteSpace: 'nowrap',
                          }}>
                            {label}
                          </div>
                        );
                      })}
                      {(buffs.length + debuffs.length) > 6 && (
                        <div style={{
                          fontSize: '9px',
                          fontFamily: '"Courier New", monospace',
                          color: '#555',
                          padding: '1px 2px',
                        }}>
                          +{buffs.length + debuffs.length - 6}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {isDowned && (
                <div style={{
                  position: 'absolute',
                  top: '4px',
                  right: '4px',
                  color: '#cc2222',
                  fontSize: '16px',
                  lineHeight: 1,
                }}>
                  ✕
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Narration Ticker ──────────────────────────────────────────────────────────

function NarrationTicker({ lines }) {
  const containerRef = useRef(null);
  const displayLines = (lines || []).slice(-4);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [lines]);

  return (
    <div style={{
      height: '120px',
      flexShrink: 0,
      background: 'rgba(0,0,0,0.8)',
      borderTop: '2px solid rgba(255,255,255,0.1)',
      padding: '10px 20px',
      overflowY: 'hidden',
      position: 'relative',
    }}>
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '30px',
        background: 'linear-gradient(to bottom, rgba(0,0,0,0.8), transparent)',
        pointerEvents: 'none',
        zIndex: 5,
      }} />

      <div ref={containerRef} style={{ overflowY: 'hidden' }}>
        {displayLines.map((line, i) => {
          const isNewest = i === displayLines.length - 1;
          return (
            <div key={`${line}-${i}`} style={{
              color: isNewest ? '#ddd' : '#555',
              fontSize: isNewest ? '15px' : '13px',
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontStyle: 'italic',
              lineHeight: '1.5',
              marginBottom: '2px',
              animation: isNewest ? 'narrationSlideIn 0.4s ease-out' : 'none',
              transition: 'color 0.5s, font-size 0.3s',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              <span style={{ color: isNewest ? '#e94560' : '#333', marginRight: '6px' }}>▶</span>
              {line}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Victory / Defeat Cinematic ────────────────────────────────────────────────

function EndCinematic({ outcome, questName }) {
  const isVictory = outcome === 'victory';
  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: isVictory ? '#001106' : '#060606',
      animation: 'cinematicFade 1s ease-in',
    }}>
      <div style={{
        fontSize: '120px',
        lineHeight: 1,
        marginBottom: '24px',
        animation: 'endPulse 2s ease-in-out infinite',
      }}>
        {isVictory ? '🏆' : '💀'}
      </div>
      <div style={{
        color: isVictory ? '#00ff66' : '#666',
        fontSize: '64px',
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        letterSpacing: '8px',
        textShadow: isVictory ? '0 0 30px #00ff66' : '0 0 20px #333',
        marginBottom: '16px',
      }}>
        {isVictory ? 'VICTORY' : 'DEFEAT'}
      </div>
      <div style={{
        color: '#555',
        fontSize: '20px',
        fontFamily: '"Courier New", monospace',
        letterSpacing: '2px',
      }}>
        {questName || 'BOSS RAID'} — SHIFT COMPLETE
      </div>
    </div>
  );
}

// ── Main BossRaidTV ───────────────────────────────────────────────────────────

const INITIAL_NARRATION = [
  'The party gathers in the torchlit tavern. A quest awaits...',
  'Your sales are your weapons. Every check is an attack.',
  'The dungeon will not fall easily. Sell well, adventurers.',
];

// Mob attack interval: visual-only enemy lunge every 4-6 seconds
const MOB_ATTACK_MIN_MS = 4000;
const MOB_ATTACK_MAX_MS = 7000;

let popupIdCounter = 0;
function nextPopupId() { return ++popupIdCounter; }

export default function BossRaidTV() {
  const [raidState, setRaidState] = useState(null);
  const sharedFrame = useSharedWalkFrame();

  // Hero animations
  const [attackingHeroId, setAttackingHeroId] = useState(null);
  const [damagedHeroIds, setDamagedHeroIds] = useState(new Set());
  const [revivingHeroIds, setRevivingHeroIds] = useState(new Set());

  // Enemy animations
  const [enemyIsHit, setEnemyIsHit] = useState(false);
  const [enemyIsAttacking, setEnemyIsAttacking] = useState(false);
  const [enemyIsDying, setEnemyIsDying] = useState(false);
  const [isBossEntry, setIsBossEntry] = useState(false);

  // Popups: per-hero and on-enemy
  const [heroPopups, setHeroPopups] = useState({});   // { [playerId]: [{id, amount, isCrit, isHeal}] }
  const [enemyPopups, setEnemyPopups] = useState([]); // [{id, amount, isCrit, isHeal}]

  // Death bursts
  const [deathBursts, setDeathBursts] = useState([]);

  // Screen effects
  const [flashOverlays, setFlashOverlays] = useState([]);
  const [shakeKey, setShakeKey] = useState(0);
  const [bossNameCard, setBossNameCard] = useState(null);   // {name, emoji}
  const [phaseBanner, setPhaseBanner] = useState(null);     // phase number
  const [progressPulse, setProgressPulse] = useState(false);

  // Speech bubbles: max 2 active, queue the rest
  // activeBubbles: [{id, text, targetType('hero'|'enemy'), targetId}]
  const [activeBubbles, setActiveBubbles] = useState([]);
  const bubbleQueueRef = useRef([]);

  // Scene card: for area transitions, boss intros, story beats
  const [sceneCard, setSceneCard] = useState(null); // {id, text} | null

  const nextEffectId = useRef(0);
  const mobAttackTimer = useRef(null);
  const prevHeroHp = useRef({});
  const prevEncounterId = useRef(null);
  const lastAttackingHeroRef = useRef(null);

  // ── Add popup helper ────────────────────────────────────────────────────────

  const addEnemyPopup = useCallback((amount, isCrit, isHeal) => {
    const id = nextPopupId();
    setEnemyPopups(prev => prev.length >= 8 ? [...prev.slice(-7), { id, amount, isCrit, isHeal }] : [...prev, { id, amount, isCrit, isHeal }]);
  }, []);

  const addHeroPopup = useCallback((playerId, amount, isCrit, isHeal) => {
    const id = nextPopupId();
    setHeroPopups(prev => {
      const existing = prev[playerId] || [];
      const trimmed = existing.length >= 4 ? existing.slice(-3) : existing;
      return { ...prev, [playerId]: [...trimmed, { id, amount, isCrit, isHeal }] };
    });
  }, []);

  const removeEnemyPopup = useCallback((id) => {
    setEnemyPopups(prev => prev.filter(p => p.id !== id));
  }, []);

  const removeHeroPopup = useCallback((playerId, id) => {
    setHeroPopups(prev => {
      const list = (prev[playerId] || []).filter(p => p.id !== id);
      return { ...prev, [playerId]: list };
    });
  }, []);

  // ── Flash overlay ───────────────────────────────────────────────────────────

  const addFlash = useCallback((color, duration = 200) => {
    const id = ++nextEffectId.current;
    setFlashOverlays(prev => [...prev, { id, color, duration }]);
    setTimeout(() => setFlashOverlays(prev => prev.filter(f => f.id !== id)), duration + 50);
  }, []);

  // ── Speech bubble queue ─────────────────────────────────────────────────────

  const enqueueBubble = useCallback((bubble) => {
    setActiveBubbles(prev => {
      if (prev.length < 2) return [...prev, bubble];
      bubbleQueueRef.current.push(bubble);
      return prev;
    });
  }, []);

  const dismissBubble = useCallback((id) => {
    setActiveBubbles(prev => {
      const next = prev.filter(b => b.id !== id);
      const queue = bubbleQueueRef.current;
      if (queue.length > 0 && next.length < 2) {
        return [...next, queue.shift()];
      }
      return next;
    });
  }, []);

  // Derive per-target bubble maps from activeBubbles
  const heroBubblesMap = {};
  let currentEnemyBubble = null;
  for (const b of activeBubbles) {
    if (b.targetType === 'hero' && b.targetId) {
      heroBubblesMap[b.targetId] = b;
    } else if (b.targetType === 'enemy') {
      currentEnemyBubble = b;
    }
  }

  const shake = useCallback(() => {
    setShakeKey(k => k + 1);
  }, []);

  // ── Mob auto-attack loop ────────────────────────────────────────────────────

  const scheduleMobAttack = useCallback(() => {
    const delay = MOB_ATTACK_MIN_MS + Math.random() * (MOB_ATTACK_MAX_MS - MOB_ATTACK_MIN_MS);
    mobAttackTimer.current = setTimeout(() => {
      setRaidState(prev => {
        if (!prev?.currentEncounter) return prev;
        const heroes = Array.isArray(prev.heroes)
          ? prev.heroes
          : Object.values(prev.heroes || {});
        const aliveHeroes = heroes.filter(h => (h.currentHp ?? h.hp ?? 1) > 0);
        if (aliveHeroes.length === 0) return prev;

        // Pick random alive hero to "hit"
        const target = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
        const targetId = target.id || target.playerId;
        const visualDmg = 5 + Math.floor(Math.random() * 20);

        // Trigger enemy lunge
        setEnemyIsAttacking(true);
        setTimeout(() => setEnemyIsAttacking(false), 500);

        // Flash targeted hero red after short delay
        setTimeout(() => {
          setDamagedHeroIds(prev => new Set([...prev, targetId]));
          addHeroPopup(targetId, visualDmg, false, false);
          setTimeout(() => {
            setDamagedHeroIds(prev => {
              const next = new Set(prev);
              next.delete(targetId);
              return next;
            });
          }, 300);
        }, 250);

        // Small screen shake
        setTimeout(shake, 200);

        return prev;
      });

      scheduleMobAttack();
    }, delay);
  }, [addHeroPopup, shake]);

  useEffect(() => {
    scheduleMobAttack();
    return () => {
      if (mobAttackTimer.current) clearTimeout(mobAttackTimer.current);
    };
  }, [scheduleMobAttack]);

  // ── Initial state load ──────────────────────────────────────────────────────

  useEffect(() => {
    api.getBossRaidState?.().then(data => {
      if (data) {
        setRaidState(data);
        // Seed HP tracking
        const heroes = Array.isArray(data.heroes)
          ? data.heroes
          : Object.values(data.heroes || {});
        heroes.forEach(h => {
          const id = h.id || h.playerId;
          prevHeroHp.current[id] = h.currentHp ?? h.hp ?? 0;
        });
      }
    }).catch(() => {});
  }, []);

  // ── SSE Handlers ────────────────────────────────────────────────────────────

  const onBossRaidState = useCallback((data) => {
    setRaidState(data);
  }, []);

  const onBossRaidNarration = useCallback((data) => {
    const text = data.message || (typeof data === 'string' ? data : '');
    if (!text) return;

    const eventType = data.eventType || data.type || '';

    // Route by eventType
    switch (eventType) {
      // ── Scene cards: area changes, story beats, boss intros ──
      case 'encounter_start':
      case 'area_change':
      case 'boss_intro':
      case 'intro':
      case 'areaIntro': {
        const id = nextPopupId();
        setSceneCard({ id, text });
        break;
      }

      // ── Speech bubbles: character dialogue, taunts, banter ──
      case 'heroTaunt':
      case 'partyBanter':
      case 'dialogue': {
        const targetId = data.playerId || lastAttackingHeroRef.current;
        enqueueBubble({
          id: nextPopupId(),
          text,
          targetType: 'hero',
          targetId,
        });
        break;
      }
      case 'mobTaunt':
      case 'enemyDialogue': {
        enqueueBubble({
          id: nextPopupId(),
          text,
          targetType: 'enemy',
          targetId: null,
        });
        break;
      }

      // ── Skip: visuals already handle combat events ──
      case 'heroAttack':
      case 'bigHit':
      case 'heroDamage':
      case 'critHit':
        break;

      // ── Victory/defeat handled by game state ──
      case 'victory':
      case 'defeat':
        break;

      // ── Fallback: unknown types → scene card if feels like scene-setting, else skip ──
      default:
        if (!eventType) break; // no type = legacy event, skip silently
        // Anything else with a type goes to scene card as a catch-all
        if (text.length > 30) {
          const id = nextPopupId();
          setSceneCard({ id, text });
        }
        break;
    }
  }, [enqueueBubble]);

  const onBossRaidDamage = useCallback((data) => {
    const isCrit = data.isCrit || data.crit || false;
    const isHeal = data.heal || data.isHeal || false;

    // comp-heal variant omits amount/playerId — only update HP bar, skip animations
    if (data.amount == null && data.damage == null) {
      // enemy HP updated via state broadcast; nothing to animate
      return;
    }

    const amount = Math.round(data.amount || data.damage || 0);

    // Track last attacker for bubble targeting
    if (data.playerId) lastAttackingHeroRef.current = data.playerId;

    // Show popup at enemy position
    addEnemyPopup(amount, isCrit, isHeal);

    // Hero attack animation
    if (data.playerId) {
      setAttackingHeroId(data.playerId);
      setTimeout(() => setAttackingHeroId(null), 400);
    }

    // Enemy hit flash
    setEnemyIsHit(true);
    setTimeout(() => setEnemyIsHit(false), 200);

    // Big hit = shake
    if (isCrit || amount > 150) {
      shake();
      addFlash('rgba(255,200,0,0.1)', 150);
    }
  }, [addEnemyPopup, shake, addFlash]);

  const onBossRaidHeroUpdate = useCallback((data) => {
    if (!data.playerId) return;

    setRaidState(prev => {
      if (!prev) return prev;
      const heroes = Array.isArray(prev.heroes)
        ? prev.heroes.map(h =>
            (h.id === data.playerId || h.playerId === data.playerId)
              ? { ...h, ...data }
              : h
          )
        : {
            ...prev.heroes,
            [data.playerId]: { ...(prev.heroes[data.playerId] || {}), ...data },
          };
      return { ...prev, heroes };
    });

    // Detect HP changes for damage / revive animations
    const newHp = data.hp ?? data.currentHp;
    const oldHp = prevHeroHp.current[data.playerId] ?? newHp;

    if (newHp !== undefined && newHp < oldHp) {
      // Took damage
      const dmg = oldHp - newHp;
      setDamagedHeroIds(prev => new Set([...prev, data.playerId]));
      addHeroPopup(data.playerId, Math.round(dmg), false, false);
      setTimeout(() => {
        setDamagedHeroIds(prev => {
          const next = new Set(prev);
          next.delete(data.playerId);
          return next;
        });
      }, 300);
    } else if (newHp !== undefined && newHp > 0 && oldHp <= 0) {
      // Revived
      setRevivingHeroIds(prev => new Set([...prev, data.playerId]));
      addFlash('rgba(255,220,0,0.15)', 400);
      setTimeout(() => {
        setRevivingHeroIds(prev => {
          const next = new Set(prev);
          next.delete(data.playerId);
          return next;
        });
      }, 600);
    }

    if (newHp !== undefined) {
      prevHeroHp.current[data.playerId] = newHp;
    }
  }, [addHeroPopup, addFlash]);

  const onBossRaidEncounter = useCallback((data) => {
    const mob = data.mob || data; // server sends { mob: {...}, area: string }

    // Death burst only if a previous encounter was alive (not the very first spawn)
    if (prevEncounterId.current !== null) {
      const burstId = ++nextEffectId.current;
      setDeathBursts(prev => [...prev, { id: burstId, x: '60%', y: '20%' }]);
    }
    prevEncounterId.current = mob.id ?? null;

    setRaidState(prev => prev ? { ...prev, currentEncounter: mob } : prev);

    // Boss entry drama
    if (mob.isBoss) {
      const emoji = mob.emoji || MOB_EMOJI[mob.type] || '🐲';
      setBossNameCard({ name: mob.name || 'THE BOSS', emoji });
      addFlash('rgba(255,0,0,0.3)', 400);
      shake();
      setTimeout(shake, 150);
    } else if (mob.isMiniboss) {
      addFlash('rgba(200,0,0,0.2)', 300);
      shake();
      if (mob.name) {
        setSceneCard({ id: nextPopupId(), text: `⚡ ${mob.name} blocks the path!` });
      }
    } else if (mob.name || mob.type) {
      if (mob.entryTaunt) {
        enqueueBubble({ id: nextPopupId(), text: mob.entryTaunt, targetType: 'enemy', targetId: null });
      }
    }

    // Mark boss entry animation
    setIsBossEntry(true);
    setTimeout(() => setIsBossEntry(false), 800);
  }, [addFlash, shake, enqueueBubble]);

  const onBossRaidAreaChange = useCallback((data) => {
    setRaidState(prev => prev
      ? { ...prev, currentArea: data.areaId, areaName: data.areaName, progressPercent: data.progressPercent }
      : prev
    );

    if (data.areaId) {
      const areaKey = data.areaId.toString().toUpperCase();
      const theme = AREA_THEME[areaKey] || DEFAULT_THEME;
      const areaLabel = data.areaName || theme.label;
      setSceneCard({ id: nextPopupId(), text: `The party enters ${areaLabel}...` });
      addFlash('rgba(0,0,0,0.6)', 600);
    }
  }, [addFlash]);

  const onBossRaidBossPhase = useCallback((data) => {
    const phase = data.phase || 2;
    setPhaseBanner(phase);
    addFlash('rgba(255,0,0,0.4)', 500);
    shake();
    setTimeout(shake, 200);
    setTimeout(shake, 400);
  }, [addFlash, shake]);

  const onBossRaidVictory = useCallback(() => {
    prevEncounterId.current = null;
    setRaidState(prev => prev ? { ...prev, outcome: 'victory', state: 'VICTORY' } : prev);
    addFlash('rgba(255,255,255,0.6)', 800);
  }, [addFlash]);

  const onBossRaidDefeat = useCallback(() => {
    prevEncounterId.current = null;
    setRaidState(prev => prev ? { ...prev, outcome: 'defeat', state: 'DEFEAT' } : prev);
    addFlash('rgba(0,0,0,0.8)', 1000);
  }, [addFlash]);

  const onBossRaidMobAttack = useCallback((data) => {
    // Server-driven enemy attack — use real target/damage from server
    const targetId = data.targetPlayerId || data.targetId || data.playerId;
    const amount = Math.round(data.damage || data.amount || 0);

    setEnemyIsAttacking(true);
    setTimeout(() => setEnemyIsAttacking(false), 500);

    if (targetId) {
      setTimeout(() => {
        setDamagedHeroIds(prev => new Set([...prev, targetId]));
        if (amount > 0) addHeroPopup(targetId, amount, false, false);
        setTimeout(() => {
          setDamagedHeroIds(prev => { const n = new Set(prev); n.delete(targetId); return n; });
        }, 300);
      }, 250);
    }

    setTimeout(shake, 200);
  }, [addHeroPopup, shake]);

  const onBossRaidCinematic = useCallback((data) => {
    if (data.type === 'victory') onBossRaidVictory();
    else onBossRaidDefeat();
  }, [onBossRaidVictory, onBossRaidDefeat]);

  // Progress pulse on % change
  const prevProgress = useRef(0);
  useEffect(() => {
    const p = raidState?.progressPercent ?? 0;
    if (p > prevProgress.current) {
      setProgressPulse(true);
      setTimeout(() => setProgressPulse(false), 600);
    }
    prevProgress.current = p;
  }, [raidState?.progressPercent]);

  useSSE('tv', null, {
    onBossRaidState,
    onBossRaidNarration,
    onBossRaidDamage,
    onBossRaidHeroUpdate,
    onBossRaidEncounter,
    onBossRaidAreaChange,
    onBossRaidBossPhase,
    onBossRaidVictory,
    onBossRaidDefeat,
    onBossRaidCinematic,
    onBossRaidMobAttack,
  });

  // ── Derive display values ───────────────────────────────────────────────────

  // Engine sends lowercase area ids ('tavern', 'room_1') — normalize for lookup.
  const area = (raidState?.currentArea || 'TAVERN').toString().toUpperCase();
  const theme = AREA_THEME[area] || DEFAULT_THEME;
  const state = (raidState?.state || 'TAVERN').toString().toUpperCase();
  const questName = raidState?.questName || raidState?.questId || 'BOSS RAID';
  const progressPercent = raidState?.progressPercent ?? 0;
  const enemy = raidState?.encounter || raidState?.currentEncounter || null;
  const heroes = raidState?.heroes || [];
  const outcome = raidState?.outcome;

  if (state === 'VICTORY' || state === 'DEFEAT') {
    return <EndCinematic outcome={outcome || state.toLowerCase()} questName={questName} />;
  }

  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: theme.bg,
      transition: 'background 2s ease',
      overflow: 'hidden',
      fontFamily: '"Courier New", monospace',
    }}>
      <style>{`
        /* ── Hero animations ── */
        @keyframes heroBob {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-5px); }
        }
        @keyframes heroAttackLunge {
          0%   { transform: translateX(0px)   translateY(0px); }
          28%  { transform: translateX(130px) translateY(-14px); }
          55%  { transform: translateX(110px) translateY(-10px); }
          100% { transform: translateX(0px)   translateY(0px); }
        }
        @keyframes heroDamageRecoil {
          0%   { transform: translateX(0px); }
          25%  { transform: translateX(-18px); }
          60%  { transform: translateX(6px); }
          100% { transform: translateX(0px); }
        }
        @keyframes heroRevive {
          0%   { transform: scale(0.8); opacity: 0; }
          60%  { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes weaponFlash {
          0%   { opacity: 0; transform: scale(0.5) rotate(-20deg); }
          30%  { opacity: 1; transform: scale(1.3) rotate(10deg); }
          100% { opacity: 0; transform: scale(0.8) rotate(30deg) translateX(20px); }
        }

        /* ── Enemy animations ── */
        @keyframes enemyBob {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          25%       { transform: translateY(-10px) rotate(-2deg); }
          75%       { transform: translateY(-6px) rotate(2deg); }
        }
        @keyframes enemyPanic {
          0%,100% { transform: translateX(0px) rotate(0deg); }
          25%     { transform: translateX(-6px) rotate(-5deg); }
          75%     { transform: translateX(6px) rotate(5deg); }
        }
        @keyframes enemyHitShake {
          0%, 100% { transform: translateX(0px); }
          20%      { transform: translateX(-12px) rotate(-8deg); }
          40%      { transform: translateX(12px) rotate(8deg); }
          60%      { transform: translateX(-8px); }
          80%      { transform: translateX(8px); }
        }
        @keyframes enemyLunge {
          0%   { transform: translateX(0px) scaleX(1); }
          25%  { transform: translateX(-80px) scaleX(1.2); }
          55%  { transform: translateX(-70px) scaleX(1.1); }
          100% { transform: translateX(0px) scaleX(1); }
        }
        @keyframes enemyDeath {
          0%   { transform: scale(1); opacity: 1; filter: brightness(1); }
          30%  { transform: scale(1.4); opacity: 1; filter: brightness(5) saturate(0); }
          100% { transform: scale(0.1); opacity: 0; filter: brightness(0); }
        }
        @keyframes bossEntry {
          0%   { transform: scale(0.2) rotate(-10deg); opacity: 0; filter: brightness(5); }
          50%  { transform: scale(1.3) rotate(3deg); opacity: 1; filter: brightness(2); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; filter: brightness(1); }
        }
        @keyframes slashEffect {
          0%   { opacity: 1; transform: translate(-50%,-50%) scale(0.5) rotate(-20deg); }
          50%  { opacity: 1; transform: translate(-50%,-50%) scale(1.3) rotate(10deg); }
          100% { opacity: 0; transform: translate(-50%,-50%) scale(0.8) rotate(30deg); }
        }

        /* ── Damage popups ── */
        @keyframes damagePopFloat {
          0%   { opacity: 1; transform: translateY(0px) scale(1); }
          20%  { opacity: 1; transform: translateY(-15px) scale(1.15); }
          70%  { opacity: 1; transform: translateY(-50px) scale(1); }
          100% { opacity: 0; transform: translateY(-75px) scale(0.85); }
        }

        /* ── Particles ── */
        @keyframes particleBurst {
          0%   { opacity: 1; transform: translate(0, 0) scale(1); }
          80%  { opacity: 0.8; transform: translate(var(--dx), var(--dy)) scale(0.6); }
          100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(0.2); }
        }
        @keyframes ambientFloat {
          0%   { transform: translateY(0px) translateX(0px); opacity: 0; }
          10%  { opacity: 0.5; }
          85%  { opacity: 0.4; }
          100% { transform: translateY(-200px) translateX(20px); opacity: 0; }
        }

        /* ── Screen effects ── */
        @keyframes screenShakeMedium {
          0%,100% { transform: translate(0, 0) rotate(0deg); }
          15%     { transform: translate(-6px, -4px) rotate(-0.5deg); }
          30%     { transform: translate(6px, 2px) rotate(0.5deg); }
          45%     { transform: translate(-4px, 4px) rotate(-0.3deg); }
          60%     { transform: translate(4px, -2px) rotate(0.3deg); }
          75%     { transform: translate(-2px, 2px); }
        }
        @keyframes flashFade {
          0%   { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes progressPulse {
          0%,100% { filter: none; }
          50%     { filter: brightness(2) saturate(2); }
        }

        /* ── Overlays / banners ── */
        @keyframes bossCardEnter {
          0%   { opacity: 0; transform: scaleX(0.3); }
          20%  { opacity: 1; transform: scaleX(1.05); }
          35%  { transform: scaleX(1); }
          75%  { opacity: 1; transform: scaleX(1); }
          100% { opacity: 0; transform: scaleX(1) translateY(-30px); }
        }
        @keyframes phaseBannerAnim {
          0%   { opacity: 0; transform: scale(2); }
          20%  { opacity: 1; transform: scale(1); }
          70%  { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.8) translateY(-40px); }
        }

        /* ── Narration ── */
        @keyframes narrationSlideIn {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }

        /* ── Area effects ── */
        @keyframes candleFlicker {
          0%, 100% { opacity: 0.7; transform: scale(1) rotate(0deg); }
          25%      { opacity: 1; transform: scale(1.05) rotate(-2deg); }
          75%      { opacity: 0.5; transform: scale(0.95) rotate(2deg); }
        }
        @keyframes torchFlicker {
          0%, 100% { opacity: 0.8; transform: scaleY(1); }
          33%      { opacity: 1; transform: scaleY(1.1) scaleX(0.95); }
          66%      { opacity: 0.6; transform: scaleY(0.9) scaleX(1.05); }
        }
        @keyframes scrollLeft {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        @keyframes bossRoomLightning {
          0%, 90%, 100% { background: transparent; }
          92%           { background: rgba(255,50,50,0.08); }
          94%           { background: transparent; }
          96%           { background: rgba(255,50,50,0.12); }
          98%           { background: transparent; }
        }
        @keyframes advancingPulse {
          0%, 100% { opacity: 0.4; }
          50%      { opacity: 0.8; }
        }
        @keyframes groundScroll {
          from { background-position: 0 0; }
          to   { background-position: -200px 0; }
        }

        /* ── Pit fall mechanic ── */
        @keyframes heroFallIntoHole {
          0%   { transform: translateY(0)    scale(1)    rotate(0deg);   opacity: 1; }
          30%  { transform: translateY(20px) scale(0.9)  rotate(-8deg);  opacity: 0.9; }
          60%  { transform: translateY(60px) scale(0.6)  rotate(-20deg); opacity: 0.5; }
          100% { transform: translateY(120px) scale(0.2) rotate(-35deg); opacity: 0; }
        }
        @keyframes screamFloat {
          0%   { transform: translateX(-50%) translateY(0);    opacity: 1; }
          100% { transform: translateX(-50%) translateY(-60px); opacity: 0; }
        }

        /* ── Speech bubbles ── */
        @keyframes bubbleIn {
          from { opacity: 0; transform: translateX(-50%) scale(0.65) translateY(10px); }
          to   { opacity: 1; transform: translateX(-50%) scale(1) translateY(0); }
        }

        /* ── Scene cards ── */
        @keyframes sceneCardBg {
          0%   { opacity: 0; }
          7%   { opacity: 1; }
          85%  { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes sceneCardContent {
          0%   { opacity: 0; transform: scale(0.93) translateY(10px); }
          12%  { opacity: 1; transform: scale(1) translateY(0); }
          85%  { opacity: 1; transform: scale(1) translateY(0); }
          100% { opacity: 0; transform: scale(0.95) translateY(-10px); }
        }

        /* ── Boss hover ── */
        @keyframes bossHover {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          25%       { transform: translateY(-18px) rotate(-1deg); }
          75%       { transform: translateY(-10px) rotate(1deg); }
        }

        /* ── End cinematic ── */
        @keyframes endPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
        @keyframes cinematicFade { from { opacity: 0; } to { opacity: 1; } }
      `}</style>

      <TopBar
        questName={questName}
        areaName={theme.label}
        progressPercent={progressPercent}
        theme={theme}
        progressPulse={progressPulse}
      />

      {/* Body: 3-column */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        <EnemyCard enemy={enemy} enemyIsHit={enemyIsHit} />

        <BossRaidScene
          heroes={heroes}
          enemy={enemy}
          theme={theme}
          area={area}
          sharedFrame={sharedFrame}
          attackingHeroId={attackingHeroId}
          damagedHeroIds={damagedHeroIds}
          revivingHeroIds={revivingHeroIds}
          enemyIsHit={enemyIsHit}
          enemyIsAttacking={enemyIsAttacking}
          enemyIsDying={enemyIsDying}
          isBossEntry={isBossEntry}
          heroPopups={heroPopups}
          enemyPopups={enemyPopups}
          onHeroPopupDone={removeHeroPopup}
          onEnemyPopupDone={removeEnemyPopup}
          heroBubbles={heroBubblesMap}
          enemyBubble={currentEnemyBubble}
          onHeroBubbleDone={(pid, id) => dismissBubble(id)}
          onEnemyBubbleDone={(id) => dismissBubble(id)}
          deathBursts={deathBursts}
          onBurstDone={(id) => setDeathBursts(prev => prev.filter(b => b.id !== id))}
          shakeKey={shakeKey}
          isCombat={!!enemy}
        />

        <PartyStatusPanel heroes={heroes} />

        {/* Flash overlays */}
        {flashOverlays.map(f => (
          <FlashOverlay
            key={f.id}
            color={f.color}
            duration={f.duration}
            onDone={() => setFlashOverlays(prev => prev.filter(o => o.id !== f.id))}
          />
        ))}

        {/* Boss name card */}
        {bossNameCard && (
          <BossNameCard
            name={bossNameCard.name}
            emoji={bossNameCard.emoji}
            onDone={() => setBossNameCard(null)}
          />
        )}

        {/* Phase banner */}
        {phaseBanner && (
          <PhaseBanner
            phase={phaseBanner}
            onDone={() => setPhaseBanner(null)}
          />
        )}

        {/* Scene card — JRPG story beat overlay */}
        {sceneCard && (
          <SceneCard
            key={sceneCard.id}
            text={sceneCard.text}
            onDone={() => setSceneCard(null)}
          />
        )}
      </div>
    </div>
  );
}
