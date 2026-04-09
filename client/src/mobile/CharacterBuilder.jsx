import { useState } from 'react';

// Sprite sheet: 256×384, 32×32 per cell, 8 cols × 12 rows (0-indexed)
const CELL_W = 32;
const CELL_H = 32;
const SPRITE_URL = '/models/characters/char free/global.png';
const SHEET_W = 256;
const SHEET_H = 384;
const PREVIEW_SCALE = 4;

// Build flat options list from one or more rows
function buildOptions(rows) {
  return rows.flatMap(row =>
    Array.from({ length: 8 }, (_, col) => ({ row, col }))
  );
}

// Sprite sheet category map (32×32 cells, 8 cols × 12 rows):
//   Rows  0–1:  Skin tones / heads (16 variants)
//   Rows  2–3:  Hair styles        (16 variants)
//   Rows  4–5:  Shirts             (16 variants, reds/burgundies)
//   Rows  6–7:  Dark pants         (16 variants)
//   Rows  8–9:  Light/khaki pants  (16 variants)
//   Rows 10–11: Purple pants       (16 variants)
//
// Layer order (bottom → top): head(1) → pants(2) → shirt(3) → hair(4)
export const CHAR_PARTS = [
  { key: 'skinTone', label: 'SKIN TONE',  options: buildOptions([0, 1]),            zIndex: 1 },
  { key: 'pants',    label: 'PANTS',      options: buildOptions([6, 7, 8, 9, 10, 11]), zIndex: 2 },
  { key: 'shirt',    label: 'SHIRT',      options: buildOptions([4, 5]),            zIndex: 3 },
  { key: 'hair',     label: 'HAIR STYLE', options: buildOptions([2, 3]),            zIndex: 4 },
];

export const DEFAULT_CHAR_CONFIG = Object.fromEntries(
  CHAR_PARTS.map(p => [p.key, 0])
);

// ── Sprite thumbnail button ──────────────────────────────────────────────────

function SpriteOption({ row, col, selected, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '44px',
        height: '44px',
        padding: 0,
        background: selected ? 'rgba(233,69,96,0.25)' : '#0d0d1a',
        border: `2px solid ${selected ? '#e94560' : '#222233'}`,
        borderRadius: '3px',
        cursor: 'pointer',
        overflow: 'hidden',
        position: 'relative',
        flexShrink: 0,
        outline: 'none',
        transition: 'border-color 0.1s',
      }}
    >
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: `${CELL_W}px`,
        height: `${CELL_H}px`,
        marginTop: `-${CELL_H / 2}px`,
        marginLeft: `-${CELL_W / 2}px`,
        backgroundImage: `url(${SPRITE_URL})`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: `-${col * CELL_W}px -${row * CELL_H}px`,
        backgroundSize: `${SHEET_W}px ${SHEET_H}px`,
        imageRendering: 'pixelated',
        transform: 'scale(1.25)',
        transformOrigin: 'center',
      }} />
    </button>
  );
}

// ── Collapsible part category ────────────────────────────────────────────────

function PartCategory({ label, options, selected, onChange }) {
  const [open, setOpen] = useState(true);

  return (
    <div style={{ marginBottom: '10px' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          background: 'none',
          border: 'none',
          borderBottom: '1px solid #1a1a2e',
          padding: '6px 0',
          cursor: 'pointer',
          color: '#e94560',
          fontFamily: '"Courier New", monospace',
        }}
      >
        <span style={{ fontSize: '11px', letterSpacing: '2px' }}>{label}</span>
        <span style={{ fontSize: '10px', color: '#555' }}>
          {selected + 1}/{options.length} {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div style={{
          display: 'flex',
          gap: '5px',
          flexWrap: 'wrap',
          paddingTop: '8px',
          paddingBottom: '8px',
        }}>
          {options.map((opt, idx) => (
            <SpriteOption
              key={idx}
              row={opt.row}
              col={opt.col}
              selected={selected === idx}
              onClick={() => onChange(idx)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Composite preview ────────────────────────────────────────────────────────

function CharPreview({ config }) {
  const pw = CELL_W * PREVIEW_SCALE;
  const ph = CELL_H * PREVIEW_SCALE;

  return (
    <div style={{
      position: 'relative',
      width: `${pw}px`,
      height: `${ph}px`,
      background: '#0a0a18',
      border: '2px solid #2a2a3a',
      imageRendering: 'pixelated',
      flexShrink: 0,
    }}>
      {CHAR_PARTS.map(({ key, options, zIndex }) => {
        const idx = config[key] ?? 0;
        const opt = options[Math.min(idx, options.length - 1)];
        return (
          <div
            key={key}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `url(${SPRITE_URL})`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: `-${opt.col * pw}px -${opt.row * ph}px`,
              backgroundSize: `${SHEET_W * PREVIEW_SCALE}px ${SHEET_H * PREVIEW_SCALE}px`,
              zIndex,
              imageRendering: 'pixelated',
            }}
          />
        );
      })}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function CharacterBuilder({ value, onChange }) {
  const config = value || DEFAULT_CHAR_CONFIG;

  const handleRandomize = () => {
    const random = Object.fromEntries(
      CHAR_PARTS.map(p => [p.key, Math.floor(Math.random() * p.options.length)])
    );
    onChange(random);
  };

  return (
    <div>
      {/* Preview + randomize */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '20px' }}>
        <CharPreview config={config} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ color: '#888', fontSize: '11px', fontFamily: '"Courier New", monospace' }}>
            LIVE PREVIEW
          </div>
          <button
            onClick={handleRandomize}
            style={{
              padding: '10px 14px',
              background: '#16213e',
              border: '2px solid #e94560',
              color: '#e94560',
              cursor: 'pointer',
              fontFamily: '"Courier New", monospace',
              fontSize: '14px',
              letterSpacing: '1px',
              whiteSpace: 'nowrap',
            }}
          >
            🎲 RANDOM
          </button>
          <div style={{ color: '#444', fontSize: '10px', fontFamily: '"Courier New", monospace', lineHeight: '1.5' }}>
            {CHAR_PARTS.length} LAYERS<br/>
            {CHAR_PARTS.reduce((sum, p) => sum + p.options.length, 0)} OPTIONS
          </div>
        </div>
      </div>

      {/* Part pickers */}
      {CHAR_PARTS.map(part => (
        <PartCategory
          key={part.key}
          label={part.label}
          options={part.options}
          selected={config[part.key] ?? 0}
          onChange={idx => onChange({ ...config, [part.key]: idx })}
        />
      ))}
    </div>
  );
}
