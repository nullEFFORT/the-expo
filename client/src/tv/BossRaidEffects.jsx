import { useState, useEffect, useRef } from 'react';

// ── Damage / Heal popup numbers ──────────────────────────────────────────────

export function DamagePopup({ amount, isCrit, isHeal, x, y, id, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1100);
    return () => clearTimeout(t);
  }, [onDone]);

  const color = isHeal ? '#44ff66' : isCrit ? '#ffdd00' : '#ff4444';
  const size = isCrit ? Math.min(42, 24 + Math.floor(amount / 20)) : Math.min(32, 18 + Math.floor(amount / 30));
  const rotation = (Math.random() * 20 - 10).toFixed(1);

  return (
    <div style={{
      position: 'absolute',
      left: x,
      top: y,
      color,
      fontSize: `${size}px`,
      fontFamily: '"Courier New", monospace',
      fontWeight: 'bold',
      textShadow: `0 0 8px ${color}, 0 2px 0 rgba(0,0,0,0.8)`,
      animation: 'damagePopFloat 1.1s ease-out forwards',
      transform: `rotate(${rotation}deg)`,
      pointerEvents: 'none',
      zIndex: 200,
      whiteSpace: 'nowrap',
      userSelect: 'none',
    }}>
      {isHeal ? '+' : '-'}{amount}
      {isCrit && <span style={{ fontSize: '14px', marginLeft: '4px', color: '#fff' }}>CRIT!</span>}
    </div>
  );
}

// ── Screen flash overlay ─────────────────────────────────────────────────────

export function FlashOverlay({ color = 'rgba(255,255,255,0.4)', duration = 200, onDone }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); onDone?.(); }, duration);
    return () => clearTimeout(t);
  }, [duration, onDone]);

  if (!visible) return null;
  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      background: color,
      pointerEvents: 'none',
      zIndex: 300,
      animation: `flashFade ${duration}ms ease-out forwards`,
    }} />
  );
}

// ── Particle burst (on mob death / revive) ───────────────────────────────────

const PARTICLE_EMOJIS = ['✨', '⭐', '💫', '🌟', '💥', '🔥'];

