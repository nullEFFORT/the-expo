import { useState, useEffect, useCallback } from 'react';

const API = '/api';

const RACE_TYPES = [
  { value: 'total_revenue', label: 'Dollar Dash — Total Revenue' },
  { value: 'check_count', label: 'Check Race — Most Checks' },
  { value: 'dessert_count', label: 'Dessert Derby — Most Desserts' },
  { value: 'coke_count', label: 'The Coke 500 — Most Soft Drinks' },
  { value: 'item_count', label: 'Item Rush — Most Items Sold' },
];

export default function AdminApp() {
  const [pin, setPin] = useState('');
  const [authed, setAuthed] = useState(false);
  const [status, setStatus] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Race form
  const [raceName, setRaceName] = useState('');
  const [raceType, setRaceType] = useState('total_revenue');
  const [lapThreshold, setLapThreshold] = useState(200);
  const [layoutMode, setLayoutMode] = useState('hero_grid');

  // Config form
  const [toastClientId, setToastClientId] = useState('');
  const [toastClientSecret, setToastClientSecret] = useState('');
  const [toastGuid, setToastGuid] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [domain, setDomain] = useState('');
  const [newPin, setNewPin] = useState('');

  const headers = { 'Content-Type': 'application/json', 'X-Admin-Pin': pin };

  const flash = (msg) => { setMessage(msg); setTimeout(() => setMessage(''), 3000); };
  const flashError = (msg) => { setError(msg); setTimeout(() => setError(''), 5000); };

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/status`);
      setStatus(await res.json());
    } catch {}
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/config`, { headers });
      if (res.ok) {
        const cfg = await res.json();
        setConfig(cfg);
        setToastGuid(cfg.toastRestaurantGuid || '');
        setWebhookSecret(cfg.webhookSecret || '');
        setDomain(cfg.domain || '');
      }
    } catch {}
  }, [pin]);

  useEffect(() => { loadStatus(); const t = setInterval(loadStatus, 10000); return () => clearInterval(t); }, [loadStatus]);

  const handleLogin = async () => {
    const res = await fetch(`${API}/admin/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (res.ok) {
      setAuthed(true);
      loadConfig();
    } else {
      flashError('Wrong PIN');
    }
  };

  const startRace = async () => {
    if (!raceName.trim()) { flashError('Enter a race name'); return; }
    const res = await fetch(`${API}/admin/races/start`, {
      method: 'POST', headers,
      body: JSON.stringify({ name: raceName, raceType, lapThreshold, layoutMode }),
    });
    if (res.ok) {
      flash('Race started!');
      setRaceName('');
      loadStatus();
    } else {
      const err = await res.json();
      flashError(err.error);
    }
  };

  const finishRace = async () => {
    const res = await fetch(`${API}/admin/races/finish`, { method: 'POST', headers });
    if (res.ok) {
      flash('Race finished!');
      loadStatus();
    } else {
      const err = await res.json();
      flashError(err.error);
    }
  };

  const saveConfig = async () => {
    const body = {};
    if (toastClientId) body.toastClientId = toastClientId;
    if (toastClientSecret) body.toastClientSecret = toastClientSecret;
    if (toastGuid) body.toastRestaurantGuid = toastGuid;
    if (webhookSecret) body.webhookSecret = webhookSecret;
    if (domain) body.domain = domain;
    if (newPin) body.adminPin = newPin;

    const res = await fetch(`${API}/admin/config`, { method: 'PATCH', headers, body: JSON.stringify(body) });
    if (res.ok) {
      flash('Config saved!');
      if (newPin) { setPin(newPin); setNewPin(''); }
      loadConfig();
    } else {
      flashError('Save failed');
    }
  };

  // Login screen
  if (!authed) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h1 style={styles.title}>🏁 THE EXPO</h1>
          <h2 style={styles.subtitle}>ADMIN</h2>

          {status && (
            <div style={styles.statusBar}>
              <span>Race: {status.hasActiveRace ? `✅ ${status.race.name}` : '⏸ None'}</span>
              <span>Players: {status.playerCount}</span>
              <span>Clients: {status.clients.total}</span>
            </div>
          )}

          <input
            type="password"
            value={pin}
            onChange={e => setPin(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            placeholder="Enter PIN"
            style={styles.input}
            autoFocus
          />
          <button onClick={handleLogin} style={styles.btnPrimary}>ENTER</button>
          {error && <div style={styles.error}>{error}</div>}
        </div>
      </div>
    );
  }

  // Admin dashboard
  return (
    <div className="mobile-app" style={{ padding: '16px', maxWidth: '600px', margin: '0 auto' }}>
      <h1 style={styles.title}>🏁 ADMIN</h1>

      {message && <div style={styles.success}>{message}</div>}
      {error && <div style={styles.error}>{error}</div>}

      {/* Race Control */}
      <Section title="RACE CONTROL">
        {status?.hasActiveRace ? (
          <div>
            <div style={styles.infoRow}>
              <span style={{ color: '#4a8' }}>● ACTIVE</span>
              <span>{status.race.name}</span>
              <span>{status.race.playerCount} racers</span>
            </div>
            <button onClick={finishRace} style={{ ...styles.btnPrimary, background: '#c44', borderColor: '#f66', marginTop: '12px' }}>
              🏁 END RACE
            </button>
          </div>
        ) : (
          <div>
            <label style={styles.label}>Race Name</label>
            <input value={raceName} onChange={e => setRaceName(e.target.value)} placeholder="Dinner Dollar Dash" style={styles.input} />

            <label style={styles.label}>Race Type</label>
            <select value={raceType} onChange={e => setRaceType(e.target.value)} style={styles.input}>
              {RACE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>

            <label style={styles.label}>Lap Threshold ($)</label>
            <input type="number" value={lapThreshold} onChange={e => setLapThreshold(parseInt(e.target.value) || 200)} style={styles.input} />

            <label style={styles.label}>TV Layout</label>
            <select value={layoutMode} onChange={e => setLayoutMode(e.target.value)} style={styles.input}>
              <option value="hero_grid">Hero + Grid (1st place big)</option>
              <option value="auto_grid">Auto Grid (equal tiles)</option>
            </select>

            <button onClick={startRace} style={styles.btnPrimary}>🚦 START RACE</button>
          </div>
        )}
      </Section>

      {/* Live Stats */}
      <Section title="LIVE STATS">
        <div style={styles.statsGrid}>
          <StatBox label="TV Screens" value={status?.clients.tv || 0} />
          <StatBox label="Phones" value={status?.clients.mobile || 0} />
          <StatBox label="Total Players" value={status?.playerCount || 0} />
          <StatBox label="Active Racers" value={status?.race?.playerCount || 0} />
        </div>
      </Section>

      {/* Toast Configuration */}
      <Section title="TOAST POS CONFIG">
        <label style={styles.label}>Client ID</label>
        <input value={toastClientId} onChange={e => setToastClientId(e.target.value)}
          placeholder={config?.toastClientId || 'Enter Toast Client ID'} style={styles.input} />

        <label style={styles.label}>Client Secret</label>
        <input type="password" value={toastClientSecret} onChange={e => setToastClientSecret(e.target.value)}
          placeholder={config?.toastClientSecret || 'Enter Toast Client Secret'} style={styles.input} />

        <label style={styles.label}>Restaurant GUID</label>
        <input value={toastGuid} onChange={e => setToastGuid(e.target.value)} style={styles.input} />

        <label style={styles.label}>Webhook Secret (optional)</label>
        <input value={webhookSecret} onChange={e => setWebhookSecret(e.target.value)} style={styles.input} />

        {config?.webhookUrl && (
          <div style={{ ...styles.infoBox, marginTop: '12px' }}>
            <label style={styles.label}>Webhook URL (give to Toast)</label>
            <code style={styles.code}>{config.webhookUrl}</code>
          </div>
        )}
      </Section>

      {/* General Settings */}
      <Section title="SETTINGS">
        <label style={styles.label}>Domain</label>
        <input value={domain} onChange={e => setDomain(e.target.value)} style={styles.input} />

        <label style={styles.label}>Change Admin PIN</label>
        <input type="password" value={newPin} onChange={e => setNewPin(e.target.value)} placeholder="New PIN" style={styles.input} />
      </Section>

      <button onClick={saveConfig} style={{ ...styles.btnPrimary, marginTop: '20px', marginBottom: '40px' }}>
        💾 SAVE ALL SETTINGS
      </button>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={styles.section}>
      <div style={styles.sectionTitle}>{title}</div>
      {children}
    </div>
  );
}

function StatBox({ label, value }) {
  return (
    <div style={styles.statBox}>
      <div style={{ color: '#888', fontSize: '10px', letterSpacing: '2px' }}>{label}</div>
      <div style={{ color: '#e94560', fontSize: '24px', fontWeight: 'bold' }}>{value}</div>
    </div>
  );
}

const styles = {
  container: {
    width: '100%', height: '100%', display: 'flex',
    alignItems: 'center', justifyContent: 'center', background: '#0d0d1a',
  },
  card: {
    background: '#16213e', border: '2px solid #e94560', padding: '32px',
    width: '340px', textAlign: 'center',
  },
  title: {
    color: '#e94560', fontSize: '24px', fontFamily: '"Courier New", monospace',
    fontWeight: 'bold', letterSpacing: '2px', margin: '0 0 4px',
  },
  subtitle: {
    color: '#888', fontSize: '14px', fontFamily: '"Courier New", monospace',
    letterSpacing: '4px', margin: '0 0 20px',
  },
  input: {
    width: '100%', padding: '10px', background: '#1a1a2e', border: '2px solid #333',
    color: '#fff', fontSize: '14px', fontFamily: '"Courier New", monospace',
    marginBottom: '12px', outline: 'none', boxSizing: 'border-box',
  },
  label: {
    display: 'block', color: '#e94560', fontSize: '11px', fontWeight: 'bold',
    letterSpacing: '2px', marginBottom: '4px', fontFamily: '"Courier New", monospace',
  },
  btnPrimary: {
    width: '100%', padding: '12px', background: '#e94560', color: '#fff',
    border: '3px solid #ff6b81', fontSize: '16px', fontWeight: 'bold',
    fontFamily: '"Courier New", monospace', letterSpacing: '2px', cursor: 'pointer',
  },
  error: {
    background: '#3a1a1a', border: '1px solid #e44', color: '#f88',
    padding: '8px', marginTop: '8px', fontSize: '13px', fontFamily: '"Courier New", monospace',
  },
  success: {
    background: '#1a3a1a', border: '1px solid #4a8', color: '#8f8',
    padding: '8px', marginBottom: '12px', fontSize: '13px', fontFamily: '"Courier New", monospace',
  },
  section: {
    background: '#16213e', border: '1px solid #333', padding: '16px',
    marginTop: '16px',
  },
  sectionTitle: {
    color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px',
    marginBottom: '12px', fontFamily: '"Courier New", monospace',
  },
  statusBar: {
    display: 'flex', justifyContent: 'space-between', background: '#0d0d1a',
    padding: '8px', fontSize: '11px', color: '#888', marginBottom: '16px',
    fontFamily: '"Courier New", monospace',
  },
  infoRow: {
    display: 'flex', justifyContent: 'space-between', padding: '8px',
    background: '#0d0d1a', fontSize: '13px', color: '#aaa',
    fontFamily: '"Courier New", monospace',
  },
  statsGrid: {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px',
  },
  statBox: {
    background: '#0d0d1a', padding: '12px', textAlign: 'center',
    fontFamily: '"Courier New", monospace',
  },
  infoBox: {
    background: '#0d0d1a', padding: '12px',
  },
  code: {
    display: 'block', color: '#4a8', fontSize: '11px', wordBreak: 'break-all',
    marginTop: '4px', fontFamily: '"Courier New", monospace',
  },
};
