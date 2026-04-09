import { useState, useEffect } from 'react';
import usePlayer from '../hooks/usePlayer.jsx';
import Dashboard from './Dashboard.jsx';
import TrashTalk from './TrashTalk.jsx';
import CoinShop from './CoinShop.jsx';
import AuthGate from './AuthGate.jsx';
import GameVoting from './GameVoting.jsx';
import BossRaidHUD from './BossRaidHUD.jsx';
import { api } from '../utils/api.js';

function RaceOrLobbyView({ onTrashTalkTab }) {
  const [hasActiveRace, setHasActiveRace] = useState(null);

  useEffect(() => {
    let mounted = true;
    const check = () => {
      api.getCurrentRace().then(data => {
        if (mounted) setHasActiveRace(!!data.race);
      }).catch(() => {});
    };
    check();
    const t = setInterval(check, 5000);
    return () => { mounted = false; clearInterval(t); };
  }, []);

  if (hasActiveRace === null) return null;
  if (hasActiveRace) return <Dashboard onTrashTalkTab={onTrashTalkTab} />;
  return <GameVoting />;
}

const TABS = [
  { id: 'race', label: '🏁 PLAY' },
  { id: 'shop', label: '🛒 SHOP' },
];

export default function MobileApp() {
  const { player, isLoggedIn } = usePlayer();
  const [tab, setTab] = useState('race');
  const [showTrashTalk, setShowTrashTalk] = useState(false);
  const [bossRaidActive, setBossRaidActive] = useState(false);

  // Poll for active Boss Raid
  useEffect(() => {
    if (!isLoggedIn) return;
    let mounted = true;
    const check = () => {
      api.getBossRaidState()
        .then(data => { if (mounted) setBossRaidActive(!!data?.active); })
        .catch(() => {});
    };
    check();
    const t = setInterval(check, 8000);
    return () => { mounted = false; clearInterval(t); };
  }, [isLoggedIn]);

  if (showTrashTalk && player) {
    return <TrashTalk onBack={() => setShowTrashTalk(false)} />;
  }

  // Not logged in → show login/create flow (lobby entry point)
  if (!isLoggedIn) {
    return <AuthGate />;
  }

  // Boss Raid active and player logged in → full-screen HUD (shop still accessible via overlay)
  if (bossRaidActive && player) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
        {/* Slim header */}
        <div style={{
          background: '#0d0d1a',
          borderBottom: '2px solid #7c4dff',
          padding: '8px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
        }}>
          <div className="pixel-text" style={{ color: '#7c4dff', fontSize: '14px', letterSpacing: 2 }}>
            THE EXPO
          </div>
          <div style={{ color: '#888', fontSize: '11px', fontFamily: '"Courier New", monospace', letterSpacing: 2 }}>
            BOSS RAID
          </div>
        </div>
        {tab === 'shop' ? (
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <div style={{ padding: '8px 12px', background: '#0d0d1a', borderBottom: '1px solid #222' }}>
              <button
                onClick={() => setTab('raid')}
                style={{
                  background: 'transparent',
                  border: '1px solid #333',
                  color: '#7c4dff',
                  padding: '4px 12px',
                  cursor: 'pointer',
                  fontFamily: '"Courier New", monospace',
                  fontSize: 11,
                }}
              >
                ← BACK TO RAID
              </button>
            </div>
            <CoinShop />
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <BossRaidHUD onOpenShop={() => setTab('shop')} />
          </div>
        )}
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
          <RaceOrLobbyView onTrashTalkTab={() => setShowTrashTalk(true)} />
        )}
        {tab === 'shop' && (
          <CoinShop />
        )}
      </div>
    </div>
  );
}
