import { useState, useEffect } from 'react';

// Sprite sheet: 256×384, 32×32 cells, 8 cols × 12 rows
// Each row is ONE anatomical layer of a single character.
// Each column is ONE walk animation frame (0-7).
// To render: stack ALL rows at the same column index = one walk frame.
// To animate: cycle the column index.

const SPRITE_URL = '/models/characters/char_free/global.png';
const CELL_W = 32;
const CELL_H = 32;
const SHEET_W = 256;
const SHEET_H = 384;
const FRAME_COUNT = 8;
const FRAME_DURATION_MS = 100;
const SHIRT_ROWS = [4, 5]; // Apply hue filter to shirt layer only

// Which rows to render (all body layers). We layer every row in order
// so the sprite composes correctly.
const ALL_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

// Addons
const ACCENT_COLORS = [
  '#ff0000', '#ff6600', '#ffcc00', '#33cc33',
  '#00ccff', '#3366ff', '#9900ff', '#ff3366',
  '#ff00ff', '#00ffff', '#ffff00', '#ffffff',
];

const SHIRT_HUES = [
  { label: 'Red', deg: 0 },
  { label: 'Orange', deg: 30 },
  { label: 'Yellow', deg: 60 },
  { label: 'Green', deg: 120 },
  { label: 'Cyan', deg: 160 },
  { label: 'Blue', deg: 220 },
  { label: 'Purple', deg: 270 },
  { label: 'Pink', deg: 320 },
];

const FLAIR_EMOJIS = ['', '⭐', '🔥', '👑', '🎩', '💎', '🏆', '🎮', '⚡', '🌟', '💀', '🍕'];

export const DEFAULT_CHAR_CONFIG = {
  accentColor: ACCENT_COLORS[0],
  shirtHue: 0,
  flairEmoji: '',
};

// ── Animated Character Preview ──────────────────────────────────────

export function CharacterAvatar({ config, scale = 4, sharedFrame = null }) {
  const [frame, setFrame] = useState(0);

  // Only run our own animation if not using a shared frame counter
  useEffect(() => {
    if (sharedFrame !== null) return;
    const i = setInterval(() => setFrame(f => (f + 1) % FRAME_COUNT), FRAME_DURATION_MS);
    return () => clearInterval(i);
  }, [sharedFrame]);

  const currentFrame = sharedFrame !== null ? sharedFrame : frame;
  const cfg = config || DEFAULT_CHAR_CONFIG;
  const hueShift = cfg.shirtHue || 0;

  const w = CELL_W * scale;
  const h = CELL_H * scale;

  return (
    <div style={{
      position: 'relative',
      width: w,
      height: h,
      imageRendering: 'pixelated',
    }}>
      {ALL_ROWS.map(row => {
        const isShirtLayer = SHIRT_ROWS.includes(row);
        return (
          <div
            key={row}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: w,
              height: h,
              backgroundImage: `url(${SPRITE_URL})`,
              backgroundRepeat: 'no-repeat',
              backgroundSize: `${SHEET_W * scale}px ${SHEET_H * scale}px`,
              backgroundPosition: `-${currentFrame * CELL_W * scale}px -${row * CELL_H * scale}px`,
              imageRendering: 'pixelated',
              filter: isShirtLayer && hueShift ? `hue-rotate(${hueShift}deg)` : 'none',
              zIndex: row,
            }}
          />
        );
      })}
    </div>
  );
}

// ── Helper hook for shared animation frame (multiple avatars in sync) ──

export function useSharedWalkFrame() {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setFrame(f => (f + 1) % FRAME_COUNT), FRAME_DURATION_MS);
    return () => clearInterval(i);
  }, []);
  return frame;
}

// ── Main Character Builder ─────────────────────────────────────────

