import { useState, useEffect, useCallback, useRef } from 'react';
import useSSE from '../hooks/useSSE.js';
import { api } from '../utils/api.js';
import { CharacterAvatar, useSharedWalkFrame } from '../mobile/CharacterBuilder.jsx';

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

const CLASS_ICONS = {
  Warrior: '⚔️',
  Mage:    '🔮',
  Cleric:  '✨',
  Rogue:   '🗡️',
  Paladin: '🛡️',
  Bard:    '🎵',
};

// ── Sub-components ────────────────────────────────────────────────────────────

function TopBar({ questName, areaName, shiftClock, progressPercent, theme }) {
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
        {/* Quest name */}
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

        {/* Area name */}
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

        {/* Clock */}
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

      {/* Progress bar */}
      <div style={{
        height: '8px',
        background: 'rgba(255,255,255,0.08)',
        marginBottom: '0',
        overflow: 'hidden',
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

function HPBar({ current, max, color = '#e94560', height = 8 }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
  const barColor = pct > 50 ? '#44cc44' : pct > 25 ? '#cccc00' : '#cc2222';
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
        background: color === 'enemy' ? barColor : color,
        transition: 'width 0.5s ease-out',
      }} />
    </div>
  );
}

function EnemyCard({ enemy, glowing }) {
  if (!enemy) {
    return (
      <div style={{
        width: '220px',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#333',
        fontSize: '13px',
        fontFamily: '"Courier New", monospace',
        padding: '20px',
        textAlign: 'center',
      }}>
        <div>
          <div style={{ fontSize: '48px', marginBottom: '8px' }}>✅</div>
          <div style={{ color: '#444' }}>AREA CLEAR</div>
        </div>
      </div>
    );
  }

  const emoji = enemy.emoji || MOB_EMOJI[enemy.type] || (enemy.isBoss ? '🐲' : enemy.isMiniboss ? '👹' : '👺');
  const hpPct = enemy.maxHp > 0 ? (enemy.hp / enemy.maxHp) * 100 : 0;
  const hp = Math.max(0, enemy.hp || 0);
  const maxHp = enemy.maxHp || 100;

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
      {/* Enemy type label */}
      <div style={{
        color: '#888',
        fontSize: '9px',
        letterSpacing: '3px',
        fontFamily: '"Courier New", monospace',
      }}>
        {enemy.isBoss ? '● BOSS' : enemy.isMiniboss ? '◆ MINIBOSS' : '▸ ENCOUNTER'}
      </div>

      {/* Big emoji */}
      <div style={{
        fontSize: '80px',
        lineHeight: 1,
        filter: glowing ? `drop-shadow(0 0 20px #ffff00) drop-shadow(0 0 40px #ffaa00)` : 'none',
        transition: 'filter 0.3s',
        textAlign: 'center',
      }}>
        {emoji}
      </div>

      {/* Name */}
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

      {/* HP bar */}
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

      {/* Weakness hint */}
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

      {/* Flavor text */}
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

function Scene({ heroes, enemy, theme, attackEffects, sharedFrame }) {
  const enemyEmoji = enemy
    ? (enemy.emoji || MOB_EMOJI[enemy.type] || (enemy.isBoss ? '🐲' : '👺'))
    : null;

  const heroList = Array.isArray(heroes)
    ? heroes
    : Object.entries(heroes || {}).map(([id, h]) => ({ id, ...h }));

  const aliveHeroes = heroList.filter(h => (h.currentHp ?? h.hp ?? 1) > 0);
  const downedHeroes = heroList.filter(h => (h.currentHp ?? h.hp ?? 1) <= 0);

  return (
    <div style={{
      flex: 1,
      position: 'relative',
      overflow: 'hidden',
      background: theme.bg,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'flex-end',
    }}>
      {/* Area emoji decoration (background) */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        fontSize: '48px',
        opacity: 0.06,
        letterSpacing: '24px',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        pointerEvents: 'none',
      }}>
        {theme.emoji}
      </div>

      {/* Enemy display */}
      {enemyEmoji && (
        <div style={{
          position: 'absolute',
          top: '15%',
          right: '20%',
          fontSize: '100px',
          lineHeight: 1,
          animation: 'enemyBob 3s ease-in-out infinite',
          filter: `drop-shadow(0 0 15px ${theme.border})`,
        }}>
          {enemyEmoji}
        </div>
      )}

      {/* Attack effects */}
      {attackEffects.map((fx, i) => (
        <div key={fx.id} style={{
          position: 'absolute',
          top: fx.y ?? '30%',
          right: fx.x ?? '25%',
          color: fx.isHeal ? '#44cc44' : '#ffcc00',
          fontSize: fx.isCrit ? '36px' : '28px',
          fontFamily: '"Courier New", monospace',
          fontWeight: 'bold',
          animation: 'damageFloat 1.5s ease-out forwards',
          textShadow: fx.isCrit ? '0 0 12px #ffaa00' : '0 0 8px #ff4400',
          zIndex: 100,
          pointerEvents: 'none',
        }}>
          {fx.isHeal ? '+' : '-'}{fx.amount}
          {fx.isCrit && <span style={{ fontSize: '18px' }}> CRIT!</span>}
        </div>
      ))}

      {/* Party row at bottom */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: '12px',
        padding: '0 20px 16px',
        position: 'relative',
        zIndex: 10,
      }}>
        {/* Downed heroes — grayed out, lying flat */}
        {downedHeroes.map(hero => (
          <div key={hero.id || hero.playerId} style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
            opacity: 0.35,
            filter: 'grayscale(1)',
            transform: 'rotate(90deg)',
          }}>
            <CharacterAvatar
              config={hero.characterConfig || {}}
              scale={2}
              sharedFrame={0}
            />
          </div>
        ))}

        {/* Alive heroes — walking */}
        {aliveHeroes.map(hero => (
          <div key={hero.id || hero.playerId} style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
            animation: 'heroBob 2s ease-in-out infinite',
            filter: `drop-shadow(0 0 6px ${hero.characterConfig?.accentColor || hero.accentColor || '#e94560'}88)`,
          }}>
            <CharacterAvatar
              config={hero.characterConfig || {}}
              scale={2.5}
              sharedFrame={sharedFrame}
            />
          </div>
        ))}
      </div>

      {/* No encounter indicator */}
      {!enemyEmoji && heroList.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '25%',
          left: '50%',
          transform: 'translateX(-50%)',
          color: '#555',
          fontSize: '13px',
          fontFamily: '"Courier New", monospace',
          letterSpacing: '2px',
          textAlign: 'center',
        }}>
          ADVANCING...
        </div>
      )}

      {/* Empty state */}
      {heroList.length === 0 && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#333',
          fontSize: '14px',
          fontFamily: '"Courier New", monospace',
          textAlign: 'center',
          letterSpacing: '2px',
        }}>
          AWAITING ADVENTURERS
        </div>
      )}
    </div>
  );
}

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
      {/* Header */}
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

      {/* Scrollable hero cards */}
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
                {/* Tiny avatar */}
                <div style={{ flexShrink: 0, opacity: isDowned ? 0.4 : 1 }}>
                  <CharacterAvatar
                    config={hero.characterConfig || {}}
                    scale={1.5}
                    sharedFrame={isDowned ? 0 : undefined}
                  />
                </div>

                {/* Name + class */}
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

                  {/* Buffs */}
                  {buffs.length > 0 && (
                    <div style={{
                      display: 'flex',
                      gap: '4px',
                      marginTop: '4px',
                      flexWrap: 'wrap',
                    }}>
                      {buffs.slice(0, 4).map((buff, i) => (
                        <div key={i} style={{
                          background: 'rgba(255,215,0,0.15)',
                          border: '1px solid #aa8800',
                          padding: '1px 4px',
                          fontSize: '9px',
                          fontFamily: '"Courier New", monospace',
                          color: '#ccaa00',
                          whiteSpace: 'nowrap',
                        }}>
                          {typeof buff === 'string' ? buff : buff.name || '?'}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Down red X overlay */}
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
      {/* Gradient fade top */}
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
              animation: isNewest ? 'narrationIn 0.4s ease-out' : 'none',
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

// ── Victory / Defeat overlay ─────────────────────────────────────────────────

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
        animation: 'pulse 2s ease-in-out infinite',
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
      <style>{`
        @keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
        @keyframes cinematicFade { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  );
}

// ── Main BossRaidTV ───────────────────────────────────────────────────────────

const INITIAL_NARRATION = [
  'The party gathers in the torchlit tavern. A quest awaits...',
  'Your sales are your weapons. Every check is an attack.',
  'The dungeon will not fall easily. Sell well, adventurers.',
];

export default function BossRaidTV() {
  const [raidState, setRaidState] = useState(null);
  const [narrationLines, setNarrationLines] = useState(INITIAL_NARRATION);
  const [attackEffects, setAttackEffects] = useState([]);
  const [enemyGlowing, setEnemyGlowing] = useState(false);
  const nextEffectId = useRef(0);
  const sharedFrame = useSharedWalkFrame();

  // Load initial state
  useEffect(() => {
    api.getBossRaidState?.().then(data => {
      if (data) {
        setRaidState(data);
        if (data.narrationLog && data.narrationLog.length > 0) {
          setNarrationLines(data.narrationLog.slice(-4).map(n => n.message || n));
        }
      }
    }).catch(() => {});
  }, []);

  // SSE handlers
  const onBossRaidState = useCallback((data) => {
    setRaidState(data);
  }, []);

  const onBossRaidNarration = useCallback((data) => {
    setNarrationLines(prev => {
      const line = data.message || data;
      return [...prev.slice(-19), line];
    });
  }, []);

  const onBossRaidDamage = useCallback((data) => {
    const id = nextEffectId.current++;
    const fx = {
      id,
      amount: Math.round(data.amount || data.damage || 0),
      isCrit: data.isCrit || false,
      isHeal: data.isHeal || false,
      x: `${15 + Math.random() * 20}%`,
      y: `${15 + Math.random() * 20}%`,
    };
    setAttackEffects(prev => [...prev, fx]);
    setTimeout(() => {
      setAttackEffects(prev => prev.filter(e => e.id !== id));
    }, 1500);

    // Enemy glow on weak-hit
    if (data.isWeakHit) {
      setEnemyGlowing(true);
      setTimeout(() => setEnemyGlowing(false), 800);
    }
  }, []);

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
  }, []);

  const onBossRaidEncounter = useCallback((data) => {
    setRaidState(prev => prev ? { ...prev, currentEncounter: data } : prev);
    if (data.name || data.type) {
      setNarrationLines(prev => [
        ...prev.slice(-19),
        `⚔️ A ${data.name || data.type} appears!`,
      ]);
    }
  }, []);

  const onBossRaidAreaChange = useCallback((data) => {
    setRaidState(prev => prev ? { ...prev, currentArea: data.area, progressPercent: data.progressPercent } : prev);
    if (data.area) {
      const theme = AREA_THEME[data.area] || DEFAULT_THEME;
      setNarrationLines(prev => [
        ...prev.slice(-19),
        `🗺️ The party enters: ${theme.label}`,
      ]);
    }
  }, []);

  const onBossRaidVictory = useCallback((data) => {
    setRaidState(prev => prev ? { ...prev, outcome: 'victory', state: 'VICTORY' } : prev);
  }, []);

  const onBossRaidDefeat = useCallback((data) => {
    setRaidState(prev => prev ? { ...prev, outcome: 'defeat', state: 'DEFEAT' } : prev);
  }, []);

  useSSE('tv', null, {
    onBossRaidState,
    onBossRaidNarration,
    onBossRaidDamage,
    onBossRaidHeroUpdate,
    onBossRaidEncounter,
    onBossRaidAreaChange,
    onBossRaidVictory,
    onBossRaidDefeat,
  });

  // Derive display values
  const area = raidState?.currentArea || 'TAVERN';
  const theme = AREA_THEME[area] || DEFAULT_THEME;
  const state = raidState?.state || 'TAVERN';
  const questName = raidState?.questName || raidState?.questId || 'BOSS RAID';
  const progressPercent = raidState?.progressPercent ?? 0;
  const enemy = raidState?.currentEncounter || null;
  const heroes = raidState?.heroes || [];
  const outcome = raidState?.outcome;

  // End cinematic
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
      {/* CSS keyframes */}
      <style>{`
        @keyframes enemyBob {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-8px); }
        }
        @keyframes heroBob {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-4px); }
        }
        @keyframes damageFloat {
          0%   { opacity: 1; transform: translateY(0px) scale(1); }
          60%  { opacity: 1; transform: translateY(-40px) scale(1.1); }
          100% { opacity: 0; transform: translateY(-70px) scale(0.9); }
        }
        @keyframes narrationIn {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes screenFlash {
          0%, 100% { opacity: 0; }
          15%, 85% { opacity: 0.15; }
        }
      `}</style>

      {/* Top bar */}
      <TopBar
        questName={questName}
        areaName={theme.label}
        progressPercent={progressPercent}
        theme={theme}
      />

      {/* Body: 3-column */}
      <div style={{
        flex: 1,
        display: 'flex',
        overflow: 'hidden',
      }}>
        <EnemyCard enemy={enemy} glowing={enemyGlowing} />

        <Scene
          heroes={heroes}
          enemy={enemy}
          theme={theme}
          attackEffects={attackEffects}
          sharedFrame={sharedFrame}
        />

        <PartyStatusPanel heroes={heroes} />
      </div>

      {/* Narration ticker */}
      <NarrationTicker lines={narrationLines} />
    </div>
  );
}
