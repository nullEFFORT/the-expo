import { useState, useEffect, useRef } from 'react';

/**
 * React overlay for one player's viewport.
 * Positioned absolutely over the Three.js canvas.
 */
export default function PlayerHUD({ layout, entry, lapThreshold, isHero, proximityWarning }) {
  const [popState, setPopState] = useState(null); // { amount, color } or null
  const lastScoreRef = useRef(entry?.score || 0);

  // Detect score increase → trigger pop
  useEffect(() => {
    if (!entry) return;
    const delta = entry.score - lastScoreRef.current;
    if (delta > 0) {
      let color = '#e94560';
      if (delta >= 200) color = '#ffd700';   // gold — monster
      else if (delta >= 100) color = '#ff6600'; // orange — big check
      else if (delta >= 50) color = '#33cc33';  // green — solid
      // else keep default red

      setPopState({ amount: delta, color, key: Date.now() });
      const t = setTimeout(() => setPopState(null), 1800);
      lastScoreRef.current = entry.score;
      return () => clearTimeout(t);
    }
    lastScoreRef.current = entry.score;
  }, [entry?.score]);

  if (!entry) return null;

  const progress = lapThreshold > 0 ? Math.min((entry.score / lapThreshold) * 100, 100) : 0;
  const fontSize = isHero ? 1 : 0.7;

  // Calculate pop scale based on amount
  let popScale = 1;
  let popColor = '#e94560';
  if (popState) {
    const intensity = Math.min(popState.amount / 100, 3); // 0-3x
    popScale = 1 + intensity * 0.8;
    popColor = popState.color;
  }

  return (
    <div style={{
      position: 'absolute',
      left: layout.x,
      top: layout.y,
      width: layout.w,
      height: layout.h,
      pointerEvents: 'none',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      border: '2px solid rgba(255,255,255,0.15)',
      boxSizing: 'border-box',
      overflow: 'hidden',
    }}>
      {/* Top: Progress bar + name */}
      <div>
        <div style={{
          height: isHero ? 8 : 5,
          background: 'rgba(0,0,0,0.6)',
          position: 'relative',
        }}>
          <div style={{
            height: '100%',
            width: `${progress}%`,
            background: entry.position === 1 ? '#ffd700' : entry.colorScheme,
            transition: 'width 0.5s ease-out',
          }} />
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: '#fff' }} />
          <div style={{
            position: 'absolute', right: 0, top: 0, bottom: 0, width: 3,
            backgroundImage: 'repeating-linear-gradient(0deg, #fff 0px, #fff 2px, #000 2px, #000 4px)',
          }} />
        </div>

        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: `${4 * fontSize}px ${8 * fontSize}px`,
          background: 'rgba(0,0,0,0.5)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: `${6 * fontSize}px` }}>
            <span style={{
              background: entry.position === 1 ? '#ffd700' : entry.position === 2 ? '#c0c0c0' : entry.position === 3 ? '#cd7f32' : '#444',
              color: entry.position <= 3 ? '#000' : '#fff',
              padding: `${2 * fontSize}px ${6 * fontSize}px`,
              fontFamily: '"Courier New", monospace',
              fontWeight: 'bold',
              fontSize: `${14 * fontSize}px`,
            }}>
              P{entry.position}
            </span>
            <span style={{
              width: `${10 * fontSize}px`,
              height: `${10 * fontSize}px`,
              background: entry.colorScheme,
              display: 'inline-block',
              border: '1px solid rgba(255,255,255,0.3)',
            }} />
            <span style={{
              color: '#fff',
              fontFamily: '"Courier New", monospace',
              fontWeight: 'bold',
              fontSize: `${14 * fontSize}px`,
              textShadow: '1px 1px 2px #000',
            }}>
              {entry.displayName}
            </span>
          </div>

          <span style={{
            color: '#888',
            fontFamily: '"Courier New", monospace',
            fontSize: `${11 * fontSize}px`,
          }}>
            LAP {entry.laps + 1}
          </span>
        </div>
      </div>

      {/* Proximity Warning */}
      {proximityWarning && !popState && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(233, 69, 96, 0.8)',
          padding: `${6 * fontSize}px ${16 * fontSize}px`,
          fontFamily: '"Courier New", monospace',
          fontWeight: 'bold',
          fontSize: `${13 * fontSize}px`,
          color: '#fff',
          textShadow: '1px 1px 3px #000',
          whiteSpace: 'nowrap',
          animation: 'proximityPulse 1.5s ease-in-out infinite',
          pointerEvents: 'none',
        }}>
          {proximityWarning}
        </div>
      )}

      {/* Sale Pop — giant "+$XXX" floating in the center */}
      {popState && (
        <div
          key={popState.key}
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            fontFamily: '"Courier New", monospace',
            fontWeight: 'bold',
            color: popState.color,
            textShadow: `0 0 15px ${popState.color}, 0 0 30px ${popState.color}, 2px 2px 4px #000`,
            pointerEvents: 'none',
            animation: 'salePop 1.8s ease-out forwards',
            whiteSpace: 'nowrap',
            fontSize: `${(40 + Math.min(popState.amount / 4, 80)) * fontSize}px`,
          }}
        >
          +${popState.amount.toFixed(0)}
        </div>
      )}

      {/* Bottom: Stats */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: `${6 * fontSize}px ${10 * fontSize}px`,
        background: 'rgba(0,0,0,0.5)',
        fontFamily: '"Courier New", monospace',
      }}>
        <span style={{
          color: popState ? popColor : '#e94560',
          fontWeight: 'bold',
          fontSize: `${18 * fontSize * popScale}px`,
          transition: 'font-size 0.4s ease-out, color 0.3s',
          textShadow: popState ? `0 0 10px ${popColor}` : 'none',
          display: 'inline-block',
        }}>
          ${entry.score.toFixed(0)}
        </span>

        <div style={{
          display: 'flex',
          gap: `${12 * fontSize}px`,
          fontSize: `${12 * fontSize}px`,
          color: '#aaa',
        }}>
          <span>⚡{entry.powerUps}</span>
          <span>💨{entry.spinouts}</span>
        </div>
      </div>
    </div>
  );
}