export function ParticleBurst({ x, y, count = 10, onDone }) {
  const particles = useRef(
    Array.from({ length: count }, (_, i) => ({
      id: i,
      emoji: PARTICLE_EMOJIS[Math.floor(Math.random() * PARTICLE_EMOJIS.length)],
      angle: (360 / count) * i + Math.random() * 30,
      distance: 50 + Math.random() * 60,
      size: 16 + Math.random() * 14,
      duration: 600 + Math.random() * 400,
    }))
  ).current;

  useEffect(() => {
    const t = setTimeout(onDone, 1100);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <>
      {particles.map(p => {
        const rad = (p.angle * Math.PI) / 180;
        const dx = Math.cos(rad) * p.distance;
        const dy = Math.sin(rad) * p.distance;
        return (
          <div key={p.id} style={{
            position: 'absolute',
            left: x,
            top: y,
            fontSize: `${p.size}px`,
            pointerEvents: 'none',
            zIndex: 250,
            animation: `particleBurst ${p.duration}ms ease-out forwards`,
            '--dx': `${dx}px`,
            '--dy': `${dy}px`,
          }}>
            {p.emoji}
          </div>
        );
      })}
    </>
  );
}

// ── Area ambient particles ────────────────────────────────────────────────────

const AREA_PARTICLES = {
  TAVERN:        { emoji: '🔥', count: 6, speed: 3 },
  OVERLAND:      { emoji: '🌿', count: 5, speed: 4 },
  DUNGEON_ENTRY: { emoji: '💧', count: 7, speed: 2.5 },
  ROOM_1:        { emoji: '🕯️', count: 5, speed: 2 },
  ROOM_2:        { emoji: '🕸️', count: 6, speed: 2 },
  MINIBOSS_1:    { emoji: '⚡', count: 8, speed: 4 },
  MINIBOSS_2:    { emoji: '⚡', count: 8, speed: 4 },
  BOSS_FIGHT:    { emoji: '🔥', count: 12, speed: 5 },
  APPROACH:      { emoji: '💀', count: 6, speed: 3 },
  BOSS_DOOR:     { emoji: '🩸', count: 8, speed: 3 },
  TREASURE:      { emoji: '✨', count: 8, speed: 3 },
  VICTORY:       { emoji: '🎉', count: 10, speed: 5 },
};

export function AmbientParticles({ area }) {
  const cfg = AREA_PARTICLES[area] || { emoji: '✨', count: 5, speed: 3 };
  const particles = useRef(
    Array.from({ length: cfg.count }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * -8}s`,
      duration: `${(8 / cfg.speed) + Math.random() * 3}s`,
      size: 14 + Math.random() * 10,
    }))
  ).current;

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      overflow: 'hidden',
      zIndex: 1,
    }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: 'absolute',
          left: p.left,
          bottom: '-20px',
          fontSize: `${p.size}px`,
          animation: `ambientFloat ${p.duration} ${p.delay} ease-in-out infinite`,
          opacity: 0.5,
        }}>
          {cfg.emoji}
        </div>
      ))}
    </div>
  );
}

// ── Boss name card ────────────────────────────────────────────────────────────

export function BossNameCard({ name, emoji, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 400,
      pointerEvents: 'none',
      animation: 'bossCardEnter 3s ease forwards',
    }}>
      <div style={{
        background: 'rgba(0,0,0,0.85)',
        border: '3px solid #ff2020',
        padding: '24px 48px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        boxShadow: '0 0 40px rgba(255,32,32,0.6)',
      }}>
        <div style={{ fontSize: '64px' }}>{emoji || '🐲'}</div>
        <div style={{
          color: '#ff2020',
          fontSize: '11px',
          fontFamily: '"Courier New", monospace',
          letterSpacing: '6px',
        }}>BOSS ENCOUNTER</div>
        <div style={{
          color: '#fff',
          fontSize: '32px',
          fontFamily: '"Courier New", monospace',
          fontWeight: 'bold',
          letterSpacing: '4px',
          textShadow: '0 0 20px #ff2020',
        }}>{name}</div>
      </div>
    </div>
  );
}

// ── Phase banner ──────────────────────────────────────────────────────────────

export function PhaseBanner({ phase, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2500);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 400,
      pointerEvents: 'none',
      animation: 'phaseBannerAnim 2.5s ease forwards',
    }}>
      <div style={{
        color: '#ff2020',
        fontSize: '72px',
        fontFamily: '"Courier New", monospace',
        fontWeight: 'bold',
        letterSpacing: '8px',
        textShadow: '0 0 30px #ff2020, 0 0 60px #ff000066',
        textTransform: 'uppercase',
      }}>
        PHASE {phase}
      </div>
    </div>
  );
}

// ── Speech Bubble (RPG-style) ─────────────────────────────────────────────────

export function SpeechBubble({ text, onDone }) {
  useEffect(() => {
    const duration = Math.max(2000, Math.min(4000, text.length * 65));
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [text, onDone]);

  return (
    <div style={{
      position: 'absolute',
      bottom: 'calc(100% + 14px)',
      left: '50%',
      transform: 'translateX(-50%)',
      background: '#f5efd8',
      border: '2px solid #2a1a00',
      borderRadius: '8px',
      padding: '7px 11px',
      maxWidth: '190px',
      minWidth: '70px',
      zIndex: 150,
      whiteSpace: 'normal',
      wordBreak: 'break-word',
      animation: 'bubbleIn 0.18s ease-out',
      pointerEvents: 'none',
      boxShadow: '2px 3px 0 rgba(0,0,0,0.6)',
    }}>
      <span style={{
        color: '#1a0a00',
        fontSize: '11px',
        fontFamily: 'Georgia, "Times New Roman", serif',
        lineHeight: 1.4,
        display: 'block',
        textAlign: 'center',
      }}>
        {text}
      </span>
      {/* Tail — border layer */}
      <div style={{
        position: 'absolute',
        bottom: '-13px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 0, height: 0,
        borderLeft: '9px solid transparent',
        borderRight: '9px solid transparent',
        borderTop: '13px solid #2a1a00',
      }} />
      {/* Tail — fill layer */}
      <div style={{
        position: 'absolute',
        bottom: '-9px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 0, height: 0,
        borderLeft: '7px solid transparent',
        borderRight: '7px solid transparent',
        borderTop: '10px solid #f5efd8',
      }} />
    </div>
  );
}

// ── Scene Card (JRPG story-beat) ──────────────────────────────────────────────

export function SceneCard({ text, onDone }) {
  const duration = Math.max(2800, Math.min(5200, text.length * 58));

  useEffect(() => {
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [text, onDone, duration]);

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0,0,0,0.78)',
      zIndex: 500,
      pointerEvents: 'none',
      animation: `sceneCardBg ${duration}ms ease forwards`,
    }}>
      <div style={{
        background: 'linear-gradient(160deg, #110e05, #1e1808)',
        border: '2px solid #8b6914',
        padding: '28px 48px',
        maxWidth: '65%',
        textAlign: 'center',
        boxShadow: '0 0 50px rgba(200,150,20,0.35), inset 0 0 24px rgba(0,0,0,0.6)',
        animation: `sceneCardContent ${duration}ms ease forwards`,
      }}>
        {/* Decorative top rule */}
        <div style={{
          color: '#8b6914',
          fontSize: '14px',
          letterSpacing: '12px',
          marginBottom: '12px',
          opacity: 0.7,
        }}>
          ✦ ✦ ✦
        </div>
        <div style={{
          color: '#e8d5a0',
          fontSize: '19px',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontStyle: 'italic',
          lineHeight: 1.65,
          letterSpacing: '0.3px',
          textShadow: '0 0 12px rgba(200,160,60,0.45)',
        }}>
          {text}
        </div>
        <div style={{
          color: '#8b6914',
          fontSize: '14px',
          letterSpacing: '12px',
          marginTop: '12px',
          opacity: 0.7,
        }}>
          ✦ ✦ ✦
        </div>
      </div>
    </div>
  );
}
