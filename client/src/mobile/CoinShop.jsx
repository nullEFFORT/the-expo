import { useState, useEffect } from 'react';
import usePlayer from '../hooks/usePlayer.js';
import { api } from '../utils/api.js';

export default function CoinShop() {
  const { player } = usePlayer();
  const [balance, setBalance] = useState(null);
  const [prizes, setPrizes] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!player) return;
    Promise.all([
      api.getCoinBalance(player.id),
      api.getPrizes(),
      api.getRedemptions(player.id),
    ]).then(([bal, prz, red]) => {
      setBalance(bal.balance ?? bal.coins ?? 0);
      setPrizes(prz.prizes || prz || []);
      setRedemptions(red.redemptions || red || []);
    }).catch(console.error).finally(() => setLoading(false));
  }, [player?.id]);

  const handleRedeem = async (prize) => {
    if (!player) return;
    setRedeeming(prize.id);
    setMessage(null);
    try {
      await api.redeemPrize(player.id, prize.id);
      setBalance(prev => prev - prize.cost);
      setMessage({ type: 'success', text: `Redeemed: ${prize.name}! Check with your manager.` });
      // Refresh redemptions
      const red = await api.getRedemptions(player.id);
      setRedemptions(red.redemptions || red || []);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Redemption failed.' });
    } finally {
      setRedeeming(null);
    }
  };

  if (!player) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <div style={{ color: '#e94560', fontSize: '18px', fontFamily: '"Courier New", monospace' }}>
          Join a race to access the shop.
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center', color: '#555', fontFamily: '"Courier New", monospace' }}>
        Loading shop...
      </div>
    );
  }

  return (
    <div style={{ padding: '16px' }}>
      {/* Balance */}
      <div style={{
        background: '#16213e',
        border: '3px solid #e94560',
        padding: '16px 20px',
        textAlign: 'center',
        marginBottom: '20px',
      }}>
        <div style={{ color: '#888', fontSize: '10px', letterSpacing: '3px', marginBottom: '4px' }}>
          YOUR BALANCE
        </div>
        <div className="pixel-text glow" style={{ color: '#ffd700', fontSize: '48px' }}>
          💰 {balance ?? '--'}
        </div>
        <div style={{ color: '#555', fontSize: '11px', marginTop: '4px', fontFamily: '"Courier New", monospace' }}>
          COINS
        </div>
      </div>

      {/* Feedback message */}
      {message && (
        <div style={{
          background: message.type === 'success' ? '#1a3a0a' : '#3a0a0a',
          border: `2px solid ${message.type === 'success' ? '#4a8' : '#e44'}`,
          padding: '12px',
          marginBottom: '16px',
          fontFamily: '"Courier New", monospace',
          fontSize: '13px',
          textAlign: 'center',
          color: message.type === 'success' ? '#8f8' : '#f88',
        }}>
          {message.text}
        </div>
      )}

      {/* Prize grid */}
      <div style={{ color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px', marginBottom: '12px' }}>
        PRIZE CATALOG
      </div>

      {prizes.length === 0 ? (
        <div style={{
          background: '#16213e',
          border: '1px solid #333',
          padding: '24px',
          textAlign: 'center',
          color: '#444',
          fontFamily: '"Courier New", monospace',
          fontSize: '13px',
          marginBottom: '20px',
        }}>
          No prizes available yet.
          <div style={{ fontSize: '11px', marginTop: '8px', color: '#333' }}>Check back after your next race.</div>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '10px',
          marginBottom: '24px',
        }}>
          {prizes.map(prize => {
            const canAfford = balance !== null && balance >= prize.cost;
            const isRedeeming = redeeming === prize.id;
            return (
              <div key={prize.id} style={{
                background: '#16213e',
                border: '1px solid #333',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}>
                {/* Prize image or placeholder */}
                <div style={{
                  width: '100%',
                  height: '60px',
                  background: '#0d0d1a',
                  border: '1px solid #222',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '28px',
                }}>
                  {prize.emoji || prize.image_url
                    ? (prize.image_url
                        ? <img src={prize.image_url} alt={prize.name} style={{ maxHeight: '56px', maxWidth: '100%' }} />
                        : prize.emoji)
                    : '🎁'}
                </div>
                <div style={{
                  color: '#fff',
                  fontSize: '12px',
                  fontFamily: '"Courier New", monospace',
                  fontWeight: 'bold',
                }}>
                  {prize.name}
                </div>
                {prize.description && (
                  <div style={{ color: '#666', fontSize: '10px', fontFamily: '"Courier New", monospace' }}>
                    {prize.description}
                  </div>
                )}
                <div style={{ color: '#ffd700', fontSize: '13px', fontFamily: '"Courier New", monospace' }}>
                  💰 {prize.cost}
                </div>
                <button
                  onClick={() => handleRedeem(prize)}
                  disabled={!canAfford || isRedeeming}
                  style={{
                    padding: '8px',
                    background: canAfford ? '#e94560' : '#333',
                    border: 'none',
                    color: canAfford ? '#fff' : '#555',
                    cursor: canAfford ? 'pointer' : 'not-allowed',
                    fontFamily: '"Courier New", monospace',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    letterSpacing: '1px',
                    opacity: isRedeeming ? 0.6 : 1,
                  }}
                >
                  {isRedeeming ? 'REDEEMING...' : canAfford ? 'REDEEM' : 'NEED MORE COINS'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Redemption history */}
      <div style={{ color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px', marginBottom: '10px' }}>
        REDEMPTION HISTORY
      </div>
      <div style={{
        background: '#16213e',
        border: '1px solid #333',
        padding: '12px',
      }}>
        {redemptions.length === 0 ? (
          <div style={{ color: '#444', fontSize: '12px', fontFamily: '"Courier New", monospace', textAlign: 'center', padding: '8px' }}>
            No redemptions yet.
          </div>
        ) : (
          redemptions.map((r, i) => (
            <div key={r.id || i} style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 0',
              borderBottom: i < redemptions.length - 1 ? '1px solid #222' : 'none',
              fontFamily: '"Courier New", monospace',
              fontSize: '12px',
            }}>
              <div>
                <div style={{ color: '#aaa' }}>{r.prize_name || r.prizeName || 'Unknown prize'}</div>
                <div style={{ color: '#555', fontSize: '10px' }}>
                  {r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}
                </div>
              </div>
              <div style={{
                padding: '3px 8px',
                fontSize: '10px',
                background: r.status === 'fulfilled' ? '#1a3a0a' : '#3a2a0a',
                color: r.status === 'fulfilled' ? '#4a8' : '#fa8',
                border: `1px solid ${r.status === 'fulfilled' ? '#4a8' : '#fa8'}`,
                letterSpacing: '1px',
              }}>
                {(r.status || 'pending').toUpperCase()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
