import { useState, useEffect, useCallback } from 'react';
import useSSE from '../hooks/useSSE.js';
import { api } from '../utils/api.js';
import RaceCanvas from './RaceCanvas.jsx';
import Leaderboard from './Leaderboard.jsx';
import AnnouncerBar from './AnnouncerBar.jsx';

export default function TVApp() {
  const [race, setRace] = useState(null);
  const [entries, setEntries] = useState([]);
  const [lapThreshold, setLapThreshold] = useState(200);
  const [announcements, setAnnouncements] = useState([]);
  const [powerUps, setPowerUps] = useState([]);
  const [spinouts, setSpinouts] = useState([]);
  const [qrData, setQrData] = useState(null);

  // Load initial state
  useEffect(() => {
    api.getCurrentRace().then(data => {
      if (data.race) {
        setRace(data.race);
        setEntries(data.entries);
        setLapThreshold(data.lapThreshold || 200);
      }
    }).catch(console.error);
  }, []);

  // Load QR code when race changes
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
    // Clear after animation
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
    const line = `💬 ${data.fromName} → ${data.toName}: "${data.message}"`;
    setAnnouncements([line]);
  }, []);

  const onRaceStarted = useCallback((data) => {
    setRace(data.race);
    setEntries([]);
    setAnnouncements(['🏁 NEW RACE: ' + data.race.name + ' — SCAN QR TO JOIN!']);
  }, []);

  const onRaceFinished = useCallback((data) => {
    const winner = data.results[0];
    setAnnouncements([
      `🏆 RACE OVER! ${winner?.playerName || 'Unknown'} WINS!`,
      ...data.results.slice(0, 3).map((r, i) => `${['🥇','🥈','🥉'][i]} P${r.position}: ${r.playerName} — ${r.score.toFixed(0)}`),
    ]);
    setRace(null);
  }, []);

  const onPlayerJoined = useCallback((data) => {
    setAnnouncements([`🚗 ${data.displayName} has entered the race!`]);
  }, []);

  useSSE('tv', null, {
    onRaceUpdate,
    onPowerUp,
    onSpinout,
    onAnnouncer,
    onTrashTalk,
    onRaceStarted,
    onRaceFinished,
    onPlayerJoined,
  });

  if (!race) {
    return (
      <div className="scanlines" style={{
        width: '100%', height: '100%',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: '#0d0d1a',
      }}>
        <div className="pixel-text glow" style={{ color: '#e94560', fontSize: '48px', marginBottom: '20px' }}>
          SHAKE N BAKE
        </div>
        <div style={{ color: '#888', fontSize: '18px', fontFamily: '"Courier New", monospace' }}>
          "If you ain't first, you're last."
        </div>
        <div style={{ color: '#555', fontSize: '14px', marginTop: '30px', fontFamily: '"Courier New", monospace' }}>
          Waiting for race to start...
        </div>
      </div>
    );
  }

  return (
    <div className="scanlines" style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: '#0d0d1a',
    }}>
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <RaceCanvas
            entries={entries}
            lapThreshold={lapThreshold}
            powerUps={powerUps}
            spinouts={spinouts}
          />

          {/* QR Code overlay in bottom-left */}
          {qrData && (
            <div style={{
              position: 'absolute',
              bottom: '10px',
              left: '10px',
              background: 'rgba(0,0,0,0.8)',
              padding: '8px',
              borderRadius: '4px',
              border: '2px solid #e94560',
            }}>
              <img src={qrData.qrDataUrl} alt="Join QR" style={{ width: '120px', height: '120px' }} />
              <div style={{
                color: '#e94560',
                fontSize: '10px',
                textAlign: 'center',
                fontFamily: '"Courier New", monospace',
                marginTop: '4px',
              }}>
                SCAN TO RACE
              </div>
            </div>
          )}
        </div>

        <Leaderboard
          entries={entries}
          raceName={race.name}
          raceType={race.race_type}
        />
      </div>

      <AnnouncerBar messages={announcements} />
    </div>
  );
}
