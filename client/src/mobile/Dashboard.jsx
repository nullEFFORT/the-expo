import { useState, useEffect, useCallback } from 'react';
import useSSE from '../hooks/useSSE.js';
import usePlayer from '../hooks/usePlayer.jsx';
import { api } from '../utils/api.js';
import BattleRoyalePhone from './BattleRoyalePhone.jsx';

export default function Dashboard({ onTrashTalkTab }) {
  const { player } = usePlayer();
  const [entries, setEntries] = useState([]);
  const [myEntry, setMyEntry] = useState(null);
  const [race, setRace] = useState(null);
  const [lastEvent, setLastEvent] = useState(null);
  const [battleRoyaleState, setBattleRoyaleState] = useState(null);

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

  const onBattleRoyaleState = useCallback((data) => {
    setBattleRoyaleState(data.active ? data : null);
  }, []);

  useSSE('mobile', player?.id, {
    onRaceUpdate,
    onPowerUp,
    onSpinout,
    onTrashTalkReceived,
    onRaceFinished,
    onRaceStarted,
    onBattleRoyaleState,
  });

  // Battle Royale takes over the phone UI
  if (battleRoyaleState?.active) {
    return <BattleRoyalePhone runState={battleRoyaleState} />;
  }

  if (!player) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '24px', marginBottom: '16px' }}>
          NOT REGISTERED
        </div>
        <div style={{ color: '#888', fontSize: '14px' }}>
          Scan the QR code on the TV to play!
        </div>
      </div>
    );
  }

  // ─── ACTIVE RACE: pit-board view ───────────────────────────────────────────
  if (race) {
    return (
      <div style={{ padding: '16px' }}>
        {/* Corner toast — less intrusive during race */}
        {lastEvent && (
          <div style={{
            position: 'fixed',
            top: '60px',
            right: '12px',
            maxWidth: '200px',
            background: lastEvent.type === 'power_up' ? '#1a3a0a' :
              lastEvent.type === 'spinout' ? '#3a0a0a' :
              lastEvent.type === 'trash_talk' ? '#0a0a3a' : '#222',
            border: '1px solid',
            borderColor: lastEvent.type === 'power_up' ? '#4a8' :
              lastEvent.type === 'spinout' ? '#e44' :
              lastEvent.type === 'trash_talk' ? '#66f' : '#888',
            padding: '8px 10px',
            fontSize: '12px',
            fontFamily: '"Courier New", monospace',
            zIndex: 100,
            animation: 'slideIn 0.2s ease-out',
          }}>
            {lastEvent.type === 'power_up' && `${lastEvent.emoji} ${lastEvent.label}`}
            {lastEvent.type === 'spinout' && `${lastEvent.emoji} ${lastEvent.label}`}
            {lastEvent.type === 'trash_talk' && `💬 ${lastEvent.fromName}: "${lastEvent.message}"`}
          </div>
        )}

        {/* Big position */}
        <div style={{
          background: '#16213e',
          border: '3px solid #e94560',
          padding: '24px 20px 16px',
          textAlign: 'center',
          marginBottom: '12px',
        }}>
          <div style={{ color: '#888', fontSize: '10px', letterSpacing: '3px', marginBottom: '2px' }}>
            POSITION
          </div>
          <div className="pixel-text glow" style={{
            color: myEntry?.position === 1 ? '#ffd700' : '#e94560',
            fontSize: '80px',
            lineHeight: 1,
          }}>
            {myEntry ? `P${myEntry.position}` : '--'}
          </div>
          <div style={{
            color: '#fff',
            fontSize: '28px',
            fontFamily: '"Courier New", monospace',
            fontWeight: 'bold',
            marginTop: '8px',
          }}>
            {myEntry ? `$${myEntry.score.toFixed(0)}` : '$0'}
          </div>
          <div style={{ color: '#666', fontSize: '11px', marginTop: '4px' }}>
            {player.displayName}
          </div>
        </div>

        {/* Full leaderboard */}
        <div style={{
          background: '#16213e',
          border: '1px solid #333',
          padding: '12px',
        }}>
          <div style={{ color: '#e94560', fontSize: '11px', fontWeight: 'bold', letterSpacing: '2px', marginBottom: '8px' }}>
            STANDINGS
          </div>
          {[...entries].sort((a, b) => a.position - b.position).map(entry => (
            <div key={entry.playerId} style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 4px',
              borderBottom: '1px solid #1a1a2e',
              fontFamily: '"Courier New", monospace',
              fontSize: '14px',
              background: entry.playerId === player.id ? 'rgba(233,69,96,0.1)' : 'transparent',
            }}>
              <span style={{
                color: entry.playerId === player.id ? '#e94560' : '#aaa',
                fontWeight: entry.playerId === player.id ? 'bold' : 'normal',
              }}>
                <span style={{ color: '#555', marginRight: '8px', fontSize: '12px' }}>
                  P{entry.position}
                </span>
                {entry.displayName}
              </span>
              <span style={{
                color: entry.playerId === player.id ? '#fff' : '#888',
                fontWeight: entry.playerId === player.id ? 'bold' : 'normal',
              }}>
                ${entry.score.toFixed(0)}
              </span>
            </div>
          ))}
          {entries.length === 0 && (
            <div style={{ color: '#444', fontSize: '12px', textAlign: 'center', padding: '12px' }}>
              Waiting for game data...
            </div>
          )}
        </div>

        <style>{`
          @keyframes slideIn {
            from { transform: translateX(20px); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
          }
        `}</style>
      </div>
    );
  }

  // ─── NO ACTIVE RACE: full dashboard ────────────────────────────────────────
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
          animation: 'slideInTop 0.3s ease-out',
        }}>
          {lastEvent.type === 'power_up' && `${lastEvent.emoji} ${lastEvent.label}`}
          {lastEvent.type === 'spinout' && `${lastEvent.emoji} ${lastEvent.label}`}
          {lastEvent.type === 'trash_talk' && `💬 ${lastEvent.fromName}: "${lastEvent.message}"`}
          {lastEvent.type === 'race_finished' && `🏁 GAME OVER!`}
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

      {/* No race message */}
      <div style={{
        background: '#16213e',
        border: '1px solid #333',
        padding: '20px',
        textAlign: 'center',
        marginBottom: '16px',
      }}>
        <div style={{ color: '#555', fontSize: '12px', letterSpacing: '2px' }}>NO ACTIVE GAME</div>
        <div style={{ color: '#333', fontSize: '11px', marginTop: '6px' }}>Waiting for the next game to start...</div>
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
        @keyframes slideInTop {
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
