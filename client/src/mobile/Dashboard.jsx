import { useState, useEffect, useCallback } from 'react';
import useSSE from '../hooks/useSSE.js';
import usePlayer from '../hooks/usePlayer.js';
import { api } from '../utils/api.js';

export default function Dashboard({ onTrashTalkTab }) {
  const { player } = usePlayer();
  const [entries, setEntries] = useState([]);
  const [myEntry, setMyEntry] = useState(null);
  const [race, setRace] = useState(null);
  const [lastEvent, setLastEvent] = useState(null);

  // Load initial state
  useEffect(() => {
    api.getCurrentRace().then(data => {
      if (data.race) {
        setRace(data.race);
        setEntries(data.entries);
        if (player) {
          const mine = data.entries.find(e => e.playerId === player.id);
          setMyEntry(mine || null);
        }
      }
    }).catch(console.error);
  }, [player?.id]);

  const onRaceUpdate = useCallback((data) => {
    setEntries(data.entries);
    if (player) {
      const mine = data.entries.find(e => e.playerId === player.id);
      setMyEntry(mine || null);
    }
  }, [player?.id]);

  const onPowerUp = useCallback((data) => {
    if (data.playerId === player?.id) {
      setLastEvent({ type: 'power_up', ...data });
      setTimeout(() => setLastEvent(null), 3000);
    }
  }, [player?.id]);

  const onSpinout = useCallback((data) => {
    if (data.playerId === player?.id) {
      setLastEvent({ type: 'spinout', ...data });
      setTimeout(() => setLastEvent(null), 3000);
    }
  }, [player?.id]);

  const onTrashTalkReceived = useCallback((data) => {
    setLastEvent({ type: 'trash_talk', ...data });
    setTimeout(() => setLastEvent(null), 5000);
  }, []);

  const onRaceFinished = useCallback((data) => {
    setRace(null);
    setLastEvent({ type: 'race_finished', results: data.results });
  }, []);

  const onRaceStarted = useCallback((data) => {
    setRace(data.race);
    setEntries([]);
    setMyEntry(null);
  }, []);

  useSSE('mobile', player?.id, {
    onRaceUpdate,
    onPowerUp,
    onSpinout,
    onTrashTalkReceived,
    onRaceFinished,
    onRaceStarted,
  });

  if (!player) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '24px', marginBottom: '16px' }}>
          NOT REGISTERED
        </div>
        <div style={{ color: '#888', fontSize: '14px' }}>
          Scan the QR code on the TV to join the race!
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '16px' }}>
      {/* Event toast */}
      {lastEvent && (
        <div style={{
          background: lastEvent.type === 'power_up' ? '#2a5a1a' :
            lastEvent.type === 'spinout' ? '#5a1a1a' :
            lastEvent.type === 'trash_talk' ? '#1a1a5a' : '#333',
          border: '2px solid',
          borderColor: lastEvent.type === 'power_up' ? '#4a8' :
            lastEvent.type === 'spinout' ? '#e44' :
            lastEvent.type === 'trash_talk' ? '#66f' : '#888',
          padding: '12px',
          marginBottom: '12px',
          fontSize: '14px',
          fontFamily: '"Courier New", monospace',
          textAlign: 'center',
          animation: 'slideIn 0.3s ease-out',
        }}>
          {lastEvent.type === 'power_up' && `${lastEvent.emoji} ${lastEvent.label}`}
          {lastEvent.type === 'spinout' && `${lastEvent.emoji} ${lastEvent.label}`}
          {lastEvent.type === 'trash_talk' && `💬 ${lastEvent.fromName}: "${lastEvent.message}"`}
          {lastEvent.type === 'race_finished' && `🏁 RACE OVER!`}
        </div>
      )}

      {/* My Position */}
      <div style={{
        background: '#16213e',
        border: '3px solid #e94560',
        padding: '20px',
        textAlign: 'center',
        marginBottom: '16px',
      }}>
        <div style={{ color: '#888', fontSize: '11px', letterSpacing: '2px', marginBottom: '4px' }}>
          YOUR POSITION
        </div>
        <div className="pixel-text glow" style={{
          color: myEntry?.position === 1 ? '#ffd700' : '#e94560',
          fontSize: '64px',
        }}>
          {myEntry ? `P${myEntry.position}` : '--'}
        </div>
        <div style={{ color: '#aaa', fontSize: '14px', marginTop: '4px' }}>
          {player.displayName}
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        marginBottom: '16px',
      }}>
        <StatBox label="SCORE" value={myEntry ? `$${myEntry.score.toFixed(0)}` : '$0'} />
        <StatBox label="LAP" value={myEntry ? myEntry.laps + 1 : 1} />
        <StatBox label="BOOSTS" value={myEntry?.powerUps || 0} color="#4a8" />
        <StatBox label="SPINOUTS" value={myEntry?.spinouts || 0} color="#e44" />
      </div>

      {/* Mini Leaderboard */}
      <div style={{
        background: '#16213e',
        border: '1px solid #333',
        padding: '12px',
      }}>
        <div style={{ color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px', marginBottom: '8px' }}>
          STANDINGS
        </div>
        {[...entries].sort((a, b) => a.position - b.position).slice(0, 8).map(entry => (
          <div key={entry.playerId} style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '6px 0',
            borderBottom: '1px solid #222',
            fontFamily: '"Courier New", monospace',
            fontSize: '13px',
            color: entry.playerId === player.id ? '#e94560' : '#aaa',
            fontWeight: entry.playerId === player.id ? 'bold' : 'normal',
          }}>
            <span>P{entry.position} {entry.displayName}</span>
            <span>${entry.score.toFixed(0)}</span>
          </div>
        ))}
      </div>

      {/* Trash Talk button */}
      <button
        className="btn btn-secondary"
        onClick={onTrashTalkTab}
        style={{ width: '100%', marginTop: '16px', fontSize: '14px' }}
      >
        💬 TALK TRASH
      </button>

      <style>{`
        @keyframes slideIn {
          from { transform: translateY(-20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

function StatBox({ label, value, color = '#e94560' }) {
  return (
    <div style={{
      background: '#16213e',
      border: '1px solid #333',
      padding: '12px',
      textAlign: 'center',
    }}>
      <div style={{ color: '#666', fontSize: '10px', letterSpacing: '2px' }}>{label}</div>
      <div style={{ color, fontSize: '24px', fontWeight: 'bold', fontFamily: '"Courier New", monospace' }}>
        {value}
      </div>
    </div>
  );
}
