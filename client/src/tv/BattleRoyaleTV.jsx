import { useState, useEffect, useCallback, useRef } from 'react';
import useSSE from '../hooks/useSSE.js';

const MAX_HP = 100;
const EVENT_FEED_MAX = 8;

function hpColor(hp) {
  if (hp > 60) return '#4ade80';
  if (hp > 30) return '#facc15';
  return '#ef4444';
}

function hpBg(hp) {
  if (hp > 60) return '#052e16';
  if (hp > 30) return '#2a1f00';
  return '#2a0000';
}

function formatRevenue(cents) {
  return `$${(cents / 100).toFixed(0)}`;
}

function FighterCard({ fighter, isDamaged, isEliminating, floatingNums }) {
  const { displayName, hp, maxHp, eliminated, totalRevenue, abovePace } = fighter;
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const color = hpColor(hp);

  const initials = displayName
    ? displayName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  return (
    <div style={{
      position: 'relative',
      background: eliminated ? '#111' : '#16213e',
      border: `2px solid ${eliminated ? '#333' : isDamaged ? '#ef4444' : '#e94560'}`,
      borderRadius: '8px',
      padding: '16px',
      minWidth: '180px',
      flex: '1 1 180px',
      maxWidth: '240px',
      opacity: eliminated ? 0.45 : 1,
      transition: 'opacity 0.8s ease, border-color 0.2s',
      animation: isDamaged ? 'shake 0.4s ease' : isEliminating ? 'fallOut 1s ease forwards' : 'none',
      overflow: 'hidden',
    }}>
      {/* Avatar placeholder */}
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '50%',
        background: eliminated ? '#333' : '#e94560',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '22px',
        fontWeight: 'bold',
        color: '#fff',
        margin: '0 auto 10px',
        fontFamily: '"Courier New", monospace',
        filter: eliminated ? 'grayscale(1)' : 'none',
      }}>
        {eliminated ? '☠' : initials}
      </div>

      {/* Name */}
      <div style={{
        color: eliminated ? '#555' : '#fff',
        fontSize: '13px',
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: '8px',
        letterSpacing: '1px',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>
        {displayName}
      </div>

      {/* HP bar */}
      <div style={{
        background: eliminated ? '#111' : hpBg(hp),
        borderRadius: '4px',
        height: '14px',
        marginBottom: '6px',
        overflow: 'hidden',
        border: '1px solid #333',
      }}>
        <div style={{
          width: `${pct}%`,
          height: '100%',
          background: eliminated ? '#333' : color,
          transition: 'width 0.6s ease, background 0.3s',
          borderRadius: '3px',
        }} />
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: '"Courier New", monospace',
        fontSize: '11px',
      }}>
        <span style={{ color: eliminated ? '#444' : color, fontWeight: 'bold' }}>
          {eliminated ? 'ELIMINATED' : `${hp} HP`}
        </span>
        <span style={{ color: '#555' }}>
          {formatRevenue(totalRevenue)}
        </span>
      </div>

      {!eliminated && (
        <div style={{
          marginTop: '6px',
          textAlign: 'center',
          fontSize: '10px',
          fontFamily: '"Courier New", monospace',
          color: abovePace ? '#4ade80' : '#ef4444',
          letterSpacing: '1px',
        }}>
          {abovePace ? '▲ ABOVE PACE' : '▼ BELOW PACE'}
        </div>
      )}

      {/* Floating damage numbers */}
      {(floatingNums || []).map(n => (
        <div key={n.id} style={{
          position: 'absolute',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          color: n.delta > 0 ? '#4ade80' : '#ef4444',
          fontSize: n.isCritical ? '28px' : '20px',
          fontWeight: 'bold',
          fontFamily: '"Courier New", monospace',
          animation: 'floatUp 1.2s ease-out forwards',
          pointerEvents: 'none',
          zIndex: 10,
          textShadow: '0 0 8px currentColor',
        }}>
          {n.delta > 0 ? `+${n.delta}` : n.delta}
        </div>
      ))}
    </div>
  );
}

