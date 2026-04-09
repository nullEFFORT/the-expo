import { useState, useEffect } from 'react';
import usePlayer from '../hooks/usePlayer.jsx';
import { api } from '../utils/api.js';
import CharacterBuilder, { DEFAULT_CHAR_CONFIG } from './CharacterBuilder.jsx';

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

export default function CreateAccount() {
  const { createAccount } = usePlayer();
  const [step, setStep] = useState(1); // 1=employee, 2=character, 3=alias, 4=pin
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 1
  const [employees, setEmployees] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [empLoading, setEmpLoading] = useState(true);

  // Step 2: character config (vehicles are picked in RaceRegister when a game starts)
  const [charConfig, setCharConfig] = useState(DEFAULT_CHAR_CONFIG);

  // Step 3
  const [alias, setAlias] = useState('');

  // Step 4
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');

  useEffect(() => {
    api.getAvailableEmployees()
      .then(data => setEmployees(data.employees || data || []))
      .catch(() => setEmployees([]))
      .finally(() => setEmpLoading(false));
  }, []);

  const filteredEmployees = employees.filter(emp => {
    const name = (emp.firstName + ' ' + emp.lastName).toLowerCase();
    return name.includes(empSearch.toLowerCase());
  });

  const handleSubmit = async () => {
    if (pin !== pinConfirm) { setError('PINs do not match.'); return; }
    if (pin.length !== 4) { setError('PIN must be 4 digits.'); return; }

    setLoading(true);
    setError('');
    try {
      await createAccount({
        toastEmployeeGuid: selectedEmployee.guid || selectedEmployee.id,
        alias: alias.trim(),
        pin,
        colorScheme: charConfig.accentColor,
        characterConfig: charConfig,
      });
      // Parent re-renders on isLoggedIn change
    } catch (err) {
      const msg = err.message || 'Account creation failed.';
      if (msg.includes('alias') || msg.includes('employee')) {
        setError(msg + ' Go back to change your selection.');
      } else {
        setError(msg);
      }
      setLoading(false);
    }
  };

  const TOTAL_STEPS = 4;

  return (
    <div>
      {/* Step indicator */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '24px' }}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <div key={i} style={{
            flex: 1,
            height: '3px',
            background: i + 1 <= step ? '#e94560' : '#333',
            transition: 'background 0.2s',
          }} />
        ))}
      </div>

      {/* ── STEP 1: Pick Employee ── */}
      {step === 1 && (
        <>
          <div style={{ color: '#888', fontSize: '12px', marginBottom: '16px', fontFamily: '"Courier New", monospace' }}>
            Select your employee record from Toast.
          </div>

          <input
            type="text"
            value={empSearch}
            onChange={e => setEmpSearch(e.target.value)}
            placeholder="Search by name..."
            style={{ ...inputStyle, marginBottom: '12px' }}
          />

          {empLoading ? (
            <div style={{ color: '#888', textAlign: 'center', padding: '20px', fontFamily: '"Courier New", monospace' }}>
              Loading employees...
            </div>
          ) : (
            <div style={{ maxHeight: '340px', overflowY: 'auto', marginBottom: '16px' }}>
              {filteredEmployees.length === 0 ? (
                <div style={{ color: '#555', textAlign: 'center', padding: '20px', fontFamily: '"Courier New", monospace' }}>
                  No employees found.
                </div>
              ) : filteredEmployees.map(emp => (
                <button
                  key={emp.guid || emp.id}
                  type="button"
                  onClick={() => { setSelectedEmployee(emp); setError(''); }}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: '12px',
                    marginBottom: '6px',
                    background: selectedEmployee?.guid === emp.guid ? 'rgba(233,69,96,0.15)' : '#16213e',
                    border: `2px solid ${selectedEmployee?.guid === emp.guid ? '#e94560' : '#333'}`,
                    color: '#fff',
                    cursor: 'pointer',
                    fontFamily: '"Courier New", monospace',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '14px' }}>
                      {emp.firstName} {emp.lastName}
                    </span>
                    {emp.isBoh && (
                      <span style={{
                        background: '#e94560',
                        color: '#fff',
                        fontSize: '10px',
                        padding: '2px 6px',
                        letterSpacing: '1px',
                      }}>BOH</span>
                    )}
                  </div>
                  {emp.jobTitle && (
                    <div style={{ color: '#888', fontSize: '11px', marginTop: '2px' }}>{emp.jobTitle}</div>
                  )}
                </button>
              ))}
            </div>
          )}

          {error && <ErrorMsg msg={error} />}

          <button
            type="button"
            onClick={() => {
              if (!selectedEmployee) { setError('Select an employee to continue.'); return; }
              setError('');
              setStep(2);
            }}
            style={{
              width: '100%',
              padding: '14px',
              background: '#e94560',
              border: 'none',
              color: '#fff',
              fontSize: '16px',
              fontFamily: '"Courier New", monospace',
              fontWeight: 'bold',
              letterSpacing: '2px',
              cursor: 'pointer',
            }}
          >
            NEXT: BUILD YOUR CHARACTER →
          </button>
        </>
      )}

      {/* ── STEP 2: Character Builder ── */}
      {step === 2 && (
        <>
          <div style={{ color: '#888', fontSize: '12px', marginBottom: '16px', fontFamily: '"Courier New", monospace' }}>
            Customize your character.
          </div>

          <CharacterBuilder value={charConfig} onChange={setCharConfig} />

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={() => setStep(1)} style={{
              flex: 1, padding: '12px', background: 'transparent',
              border: '2px solid #333', color: '#aaa',
              fontFamily: '"Courier New", monospace', fontSize: '14px', cursor: 'pointer',
            }}>← BACK</button>
            <button type="button" onClick={() => setStep(3)} style={{
              flex: 2, padding: '12px', background: '#e94560', border: 'none',
              color: '#fff', fontFamily: '"Courier New", monospace', fontSize: '14px',
              fontWeight: 'bold', cursor: 'pointer',
            }}>NEXT: ALIAS →</button>
          </div>
        </>
      )}

      {/* ── STEP 3: Alias ── */}
      {step === 3 && (
        <>
          <div style={{ color: '#888', fontSize: '12px', marginBottom: '16px', fontFamily: '"Courier New", monospace' }}>
            Choose your alias. This is how you'll appear on the leaderboard.
          </div>

          <label style={labelStyle}>ALIAS</label>
          <input
            type="text"
            value={alias}
            onChange={e => setAlias(e.target.value)}
            maxLength={30}
            minLength={2}
            placeholder="Your alias..."
            style={inputStyle}
          />

          {error && <ErrorMsg msg={error} />}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={() => setStep(2)} style={{
              flex: 1, padding: '12px', background: 'transparent',
              border: '2px solid #333', color: '#aaa',
              fontFamily: '"Courier New", monospace', fontSize: '14px', cursor: 'pointer',
            }}>← BACK</button>
            <button type="button" onClick={() => {
              if (alias.trim().length < 2) { setError('Alias must be at least 2 characters.'); return; }
              setError('');
              setStep(4);
            }} style={{
              flex: 2, padding: '12px', background: '#e94560', border: 'none',
              color: '#fff', fontFamily: '"Courier New", monospace', fontSize: '14px',
              fontWeight: 'bold', cursor: 'pointer',
            }}>NEXT: SET PIN →</button>
          </div>
        </>
      )}

      {/* ── STEP 4: PIN ── */}
      {step === 4 && (
        <>
          <div style={{ color: '#888', fontSize: '12px', marginBottom: '16px', fontFamily: '"Courier New", monospace' }}>
            Set a 4-digit PIN to protect your account.
          </div>

          <label style={labelStyle}>PIN</label>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            maxLength={4}
            placeholder="4 digits"
            autoComplete="new-password"
            style={inputStyle}
          />

          <label style={labelStyle}>CONFIRM PIN</label>
          <input
            type="password"
            inputMode="numeric"
            value={pinConfirm}
            onChange={e => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
            maxLength={4}
            placeholder="Repeat PIN"
            autoComplete="new-password"
            style={inputStyle}
          />

          {error && <ErrorMsg msg={error} />}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={() => setStep(3)} style={{
              flex: 1, padding: '12px', background: 'transparent',
              border: '2px solid #333', color: '#aaa',
              fontFamily: '"Courier New", monospace', fontSize: '14px', cursor: 'pointer',
            }}>← BACK</button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              style={{
                flex: 2, padding: '14px',
                background: loading ? '#555' : '#e94560',
                border: 'none', color: '#fff',
                fontFamily: '"Courier New", monospace', fontSize: '16px',
                fontWeight: 'bold', letterSpacing: '2px',
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'CREATING...' : '🏁 CREATE ACCOUNT'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
