import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import usePlayer from '../hooks/usePlayer.js';
import { api } from '../utils/api.js';
import AuthGate from './AuthGate.jsx';
import GameVoting from './GameVoting.jsx';
import RaceRegister from './RaceRegister.jsx';

export default function JoinFlow() {
  const { token } = useParams();
  const { isLoggedIn } = usePlayer();

  const [raceStatus, setRaceStatus] = useState(null); // null=loading, 'voting', 'active', 'invalid'
  const [raceStarted, setRaceStarted] = useState(false);

  useEffect(() => {
    api.getCurrentRace()
      .then(data => {
        if (!data || !data.race) {
          setRaceStatus('invalid');
          return;
        }
        const race = data.race;
        // Check if the join token matches
        if (race.join_token && race.join_token !== token) {
          setRaceStatus('invalid');
          return;
        }
        if (race.status === 'active') {
          setRaceStatus('active');
        } else {
          setRaceStatus('voting');
        }
      })
      .catch(() => setRaceStatus('invalid'));
  }, [token]);

  if (raceStatus === null) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100dvh', fontFamily: '"Courier New", monospace', color: '#888',
      }}>
        Validating race token...
      </div>
    );
  }

  if (raceStatus === 'invalid') {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        minHeight: '100dvh', fontFamily: '"Courier New", monospace', padding: '20px', textAlign: 'center',
      }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '24px', marginBottom: '12px' }}>
          THE EXPO
        </div>
        <div style={{ color: '#888', fontSize: '14px', marginBottom: '8px' }}>
          This QR code is no longer valid.
        </div>
        <div style={{ color: '#555', fontSize: '12px' }}>
          Ask your manager to start a new race.
        </div>
      </div>
    );
  }

  // Not logged in → show auth gate
  if (!isLoggedIn) {
    return (
      <div className="mobile-app" style={{ minHeight: '100dvh', overflowY: 'auto' }}>
        <AuthGate />
      </div>
    );
  }

  // Logged in + race active (and already past voting) → go straight to register
  if (raceStatus === 'active' && !raceStarted) {
    return (
      <div className="mobile-app" style={{ minHeight: '100dvh', overflowY: 'auto' }}>
        <RaceRegister joinToken={token} />
      </div>
    );
  }

  // Logged in + race in voting (or just started via SSE) → game voting
  if (raceStarted) {
    return (
      <div className="mobile-app" style={{ minHeight: '100dvh', overflowY: 'auto' }}>
        <RaceRegister joinToken={token} />
      </div>
    );
  }

  return (
    <div className="mobile-app" style={{ minHeight: '100dvh', overflowY: 'auto' }}>
      <GameVoting onRaceStarted={() => setRaceStarted(true)} />
    </div>
  );
}
