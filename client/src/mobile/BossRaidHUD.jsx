import { useState, useEffect, useCallback, useRef } from 'react';
import usePlayer from '../hooks/usePlayer.jsx';
import useSSE from '../hooks/useSSE.js';
import { CharacterAvatar, useSharedWalkFrame } from './CharacterBuilder.jsx';
import { api } from '../utils/api.js';

// ─── Constants ─────────────────────────────────────────────────────────────

const CLASS_ICONS = {
  cleric: '✨',
  warrior: '🛡',
  rogue: '🗡',
  paladin: '✨',
  ranger: '🏹',
  mage: '🔮',
  bard: '🎵',
};

const HP_COLOR = (current, max) => {
  const pct = max > 0 ? current / max : 0;
  if (pct > 0.6) return '#4caf50';
  if (pct > 0.3) return '#ffc107';
  return '#e94560';
};

// ─── Sub-components ─────────────────────────────────────────────────────────

function HpBar({ current, max, label, height = 12 }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  const color = HP_COLOR(current, max);
  return (
    <div>
      {label && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
          <span style={{ color: '#888', fontSize: 10, letterSpacing: 1 }}>{label}</span>
          <span style={{ color, fontSize: 10, fontFamily: '"Courier New", monospace' }}>
            {current}/{max}
          </span>
        </div>
      )}
      <div style={{
        height,
        background: '#0a0a18',
        border: '1px solid #333',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute',
          left: 0,
          top: 0,
          height: '100%',
          width: `${pct * 100}%`,
          background: color,
          transition: 'width 0.4s ease, background 0.4s ease',
        }} />
      </div>
    </div>
  );
}

function ProgressBar({ value, max, color = '#7c4dff', height = 16 }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div style={{
      height,
      background: '#0a0a18',
      border: '1px solid #333',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute',
        left: 0, top: 0,
        height: '100%',
        width: `${pct * 100}%`,
        background: color,
        transition: 'width 0.6s ease',
      }} />
      <div style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontSize: 11,
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        textShadow: '0 1px 3px #000',
      }}>
        {Math.round(pct * 100)}%
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{
        color: '#e94560',
        fontSize: 10,
        letterSpacing: 3,
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        marginBottom: 8,
        borderBottom: '1px solid #1a1a2e',
        paddingBottom: 4,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function BuffCard({ buff }) {
  const [remaining, setRemaining] = useState(buff.duration || 0);
  const isBuff = buff.type !== 'debuff';

  useEffect(() => {
    setRemaining(buff.duration || 0);
    if (!buff.duration) return;
    const t = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) { clearInterval(t); return 0; }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [buff.id, buff.duration]);

  const expiring = remaining < 10;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '6px 8px',
      background: isBuff ? 'rgba(76,175,80,0.1)' : 'rgba(233,69,96,0.1)',
      border: `1px solid ${isBuff ? '#4caf5066' : '#e9456066'}`,
      marginBottom: 4,
      animation: expiring ? 'pulse 0.8s ease-in-out infinite' : 'none',
    }}>
      <span style={{ fontSize: 14 }}>{buff.emoji || (isBuff ? '🔥' : '💀')}</span>
      <span style={{
        flex: 1,
        marginLeft: 8,
        color: isBuff ? '#81c784' : '#e94560',
        fontSize: 12,
        fontFamily: '"Courier New", monospace',
      }}>
        {buff.name}
      </span>
      {remaining > 0 && (
        <span style={{
          color: expiring ? '#e94560' : '#888',
          fontSize: 11,
          fontFamily: '"Courier New", monospace',
          fontWeight: expiring ? 'bold' : 'normal',
        }}>
          {remaining}s
        </span>
      )}
    </div>
  );
}

function DamagePopup({ damage, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1800);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div style={{
      position: 'fixed',
      top: '20%',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 200,
      pointerEvents: 'none',
      animation: 'floatUp 1.8s ease-out forwards',
    }}>
      <div style={{
        color: '#ffd700',
        fontSize: 48,
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        textShadow: '0 0 20px #ffd70088, 0 2px 4px #000',
        whiteSpace: 'nowrap',
      }}>
        -{damage}
      </div>
    </div>
  );
}

