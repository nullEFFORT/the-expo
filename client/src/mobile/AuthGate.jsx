import { useState } from 'react';
import Login from './Login.jsx';
import CreateAccount from './CreateAccount.jsx';

const TABS = [
  { id: 'login', label: 'LOG IN' },
  { id: 'create', label: 'NEW ACCOUNT' },
];

export default function AuthGate() {
  const [tab, setTab] = useState('login');

  return (
    <div style={{
      width: '100%',
      height: '100%',
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch',
    }}>
    <div style={{ padding: '20px', maxWidth: '420px', margin: '0 auto' }}>
      <div className="pixel-text" style={{
        color: '#e94560',
        fontSize: '28px',
        textAlign: 'center',
        marginBottom: '4px',
      }}>
        THE EXPO
      </div>
      <div style={{
        color: '#888',
        textAlign: 'center',
        fontSize: '13px',
        marginBottom: '24px',
        fontFamily: '"Courier New", monospace',
      }}>
        "If you ain't first, you're last."
      </div>

      {/* Tab bar */}
      <div style={{
        display: 'flex',
        borderBottom: '2px solid #333',
        marginBottom: '24px',
      }}>
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              flex: 1,
              padding: '10px',
              background: 'transparent',
              border: 'none',
              borderBottom: tab === t.id ? '2px solid #e94560' : '2px solid transparent',
              marginBottom: '-2px',
              color: tab === t.id ? '#e94560' : '#555',
              cursor: 'pointer',
              fontFamily: '"Courier New", monospace',
              fontSize: '12px',
              fontWeight: tab === t.id ? 'bold' : 'normal',
              letterSpacing: '1px',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'login' ? <Login /> : <CreateAccount />}
    </div>
    </div>
  );
}
