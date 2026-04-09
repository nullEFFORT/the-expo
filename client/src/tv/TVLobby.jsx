import { useEffect, useState, useCallback } from 'react';
import useSSE from '../hooks/useSSE.js';
import { api } from '../utils/api.js';
import { CharacterAvatar, useSharedWalkFrame } from '../mobile/CharacterBuilder.jsx';

const GAME_ICONS = {
  shake_n_bake: '🏎️',
  fighter: '🥊',
  boss_raid: '🐲',
};

const GAME_NAMES = {
  shake_n_bake: 'Shake N Bake',
  fighter: 'Fighter',
  boss_raid: 'Boss Raid',
};

export default function TVLobby() {
  const [qrData, setQrData] = useState(null);
  const [players, setPlayers] = useState([]);
  const [games, setGames] = useState([]);
  const [time, setTime] = useState(new Date());
  const sharedFrame = useSharedWalkFrame();

  const loadLobby = useCallback(() => {
    api.getLobbyPlayers?.().then(data => {
      setPlayers(data.players || []);
      setGames(data.games || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.getLobbyQR?.().then(setQrData).catch(() => {});
    loadLobby();
    const t = setInterval(loadLobby, 5000);
    const c = setInterval(() => setTime(new Date()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [loadLobby]);

  // Refresh on vote_update SSE
  useSSE('tv', null, {
    onVoteUpdate: () => loadLobby(),
  });

  const sortedGames = [...games].sort((a, b) => b.votes - a.votes);
  const winningGame = sortedGames[0];

  return (
    <div style={{
      width: '100%',
      height: '100%',
      background: '#0d0d1a',
      backgroundImage: 'radial-gradient(circle at 50% 30%, #1a1a3e 0%, #0d0d1a 60%)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        textAlign: 'center',
        padding: '24px 0 16px',
      }}>
        <div style={{
          color: '#e94560',
          fontSize: '64px',
          fontWeight: 'bold',
          fontFamily: '"Courier New", monospace',
          letterSpacing: '4px',
          textShadow: '0 0 20px #e94560, 0 0 40px #e94560',
        }}>
          THE EXPO
        </div>
        <div style={{
          color: '#888',
          fontSize: '18px',
          fontFamily: '"Courier New", monospace',
          marginTop: '4px',
        }}>
          Pre-shift lobby — vote for tonight's game
        </div>
      </div>

      {/* Main grid: QR | Players | Games */}
      <div style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: '320px 1fr 380px',
        gap: '20px',
        padding: '0 20px 20px',
        overflow: 'hidden',
      }}>
        {/* LEFT: QR Code */}
        <div style={{
          background: 'rgba(13, 13, 26, 0.8)',
          border: '3px solid #e94560',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
        }}>
          <div style={{
            color: '#e94560',
            fontSize: '14px',
            fontFamily: '"Courier New", monospace',
            letterSpacing: '3px',
            fontWeight: 'bold',
          }}>
            SCAN TO JOIN
          </div>
          {qrData && (
            <img src={qrData.qrDataUrl} alt="Join QR" style={{
              width: '260px',
              height: '260px',
              imageRendering: 'pixelated',
            }} />
          )}
          <div style={{
            color: '#666',
            fontSize: '11px',
            fontFamily: '"Courier New", monospace',
            textAlign: 'center',
          }}>
            Login or create your account<br />
            then vote on the game
          </div>
        </div>

        {/* CENTER: Joined Players */}
        <div style={{
          background: 'rgba(13, 13, 26, 0.6)',
          border: '2px solid #333',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}>
          <div style={{
            color: '#e94560',
            fontSize: '14px',
            fontFamily: '"Courier New", monospace',
            letterSpacing: '3px',
            fontWeight: 'bold',
            marginBottom: '16px',
            textAlign: 'center',
          }}>
            IN THE LOBBY ({players.length})
          </div>

          {players.length === 0 ? (
            <div style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#444',
              fontSize: '16px',
              fontFamily: '"Courier New", monospace',
              textAlign: 'center',
            }}>
              Waiting for racers to join...<br />
              <span style={{ fontSize: '12px' }}>Scan the QR code to enter</span>
            </div>
          ) : (
            <div style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
              gap: '16px',
              overflowY: 'auto',
              alignContent: 'start',
            }}>
              {players.map(p => (
                <div key={p.id} style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '12px',
                  background: 'rgba(255,255,255,0.03)',
                  border: `2px solid ${p.colorScheme || '#333'}`,
                  borderRadius: '4px',
                }}>
                  <CharacterAvatar config={p.characterConfig} scale={2.5} sharedFrame={sharedFrame} />
                  <div style={{
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    fontFamily: '"Courier New", monospace',
                    textAlign: 'center',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    {p.alias}
                  </div>
                  {p.votedFor && (
                    <div style={{
                      fontSize: '20px',
                      lineHeight: 1,
                    }}>
                      {GAME_ICONS[p.votedFor]}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Vote Counts */}
        <div style={{
          background: 'rgba(13, 13, 26, 0.8)',
          border: '2px solid #333',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}>
          <div style={{
            color: '#e94560',
            fontSize: '14px',
            fontFamily: '"Courier New", monospace',
            letterSpacing: '3px',
            fontWeight: 'bold',
            textAlign: 'center',
            marginBottom: '8px',
          }}>
            VOTE COUNTS
          </div>

          {sortedGames.map((g, idx) => {
            const totalVotes = sortedGames.reduce((s, x) => s + x.votes, 0);
            const pct = totalVotes > 0 ? (g.votes / totalVotes) * 100 : 0;
            const isWinning = idx === 0 && g.votes > 0;

            return (
              <div key={g.id} style={{
                background: isWinning ? 'rgba(255,215,0,0.1)' : 'rgba(255,255,255,0.03)',
                border: isWinning ? '2px solid #ffd700' : '1px solid #333',
                padding: '14px',
                opacity: g.available ? 1 : 0.5,
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '6px',
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}>
                    <span style={{ fontSize: '32px' }}>{g.icon}</span>
                    <div>
                      <div style={{
                        color: isWinning ? '#ffd700' : '#fff',
                        fontSize: '15px',
                        fontWeight: 'bold',
                        fontFamily: '"Courier New", monospace',
                      }}>
                        {g.name}
                      </div>
                      {!g.available && (
                        <div style={{
                          color: '#666',
                          fontSize: '9px',
                          letterSpacing: '1px',
                        }}>
                          COMING SOON
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{
                    color: isWinning ? '#ffd700' : '#e94560',
                    fontSize: '24px',
                    fontWeight: 'bold',
                    fontFamily: '"Courier New", monospace',
                  }}>
                    {g.votes}
                  </div>
                </div>

                {/* Vote bar */}
                <div style={{
                  height: '4px',
                  background: 'rgba(0,0,0,0.4)',
                  borderRadius: '2px',
                  overflow: 'hidden',
                }}>
                  <div style={{
                    height: '100%',
                    width: `${pct}%`,
                    background: isWinning ? '#ffd700' : '#e94560',
                    transition: 'width 0.5s ease-out',
                  }} />
                </div>
              </div>
            );
          })}

          {winningGame && winningGame.votes > 0 && (
            <div style={{
              marginTop: 'auto',
              padding: '12px',
              background: 'rgba(255,215,0,0.1)',
              border: '1px solid #ffd700',
              textAlign: 'center',
              color: '#ffd700',
              fontSize: '11px',
              fontFamily: '"Courier New", monospace',
              letterSpacing: '1px',
            }}>
              🏆 {winningGame.name.toUpperCase()} LEADS
            </div>
          )}
        </div>
      </div>

      {/* Footer: clock + status */}
      <div style={{
        padding: '12px 20px',
        background: 'rgba(0,0,0,0.6)',
        borderTop: '2px solid #e94560',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontFamily: '"Courier New", monospace',
        fontSize: '12px',
        color: '#888',
      }}>
        <div>● WAITING FOR MANAGER TO START</div>
        <div>{time.toLocaleTimeString()}</div>
      </div>
    </div>
  );
}
