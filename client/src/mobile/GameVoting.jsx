import { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api.js';
import useSSE from '../hooks/useSSE.js';
import usePlayer from '../hooks/usePlayer.jsx';

export default function GameVoting({ onRaceStarted }) {
  const { player } = usePlayer();
  const [games, setGames] = useState([]);
  const [myVoteId, setMyVoteId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);

  const loadGames = useCallback(async () => {
    try {
      const data = await api.getGames();
      setGames(data.games || data || []);
    } catch {
      // Keep existing state on error
    }
  }, []);

  const loadMyVote = useCallback(async () => {
    try {
      const data = await api.getMyVote();
      setMyVoteId(data.gameId || null);
    } catch {
      // No vote yet
    }
  }, []);

  useEffect(() => {
    Promise.all([loadGames(), loadMyVote()]).finally(() => setLoading(false));
  }, [loadGames, loadMyVote]);

  const handleVote = async (gameId) => {
    if (voting) return;
    setVoting(true);
    try {
      await api.castVote(gameId);
      setMyVoteId(gameId);
      await loadGames(); // Refresh vote counts
    } catch {
      // Ignore — player may have already voted
    } finally {
      setVoting(false);
    }
  };

  useSSE('mobile', player?.id, {
    onVoteUpdate: () => loadGames(),
    onRaceStarted: (data) => onRaceStarted?.(data),
  });

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', fontFamily: '"Courier New", monospace', color: '#888' }}>
        Loading game modes...
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', maxWidth: '420px', margin: '0 auto' }}>
      <div style={{
        color: '#e94560',
        fontSize: '12px',
        letterSpacing: '3px',
        textAlign: 'center',
        marginBottom: '6px',
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
      }}>
        VOTE FOR GAME MODE
      </div>
      <div style={{
        color: '#555',
        fontSize: '11px',
        textAlign: 'center',
        marginBottom: '24px',
        fontFamily: '"Courier New", monospace',
      }}>
        Tap a game to cast your vote
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
        {games.map(game => {
          const isMyVote = myVoteId === game.id;
          const isAvailable = game.available !== false;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => isAvailable && handleVote(game.id)}
              disabled={!isAvailable || voting}
              style={{
                padding: '16px',
                background: isMyVote ? 'rgba(233,69,96,0.15)' : '#16213e',
                border: `2px solid ${isMyVote ? '#e94560' : '#333'}`,
                color: '#fff',
                cursor: isAvailable ? 'pointer' : 'default',
                fontFamily: '"Courier New", monospace',
                textAlign: 'left',
                position: 'relative',
                opacity: !isAvailable ? 0.6 : 1,
                transition: 'border-color 0.15s, background 0.15s',
              }}
            >
              {!isAvailable && (
                <div style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  background: '#333',
                  color: '#888',
                  fontSize: '9px',
                  padding: '2px 6px',
                  letterSpacing: '1px',
                }}>
                  COMING SOON
                </div>
              )}

              {isMyVote && (
                <div style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  color: '#e94560',
                  fontSize: '11px',
                  letterSpacing: '1px',
                }}>
                  ✓ YOUR VOTE
                </div>
              )}

              <div style={{ fontSize: '28px', marginBottom: '6px' }}>{game.icon || '🎮'}</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '4px' }}>{game.name}</div>
              <div style={{ fontSize: '12px', color: '#aaa', marginBottom: '8px' }}>{game.description}</div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '8px', height: '8px',
                  background: isMyVote ? '#e94560' : '#555',
                  borderRadius: '50%',
                }} />
                <span style={{ color: '#888', fontSize: '11px' }}>
                  {game.voteCount || 0} vote{game.voteCount !== 1 ? 's' : ''}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div style={{
        textAlign: 'center',
        color: '#555',
        fontSize: '12px',
        fontFamily: '"Courier New", monospace',
        letterSpacing: '1px',
        borderTop: '1px solid #222',
        paddingTop: '20px',
      }}>
        ⏳ WAITING FOR MANAGER TO START THE GAME...
      </div>
    </div>
  );
}
