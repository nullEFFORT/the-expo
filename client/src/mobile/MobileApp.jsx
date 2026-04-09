import { useState } from 'react';
import usePlayer from '../hooks/usePlayer.js';
import Dashboard from './Dashboard.jsx';
import TrashTalk from './TrashTalk.jsx';

export default function MobileApp() {
  const { player, clearPlayer } = usePlayer();
  const [tab, setTab] = useState('dashboard'); // dashboard | trashtalk

  if (tab === 'trashtalk' && player) {
    return <TrashTalk onBack={() => setTab('dashboard')} />;
  }

  return (
    <div className="mobile-app">
      {/* Header */}
      <div style={{
        background: '#0d0d1a',
        borderBottom: '2px solid #e94560',
        padding: '12px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '16px' }}>
          SHAKE N BAKE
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

      <Dashboard onTrashTalkTab={() => setTab('trashtalk')} />
    </div>
  );
}
