import { useState } from 'react';
import usePlayer from '../hooks/usePlayer.js';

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

export default function Login() {
  const { login } = usePlayer();
  const [alias, setAlias] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!alias.trim()) { setError('Enter your alias.'); return; }
    if (pin.length !== 4) { setError('PIN must be 4 digits.'); return; }

    setLoading(true);
    setError('');
    try {
      await login(alias.trim(), pin);
      // Parent (JoinFlow) re-renders on isLoggedIn change
    } catch (err) {
      setError(err.message || 'Login failed. Check your alias and PIN.');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <label style={labelStyle}>ALIAS</label>
      <input
        type="text"
        value={alias}
        onChange={e => setAlias(e.target.value)}
        maxLength={30}
        placeholder="Your racing alias..."
        autoComplete="username"
        style={inputStyle}
      />

      <label style={labelStyle}>PIN</label>
      <input
        type="password"
        inputMode="numeric"
        value={pin}
        onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
        maxLength={4}
        placeholder="4-digit PIN"
        autoComplete="current-password"
        style={inputStyle}
      />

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
        type="submit"
        disabled={loading}
        style={{
          width: '100%',
          padding: '14px',
          background: loading ? '#555' : '#e94560',
          border: 'none',
          color: '#fff',
          fontSize: '16px',
          fontFamily: '"Courier New", monospace',
          fontWeight: 'bold',
          letterSpacing: '2px',
          cursor: loading ? 'not-allowed' : 'pointer',
        }}
      >
        {loading ? 'LOGGING IN...' : '🏁 LOG IN'}
      </button>
    </form>
  );
}