function NarrationLine({ line, isNew }) {
  return (
    <div style={{
      color: '#aaa',
      fontSize: 12,
      fontFamily: '"Courier New", monospace',
      fontStyle: 'italic',
      padding: '3px 0',
      borderLeft: '2px solid #333',
      paddingLeft: 8,
      animation: isNew ? 'fadeInUp 0.4s ease-out' : 'none',
      opacity: isNew ? undefined : 0.7,
    }}>
      &gt; {line}
    </div>
  );
}

// ─── Main HUD ───────────────────────────────────────────────────────────────

export default function BossRaidHUD({ onOpenShop }) {
  const { player } = usePlayer();
  const walkFrame = useSharedWalkFrame();

  const [raidState, setRaidState] = useState(null);
  const [narration, setNarration] = useState([]);
  const [damagePopup, setDamagePopup] = useState(null);
  const [loading, setLoading] = useState(true);
  const narrationRef = useRef([]);

  // Initial load
  useEffect(() => {
    api.getBossRaidState()
      .then(data => {
        setRaidState(data);
        if (data.narration) {
          setNarration(data.narration.slice(-5));
          narrationRef.current = data.narration.slice(-5);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const onBossRaidState = useCallback((data) => {
    setRaidState(data);
  }, []);

  const onBossRaidNarration = useCallback((data) => {
    const line = data.line || data.text || String(data);
    narrationRef.current = [...narrationRef.current.slice(-4), { text: line, isNew: true }];
    setNarration([...narrationRef.current]);
    // Clear isNew after animation
    setTimeout(() => {
      narrationRef.current = narrationRef.current.map(n => ({ ...n, isNew: false }));
      setNarration([...narrationRef.current]);
    }, 500);
  }, []);

  const onBossRaidHeroUpdate = useCallback((data) => {
    if (!raidState) return;
    setRaidState(prev => {
      if (!prev) return prev;
      const heroes = (prev.heroes || []).map(h =>
        h.playerId === data.playerId ? { ...h, ...data } : h
      );
      return { ...prev, heroes };
    });
  }, [raidState]);

  const onBossRaidDamage = useCallback((data) => {
    if (data.playerId === player?.id && data.amount) {
      setDamagePopup(data.amount);
    }
  }, [player?.id]);

  const onBossRaidEncounter = useCallback((data) => {
    setRaidState(prev => prev ? { ...prev, encounter: data } : prev);
  }, []);

  const onBossRaidAreaChange = useCallback((data) => {
    setRaidState(prev => prev ? { ...prev, areaName: data.areaName || data.area } : prev);
  }, []);

  useSSE('mobile', player?.id, {
    onBossRaidState,
    onBossRaidNarration,
    onBossRaidHeroUpdate,
    onBossRaidDamage,
    onBossRaidEncounter,
    onBossRaidAreaChange,
  });

  if (loading) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center', color: '#555', fontFamily: '"Courier New", monospace' }}>
        ENTERING THE DUNGEON...
      </div>
    );
  }

  const myHero = raidState?.heroes?.find(h => h.playerId === player?.id);
  const partyMembers = (raidState?.heroes || []).filter(h => h.playerId !== player?.id);
  const buffs = (myHero?.buffs || []).filter(b => b.type !== 'debuff');
  const debuffs = (myHero?.buffs || []).filter(b => b.type === 'debuff');
  const encounter = raidState?.encounter;
  const contribution = myHero?.contribution || {};

  return (
    <div style={{
      background: '#0d0d1a',
      minHeight: '100%',
      color: '#ccc',
      fontFamily: '"Courier New", monospace',
      position: 'relative',
    }}>
      {/* Damage popup */}
      {damagePopup && (
        <DamagePopup
          damage={damagePopup}
          onDone={() => setDamagePopup(null)}
        />
      )}

      {/* Shop corner button */}
      <button
        onClick={onOpenShop}
        style={{
          position: 'fixed',
          top: 54,
          right: 12,
          zIndex: 150,
          background: '#16213e',
          border: '1px solid #333',
          color: '#888',
          fontSize: 18,
          width: 36,
          height: 36,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        title="Open Shop"
      >
        🛒
      </button>

      {/* ── TOP BAR ── */}
      <div style={{
        background: '#0a0a18',
        borderBottom: '2px solid #7c4dff',
        padding: '12px 16px',
        boxShadow: '0 2px 20px #7c4dff33',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 20 }}>🏰</span>
          <div className="pixel-text" style={{
            color: '#7c4dff',
            fontSize: 14,
            letterSpacing: 2,
            textShadow: '0 0 10px #7c4dff88',
          }}>
            {raidState?.questName || 'THE BOSS RAID'}
          </div>
        </div>
        <div style={{ color: '#888', fontSize: 11, letterSpacing: 2, marginBottom: 8 }}>
          AREA: {raidState?.areaName || 'UNKNOWN'}
        </div>
        <ProgressBar
          value={raidState?.partyProgress || 0}
          max={100}
          color="#7c4dff"
          height={18}
        />
      </div>

      {/* ── CONTENT ── */}
      <div style={{ padding: '16px' }}>

        {/* ── YOUR HERO ── */}
        <Section title="YOUR HERO">
          {myHero ? (
            <div style={{
              background: '#16213e',
              border: `2px solid ${player?.colorScheme || '#7c4dff'}`,
              boxShadow: `0 0 16px ${player?.colorScheme || '#7c4dff'}44`,
              padding: 12,
            }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                {/* Avatar */}
                <div style={{
                  flexShrink: 0,
                  background: '#0a0a18',
                  border: `2px solid ${player?.colorScheme || '#7c4dff'}`,
                  padding: 4,
                }}>
                  <CharacterAvatar
                    config={player?.characterConfig}
                    scale={3}
                    sharedFrame={null}
                  />
                </div>

                {/* Hero info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 'bold',
                    letterSpacing: 1,
                    marginBottom: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    "{myHero.alias || player?.displayName}"
                  </div>
                  <div style={{ color: player?.colorScheme || '#7c4dff', fontSize: 11, letterSpacing: 2, marginBottom: 8 }}>
                    {CLASS_ICONS[myHero.heroClass?.toLowerCase()] || '⚔️'} {(myHero.heroClass || 'HERO').toUpperCase()}
                  </div>
                  <HpBar
                    current={myHero.hp ?? 100}
                    max={myHero.maxHp ?? 100}
                    label="HP"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div style={{ color: '#444', fontSize: 12, padding: '12px 0' }}>
              Waiting for run to begin...
            </div>
          )}
        </Section>

        {/* ── ACTIVE BUFFS / DEBUFFS ── */}
        <Section title="ACTIVE EFFECTS">
          {buffs.length === 0 && debuffs.length === 0 ? (
            <div style={{ color: '#444', fontSize: 12, padding: '6px 0' }}>
              No active effects
            </div>
          ) : (
            <>
              {buffs.map((b, i) => <BuffCard key={b.id || i} buff={b} />)}
              {debuffs.length > 0 && buffs.length > 0 && (
                <div style={{ height: 1, background: '#222', margin: '4px 0 8px' }} />
              )}
              {debuffs.map((b, i) => <BuffCard key={b.id || i} buff={{ ...b, type: 'debuff' }} />)}
            </>
          )}
        </Section>

        {/* ── CURRENT TARGET ── */}
        <Section title="NEXT TARGET">
          {encounter ? (
            <div style={{
              background: '#16213e',
              border: '1px solid #333',
              padding: 12,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 32 }}>{encounter.emoji || '👾'}</span>
                <div>
                  <div style={{ color: '#fff', fontSize: 14, fontWeight: 'bold' }}>
                    {encounter.name || 'Unknown Enemy'}
                  </div>
                  {encounter.weaknesses?.length > 0 && (
                    <div style={{ color: '#888', fontSize: 10, marginTop: 2 }}>
                      Weak to: {encounter.weaknesses.join(', ')}
                    </div>
                  )}
                </div>
              </div>
              <HpBar
                current={encounter.hp ?? encounter.currentHp ?? 0}
                max={encounter.maxHp ?? 100}
                label="ENEMY HP"
              />
            </div>
          ) : (
            <div style={{ color: '#444', fontSize: 12, padding: '6px 0' }}>
              Nothing here yet...
            </div>
          )}
        </Section>

        {/* ── PARTY STATUS ── */}
        <Section title="PARTY STATUS">
          {partyMembers.length === 0 ? (
            <div style={{ color: '#444', fontSize: 12, padding: '6px 0' }}>
              No other party members
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {partyMembers.map((member) => {
                const isDown = (member.hp ?? 1) <= 0;
                return (
                  <div key={member.playerId} style={{
                    background: '#16213e',
                    border: `1px solid ${isDown ? '#e9456044' : '#333'}`,
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    opacity: isDown ? 0.6 : 1,
                  }}>
                    <span style={{ fontSize: 16 }}>
                      {CLASS_ICONS[member.heroClass?.toLowerCase()] || '⚔️'}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 4,
                      }}>
                        <span style={{
                          color: '#ccc',
                          fontSize: 12,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                          {member.alias || member.displayName}
                        </span>
                        {isDown ? (
                          <span style={{
                            color: '#e94560',
                            fontSize: 10,
                            fontWeight: 'bold',
                            letterSpacing: 1,
                            flexShrink: 0,
                          }}>
                            DOWN
                          </span>
                        ) : (
                          <span style={{ color: '#666', fontSize: 10, flexShrink: 0 }}>
                            {member.hp ?? 0}/{member.maxHp ?? 100}
                          </span>
                        )}
                      </div>
                      <HpBar
                        current={member.hp ?? 0}
                        max={member.maxHp ?? 100}
                        height={8}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {/* ── YOUR CONTRIBUTION ── */}
        <Section title="YOUR CONTRIBUTION">
          <div style={{
            background: '#16213e',
            border: '1px solid #333',
            padding: 12,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
          }}>
            <div>
              <div style={{ color: '#666', fontSize: 10, letterSpacing: 2 }}>DAMAGE</div>
              <div style={{ color: '#e94560', fontSize: 22, fontWeight: 'bold' }}>
                {contribution.damage || 0}
              </div>
            </div>
            <div>
              <div style={{ color: '#666', fontSize: 10, letterSpacing: 2 }}>HEALS</div>
              <div style={{ color: '#4caf50', fontSize: 22, fontWeight: 'bold' }}>
                {contribution.heals || 0}
              </div>
            </div>
            {contribution.mvpStat && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ color: '#666', fontSize: 10, letterSpacing: 2 }}>MVP</div>
                <div style={{ color: '#ffd700', fontSize: 12 }}>
                  ⭐ {contribution.mvpStat}
                </div>
              </div>
            )}
          </div>
        </Section>

        {/* ── RECENT NARRATION ── */}
        <Section title="📜 RECENT NARRATION">
          {narration.length === 0 ? (
            <div style={{ color: '#333', fontSize: 11, fontStyle: 'italic', padding: '6px 0' }}>
              The dungeon is quiet...
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {narration.map((line, i) => (
                <NarrationLine
                  key={i}
                  line={typeof line === 'string' ? line : line.text}
                  isNew={line.isNew}
                />
              ))}
            </div>
          )}
        </Section>

      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        @keyframes floatUp {
          0% { transform: translateX(-50%) translateY(0); opacity: 1; }
          100% { transform: translateX(-50%) translateY(-80px); opacity: 0; }
        }
        @keyframes fadeInUp {
          from { transform: translateY(8px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