export default function CharacterBuilder({ value, onChange }) {
  const config = value || DEFAULT_CHAR_CONFIG;

  const update = (patch) => onChange({ ...config, ...patch });

  return (
    <div>
      {/* STICKY CENTERED PREVIEW */}
      <div style={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        background: '#0d0d1a',
        padding: '24px 0 20px',
        borderBottom: '2px solid #1a1a2e',
        marginBottom: '16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}>
        {/* Character box with accent glow */}
        <div style={{
          position: 'relative',
          width: '180px',
          height: '180px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a0a18',
          border: `3px solid ${config.accentColor || '#e94560'}`,
          boxShadow: `0 0 30px ${config.accentColor || '#e94560'}66`,
          borderRadius: '4px',
        }}>
          <CharacterAvatar config={config} scale={5} />

          {/* Flair emoji overlay */}
          {config.flairEmoji && (
            <div style={{
              position: 'absolute',
              top: '6px',
              right: '6px',
              fontSize: '28px',
              textShadow: '0 0 6px #000',
              zIndex: 30,
            }}>
              {config.flairEmoji}
            </div>
          )}
        </div>

        <div style={{
          color: '#888',
          fontSize: '11px',
          letterSpacing: '2px',
          fontFamily: '"Courier New", monospace',
          marginTop: '10px',
        }}>
          LIVE PREVIEW
        </div>
      </div>

      {/* ── SHIRT COLOR ── */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{
          color: '#e94560',
          fontSize: '11px',
          letterSpacing: '2px',
          marginBottom: '8px',
          fontFamily: '"Courier New", monospace',
        }}>
          SHIRT COLOR
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {SHIRT_HUES.map(h => (
            <button
              key={h.deg}
              type="button"
              onClick={() => update({ shirtHue: h.deg })}
              style={{
                width: '48px',
                height: '48px',
                padding: 0,
                background: '#0a0a18',
                border: config.shirtHue === h.deg ? '3px solid #e94560' : '2px solid #333',
                cursor: 'pointer',
                overflow: 'hidden',
                position: 'relative',
                flexShrink: 0,
              }}
              title={h.label}
            >
              {/* Mini preview of shirt layer only with this hue */}
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: CELL_W,
                height: CELL_H,
                backgroundImage: `url(${SPRITE_URL})`,
                backgroundSize: `${SHEET_W}px ${SHEET_H}px`,
                backgroundPosition: `0px -${4 * CELL_H}px`,
                filter: `hue-rotate(${h.deg}deg)`,
                imageRendering: 'pixelated',
              }} />
            </button>
          ))}
        </div>
      </div>

      {/* ── FLAIR ── */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{
          color: '#e94560',
          fontSize: '11px',
          letterSpacing: '2px',
          marginBottom: '8px',
          fontFamily: '"Courier New", monospace',
        }}>
          FLAIR
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {FLAIR_EMOJIS.map((em, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => update({ flairEmoji: em })}
              style={{
                width: '48px',
                height: '48px',
                fontSize: '22px',
                background: config.flairEmoji === em ? 'rgba(233,69,96,0.2)' : '#16213e',
                border: config.flairEmoji === em ? '3px solid #e94560' : '2px solid #333',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#555',
                flexShrink: 0,
              }}
              title={em || 'None'}
            >
              {em || '—'}
            </button>
          ))}
        </div>
      </div>

      {/* ── ACCENT COLOR ── */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{
          color: '#e94560',
          fontSize: '11px',
          letterSpacing: '2px',
          marginBottom: '8px',
          fontFamily: '"Courier New", monospace',
        }}>
          ACCENT COLOR
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {ACCENT_COLORS.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => update({ accentColor: c })}
              style={{
                width: '40px',
                height: '40px',
                background: c,
                border: config.accentColor === c ? '3px solid #fff' : '2px solid #333',
                cursor: 'pointer',
                outline: 'none',
                flexShrink: 0,
                boxShadow: config.accentColor === c ? `0 0 12px ${c}` : 'none',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
