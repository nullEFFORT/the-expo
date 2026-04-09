import { useState, useEffect, useCallback, useRef } from 'react';

const API = '/api';

const RACE_TYPES = [
  { value: 'total_revenue', label: 'Dollar Dash — Total Revenue' },
  { value: 'check_count', label: 'Check Race — Most Checks' },
  { value: 'dessert_count', label: 'Dessert Derby — Most Desserts' },
  { value: 'coke_count', label: 'The Coke 500 — Soft Drinks' },
  { value: 'item_count', label: 'Item Rush — Total Items' },
];

const TABS = ['SHIFT', 'HISTORY', 'PLAYERS', 'PRIZES', 'CONFIG', 'DEBUG'];

const GAME_LABELS = {
  shake_n_bake: '🏎 Shake N Bake',
  boss_raid: '🐲 Boss Raid',
  battle_royale: '⚔ Battle Royale',
};

export default function AdminApp() {
  const [pin, setPin] = useState('');
  const [authed, setAuthed] = useState(false);
  const [activeTab, setActiveTab] = useState('SHIFT');
  const [status, setStatus] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Per-tab data
  const [employees, setEmployees] = useState([]);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null); // { ok, message, raw }
  const [leaderboard, setLeaderboard] = useState([]);
  const [prizes, setPrizes] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [history, setHistory] = useState([]);
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [historyDetail, setHistoryDetail] = useState({});
  const [quests, setQuests] = useState([]);

  // Shift tab launch state
  const [selectedGame, setSelectedGame] = useState(''); // which game admin picked to launch
  const [launchRaceName, setLaunchRaceName] = useState('');
  const [launchRaceType, setLaunchRaceType] = useState('total_revenue');
  const [launchQuestId, setLaunchQuestId] = useState('');
  const [launching, setLaunching] = useState(false);

  // Config form
  const [toastClientId, setToastClientId] = useState('');
  const [toastClientSecret, setToastClientSecret] = useState('');
  const [toastGuid, setToastGuid] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [domain, setDomain] = useState('');
  const [newPin, setNewPin] = useState('');
  const [lapThreshold, setLapThreshold] = useState(200);

  // Prize form
  const [newPrize, setNewPrize] = useState({ name: '', description: '', costCoins: '', imageUrl: '', quantityAvailable: '-1' });
  const [editingPrize, setEditingPrize] = useState(null);

  // Debug
  const [toastHealth, setToastHealth] = useState(null);
  const [toastHealthLoading, setToastHealthLoading] = useState(false);
  const [sseEvents, setSseEvents] = useState([]);
  const [lastWebhook, setLastWebhook] = useState(null);
  const sseRef = useRef(null);

  const headers = { 'Content-Type': 'application/json', 'X-Admin-Pin': pin };

  const flash = (msg) => { setMessage(msg); setTimeout(() => setMessage(''), 4000); };
  const flashError = (msg) => { setError(msg); setTimeout(() => setError(''), 6000); };

  // ── Data loaders ────────────────────────────────────────────────────────────

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/status`);
      if (res.ok) setStatus(await res.json());
    } catch (e) {
      console.error('[admin] status fetch failed:', e);
    }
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
        setLapThreshold(cfg.defaultLapThreshold || 200);
      } else {
        console.error('[admin] config fetch failed:', res.status, await res.text());
      }
    } catch (e) {
      console.error('[admin] config fetch error:', e);
    }
  }, [pin]);

  const loadEmployees = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/employees`, { headers });
      const text = await res.text();
      console.log('[admin] employees raw response:', text);
      if (res.ok) {
        const d = JSON.parse(text);
        setEmployees(d.employees || d || []);
      } else {
        flashError(`Employees load failed (${res.status}): ${text}`);
      }
    } catch (e) {
      console.error('[admin] employees fetch error:', e);
      flashError(`Employees fetch error: ${e.message}`);
    }
  }, [pin]);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/players/leaderboard`, { headers });
      if (res.ok) {
        const d = await res.json();
        setLeaderboard(d.players || []);
      } else {
        console.error('[admin] leaderboard failed:', res.status, await res.text());
      }
    } catch (e) {
      console.error('[admin] leaderboard error:', e);
    }
  }, [pin]);

  const loadPrizes = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/prizes`, { headers });
      if (res.ok) {
        const d = await res.json();
        setPrizes(d.prizes || d || []);
      } else {
        console.error('[admin] prizes failed:', res.status, await res.text());
      }
    } catch (e) {
      console.error('[admin] prizes error:', e);
    }
  }, [pin]);

  const loadRedemptions = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/redemptions`, { headers });
      if (res.ok) {
        const d = await res.json();
        setRedemptions(d.redemptions || d || []);
      } else {
        console.error('[admin] redemptions failed:', res.status, await res.text());
      }
    } catch (e) {
      console.error('[admin] redemptions error:', e);
    }
  }, [pin]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/history`, { headers });
      if (res.ok) {
        const d = await res.json();
        setHistory(d.history || []);
      } else {
        console.error('[admin] history failed:', res.status, await res.text());
      }
    } catch (e) {
      console.error('[admin] history error:', e);
    }
  }, [pin]);

  const loadQuests = useCallback(async () => {
    try {
      const res = await fetch(`${API}/boss-raid/quests`);
      if (res.ok) {
        const d = await res.json();
        setQuests(d.quests || d || []);
      }
    } catch (e) {
      console.error('[admin] quests error:', e);
    }
  }, []);

  // ── Auth ─────────────────────────────────────────────────────────────────────

  const handleLogin = async () => {
    try {
      const res = await fetch(`${API}/admin/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) {
        setAuthed(true);
      } else {
        const d = await res.json().catch(() => ({}));
        flashError(d.error || 'Wrong PIN');
      }
    } catch (e) {
      flashError(`Login error: ${e.message}`);
    }
  };

  // ── Initial data load on auth ─────────────────────────────────────────────

  useEffect(() => {
    if (!authed) return;
    loadConfig();
    loadQuests();
  }, [authed]);

  useEffect(() => {
    loadStatus();
    const t = setInterval(loadStatus, 10000);
    return () => clearInterval(t);
  }, [loadStatus]);

  // Load tab data on tab switch
  useEffect(() => {
    if (!authed) return;
    if (activeTab === 'HISTORY') loadHistory();
    if (activeTab === 'PLAYERS') { loadEmployees(); loadLeaderboard(); }
    if (activeTab === 'PRIZES') { loadPrizes(); loadRedemptions(); }
    if (activeTab === 'CONFIG') loadConfig();
  }, [activeTab, authed]);

  // ── SSE for debug tab ─────────────────────────────────────────────────────

  useEffect(() => {
    if (!authed || activeTab !== 'DEBUG') return;

    const es = new EventSource(`${API}/events?type=tv`);
    sseRef.current = es;

    const handler = (e) => {
      setSseEvents(prev => [
        { type: e.type, data: e.data, time: new Date().toISOString() },
        ...prev,
      ].slice(0, 30));
    };

    const events = [
      'race_started', 'race_finished', 'race_update', 'player_joined',
      'power_up', 'spinout', 'announcer', 'vote_update', 'heartbeat',
      'boss_raid_state', 'boss_raid_encounter', 'boss_raid_damage',
      'boss_raid_area_change', 'boss_raid_narration', 'boss_raid_hero_update',
      'boss_raid_victory', 'boss_raid_defeat',
      'battle_royale_state', 'battle_royale_hp_change', 'battle_royale_elimination',
      'battle_royale_damage_tick', 'battle_royale_winner',
    ];
    events.forEach(evt => es.addEventListener(evt, handler));

    return () => { es.close(); sseRef.current = null; };
  }, [authed, activeTab]);

  // ── Shift actions ─────────────────────────────────────────────────────────

  const launchGame = async () => {
    if (!selectedGame) { flashError('Select a game to launch'); return; }
    setLaunching(true);
    try {
      const body = { gameOverride: selectedGame };
      if (selectedGame === 'shake_n_bake') {
        body.raceType = launchRaceType;
        if (launchRaceName.trim()) body.name = launchRaceName.trim();
      } else if (selectedGame === 'boss_raid') {
        if (launchQuestId) body.questId = launchQuestId;
      }

      const res = await fetch(`${API}/admin/launch-winner`, {
        method: 'POST', headers,
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (res.ok) {
        flash(`Launched ${GAME_LABELS[d.gameType] || d.gameType}`);
        setSelectedGame('');
        loadStatus();
      } else {
        flashError(d.error || 'Launch failed');
      }
    } catch (e) {
      flashError(`Launch error: ${e.message}`);
    }
    setLaunching(false);
  };

  const endRace = async () => {
    try {
      const res = await fetch(`${API}/admin/races/finish`, { method: 'POST', headers });
      if (res.ok) { flash('Race ended'); loadStatus(); }
      else { const d = await res.json(); flashError(d.error || 'End race failed'); }
    } catch (e) { flashError(e.message); }
  };

  const endBossRaid = async (outcome = 'ended') => {
    try {
      const res = await fetch(`${API}/admin/boss-raid/end`, {
        method: 'POST', headers,
        body: JSON.stringify({ outcome }),
      });
      if (res.ok) { flash(`Boss Raid ended (${outcome})`); loadStatus(); }
      else { const d = await res.json(); flashError(d.error || 'End raid failed'); }
    } catch (e) { flashError(e.message); }
  };

  // ── Employee actions ──────────────────────────────────────────────────────

  const syncFromToast = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch(`${API}/admin/employees/sync`, { method: 'POST', headers });
      const text = await res.text();
      console.log('[admin] sync raw response:', text);
      let d;
      try { d = JSON.parse(text); } catch { d = { raw: text }; }

      if (res.ok) {
        setSyncResult({ ok: true, message: `Synced ${d.count ?? '?'} employees`, raw: text });
        flash(`Synced ${d.count ?? '?'} employees`);
        await loadEmployees();
      } else {
        setSyncResult({ ok: false, message: d.error || `HTTP ${res.status}`, raw: text });
        flashError(d.error || `Sync failed (${res.status})`);
      }
    } catch (e) {
      setSyncResult({ ok: false, message: e.message, raw: '' });
      flashError(`Sync error: ${e.message}`);
    }
    setSyncing(false);
  };

  // ── Prize actions ─────────────────────────────────────────────────────────

  const createPrize = async () => {
    if (!newPrize.name.trim()) { flashError('Prize name required'); return; }
    if (!newPrize.costCoins || isNaN(Number(newPrize.costCoins))) { flashError('Valid coin cost required'); return; }
    try {
      const res = await fetch(`${API}/admin/prizes`, {
        method: 'POST', headers,
        body: JSON.stringify({
          name: newPrize.name.trim(),
          description: newPrize.description.trim(),
          costCoins: parseInt(newPrize.costCoins),
          imageUrl: newPrize.imageUrl.trim() || null,
          quantityAvailable: parseInt(newPrize.quantityAvailable) || -1,
        }),
      });
      if (res.ok) {
        flash('Prize created');
        setNewPrize({ name: '', description: '', costCoins: '', imageUrl: '', quantityAvailable: '-1' });
        loadPrizes();
      } else { flashError('Failed to create prize'); }
    } catch (e) { flashError(e.message); }
  };

  const saveEditPrize = async () => {
    if (!editingPrize) return;
    try {
      const res = await fetch(`${API}/admin/prizes/${editingPrize.id}`, {
        method: 'PATCH', headers,
        body: JSON.stringify({
          name: editingPrize.name,
          description: editingPrize.description,
          costCoins: parseInt(editingPrize.costCoins),
          imageUrl: editingPrize.imageUrl || null,
          quantityAvailable: parseInt(editingPrize.quantityAvailable),
        }),
      });
      if (res.ok) { flash('Prize updated'); setEditingPrize(null); loadPrizes(); }
      else { flashError('Update failed'); }
    } catch (e) { flashError(e.message); }
  };

  const deletePrize = async (id) => {
    try {
      const res = await fetch(`${API}/admin/prizes/${id}`, { method: 'DELETE', headers });
      if (res.ok) { flash('Prize removed'); loadPrizes(); }
    } catch (e) { flashError(e.message); }
  };

  const fulfillRedemption = async (id) => {
    try {
      const res = await fetch(`${API}/admin/redemptions/${id}/fulfill`, { method: 'POST', headers });
      if (res.ok) { flash('Redemption fulfilled'); loadRedemptions(); }
    } catch (e) { flashError(e.message); }
  };

  // ── Config save ───────────────────────────────────────────────────────────

  const saveConfig = async () => {
    const body = {};
    if (toastClientId) body.toastClientId = toastClientId;
    if (toastClientSecret) body.toastClientSecret = toastClientSecret;
    if (toastGuid) body.toastRestaurantGuid = toastGuid;
    if (webhookSecret) body.webhookSecret = webhookSecret;
    if (domain) body.domain = domain;
    if (newPin) body.adminPin = newPin;
    if (lapThreshold) body.defaultLapThreshold = lapThreshold;

    try {
      const res = await fetch(`${API}/admin/config`, { method: 'PATCH', headers, body: JSON.stringify(body) });
      if (res.ok) {
        flash('Settings saved');
        if (newPin) { setPin(newPin); setNewPin(''); }
        loadConfig();
      } else { flashError('Save failed'); }
    } catch (e) { flashError(e.message); }
  };

  // ── Debug actions ─────────────────────────────────────────────────────────

  const checkToastHealth = async () => {
    setToastHealthLoading(true);
    setToastHealth(null);
    try {
      const res = await fetch(`${API}/admin/toast/health`, { headers });
      const d = await res.json();
      setToastHealth(d);
    } catch (e) {
      setToastHealth({ ok: false, message: e.message });
    }
    setToastHealthLoading(false);
  };

  const sendTestWebhook = async () => {
    const body = {
      employeeGuid: 'test-admin-' + Date.now(),
      checkTotal: Math.round(Math.random() * 100 + 20),
      itemCount: Math.floor(Math.random() * 6 + 1),
      hasDessert: Math.random() > 0.7,
    };
    try {
      const res = await fetch(`${API}/webhook/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      setLastWebhook({ sentAt: new Date().toISOString(), body, response: d });
      flash(`Test webhook sent ($${body.checkTotal})`);
    } catch (e) {
      flashError(`Webhook error: ${e.message}`);
    }
  };

  // ── History detail ────────────────────────────────────────────────────────

  const loadHistoryDetail = async (item) => {
    if (expandedHistoryId === item.id + item.type) {
      setExpandedHistoryId(null);
      return;
    }
    setExpandedHistoryId(item.id + item.type);
    if (historyDetail[item.id + item.type]) return;

    try {
      if (item.type === 'race') {
        const res = await fetch(`${API}/races/${item.id}/results`);
        if (res.ok) {
          const d = await res.json();
          setHistoryDetail(prev => ({ ...prev, [item.id + item.type]: d }));
        }
      } else if (item.type === 'boss_raid') {
        const res = await fetch(`${API}/boss-raid/run/${item.id}/heroes`, { headers });
        if (res.ok) {
          const d = await res.json();
          setHistoryDetail(prev => ({ ...prev, [item.id + item.type]: d }));
        }
      }
    } catch (e) {
      console.error('[admin] detail load error:', e);
    }
  };

  // ── Helpers ───────────────────────────────────────────────────────────────

  const topVoteGame = () => {
    const votes = status?.votes || [];
    if (!votes.length) return 'shake_n_bake';
    return votes.sort((a, b) => b.count - a.count)[0].gameId;
  };

  const hasActiveGame = status?.hasActiveRace || status?.bossRaidActive || status?.battleRoyaleActive;

  // ── Login screen ──────────────────────────────────────────────────────────

  if (!authed) {
    return (
      <div style={s.fullCenter}>
        <div style={s.loginCard}>
          <div style={s.loginTitle}>🏁 THE EXPO</div>
          <div style={s.loginSub}>ADMIN</div>
          {status && (
            <div style={s.statusPill}>
              {status.hasActiveRace ? `🏎 Race: ${status.race.name}` :
               status.bossRaidActive ? `🐲 Boss Raid: ${status.bossRaid?.questName}` :
               status.battleRoyaleActive ? `⚔ Battle Royale: ${status.battleRoyale?.fightersRemaining} fighters` :
               '⏸ No active game'}
              <span style={{ marginLeft: 12, color: '#555' }}>
                TV:{status.clients?.tv || 0} · 📱{status.clients?.mobile || 0}
              </span>
            </div>
          )}
          <input
            type="password"
            value={pin}
            onChange={e => setPin(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            placeholder="Enter PIN"
            style={s.input}
            autoFocus
          />
          <button onClick={handleLogin} style={s.btnPrimary}>ENTER</button>
          {error && <div style={s.errBox}>{error}</div>}
        </div>
      </div>
    );
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────

  return (
    <div style={s.app}>
      {/* Header */}
      <div style={s.header}>
        <span style={s.headerTitle}>🏁 THE EXPO · ADMIN</span>
        <span style={s.headerMeta}>
          {status ? <>
            <Pill color={status.hasActiveRace ? '#2a6' : status.bossRaidActive ? '#a62' : status.battleRoyaleActive ? '#b45' : '#444'}>
              {status.hasActiveRace ? '🏎 RACE' : status.bossRaidActive ? '🐲 RAID' : status.battleRoyaleActive ? '⚔ BATTLE' : '⏸ IDLE'}
            </Pill>
            {' '}
            <Pill color="#333">📺 {status.clients?.tv || 0}</Pill>
            {' '}
            <Pill color="#333">📱 {status.clients?.mobile || 0}</Pill>
          </> : '...'}
        </span>
      </div>

      {/* Tabs */}
      <div style={s.tabBar}>
        {TABS.map(t => (
          <button key={t} onClick={() => setActiveTab(t)} style={{ ...s.tab, ...(activeTab === t ? s.tabActive : {}) }}>
            {t}
          </button>
        ))}
      </div>

      {/* Flash messages */}
      {message && <div style={s.msgBox}>{message}</div>}
      {error && <div style={s.errBox}>{error}</div>}

      <div style={s.content}>

        {/* ── SHIFT TAB ─────────────────────────────────────────────────── */}
        {activeTab === 'SHIFT' && (
          <div>
            {/* Active race */}
            {status?.hasActiveRace && (
              <Card title="🏎 SHAKE N BAKE — ACTIVE">
                <Row label="Race" value={status.race.name} />
                <Row label="Type" value={status.race.raceType?.replace(/_/g, ' ').toUpperCase()} />
                <Row label="Players" value={status.race.playerCount} />
                <Row label="Started" value={status.race.startedAt ? new Date(status.race.startedAt).toLocaleTimeString() : '—'} />
                <button onClick={endRace} style={{ ...s.btnDanger, marginTop: 12 }}>🏁 END RACE</button>
              </Card>
            )}

            {/* Active boss raid */}
            {status?.bossRaidActive && (
              <Card title="🐲 BOSS RAID — ACTIVE">
                <Row label="Quest" value={status.bossRaid?.questName} />
                <Row label="Area" value={status.bossRaid?.areaName || status.bossRaid?.currentArea} />
                <Row label="Progress" value={`${status.bossRaid?.progressPercent ?? 0}%`} />
                <Row label="Heroes" value={status.bossRaid?.heroCount || 0} />
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button onClick={() => endBossRaid('victory')} style={{ ...s.btnPrimary, flex: 1, fontSize: 12 }}>⚔ VICTORY</button>
                  <button onClick={() => endBossRaid('defeat')} style={{ ...s.btnDanger, flex: 1, fontSize: 12 }}>💀 DEFEAT</button>
                  <button onClick={() => endBossRaid('ended')} style={{ ...s.btnSecondary, flex: 1, fontSize: 12 }}>✕ ABANDON</button>
                </div>
              </Card>
            )}

            {/* Active Battle Royale */}
            {status?.battleRoyaleActive && (
              <Card title="⚔ BATTLE ROYALE — ACTIVE">
                <Row label="Fighters remaining" value={status.battleRoyale?.fightersRemaining || 0} />
                <Row label="Total fighters" value={status.battleRoyale?.totalFighters || 0} />
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    onClick={async () => {
                      await fetch(`${API}/admin/battle-royale/end`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ outcome: 'ended' }) });
                      loadStatus();
                    }}
                    style={{ ...s.btnDanger, flex: 1, fontSize: 12 }}
                  >
                    ✕ END BATTLE ROYALE
                  </button>
                </div>
              </Card>
            )}

            {/* Lobby / launch */}
            {!hasActiveGame && (
              <Card title="LAUNCH GAME">

                {/* Vote tally */}
                {(status?.votes || []).length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={s.label}>STAFF VOTES</div>
                    {[...(status.votes)].sort((a, b) => b.count - a.count).map(v => (
                      <div key={v.gameId} style={s.voteRow}>
                        <span style={{ color: '#aaa' }}>{GAME_LABELS[v.gameId] || v.gameId}</span>
                        <span style={{ color: '#e94560', fontWeight: 'bold', fontFamily: 'monospace' }}>{v.count} vote{v.count !== 1 ? 's' : ''}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Game selector */}
                <label style={s.label}>SELECT GAME</label>
                <select
                  value={selectedGame}
                  onChange={e => setSelectedGame(e.target.value)}
                  style={{ ...s.input, fontSize: 14 }}
                >
                  <option value="">— choose a game —</option>
                  <option value="shake_n_bake">🏎 Shake N Bake (Racing)</option>
                  <option value="boss_raid">🐲 Boss Raid (D&D Dungeon)</option>
                  <option value="battle_royale">⚔ Battle Royale (All vs All)</option>
                </select>

                {/* Shake N Bake options */}
                {selectedGame === 'shake_n_bake' && (
                  <>
                    <label style={s.label}>RACE NAME (optional)</label>
                    <input
                      value={launchRaceName}
                      onChange={e => setLaunchRaceName(e.target.value)}
                      placeholder={`${new Date().toLocaleDateString('en-US', { weekday: 'long' })} Shift`}
                      style={s.input}
                    />
                    <label style={s.label}>RACE TYPE</label>
                    <select value={launchRaceType} onChange={e => setLaunchRaceType(e.target.value)} style={s.input}>
                      {RACE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </>
                )}

                {/* Boss Raid options */}
                {selectedGame === 'boss_raid' && (
                  <>
                    <label style={s.label}>QUEST (blank = random)</label>
                    <select value={launchQuestId} onChange={e => setLaunchQuestId(e.target.value)} style={s.input}>
                      <option value="">Random quest</option>
                      {quests.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}
                    </select>
                  </>
                )}

                <button
                  onClick={launchGame}
                  disabled={launching || !selectedGame}
                  style={{ ...s.btnPrimary, marginTop: 8, opacity: selectedGame ? 1 : 0.4 }}
                >
                  {launching ? 'LAUNCHING...' : selectedGame ? `▶ LAUNCH ${(GAME_LABELS[selectedGame] || selectedGame).toUpperCase()}` : '▶ LAUNCH'}
                </button>
              </Card>
            )}
          </div>
        )}

        {/* ── HISTORY TAB ───────────────────────────────────────────────── */}
        {activeTab === 'HISTORY' && (
          <Card title="GAME HISTORY" action={<button onClick={loadHistory} style={s.btnTiny}>↻ REFRESH</button>}>
            {history.length === 0 ? (
              <div style={s.muted}>No completed games yet</div>
            ) : history.map(item => (
              <div key={item.type + item.id} style={s.historyRow} onClick={() => loadHistoryDetail(item)}>
                <div style={s.historyMain}>
                  <span style={s.historyType}>{item.type === 'race' ? '🏎' : '🐲'}</span>
                  <div>
                    <div style={{ color: '#fff', fontSize: 13, fontFamily: 'monospace' }}>
                      {item.type === 'race' ? item.name : (item.name?.replace(/_/g, ' ').toUpperCase() || 'BOSS RAID')}
                    </div>
                    <div style={{ color: '#555', fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>
                      {item.startedAt ? new Date(item.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                      {' · '}
                      {item.playerCount} {item.type === 'race' ? 'racers' : 'heroes'}
                      {item.durationMin != null ? ` · ${item.durationMin}m` : ''}
                    </div>
                  </div>
                </div>
                <OutcomeBadge outcome={item.outcome} />

                {expandedHistoryId === item.id + item.type && historyDetail[item.id + item.type] && (
                  <div style={s.historyDetail} onClick={e => e.stopPropagation()}>
                    <pre style={{ color: '#4a8', fontSize: 10, fontFamily: 'monospace', overflowX: 'auto' }}>
                      {JSON.stringify(historyDetail[item.id + item.type], null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </Card>
        )}

        {/* ── PLAYERS TAB ───────────────────────────────────────────────── */}
        {activeTab === 'PLAYERS' && (
          <>
            <Card title="EMPLOYEE ROSTER">
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <button onClick={syncFromToast} disabled={syncing} style={{ ...s.btnPrimary, flex: 1 }}>
                  {syncing ? 'SYNCING...' : '🔄 SYNC FROM TOAST'}
                </button>
                <button onClick={loadEmployees} style={{ ...s.btnSecondary, flex: 1 }}>↻ REFRESH LIST</button>
              </div>

              {syncResult && (
                <div style={{ ...s.debugBox, borderColor: syncResult.ok ? '#2a6' : '#c44', marginBottom: 12 }}>
                  <div style={{ color: syncResult.ok ? '#4a8' : '#f88', fontFamily: 'monospace', fontSize: 12 }}>
                    {syncResult.ok ? '✅' : '❌'} {syncResult.message}
                  </div>
                  <details style={{ marginTop: 4 }}>
                    <summary style={{ color: '#555', fontSize: 10, cursor: 'pointer' }}>raw response</summary>
                    <pre style={{ color: '#888', fontSize: 10, fontFamily: 'monospace', overflowX: 'auto', marginTop: 4 }}>
                      {syncResult.raw}
                    </pre>
                  </details>
                </div>
              )}

              <input
                value={employeeSearch}
                onChange={e => setEmployeeSearch(e.target.value)}
                placeholder="Search employees..."
                style={{ ...s.input, marginBottom: 10 }}
              />

              <div style={{ color: '#555', fontSize: 10, fontFamily: 'monospace', marginBottom: 8 }}>
                {employees.length} employees loaded
              </div>

              {employees.length === 0 ? (
                <div style={s.muted}>No employees — try SYNC FROM TOAST first</div>
              ) : (() => {
                const search = employeeSearch.toLowerCase();
                const filtered = employees
                  .filter(e => !search || `${e.first_name || e.firstName} ${e.last_name || e.lastName}`.toLowerCase().includes(search) || (e.playerAlias || '').toLowerCase().includes(search))
                  .sort((a, b) => {
                    if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
                    return `${a.first_name || a.firstName} ${a.last_name || a.lastName}`.localeCompare(`${b.first_name || b.firstName} ${b.last_name || b.lastName}`);
                  });
                return filtered.map((emp, i) => (
                  <div key={emp.guid || emp.id || i} style={s.empCard}>
                    <div style={{ color: '#fff', fontFamily: 'monospace', fontSize: 13 }}>
                      {emp.first_name || emp.firstName} {emp.last_name || emp.lastName}
                      {(emp.is_boh || emp.isBoh) && <span style={s.badge('#f90', '#2a1a00')}>BOH</span>}
                      {emp.claimed && <span style={s.badge('#4a8', '#0a2a0a')}>CLAIMED</span>}
                    </div>
                    {emp.job_titles || emp.jobTitles ? (
                      <div style={{ color: '#555', fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>
                        {emp.job_titles || emp.jobTitles}
                      </div>
                    ) : null}
                    {emp.claimed && emp.playerAlias && (
                      <div style={{ color: '#888', fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>
                        @{emp.playerAlias}
                      </div>
                    )}
                  </div>
                ));
              })()}
            </Card>

            <Card title="COIN LEADERBOARD" action={<button onClick={loadLeaderboard} style={s.btnTiny}>↻</button>}>
              {leaderboard.length === 0 ? (
                <div style={s.muted}>No players with coins yet</div>
              ) : leaderboard.map((p, i) => (
                <div key={p.id} style={{ ...s.empCard, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ color: '#555', fontSize: 11, marginRight: 8 }}>#{i + 1}</span>
                    <span style={{ color: '#fff', fontFamily: 'monospace' }}>{p.alias || p.displayName}</span>
                    {!p.profileComplete && <span style={{ color: '#555', fontSize: 10, marginLeft: 6 }}>(unclaimed)</span>}
                  </div>
                  <span style={{ color: '#e94560', fontFamily: 'monospace', fontWeight: 'bold' }}>
                    {p.coins} coins
                  </span>
                </div>
              ))}
            </Card>
          </>
        )}

        {/* ── PRIZES TAB ────────────────────────────────────────────────── */}
        {activeTab === 'PRIZES' && (
          <>
            <Card title="PRIZE CATALOG">
              <label style={s.label}>ADD PRIZE</label>
              <input value={newPrize.name} onChange={e => setNewPrize(p => ({ ...p, name: e.target.value }))} placeholder="Prize name" style={s.input} />
              <input value={newPrize.description} onChange={e => setNewPrize(p => ({ ...p, description: e.target.value }))} placeholder="Description" style={s.input} />
              <input type="number" value={newPrize.costCoins} onChange={e => setNewPrize(p => ({ ...p, costCoins: e.target.value }))} placeholder="Coin cost" style={s.input} />
              <input value={newPrize.imageUrl} onChange={e => setNewPrize(p => ({ ...p, imageUrl: e.target.value }))} placeholder="Image URL (optional)" style={s.input} />
              <input type="number" value={newPrize.quantityAvailable} onChange={e => setNewPrize(p => ({ ...p, quantityAvailable: e.target.value }))} placeholder="Qty (-1 = unlimited)" style={s.input} />
              <button onClick={createPrize} style={{ ...s.btnSecondary, marginBottom: 16 }}>+ ADD PRIZE</button>

              {prizes.length === 0 ? <div style={s.muted}>No prizes yet</div> : prizes.map(prize =>
                editingPrize?.id === prize.id ? (
                  <div key={prize.id} style={s.card}>
                    <input value={editingPrize.name} onChange={e => setEditingPrize(p => ({ ...p, name: e.target.value }))} style={s.input} />
                    <input value={editingPrize.description || ''} onChange={e => setEditingPrize(p => ({ ...p, description: e.target.value }))} style={s.input} />
                    <input type="number" value={editingPrize.costCoins} onChange={e => setEditingPrize(p => ({ ...p, costCoins: e.target.value }))} style={s.input} />
                    <input type="number" value={editingPrize.quantityAvailable} onChange={e => setEditingPrize(p => ({ ...p, quantityAvailable: e.target.value }))} style={s.input} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={saveEditPrize} style={{ ...s.btnPrimary, flex: 1 }}>SAVE</button>
                      <button onClick={() => setEditingPrize(null)} style={{ ...s.btnSecondary, flex: 1 }}>CANCEL</button>
                    </div>
                  </div>
                ) : (
                  <div key={prize.id} style={s.card}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ color: '#fff', fontFamily: 'monospace', fontSize: 13, fontWeight: 'bold' }}>
                          {prize.name}
                          <span style={{ marginLeft: 8, fontSize: 10, color: prize.active ? '#4a8' : '#555' }}>
                            [{prize.active ? 'ACTIVE' : 'OFF'}]
                          </span>
                        </div>
                        <div style={{ color: '#e94560', fontSize: 12, fontFamily: 'monospace', marginTop: 4 }}>
                          {prize.cost_coins || prize.costCoins} coins · {(prize.quantity_available ?? prize.quantityAvailable) === -1 ? 'unlimited' : `qty: ${prize.quantity_available ?? prize.quantityAvailable}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => setEditingPrize({ ...prize, costCoins: prize.cost_coins || prize.costCoins, quantityAvailable: prize.quantity_available ?? prize.quantityAvailable })} style={s.btnTiny}>EDIT</button>
                        <button onClick={() => deletePrize(prize.id)} style={{ ...s.btnTiny, color: '#f88', borderColor: '#c44' }}>DEL</button>
                      </div>
                    </div>
                  </div>
                )
              )}
            </Card>

            <Card title="PENDING REDEMPTIONS" action={<button onClick={loadRedemptions} style={s.btnTiny}>↻ REFRESH</button>}>
              {redemptions.length === 0 ? (
                <div style={s.muted}>No pending redemptions</div>
              ) : redemptions.map(r => (
                <div key={r.id} style={s.card}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ color: '#fff', fontFamily: 'monospace', fontSize: 13, fontWeight: 'bold' }}>{r.playerName || r.player_name}</div>
                      <div style={{ color: '#e94560', fontFamily: 'monospace', fontSize: 12, marginTop: 2 }}>
                        {r.prizeName || r.prize_name} · {r.coinsSpent || r.coins_spent} coins
                      </div>
                      <div style={{ color: '#555', fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>
                        {r.redeemedAt || r.redeemed_at ? new Date(r.redeemedAt || r.redeemed_at).toLocaleString() : ''}
                      </div>
                    </div>
                    <button onClick={() => fulfillRedemption(r.id)} style={{ ...s.btnPrimary, padding: '6px 12px', fontSize: 11 }}>✓ FULFILL</button>
                  </div>
                </div>
              ))}
            </Card>
          </>
        )}

        {/* ── CONFIG TAB ────────────────────────────────────────────────── */}
        {activeTab === 'CONFIG' && (
          <Card title="CONFIGURATION">
            <label style={s.label}>TOAST CLIENT ID</label>
            <input value={toastClientId} onChange={e => setToastClientId(e.target.value)}
              placeholder={config?.toastClientId || 'Enter Toast Client ID'} style={s.input} />

            <label style={s.label}>TOAST CLIENT SECRET</label>
            <input type="password" value={toastClientSecret} onChange={e => setToastClientSecret(e.target.value)}
              placeholder={config?.toastClientSecret ? '(set)' : 'Enter Toast Client Secret'} style={s.input} />

            <label style={s.label}>RESTAURANT GUID</label>
            <input value={toastGuid} onChange={e => setToastGuid(e.target.value)} style={s.input} />

            <label style={s.label}>WEBHOOK SECRET (optional)</label>
            <input value={webhookSecret} onChange={e => setWebhookSecret(e.target.value)} style={s.input} />

            {config?.webhookUrl && (
              <div style={s.debugBox}>
                <div style={s.label}>WEBHOOK URL (give this to Toast)</div>
                <code style={{ color: '#4a8', fontSize: 11, wordBreak: 'break-all', display: 'block', marginTop: 4 }}>{config.webhookUrl}</code>
              </div>
            )}

            <label style={s.label}>DOMAIN</label>
            <input value={domain} onChange={e => setDomain(e.target.value)} style={s.input} />

            <label style={s.label}>DEFAULT LAP THRESHOLD ($)</label>
            <input type="number" value={lapThreshold} onChange={e => setLapThreshold(parseInt(e.target.value) || 200)} style={s.input} />

            <label style={s.label}>CHANGE ADMIN PIN</label>
            <input type="password" value={newPin} onChange={e => setNewPin(e.target.value)} placeholder="New PIN" style={s.input} />

            <button onClick={saveConfig} style={{ ...s.btnPrimary, marginTop: 8 }}>💾 SAVE ALL SETTINGS</button>
          </Card>
        )}

        {/* ── DEBUG TAB ─────────────────────────────────────────────────── */}
        {activeTab === 'DEBUG' && (
          <>
            <Card title="🔌 TOAST API">
              <button onClick={checkToastHealth} disabled={toastHealthLoading} style={{ ...s.btnSecondary, marginBottom: 12 }}>
                {toastHealthLoading ? 'CHECKING...' : '▶ CHECK TOAST CONNECTION'}
              </button>
              {toastHealth && (
                <div style={{ ...s.debugBox, borderColor: toastHealth.ok ? '#2a6' : '#c44' }}>
                  <span style={{ color: toastHealth.ok ? '#4a8' : '#f88', fontFamily: 'monospace', fontSize: 13 }}>
                    {toastHealth.ok ? '✅' : '❌'} {toastHealth.message}
                  </span>
                  {toastHealth.tokenPreview && (
                    <div style={{ color: '#555', fontSize: 11, fontFamily: 'monospace', marginTop: 4 }}>
                      token: {toastHealth.tokenPreview}
                    </div>
                  )}
                </div>
              )}
            </Card>

            <Card title="📡 WEBHOOK TEST">
              <button onClick={sendTestWebhook} style={{ ...s.btnSecondary, marginBottom: 12 }}>
                🎯 FIRE TEST ORDER
              </button>
              {lastWebhook && (
                <div style={s.debugBox}>
                  <div style={{ color: '#888', fontSize: 11, fontFamily: 'monospace', marginBottom: 4 }}>
                    Sent at {new Date(lastWebhook.sentAt).toLocaleTimeString()}
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div>
                      <div style={s.label}>SENT</div>
                      <pre style={{ color: '#aaa', fontSize: 10, fontFamily: 'monospace', margin: 0 }}>
                        {JSON.stringify(lastWebhook.body, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <div style={s.label}>RESPONSE</div>
                      <pre style={{ color: '#4a8', fontSize: 10, fontFamily: 'monospace', margin: 0 }}>
                        {JSON.stringify(lastWebhook.response, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </Card>

            <Card title="📊 SYSTEM STATUS">
              <pre style={{ color: '#4a8', fontSize: 11, fontFamily: 'monospace', overflowX: 'auto' }}>
                {JSON.stringify(status, null, 2)}
              </pre>
            </Card>

            <Card title="📺 LIVE SSE EVENTS">
              <div style={{ color: '#555', fontSize: 11, fontFamily: 'monospace', marginBottom: 8 }}>
                {sseEvents.length === 0 ? 'Waiting for events...' : `${sseEvents.length} events captured`}
              </div>
              {sseEvents.map((e, i) => (
                <div key={i} style={{ borderBottom: '1px solid #1a1a2e', paddingBottom: 6, marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#e94560', fontFamily: 'monospace', fontSize: 11 }}>{e.type}</span>
                    <span style={{ color: '#444', fontFamily: 'monospace', fontSize: 10 }}>{new Date(e.time).toLocaleTimeString()}</span>
                  </div>
                  <details>
                    <summary style={{ color: '#555', fontSize: 10, cursor: 'pointer' }}>data</summary>
                    <pre style={{ color: '#888', fontSize: 10, fontFamily: 'monospace', overflowX: 'auto', margin: '4px 0 0' }}>
                      {(() => { try { return JSON.stringify(JSON.parse(e.data), null, 2); } catch { return e.data; } })()}
                    </pre>
                  </details>
                </div>
              ))}
            </Card>
          </>
        )}

      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Card({ title, children, action }) {
  return (
    <div style={{ background: '#16213e', border: '1px solid #222', padding: 16, marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ color: '#e94560', fontSize: 11, fontWeight: 'bold', letterSpacing: 2, fontFamily: 'monospace' }}>{title}</div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #1a1a2e' }}>
      <span style={{ color: '#555', fontFamily: 'monospace', fontSize: 12 }}>{label}</span>
      <span style={{ color: '#aaa', fontFamily: 'monospace', fontSize: 12 }}>{value ?? '—'}</span>
    </div>
  );
}

function Pill({ children, color }) {
  return (
    <span style={{ background: color, color: '#fff', fontSize: 10, padding: '2px 8px', fontFamily: 'monospace', letterSpacing: 1 }}>
      {children}
    </span>
  );
}

function OutcomeBadge({ outcome }) {
  const colors = { victory: '#2a6', finished: '#246', defeat: '#622', ended: '#442', abandoned: '#442' };
  const bg = colors[outcome] || '#333';
  return (
    <span style={{ background: bg, color: '#fff', fontSize: 10, padding: '2px 6px', fontFamily: 'monospace', letterSpacing: 1, whiteSpace: 'nowrap' }}>
      {(outcome || 'unknown').toUpperCase()}
    </span>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = {
  app: { minHeight: '100vh', background: '#0d0d1a', color: '#fff', maxWidth: 640, margin: '0 auto' },
  fullCenter: { width: '100%', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0d0d1a' },
  loginCard: { background: '#16213e', border: '2px solid #e94560', padding: 32, width: 340, textAlign: 'center' },
  loginTitle: { color: '#e94560', fontSize: 24, fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: 2 },
  loginSub: { color: '#555', fontSize: 13, fontFamily: 'monospace', letterSpacing: 4, margin: '4px 0 20px' },
  statusPill: { fontSize: 11, fontFamily: 'monospace', color: '#888', background: '#0d0d1a', padding: '6px 10px', marginBottom: 16 },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0d0d1a', padding: '12px 16px', borderBottom: '1px solid #222', position: 'sticky', top: 0, zIndex: 10 },
  headerTitle: { color: '#e94560', fontFamily: 'monospace', fontSize: 14, fontWeight: 'bold', letterSpacing: 2 },
  headerMeta: { display: 'flex', gap: 4, alignItems: 'center' },
  tabBar: { display: 'flex', borderBottom: '2px solid #222', background: '#0d0d1a', position: 'sticky', top: 45, zIndex: 9 },
  tab: { flex: 1, padding: '10px 4px', background: 'none', border: 'none', color: '#555', fontFamily: 'monospace', fontSize: 11, letterSpacing: 1, cursor: 'pointer', fontWeight: 'bold' },
  tabActive: { color: '#e94560', borderBottom: '2px solid #e94560' },
  content: { padding: 12 },
  input: { width: '100%', padding: 10, background: '#1a1a2e', border: '1px solid #333', color: '#fff', fontSize: 13, fontFamily: 'monospace', marginBottom: 10, outline: 'none', boxSizing: 'border-box' },
  label: { display: 'block', color: '#e94560', fontSize: 10, fontWeight: 'bold', letterSpacing: 2, marginBottom: 4, fontFamily: 'monospace' },
  muted: { color: '#444', fontSize: 12, fontFamily: 'monospace', textAlign: 'center', padding: 12 },
  btnPrimary: { width: '100%', padding: '10px 12px', background: '#e94560', color: '#fff', border: '2px solid #ff6b81', fontSize: 13, fontWeight: 'bold', fontFamily: 'monospace', letterSpacing: 1, cursor: 'pointer' },
  btnDanger: { width: '100%', padding: '10px 12px', background: '#6a1a1a', color: '#f88', border: '2px solid #c44', fontSize: 13, fontWeight: 'bold', fontFamily: 'monospace', letterSpacing: 1, cursor: 'pointer' },
  btnSecondary: { width: '100%', padding: '10px 12px', background: '#1a1a2e', color: '#aaa', border: '1px solid #333', fontSize: 13, fontWeight: 'bold', fontFamily: 'monospace', letterSpacing: 1, cursor: 'pointer' },
  btnTiny: { padding: '4px 10px', background: '#1a1a2e', color: '#888', border: '1px solid #333', fontSize: 10, fontFamily: 'monospace', letterSpacing: 1, cursor: 'pointer' },
  msgBox: { background: '#1a3a1a', border: '1px solid #4a8', color: '#8f8', padding: '8px 12px', margin: '8px 12px', fontSize: 12, fontFamily: 'monospace' },
  errBox: { background: '#3a1a1a', border: '1px solid #e44', color: '#f88', padding: '8px 12px', margin: '8px 12px', fontSize: 12, fontFamily: 'monospace' },
  card: { background: '#0d0d1a', border: '1px solid #1a1a2e', padding: 12, marginBottom: 8 },
  empCard: { background: '#0d0d1a', border: '1px solid #1a1a2e', padding: '8px 12px', marginBottom: 6 },
  debugBox: { background: '#0d0d1a', border: '1px solid #222', padding: 12, marginBottom: 8 },
  voteRow: { display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #1a1a2e', fontFamily: 'monospace', fontSize: 13 },
  historyRow: { background: '#0d0d1a', border: '1px solid #1a1a2e', padding: 12, marginBottom: 6, cursor: 'pointer' },
  historyMain: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  historyType: { fontSize: 20, marginRight: 10, flexShrink: 0 },
  historyDetail: { marginTop: 10, borderTop: '1px solid #222', paddingTop: 8 },
  badge: (color, bg) => ({ marginLeft: 6, fontSize: 9, background: bg, color, border: `1px solid ${color}`, padding: '1px 4px', fontFamily: 'monospace', letterSpacing: 1 }),
};
