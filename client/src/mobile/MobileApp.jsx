import { useState } from 'react';
import usePlayer from '../hooks/usePlayer.js';
import Dashboard from './Dashboard.jsx';
import TrashTalk from './TrashTalk.jsx';
import CoinShop from './CoinShop.jsx';

const TABS = [
  { id: 'race', label: '🏁 RACE' },
  { id: 'shop', label: '🛒 SHOP' },
];

export default function MobileApp() {
  const { player, isLoggedIn } = usePlayer();
  const [tab, setTab] = useState('race');
  const [showTrashTalk, setShowTrashTalk] = useState(false);

  if (showTrashTalk && player) {
    return <TrashTalk onBack={() => setShowTrashTalk(false)} />;
  }

  if (!isLoggedIn) {
    return (
      <div className="mobile-app" style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        minHeight: '100dvh', padding: '40px 20px', textAlign: 'center',
      }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '28px', marginBottom: '12px' }}>
          THE EXPO
        </div>
        <div style={{ color: '#555', fontSize: '14px', fontFamily: '"Courier New", monospace', lineHeight: '1.6' }}>
          Scan the race QR code<br />to get started.
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-app" style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      {/* Header */}
      <div style={{
        background: '#0d0d1a',
        borderBottom: '2px solid #e94560',
        padding: '10px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexShrink: 0,
      }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '16px' }}>
          THE EXPO
        </div>
        {player && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '10px',
              height: '10px',
              background: player.colorScheme,
              border: '1px solid rgba(255,255,255,0.3)',
            }} />
            <span style={{ color: '#aaa', fontSize: '12px', fontFamily: '"Courier New", monospace' }}>
              {player.displayName}
            </span>
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div style={{
        display: 'flex',
        background: '#0d0d1a',
        borderBottom: '1px solid #222',
        flexShrink: 0,
      }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1,
              padding: '10px',
              background: tab === t.id ? '#16213e' : 'transparent',
              border: 'none',
              borderBottom: tab === t.id ? '2px solid #e94560' : '2px solid transparent',
              color: tab === t.id ? '#e94560' : '#555',
              cursor: 'pointer',
              fontFamily: '"Courier New", monospace',
              fontSize: '12px',
              fontWeight: tab === t.id ? 'bold' : 'normal',
              letterSpacing: '1px',
              transition: 'color 0.15s, border-color 0.15s',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {tab === 'race' && (
          <Dashboard onTrashTalkTab={() => setShowTrashTalk(true)} />
        )}
        {tab === 'shop' && (
          <CoinShop />
        )}
      </div>
    </div>
  );
}