export default function BattleRoyaleTV() {
  const [runState, setRunState] = useState(null);
  const [damagedFighters, setDamagedFighters] = useState(new Set());
  const [eliminatingFighter, setEliminatingFighter] = useState(null);
  const [floatingNumbers, setFloatingNumbers] = useState({});
  const [eventFeed, setEventFeed] = useState([]);
  const [isPaceCheck, setIsPaceCheck] = useState(false);
  const [winner, setWinner] = useState(null);
  const floatIdRef = useRef(0);

  // Fetch initial state
  useEffect(() => {
    fetch('/api/battle-royale/state')
      .then(r => r.json())
      .then(data => { if (data.active) setRunState(data); })
      .catch(() => {});
  }, []);

  function addEvent(msg, color = '#aaa') {
    setEventFeed(prev => [{ id: Date.now() + Math.random(), msg, color }, ...prev].slice(0, EVENT_FEED_MAX));
  }

  function addFloat(playerId, delta, isCritical = false) {
    const id = floatIdRef.current++;
    setFloatingNumbers(prev => ({
      ...prev,
      [playerId]: [...(prev[playerId] || []), { id, delta, isCritical }],
    }));
    setTimeout(() => {
      setFloatingNumbers(prev => ({
        ...prev,
        [playerId]: (prev[playerId] || []).filter(n => n.id !== id),
      }));
    }, 1300);
  }

  function flashDamage(playerId, ms = 600) {
    setDamagedFighters(prev => new Set([...prev, playerId]));
    setTimeout(() => {
      setDamagedFighters(prev => {
        const next = new Set(prev);
        next.delete(playerId);
        return next;
      });
    }, ms);
  }

  const onBattleRoyaleState = useCallback((data) => {
    if (data.active) setRunState(data);
    else setRunState(null);
  }, []);

  const onBattleRoyaleHpChange = useCallback((data) => {
    const { playerId, playerName, newHp, delta, reason, isCritical } = data;
    setRunState(prev => {
      if (!prev || !prev.fighters?.[playerId]) return prev;
      return {
        ...prev,
        fighters: {
          ...prev.fighters,
          [playerId]: { ...prev.fighters[playerId], hp: newHp },
        },
      };
    });
    addFloat(playerId, delta, isCritical);
    if (delta < 0) {
      flashDamage(playerId);
      addEvent(`${playerName}: ${reason} (${delta} HP)`, '#ef4444');
    } else {
      addEvent(`${playerName}: ${reason} (+${delta} HP)`, '#4ade80');
    }
  }, []);

  const onBattleRoyaleDamageTick = useCallback((data) => {
    const { results } = data;
    setIsPaceCheck(true);
    setTimeout(() => setIsPaceCheck(false), 3500);

    for (const r of results) {
      if (r.damage > 0) {
        setRunState(prev => {
          if (!prev || !prev.fighters?.[r.playerId]) return prev;
          return {
            ...prev,
            fighters: {
              ...prev.fighters,
              [r.playerId]: { ...prev.fighters[r.playerId], hp: r.newHp },
            },
          };
        });
        addFloat(r.playerId, -r.damage, r.damage >= 20);
        flashDamage(r.playerId);
      }
    }

    const victims = results.filter(r => r.damage > 0).map(r => r.playerName).join(', ');
    addEvent(victims ? `⚔ PACE CHECK — ${victims} took damage` : '⚔ PACE CHECK — all clear', '#facc15');
  }, []);

  const onBattleRoyaleElimination = useCallback((data) => {
    const { playerId, playerName, position } = data;
    setEliminatingFighter(playerId);
    addEvent(`☠ ${playerName} ELIMINATED (P${position})`, '#ef4444');
    setRunState(prev => {
      if (!prev || !prev.fighters?.[playerId]) return prev;
      return {
        ...prev,
        fightersRemaining: Math.max(0, (prev.fightersRemaining || 1) - 1),
        fighters: {
          ...prev.fighters,
          [playerId]: { ...prev.fighters[playerId], eliminated: true, hp: 0 },
        },
      };
    });
    setTimeout(() => setEliminatingFighter(null), 1500);
  }, []);

  const onBattleRoyaleWinner = useCallback((data) => {
    setWinner(data);
    addEvent(`👑 ${data.playerName} WINS THE BATTLE ROYALE!`, '#ffd700');
  }, []);

  useSSE('tv', null, {
    onBattleRoyaleState,
    onBattleRoyaleHpChange,
    onBattleRoyaleDamageTick,
    onBattleRoyaleElimination,
    onBattleRoyaleWinner,
  });

  if (!runState || !runState.active) {
    return (
      <div style={{
        width: '100%', height: '100%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#0d0d1a',
      }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '32px' }}>
          BATTLE ROYALE
        </div>
      </div>
    );
  }

  const fighters = Object.values(runState.fighters || {});
  const alive = fighters.filter(f => !f.eliminated);
  const secsUntilPace = runState.nextPaceCheckAt
    ? Math.max(0, Math.round((runState.nextPaceCheckAt - Date.now()) / 1000))
    : null;

  // Winner screen
  if (winner) {
    return (
      <div style={{
        width: '100%', height: '100%',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: '#0d0d1a',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ fontSize: '80px', marginBottom: '16px', animation: 'bounce 0.6s ease infinite alternate' }}>👑</div>
        <div className="pixel-text glow" style={{ color: '#ffd700', fontSize: '48px', marginBottom: '8px' }}>
          WINNER
        </div>
        <div style={{ color: '#fff', fontSize: '36px', fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>
          {winner.playerName}
        </div>
        <div style={{ color: '#888', fontSize: '16px', marginTop: '16px', fontFamily: '"Courier New", monospace' }}>
          {winner.finalHp} HP remaining · ${(winner.totalRevenue / 100).toFixed(0)} revenue
        </div>
        <Confetti />
        <style>{`
          @keyframes bounce { from { transform: translateY(0); } to { transform: translateY(-20px); } }
        `}</style>
      </div>
    );
  }

  return (
    <div className="scanlines" style={{
      width: '100%', height: '100%',
      display: 'flex', flexDirection: 'column',
      background: '#0d0d1a',
      fontFamily: '"Courier New", monospace',
      position: 'relative',
    }}>
      {/* Pace check banner */}
      {isPaceCheck && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 50, pointerEvents: 'none',
        }}>
          <div style={{
            background: 'rgba(239,68,68,0.15)',
            border: '3px solid #ef4444',
            padding: '20px 48px',
            fontSize: '42px',
            color: '#ef4444',
            fontWeight: 'bold',
            letterSpacing: '4px',
            animation: 'pulseBanner 0.5s ease infinite alternate',
            textShadow: '0 0 20px #ef4444',
          }}>
            ⚔ PACE CHECK ⚔
          </div>
        </div>
      )}

      {/* Top bar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '10px 20px',
        background: '#0a0a14',
        borderBottom: '2px solid #e94560',
        flexShrink: 0,
      }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '20px', letterSpacing: '3px' }}>
          BATTLE ROYALE
        </div>
        <div style={{ color: '#fff', fontSize: '18px', fontWeight: 'bold' }}>
          {alive.length} FIGHTERS REMAINING
        </div>
        {secsUntilPace !== null && (
          <div style={{ color: secsUntilPace < 60 ? '#ef4444' : '#888', fontSize: '14px' }}>
            ⚔ PACE CHECK IN {Math.floor(secsUntilPace / 60)}:{String(secsUntilPace % 60).padStart(2, '0')}
          </div>
        )}
      </div>

      {/* Fighter grid */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexWrap: 'wrap',
        gap: '12px',
        padding: '16px',
        alignContent: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
        {fighters.map(fighter => (
          <FighterCard
            key={fighter.playerId}
            fighter={fighter}
            isDamaged={damagedFighters.has(fighter.playerId)}
            isEliminating={eliminatingFighter === fighter.playerId}
            floatingNums={floatingNumbers[fighter.playerId]}
          />
        ))}
      </div>

      {/* Event feed */}
      <div style={{
        height: '120px',
        background: '#0a0a14',
        borderTop: '1px solid #1a1a2e',
        padding: '8px 16px',
        overflowY: 'hidden',
        flexShrink: 0,
      }}>
        {eventFeed.map(e => (
          <div key={e.id} style={{
            color: e.color,
            fontSize: '13px',
            marginBottom: '2px',
            fontFamily: '"Courier New", monospace',
            animation: 'fadeIn 0.3s ease',
          }}>
            {e.msg}
          </div>
        ))}
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        @keyframes fallOut {
          0% { transform: translateY(0); opacity: 1; }
          60% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(120px); opacity: 0; }
        }
        @keyframes floatUp {
          0% { transform: translateX(-50%) translateY(0); opacity: 1; }
          100% { transform: translateX(-50%) translateY(-60px); opacity: 0; }
        }
        @keyframes pulseBanner {
          from { opacity: 0.7; } to { opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateX(-10px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}

function Confetti() {
  const colors = ['#ffd700', '#e94560', '#4ade80', '#60a5fa', '#f472b6'];
  const pieces = Array.from({ length: 40 }, (_, i) => ({
    id: i,
    color: colors[i % colors.length],
    left: `${Math.random() * 100}%`,
    delay: `${Math.random() * 2}s`,
    size: `${6 + Math.random() * 8}px`,
    duration: `${2 + Math.random() * 2}s`,
  }));
  return (
    <>
      {pieces.map(p => (
        <div key={p.id} style={{
          position: 'absolute',
          top: '-20px',
          left: p.left,
          width: p.size,
          height: p.size,
          background: p.color,
          borderRadius: '2px',
          animation: `confettiFall ${p.duration} ${p.delay} ease-in infinite`,
          zIndex: 0,
        }} />
      ))}
      <style>{`
        @keyframes confettiFall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0.2; }
        }
      `}</style>
    </>
  );
}
