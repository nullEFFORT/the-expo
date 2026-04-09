import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import usePlayer from '../hooks/usePlayer.js';
import { api } from '../utils/api.js';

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

export default function Register() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { savePlayer } = usePlayer();
  const [name, setName] = useState('');
  const [vehicle, setVehicle] = useState('shopping_cart');
  const [color, setColor] = useState(COLORS[Math.floor(Math.random() * COLORS.length)]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    if (!name.trim()) {
      setError('Enter a driver name, hotshot.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await api.joinRace({
        joinToken: token,
        displayName: name.trim(),
        vehicleType: vehicle,
        colorScheme: color,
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
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mobile-app" style={{
      padding: '20px',
      maxWidth: '400px',
      margin: '0 auto',
    }}>
      <div className="pixel-text" style={{
        color: '#e94560',
        fontSize: '28px',
        textAlign: 'center',
        marginBottom: '8px',
      }}>
        SHAKE N BAKE
      </div>
      <div style={{
        color: '#888',
        textAlign: 'center',
        fontSize: '13px',
        marginBottom: '30px',
      }}>
        "If you ain't first, you're last."
      </div>

      {/* Driver Name */}
      <label style={{ color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px' }}>
        DRIVER NAME
      </label>
      <input
        type="text"
        value={name}
        onChange={e => setName(e.target.value)}
        maxLength={30}
        placeholder="Enter your racing name..."
        style={{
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
        }}
      />

      {/* Vehicle */}
      <label style={{ color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px' }}>
        VEHICLE
      </label>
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

      {/* Color */}
      <label style={{ color: '#e94560', fontSize: '12px', fontWeight: 'bold', letterSpacing: '2px' }}>
        COLOR
      </label>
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

      {error && (
        <div style={{
          color: '#ff4444',
          fontSize: '13px',
          textAlign: 'center',
          marginBottom: '12px',
          fontFamily: '"Courier New", monospace',
        }}>
          {error}
        </div>
      )}

      <button
        className="btn btn-primary"
        onClick={handleJoin}
        disabled={loading}
        style={{
          width: '100%',
          fontSize: '18px',
          padding: '16px',
          opacity: loading ? 0.6 : 1,
        }}
      >
        {loading ? 'JOINING...' : '🏁 JOIN THE RACE'}
      </button>
    </div>
  );
}
