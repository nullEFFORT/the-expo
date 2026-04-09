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

  // Employee roster
  const [employees, setEmployees] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');

  // Prize management
  const [prizes, setPrizes] = useState([]);
  const [newPrize, setNewPrize] = useState({ name: '', description: '', costCoins: '', imageUrl: '', quantityAvailable: '-1' });
  const [editingPrize, setEditingPrize] = useState(null); // { id, name, description, costCoins, imageUrl, quantityAvailable }

  // Redemptions
  const [redemptions, setRedemptions] = useState([]);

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

  const loadPrizes = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/prizes`, { headers });
      if (res.ok) setPrizes(await res.json());
    } catch {}
  }, [pin]);

  const loadRedemptions = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/redemptions`, { headers });
      if (res.ok) setRedemptions(await res.json());
    } catch {}
  }, [pin]);

  const loadEmployees = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/employees`, { headers });
      if (res.ok) setEmployees(await res.json());
    } catch {}
  }, [pin]);

  const syncFromToast = async () => {
    setSyncing(true);
    try {
      const res = await fetch(`${API}/admin/employees/sync`, { method: 'POST', headers });
      if (res.ok) {
        const data = await res.json();
        setLastSync(new Date());
        await loadEmployees();
        flash(`Synced ${data.count ?? data.employees?.length ?? '?'} employees`);
      } else {
        const err = await res.json();
        flashError(err.error || 'Sync failed');
      }
    } catch {
      flashError('Sync request failed');
    }
    setSyncing(false);
  };

  useEffect(() => { loadStatus(); const t = setInterval(loadStatus, 10000); return () => clearInterval(t); }, [loadStatus]);

  const handleLogin = async () => {
    const res = await fetch(`${API}/admin/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (res.ok) {
      setAuthed(true);
      loadConfig();
      loadPrizes();
      loadRedemptions();
      loadEmployees();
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

  const createPrize = async () => {
    if (!newPrize.name.trim()) { flashError('Prize name required'); return; }
    if (!newPrize.costCoins || isNaN(Number(newPrize.costCoins))) { flashError('Valid coin cost required'); return; }
    const body = {
      name: newPrize.name.trim(),
      description: newPrize.description.trim(),
      costCoins: parseInt(newPrize.costCoins),
      imageUrl: newPrize.imageUrl.trim() || null,
      quantityAvailable: parseInt(newPrize.quantityAvailable) || -1,
    };
    const res = await fetch(`${API}/admin/prizes`, { method: 'POST', headers, body: JSON.stringify(body) });
    if (res.ok) {
      flash('Prize created!');
      setNewPrize({ name: '', description: '', costCoins: '', imageUrl: '', quantityAvailable: '-1' });
      loadPrizes();
    } else {
      flashError('Failed to create prize');
    }
  };

  const saveEditPrize = async () => {
    if (!editingPrize) return;
    const body = {
      name: editingPrize.name,
      description: editingPrize.description,
      costCoins: parseInt(editingPrize.costCoins),
      imageUrl: editingPrize.imageUrl || null,
      quantityAvailable: parseInt(editingPrize.quantityAvailable),
    };
    const res = await fetch(`${API}/admin/prizes/${editingPrize.id}`, { method: 'PATCH', headers, body: JSON.stringify(body) });
    if (res.ok) {
      flash('Prize updated!');
      setEditingPrize(null);
      loadPrizes();
    } else {
      flashError('Failed to update prize');
    }
  };

  const deletePrize = async (id) => {
    const res = await fetch(`${API}/admin/prizes/${id}`, { method: 'DELETE', headers });
    if (res.ok) {
      flash('Prize removed');
      loadPrizes();
    } else {
      flashError('Failed to delete prize');
    }
  };

  const fulfillRedemption = async (id) => {
    const res = await fetch(`${API}/admin/redemptions/${id}/fulfill`, { method: 'POST', headers });
    if (res.ok) {
      flash('Redemption fulfilled!');
      loadRedemptions();
    } else {
      flashError('Failed to fulfill redemption');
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

      <button onClick={saveConfig} style={{ ...styles.btnPrimary, marginTop: '20px', marginBottom: '8px' }}>
        💾 SAVE ALL SETTINGS
      </button>

      {/* Employee Roster */}
      <Section title="EMPLOYEE ROSTER">
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
          <button onClick={syncFromToast} disabled={syncing} style={{ ...styles.btnPrimary, flex: 1, padding: '10px', fontSize: '13px' }}>
            {syncing ? 'Syncing...' : '🔄 SYNC FROM TOAST'}
          </button>
        </div>
        {lastSync && (
          <div style={{ color: '#555', fontSize: '11px', fontFamily: '"Courier New", monospace', marginBottom: '10px' }}>
            Last synced: {Math.round((Date.now() - lastSync.getTime()) / 60000) < 1
              ? 'just now'
              : `${Math.round((Date.now() - lastSync.getTime()) / 60000)} minute(s) ago`}
          </div>
        )}
        <input
          value={employeeSearch}
          onChange={e => setEmployeeSearch(e.target.value)}
          placeholder="Search employees..."
          style={{ ...styles.input, marginBottom: '10px' }}
        />
        {employees.length === 0 ? (
          <div style={{ color: '#555', fontSize: '12px', fontFamily: '"Courier New", monospace', textAlign: 'center', padding: '8px' }}>
            No employees synced yet
          </div>
        ) : (() => {
          const search = employeeSearch.toLowerCase();
          const filtered = employees
            .filter(e => {
              const name = `${e.firstName} ${e.lastName}`.toLowerCase();
              return !search || name.includes(search) || (e.playerAlias || '').toLowerCase().includes(search);
            })
            .sort((a, b) => {
              if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
              return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
            });

          if (filtered.length === 0) {
            return <div style={{ color: '#555', fontSize: '12px', fontFamily: '"Courier New", monospace', textAlign: 'center', padding: '8px' }}>No match</div>;
          }

          return filtered.map(emp => (
            <div key={emp.id} style={styles.employeeCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ color: '#fff', fontWeight: 'bold', fontFamily: '"Courier New", monospace', fontSize: '13px' }}>
                    {emp.firstName} {emp.lastName}
                    {emp.isBoh && (
                      <span style={styles.bohBadge}>🍳 BOH</span>
                    )}
                  </div>
                  {emp.jobTitles && emp.jobTitles.length > 0 && (
                    <div style={{ color: '#666', fontSize: '11px', fontFamily: '"Courier New", monospace', marginTop: '2px' }}>
                      {emp.jobTitles.join(', ')}
                    </div>
                  )}
                  {emp.claimed && (
                    <div style={{ color: '#888', fontSize: '11px', fontFamily: '"Courier New", monospace', marginTop: '2px' }}>
                      claimed by @{emp.playerAlias}
                    </div>
                  )}
                </div>
                <span style={emp.claimed ? styles.claimedBadge : styles.availableBadge}>
                  {emp.claimed ? '✅' : '⚪'}
                </span>
              </div>
            </div>
          ));
        })()}
      </Section>

      {/* Prize Management */}
      <Section title="PRIZE MANAGEMENT">
        <label style={styles.label}>CREATE NEW PRIZE</label>
        <input value={newPrize.name} onChange={e => setNewPrize(p => ({ ...p, name: e.target.value }))}
          placeholder="Prize name" style={styles.input} />
        <input value={newPrize.description} onChange={e => setNewPrize(p => ({ ...p, description: e.target.value }))}
          placeholder="Description" style={styles.input} />
        <input type="number" value={newPrize.costCoins} onChange={e => setNewPrize(p => ({ ...p, costCoins: e.target.value }))}
          placeholder="Cost in coins" style={styles.input} />
        <input value={newPrize.imageUrl} onChange={e => setNewPrize(p => ({ ...p, imageUrl: e.target.value }))}
          placeholder="Image URL (optional)" style={styles.input} />
        <input type="number" value={newPrize.quantityAvailable} onChange={e => setNewPrize(p => ({ ...p, quantityAvailable: e.target.value }))}
          placeholder="Quantity (-1 = unlimited)" style={styles.input} />
        <button onClick={createPrize} style={{ ...styles.btnPrimary, marginBottom: '16px' }}>+ ADD PRIZE</button>

        {prizes.length === 0 ? (
          <div style={{ color: '#555', fontSize: '12px', fontFamily: '"Courier New", monospace', textAlign: 'center', padding: '8px' }}>
            No prizes yet
          </div>
        ) : prizes.map(prize =>
          editingPrize?.id === prize.id ? (
            <div key={prize.id} style={styles.prizeCard}>
              <input value={editingPrize.name} onChange={e => setEditingPrize(p => ({ ...p, name: e.target.value }))} style={styles.input} />
              <input value={editingPrize.description} onChange={e => setEditingPrize(p => ({ ...p, description: e.target.value }))} style={styles.input} />
              <input type="number" value={editingPrize.costCoins} onChange={e => setEditingPrize(p => ({ ...p, costCoins: e.target.value }))} style={styles.input} />
              <input value={editingPrize.imageUrl || ''} onChange={e => setEditingPrize(p => ({ ...p, imageUrl: e.target.value }))}
                placeholder="Image URL" style={styles.input} />
              <input type="number" value={editingPrize.quantityAvailable} onChange={e => setEditingPrize(p => ({ ...p, quantityAvailable: e.target.value }))} style={styles.input} />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={saveEditPrize} style={{ ...styles.btnSmall, flex: 1, background: '#2a6', borderColor: '#4d8' }}>SAVE</button>
                <button onClick={() => setEditingPrize(null)} style={{ ...styles.btnSmall, flex: 1 }}>CANCEL</button>
              </div>
            </div>
          ) : (
            <div key={prize.id} style={styles.prizeCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: '#fff', fontSize: '14px', fontWeight: 'bold', fontFamily: '"Courier New", monospace' }}>
                    {prize.name}
                    <span style={{ marginLeft: '8px', fontSize: '10px', color: prize.active ? '#4a8' : '#666', letterSpacing: '1px' }}>
                      [{prize.active ? 'ACTIVE' : 'INACTIVE'}]
                    </span>
                  </div>
                  {prize.description && (
                    <div style={{ color: '#888', fontSize: '12px', fontFamily: '"Courier New", monospace', marginTop: '2px' }}>{prize.description}</div>
                  )}
                  <div style={{ color: '#e94560', fontSize: '12px', fontFamily: '"Courier New", monospace', marginTop: '4px' }}>
                    {prize.costCoins} coins · {prize.quantityAvailable === -1 ? 'unlimited' : `qty: ${prize.quantityAvailable}`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', marginLeft: '8px', flexShrink: 0 }}>
                  <button onClick={() => setEditingPrize({ ...prize })} style={styles.btnSmall}>EDIT</button>
                  <button onClick={() => deletePrize(prize.id)} style={{ ...styles.btnSmall, background: '#3a1a1a', borderColor: '#c44', color: '#f88' }}>DEL</button>
                </div>
              </div>
            </div>
          )
        )}
      </Section>

      {/* Pending Redemptions */}
      <Section title="PENDING REDEMPTIONS">
        <button onClick={loadRedemptions} style={{ ...styles.btnSmall, marginBottom: '12px', width: '100%' }}>↻ REFRESH</button>
        {redemptions.length === 0 ? (
          <div style={{ color: '#555', fontSize: '12px', fontFamily: '"Courier New", monospace', textAlign: 'center', padding: '8px' }}>
            No pending redemptions
          </div>
        ) : redemptions.map(r => (
          <div key={r.id} style={styles.prizeCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <div style={{ color: '#fff', fontSize: '13px', fontWeight: 'bold', fontFamily: '"Courier New", monospace' }}>
                  {r.playerName}
                </div>
                <div style={{ color: '#e94560', fontSize: '12px', fontFamily: '"Courier New", monospace', marginTop: '2px' }}>
                  {r.prizeName} · {r.coinsSpent} coins
                </div>
                <div style={{ color: '#555', fontSize: '11px', fontFamily: '"Courier New", monospace', marginTop: '2px' }}>
                  {r.redeemedAt ? new Date(r.redeemedAt).toLocaleString() : ''}
                </div>
              </div>
              <button onClick={() => fulfillRedemption(r.id)} style={{ ...styles.btnSmall, background: '#2a6', borderColor: '#4d8', color: '#fff', marginLeft: '8px', flexShrink: 0 }}>
                ✓ FULFILL
              </button>
            </div>
          </div>
        ))}
      </Section>

      <div style={{ marginBottom: '40px' }} />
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
  prizeCard: {
    background: '#0d0d1a', border: '1px solid #222', padding: '12px',
    marginBottom: '8px',
  },
  employeeCard: {
    background: '#0d0d1a', border: '1px solid #222', padding: '10px 12px',
    marginBottom: '6px',
  },
  bohBadge: {
    marginLeft: '8px', fontSize: '10px', background: '#2a1a00', color: '#f90',
    border: '1px solid #f90', padding: '1px 5px', letterSpacing: '1px',
    fontFamily: '"Courier New", monospace',
  },
  claimedBadge: {
    fontSize: '16px', flexShrink: 0,
  },
  availableBadge: {
    fontSize: '16px', flexShrink: 0, opacity: 0.4,
  },
  btnSmall: {
    padding: '6px 12px', background: '#1a1a2e', border: '2px solid #333',
    color: '#aaa', fontSize: '11px', fontWeight: 'bold',
    fontFamily: '"Courier New", monospace', letterSpacing: '1px', cursor: 'pointer',
  },
};
