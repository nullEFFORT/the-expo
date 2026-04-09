import { useState, useEffect, useCallback, useRef } from 'react';
import useSSE from '../hooks/useSSE.js';
import { api } from '../utils/api.js';
import SplitScreenGame from '../games/shake-n-bake/SplitScreenGame.jsx';
import AnnouncerBar from '../games/shake-n-bake/AnnouncerBar.jsx';
import TVLobby from './TVLobby.jsx';
import BossRaidTV from './BossRaidTV.jsx';
import BossRaidErrorBoundary from './BossRaidErrorBoundary.jsx';
import BattleRoyaleTV from './BattleRoyaleTV.jsx';

const WINNER_DISPLAY_TIME = 15000;

export default function TVApp() {
  const [bossRaidActive, setBossRaidActive] = useState(false);
  const [battleRoyaleActive, setBattleRoyaleActive] = useState(false);
  const [race, setRace] = useState(null);
  const [entries, setEntries] = useState([]);
  const [lapThreshold, setLapThreshold] = useState(200);
  const [announcements, setAnnouncements] = useState([]);
  const [powerUps, setPowerUps] = useState([]);
  const [spinouts, setSpinouts] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [winnerScreen, setWinnerScreen] = useState(null);
  const pollRef = useRef(null);

  // Check if Boss Raid or Battle Royale is active on mount
  const checkBossRaid = useCallback(() => {
    api.getBossRaidState?.().then(data => {
      setBossRaidActive(!!(data && data.active));
    }).catch(() => setBossRaidActive(false));

    fetch('/api/battle-royale/state')
      .then(r => r.json())
      .then(data => setBattleRoyaleActive(!!(data && data.active)))
      .catch(() => setBattleRoyaleActive(false));
  }, []);

  const loadRace = useCallback(() => {
    api.getCurrentRace().then(data => {
      if (data.race) {
        setRace(data.race);
        setEntries(data.entries);
        setLapThreshold(data.lapThreshold || 200);
      }
    }).catch(console.error);
  }, []);

  useEffect(() => {
    checkBossRaid();
    loadRace();
    pollRef.current = setInterval(loadRace, 10000);
    return () => clearInterval(pollRef.current);
  }, [loadRace, checkBossRaid]);

  useEffect(() => {
    if (!race) return;
    api.getRaceQR().then(setQrData).catch(console.error);
  }, [race?.id]);

  // SSE handlers
  const onRaceUpdate = useCallback((data) => {
    setEntries(data.entries);
    setLapThreshold(data.lapThreshold || 200);
  }, []);

  const onPowerUp = useCallback((data) => {
    setPowerUps(prev => [...prev, data]);
    setTimeout(() => setPowerUps(prev => prev.slice(1)), 2000);
  }, []);

  const onSpinout = useCallback((data) => {
    setSpinouts(prev => [...prev, data]);
    setTimeout(() => setSpinouts(prev => prev.slice(1)), 2000);
  }, []);

  const onAnnouncer = useCallback((data) => {
    setAnnouncements(data.lines);
  }, []);

  const onTrashTalk = useCallback((data) => {
    setAnnouncements([`💬 ${data.fromName} → ${data.toName}: "${data.message}"`]);
  }, []);

  const onRaceStarted = useCallback((data) => {
    setWinnerScreen(null);
    setRace(data.race);
    setEntries([]);
    setQrData(null);
    setAnnouncements(['🏁 NEW RACE: ' + data.race.name + ' — SCAN QR TO JOIN!']);
  }, []);

  const onRaceFinished = useCallback((data) => {
    setWinnerScreen({ results: data.results || [], raceName: race?.name || 'Race' });
    setAnnouncements([`🏆 RACE OVER! ${data.results?.[0]?.playerName || 'Unknown'} WINS!`]);
    setTimeout(() => {
      setWinnerScreen(null);
      setRace(null);
      setEntries([]);
      setQrData(null);
      loadRace();
    }, WINNER_DISPLAY_TIME);
  }, [race, loadRace]);

  const onPlayerJoined = useCallback((data) => {
    setAnnouncements([`🚗 ${data.displayName} has entered the race!`]);
    loadRace();
  }, [loadRace]);

  const onBossRaidState = useCallback((data) => {
    setBossRaidActive(!!(data && data.active));
  }, []);

  const onBattleRoyaleState = useCallback((data) => {
    setBattleRoyaleActive(!!(data && data.active));
  }, []);

  const onBossRaidVictory = useCallback(() => {
    // Keep Boss Raid visible through end cinematic
  }, []);

  const onBossRaidDefeat = useCallback(() => {
    // Keep Boss Raid visible through end cinematic
  }, []);

  useSSE('tv', null, {
    onRaceUpdate, onPowerUp, onSpinout, onAnnouncer,
    onTrashTalk, onRaceStarted, onRaceFinished, onPlayerJoined,
    onBossRaidState, onBossRaidVictory, onBossRaidDefeat,
    onBattleRoyaleState,
  });

  // ── Battle Royale ─────────────────────────────────────────────────
  if (battleRoyaleActive) {
    return <BattleRoyaleTV />;
  }

  // ── Boss Raid ─────────────────────────────────────────────────────
  if (bossRaidActive) {
    return (
      <BossRaidErrorBoundary>
        <BossRaidTV />
      </BossRaidErrorBoundary>
    );
  }

  // ── Winner Screen ─────────────────────────────────────────────────
  if (winnerScreen) {
    const { results, raceName } = winnerScreen;
    return (
      <div className="scanlines" style={{
        width: '100%', height: '100%',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: '#0d0d1a',
      }}>
        <div className="pixel-text glow" style={{
          color: '#ffd700', fontSize: '52px', marginBottom: '10px',
          animation: 'pulse 1s ease-in-out infinite',
        }}>
          🏆 RACE OVER 🏆
        </div>
        <div style={{ color: '#888', fontSize: '16px', marginBottom: '40px', fontFamily: '"Courier New", monospace' }}>
          {raceName}
        </div>
        {results.slice(0, 5).map((r, idx) => {
          const medals = ['🥇', '🥈', '🥉'];
          const colors = ['#ffd700', '#c0c0c0', '#cd7f32', '#888', '#666'];
          const sizes = ['42px', '34px', '28px', '22px', '20px'];
          return (
            <div key={idx} style={{
              display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '16px',
              animation: `slideIn 0.5s ease-out ${idx * 0.2}s both`,
            }}>
              <span style={{ fontSize: sizes[idx], minWidth: '50px', textAlign: 'center' }}>
                {medals[idx] || `P${r.position}`}
              </span>
              <span style={{ color: colors[idx], fontSize: sizes[idx], fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>
                {r.playerName}
              </span>
              <span style={{ color: '#e94560', fontSize: '20px', fontFamily: '"Courier New", monospace' }}>
                {r.score?.toFixed?.(0) || r.score}
              </span>
            </div>
          );
        })}
        <div style={{ color: '#444', fontSize: '13px', marginTop: '40px', fontFamily: '"Courier New", monospace' }}>
          Next race starting soon...
        </div>
        <style>{`
          @keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
          @keyframes slideIn { from { transform: translateX(-40px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        `}</style>
      </div>
    );
  }

  // ── Idle / Lobby Screen ───────────────────────────────────────────
  if (!race) {
    return <TVLobby />;
  }

  // ── Active Race — Split Screen ────────────────────────────────────
  return (
    <div className="scanlines" style={{
      width: '100%', height: '100%',
      display: 'flex', flexDirection: 'column',
      background: '#0d0d1a',
    }}>
      {/* Split screen game area */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <SplitScreenGame
          entries={entries}
          lapThreshold={lapThreshold}
          powerUps={powerUps}
          spinouts={spinouts}
          race={race}
          layoutMode={race?.config?.layoutMode || 'hero_grid'}
        />

        {/* QR Code overlay */}
        {qrData && (
          <div style={{
            position: 'absolute', bottom: '10px', right: '10px',
            background: 'rgba(0,0,0,0.85)', padding: '8px',
            borderRadius: '4px', border: '2px solid #e94560', zIndex: 300,
          }}>
            <img src={qrData.qrDataUrl} alt="Join QR" style={{ width: '100px', height: '100px' }} />
            <div style={{
              color: '#e94560', fontSize: '9px', textAlign: 'center',
              fontFamily: '"Courier New", monospace', fontWeight: 'bold',
              marginTop: '3px', letterSpacing: '2px',
            }}>
              SCAN TO RACE
            </div>
          </div>
        )}
      </div>

      <AnnouncerBar messages={announcements} />
    </div>
  );
}
