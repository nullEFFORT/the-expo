import { useState, useEffect, useCallback } from 'react';
import useSSE from '../hooks/useSSE.js';
import usePlayer from '../hooks/usePlayer.jsx';

const MAX_HP = 100;
const EVENT_MAX = 8;

function hpColor(hp) {
  if (hp > 60) return '#4ade80';
  if (hp > 30) return '#facc15';
  return '#ef4444';
}

export default function BattleRoyalePhone({ runState: initialState }) {
  const { player } = usePlayer();
  const [runState, setRunState] = useState(initialState || null);
  const [events, setEvents] = useState([]);
  const [paceCheckFlash, setPaceCheckFlash] = useState(false);
  const [countdown, setCountdown] = useState(null);

  // Countdown to next pace check
  useEffect(() => {
    if (!runState?.nextPaceCheckAt) return;
    const update = () => {
      const secs = Math.max(0, Math.round((runState.nextPaceCheckAt - Date.now()) / 1000));
      setCountdown(secs);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [runState?.nextPaceCheckAt]);

  function addEvent(msg, color) {
    setEvents(prev => [{ id: Date.now() + Math.random(), msg, color, ts: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) }, ...prev].slice(0, EVENT_MAX));
  }

  const onBattleRoyaleState = useCallback((data) => {
    if (data.active) setRunState(data);
    else setRunState(null);
  }, []);

  const onBattleRoyaleHpChange = useCallback((data) => {
    const { playerId, newHp, delta, reason } = data;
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
    if (player && playerId === player.id) {
      const positive = delta > 0;
      addEvent(
        `${positive ? '+' : ''}${delta} HP — ${reason}`,
        positive ? '#4ade80' : '#ef4444',
      );
    }
  }, [player?.id]);

  const onBattleRoyaleDamageTick = useCallback((data) => {
    const { results } = data;
    setPaceCheckFlash(true);
    setTimeout(() => setPaceCheckFlash(false), 2000);

    setRunState(prev => {
      if (!prev) return prev;
      const updated = { ...prev, fighters: { ...prev.fighters } };
      for (const r of results) {
        if (updated.fighters[r.playerId]) {
          updated.fighters = {
            ...updated.fighters,
            [r.playerId]: { ...updated.fighters[r.playerId], hp: r.newHp },
          };
        }
      }
      return updated;
    });

    if (player) {
      const myResult = results.find(r => r.playerId === player.id);
      if (myResult) {
        addEvent(
          myResult.damage > 0 ? `-${myResult.damage} HP — Pace check` : 'Pace check — no damage',
          myResult.damage > 0 ? '#ef4444' : '#4ade80',
        );
      }
    }
  }, [player?.id]);

  const onBattleRoyaleElimination = useCallback((data) => {
    const { playerId, playerName, position } = data;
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
    addEvent(`☠ ${playerName} eliminated (P${position})`, '#888');
  }, []);

  const onBattleRoyaleWinner = useCallback((data) => {
    addEvent(`👑 ${data.playerName} WINS!`, '#ffd700');
  }, []);

  useSSE('mobile', player?.id, {
    onBattleRoyaleState,
    onBattleRoyaleHpChange,
    onBattleRoyaleDamageTick,
    onBattleRoyaleElimination,
    onBattleRoyaleWinner,
  });

  if (!player) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '24px' }}>NOT REGISTERED</div>
      </div>
    );
  }

  if (!runState || !runState.active) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '20px', marginBottom: '8px' }}>BATTLE ROYALE</div>
        <div style={{ color: '#555', fontSize: '13px', fontFamily: '"Courier New", monospace' }}>Waiting to start...</div>
      </div>
    );
  }

  const myFighter = runState.fighters?.[player?.id];
  const allFighters = Object.values(runState.fighters || {});
  const alive = allFighters.filter(f => !f.eliminated).sort((a, b) => b.hp - a.hp);
  const myRank = alive.findIndex(f => f.playerId === player?.id) + 1;
  const hp = myFighter?.hp ?? 0;
  const hpPct = Math.max(0, Math.min(100, (hp / MAX_HP) * 100));
  const color = hpColor(hp);
  const eliminated = myFighter?.eliminated;

  return (
    <div style={{ padding: '16px', fontFamily: '"Courier New", monospace' }}>
      {/* Pace check flash */}
      {paceCheckFlash && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(239,68,68,0.15)',
          zIndex: 50, pointerEvents: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{ color: '#ef4444', fontSize: '28px', fontWeight: 'bold', letterSpacing: '3px' }}>
            ⚔ PACE CHECK
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{
        textAlign: 'center',
        background: '#0a0a14',
        border: '2px solid #e94560',
        padding: '12px 16px',
        marginBottom: '12px',
        borderRadius: '4px',
      }}>
        <div style={{ color: '#e94560', fontSize: '11px', letterSpacing: '3px', marginBottom: '2px' }}>BATTLE ROYALE</div>
        <div style={{ color: '#fff', fontSize: '18px', fontWeight: 'bold' }}>
          {player.displayName || player.alias}
        </div>
      </div>

      {/* HP bar */}
      <div style={{
        background: '#16213e',
        border: `2px solid ${eliminated ? '#444' : color}`,
        padding: '16px',
        marginBottom: '12px',
        borderRadius: '4px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '12px' }}>
          <span style={{ color: '#888' }}>HP</span>
          <span style={{ color: eliminated ? '#555' : color, fontWeight: 'bold', fontSize: '18px' }}>
            {eliminated ? '☠ ELIMINATED' : `${hp} / ${MAX_HP}`}
          </span>
        </div>
        <div style={{
          background: '#0a0a14',
          borderRadius: '4px',
          height: '20px',
          overflow: 'hidden',
          border: '1px solid #333',
        }}>
          <div style={{
            width: `${hpPct}%`,
            height: '100%',
            background: eliminated ? '#333' : color,
            transition: 'width 0.5s ease, background 0.3s',
            borderRadius: '3px',
            boxShadow: eliminated ? 'none' : `0 0 8px ${color}66`,
          }} />
        </div>
      </div>

      {/* Standing + pace */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        marginBottom: '12px',
      }}>
        <div style={{
          background: '#16213e',
          border: '1px solid #333',
          padding: '10px',
          textAlign: 'center',
          borderRadius: '4px',
        }}>
          <div style={{ color: '#888', fontSize: '9px', letterSpacing: '2px' }}>STANDING</div>
          <div style={{ color: '#fff', fontSize: '22px', fontWeight: 'bold' }}>
            {eliminated ? '☠' : myRank > 0 ? `P${myRank}` : '--'}
          </div>
          <div style={{ color: '#555', fontSize: '10px' }}>of {alive.length} alive</div>
        </div>
        <div style={{
          background: '#16213e',
          border: `1px solid ${myFighter?.abovePace ? '#4ade80' : '#ef4444'}`,
          padding: '10px',
          textAlign: 'center',
          borderRadius: '4px',
        }}>
          <div style={{ color: '#888', fontSize: '9px', letterSpacing: '2px' }}>PACE</div>
          <div style={{
            color: myFighter?.abovePace ? '#4ade80' : '#ef4444',
            fontSize: '14px',
            fontWeight: 'bold',
            marginTop: '4px',
          }}>
            {myFighter?.abovePace ? '▲ SAFE' : '▼ DANGER'}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{
        background: '#16213e',
        border: '1px solid #333',
        padding: '12px',
        marginBottom: '12px',
        borderRadius: '4px',
        fontSize: '13px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ color: '#888' }}>Revenue</span>
          <span style={{ color: '#fff' }}>${((myFighter?.totalRevenue || 0) / 100).toFixed(0)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ color: '#888' }}>Voids</span>
          <span style={{ color: (myFighter?.voids || 0) > 0 ? '#ef4444' : '#4ade80' }}>
            {myFighter?.voids || 0}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ color: '#888' }}>Desserts</span>
          <span style={{ color: '#facc15' }}>{myFighter?.desserts || 0}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: '#888' }}>Big checks</span>
          <span style={{ color: '#60a5fa' }}>{myFighter?.bigChecks || 0}</span>
        </div>
      </div>

      {/* Pace check countdown */}
      {countdown !== null && (
        <div style={{
          background: '#16213e',
          border: `1px solid ${countdown < 60 ? '#ef4444' : '#333'}`,
          padding: '8px 12px',
          marginBottom: '12px',
          borderRadius: '4px',
          textAlign: 'center',
          fontSize: '12px',
        }}>
          <span style={{ color: '#888' }}>Next pace check: </span>
          <span style={{ color: countdown < 60 ? '#ef4444' : '#aaa', fontWeight: 'bold' }}>
            {Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, '0')}
          </span>
        </div>
      )}

      {/* Event feed */}
      <div style={{
        background: '#16213e',
        border: '1px solid #333',
        padding: '10px',
        borderRadius: '4px',
      }}>
        <div style={{ color: '#e94560', fontSize: '10px', letterSpacing: '2px', marginBottom: '8px' }}>
          EVENTS
        </div>
        {events.length === 0 && (
          <div style={{ color: '#444', fontSize: '12px', textAlign: 'center' }}>Waiting for events...</div>
        )}
        {events.map(e => (
          <div key={e.id} style={{
            display: 'flex', justifyContent: 'space-between',
            padding: '4px 0',
            borderBottom: '1px solid #1a1a2e',
            fontSize: '12px',
            animation: 'slideIn 0.2s ease',
          }}>
            <span style={{ color: e.color }}>{e.msg}</span>
            <span style={{ color: '#444', fontSize: '10px' }}>{e.ts}</span>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(-8px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
