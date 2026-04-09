import { useState, useEffect } from 'react';
import usePlayer from '../hooks/usePlayer.jsx';
import { api } from '../utils/api.js';

export default function TrashTalk({ onBack }) {
  const { player } = usePlayer();
  const [messages, setMessages] = useState([]);
  const [players, setPlayers] = useState([]);
  const [targetId, setTargetId] = useState(null); // null = broadcast
  const [sent, setSent] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    api.getTrashTalkMessages().then(d => setMessages(d.messages)).catch(console.error);
    api.getAllPlayers().then(d => {
      setPlayers(d.players.filter(p => p.id !== player?.id));
    }).catch(console.error);
    api.getRecentTrashTalk().then(d => setRecent(d.messages)).catch(console.error);
  }, [player?.id]);

  const sendMessage = async (message) => {
    if (!player) return;

    try {
      await api.sendTrashTalk({
        fromPlayerId: player.id,
        toPlayerId: targetId,
        message,
      });

      setSent(message);
      setTimeout(() => setSent(null), 2000);

      // Refresh recent
      api.getRecentTrashTalk().then(d => setRecent(d.messages)).catch(() => {});
    } catch (err) {
      console.error('Failed to send trash talk:', err);
    }
  };

  return (
    <div style={{ padding: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
        <button onClick={onBack} style={{
          background: 'none',
          border: 'none',
          color: '#e94560',
          fontSize: '20px',
          cursor: 'pointer',
          padding: '4px 8px',
        }}>
          ←
        </button>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '18px', marginLeft: '8px' }}>
          TRASH TALK
        </div>
      </div>

      {/* Sent confirmation */}
      {sent && (
        <div style={{
          background: '#1a3a1a',
          border: '2px solid #4a8',
          padding: '10px',
          textAlign: 'center',
          marginBottom: '12px',
          fontSize: '13px',
          color: '#4a8',
        }}>
          SENT! 🎤🔥
        </div>
      )}

      {/* Target selector */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ color: '#888', fontSize: '11px', letterSpacing: '2px' }}>TARGET</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
          <button
            onClick={() => setTargetId(null)}
            style={{
              padding: '6px 12px',
              background: targetId === null ? '#e94560' : '#16213e',
              border: '1px solid #e94560',
              color: '#fff',
              fontSize: '12px',
              cursor: 'pointer',
              fontFamily: '"Courier New", monospace',
            }}
          >
            EVERYONE
          </button>
          {players.map(p => (
            <button
              key={p.id}
              onClick={() => setTargetId(p.id)}
              style={{
                padding: '6px 12px',
                background: targetId === p.id ? '#e94560' : '#16213e',
                border: '1px solid #333',
                color: targetId === p.id ? '#fff' : '#aaa',
                fontSize: '12px',
                cursor: 'pointer',
                fontFamily: '"Courier New", monospace',
              }}
            >
              {p.display_name}
            </button>
          ))}
        </div>
      </div>

      {/* Message list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '24px' }}>
        {messages.map((msg, idx) => (
          <button
            key={idx}
            onClick={() => sendMessage(msg)}
            style={{
              padding: '12px',
              background: '#16213e',
              border: '1px solid #333',
              color: '#ddd',
              fontSize: '13px',
              fontFamily: '"Courier New", monospace',
              textAlign: 'left',
              cursor: 'pointer',
              transition: 'all 0.1s',
            }}
            onMouseOver={e => e.target.style.borderColor = '#e94560'}
            onMouseOut={e => e.target.style.borderColor = '#333'}
          >
            {msg}
          </button>
        ))}
      </div>

      {/* Recent trash talk */}
      {recent.length > 0 && (
        <>
          <div style={{ color: '#888', fontSize: '11px', letterSpacing: '2px', marginBottom: '8px' }}>
            RECENT
          </div>
          {recent.slice(0, 10).map((tt, idx) => (
            <div key={idx} style={{
              fontSize: '12px',
              color: '#666',
              padding: '4px 0',
              borderBottom: '1px solid #1a1a2e',
              fontFamily: '"Courier New", monospace',
            }}>
              <span style={{ color: '#e94560' }}>{tt.from_name}</span>
              {' → '}
              <span style={{ color: '#888' }}>{tt.to_name || 'ALL'}</span>
              {': '}
              <span style={{ color: '#aaa' }}>"{tt.message}"</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
