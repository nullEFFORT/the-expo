import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import usePlayer from '../hooks/usePlayer.js';
import { api } from '../utils/api.js';
import CharacterBuilder, { DEFAULT_CHAR_CONFIG } from './CharacterBuilder.jsx';

// ── Vehicle / color / role config ───────────────────────────────────────────

const VEHICLES = [
  { id: 'shopping_cart', name: '🛒 Shopping Cart', desc: 'Jet-powered grocery run' },
  { id: 'crawfish', name: '🦞 Giant Crawfish', desc: 'Pinch your way to first' },
  { id: 'spatula', name: '🍳 Spatula Board', desc: 'Flip the competition' },
  { id: 'deep_fryer', name: '🍟 Deep Fryer', desc: 'Crispy speed demon' },
  { id: 'dumpster_fire', name: '🔥 Dumpster Fire', desc: "The closer's special" },
  { id: 'wonderbread', name: '🍞 Wonderbread Car', desc: 'Ricky Bobby approved' },
  { id: 'ticket_printer', name: '🧾 Ticket Printer', desc: 'Trailing receipts' },
  { id: 'ricky_bobby', name: '🏎️ Ricky Bobby', desc: 'I wanna go fast!' },
];

const COLORS = [
  '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff',
  '#ff6600', '#9900ff', '#ff3366', '#33cc33', '#3366ff', '#ffcc00',
];

const BOH_ROLES = [
  { id: 'line_cook', emoji: '🍳', name: 'Line Cook', ability: 'Dessert Dynamo', desc: 'Dessert boost 2x longer' },
  { id: 'sous_chef', emoji: '🥘', name: 'Sous Chef', ability: 'Saucier Special', desc: 'Wine/cocktail sales give extra boost' },
  { id: 'dishwasher', emoji: '🧼', name: 'Dishwasher', ability: 'Clean Machine', desc: 'Immune to one void spinout per race' },
  { id: 'prep_cook', emoji: '🥬', name: 'Prep Cook', ability: 'Appetizer Ace', desc: 'Appetizer sales give speed boost' },
  { id: 'expo', emoji: '📢', name: 'Expo', ability: 'Combo King', desc: 'Combo bonus at 3 items instead of 5' },
];

const inputStyle = {
  width: '100%',
  padding: '12px',
  background: '#16213e',
  border: '2px solid #e94560',
  color: '#fff',
  fontSize: '16px',
  fontFamily: '"Courier New", monospace',
  marginTop: '6px',
  marginBottom: '20px',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle = {
  color: '#e94560',
  fontSize: '12px',
  fontWeight: 'bold',
  letterSpacing: '2px',
};

export default function Register() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { savePlayer } = usePlayer();

  const [step, setStep] = useState(1); // 1=basics, 2=character, 3=boh
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 1
  const [name, setName] = useState('');
  const [vehicle, setVehicle] = useState('shopping_cart');
  const [color, setColor] = useState(COLORS[Math.floor(Math.random() * COLORS.length)]);

  // Step 2: character config
  const [charConfig, setCharConfig] = useState(DEFAULT_CHAR_CONFIG);

  // Step 3: BOH
  const [bohPartnerRole, setBohPartnerRole] = useState(null);
  const [bohPartnerName, setBohPartnerName] = useState('');

  const handleJoin = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.joinRace({
        joinToken: token,
        displayName: name.trim(),
        vehicleType: vehicle,
        colorScheme: color,
        characterConfig: charConfig,
        bohPartnerRole: bohPartnerRole || null,
        bohPartnerName: bohPartnerName.trim() || null,
      });

      savePlayer({
        id: data.player.id,
        displayName: data.player.display_name,
        vehicleType: data.player.vehicle_type,
        colorScheme: data.player.color_scheme,
        raceId: data.raceId,
      });

      navigate('/');
    } catch (err) {
      setError(err.message || 'Failed to join race');
      setLoading(false);
    }
  };

  return (
    <div className="mobile-app" style={{
      padding: '20px',
      maxWidth: '420px',
      margin: '0 auto',
    }}>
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
      }}>
        "If you ain't first, you're last."
      </div>

      {/* Step indicator */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '24px' }}>
        {[1, 2, 3].map(s => (
          <div key={s} style={{
            flex: 1,
            height: '3px',
            background: s <= step ? '#e94560' : '#333',
            transition: 'background 0.2s',
          }} />
        ))}
      </div>

      {/* ── STEP 1: Basics ─────────────────────────────────────── */}
      {step === 1 && (
        <>
          <label style={labelStyle}>DRIVER NAME</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={30}
            placeholder="Enter your racing name..."
            style={inputStyle}
          />

          <label style={labelStyle}>VEHICLE</label>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            marginTop: '6px',
            marginBottom: '20px',
          }}>
            {VEHICLES.map(v => (
              <button
                key={v.id}
                onClick={() => setVehicle(v.id)}
                style={{
                  padding: '10px',
                  background: vehicle === v.id ? '#e94560' : '#16213e',
                  border: `2px solid ${vehicle === v.id ? '#ff6b81' : '#333'}`,
                  color: vehicle === v.id ? '#fff' : '#aaa',
                  cursor: 'pointer',
                  fontFamily: '"Courier New", monospace',
                  fontSize: '12px',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontSize: '14px' }}>{v.name}</div>
                <div style={{ fontSize: '10px', opacity: 0.7, marginTop: '2px' }}>{v.desc}</div>
              </button>
            ))}
          </div>

          <label style={labelStyle}>COLOR</label>
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginTop: '6px',
            marginBottom: '24px',
          }}>
            {COLORS.map(c => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{
                  width: '36px',
                  height: '36px',
                  background: c,
                  border: color === c ? '3px solid #fff' : '2px solid #333',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              />
            ))}
          </div>

          {error && <ErrorMsg msg={error} />}

          <button
            className="btn btn-primary"
            onClick={() => {
              if (!name.trim()) { setError('Enter a driver name, hotshot.'); return; }
              setError('');
              setStep(2);
            }}
            style={{ width: '100%', fontSize: '16px', padding: '14px' }}
          >
            NEXT: BUILD YOUR DRIVER →
          </button>
        </>
      )}

      {/* ── STEP 2: Character Builder ───────────────────────────── */}
      {step === 2 && (
        <>
          <div style={{ color: '#888', fontSize: '12px', marginBottom: '16px', fontFamily: '"Courier New", monospace' }}>
            Customize your driver's look.
          </div>

          <CharacterBuilder value={charConfig} onChange={setCharConfig} />

          <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
            <button
              className="btn btn-secondary"
              onClick={() => setStep(1)}
              style={{ flex: 1, fontSize: '14px', padding: '12px' }}
            >
              ← BACK
            </button>
            <button
              className="btn btn-primary"
              onClick={() => setStep(3)}
              style={{ flex: 2, fontSize: '14px', padding: '12px' }}
            >
              NEXT: BOH PARTNER →
            </button>
          </div>
        </>
      )}

      {/* ── STEP 3: BOH Partner ────────────────────────────────── */}
      {step === 3 && (
        <>
          <div style={{ color: '#888', fontSize: '12px', marginBottom: '16px', fontFamily: '"Courier New", monospace' }}>
            Pick a BOH partner for a passive race bonus. Optional.
          </div>

          <div style={{ marginBottom: '20px' }}>
            {BOH_ROLES.map(role => (
              <button
                key={role.id}
                onClick={() => setBohPartnerRole(bohPartnerRole === role.id ? null : role.id)}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '12px',
                  marginBottom: '8px',
                  background: bohPartnerRole === role.id ? 'rgba(233,69,96,0.15)' : '#16213e',
                  border: `2px solid ${bohPartnerRole === role.id ? '#e94560' : '#333'}`,
                  color: '#fff',
                  cursor: 'pointer',
                  fontFamily: '"Courier New", monospace',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '15px' }}>{role.emoji} {role.name}</span>
                  {bohPartnerRole === role.id && (
                    <span style={{ color: '#e94560', fontSize: '12px' }}>✓ SELECTED</span>
                  )}
                </div>
                <div style={{ color: '#e94560', fontSize: '11px', marginTop: '4px', letterSpacing: '1px' }}>
                  {role.ability}
                </div>
                <div style={{ color: '#888', fontSize: '11px', marginTop: '2px' }}>
                  {role.desc}
                </div>
              </button>
            ))}
          </div>

          {bohPartnerRole && (
            <>
              <label style={labelStyle}>BOH PARTNER NAME (optional)</label>
              <input
                type="text"
                value={bohPartnerName}
                onChange={e => setBohPartnerName(e.target.value)}
                maxLength={40}
                placeholder="Their name..."
                style={inputStyle}
              />
            </>
          )}

          {error && <ErrorMsg msg={error} />}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn btn-secondary"
              onClick={() => setStep(2)}
              style={{ flex: 1, fontSize: '14px', padding: '12px' }}
            >
              ← BACK
            </button>
            <button
              className="btn btn-primary"
              onClick={handleJoin}
              disabled={loading}
              style={{ flex: 2, fontSize: '16px', padding: '14px', opacity: loading ? 0.6 : 1 }}
            >
              {loading ? 'JOINING...' : '🏁 JOIN THE RACE'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ErrorMsg({ msg }) {
  return (
    <div style={{
      color: '#ff4444',
      fontSize: '13px',
      textAlign: 'center',
      marginBottom: '12px',
      fontFamily: '"Courier New", monospace',
    }}>
      {msg}
    </div>
  );
}
