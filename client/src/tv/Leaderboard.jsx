export default function Leaderboard({ entries, raceName, raceType }) {
  const sorted = [...(entries || [])].sort((a, b) => a.position - b.position);

  const typeLabels = {
    total_revenue: 'DOLLAR DASH',
    check_count: 'CHECK RACE',
    dessert_count: 'DESSERT DERBY',
    coke_count: 'THE COKE 500',
    item_count: 'ITEM RUSH',
  };

  const formatScore = (score, type) => {
    if (type === 'total_revenue') return `$${score.toFixed(0)}`;
    return score.toFixed(0);
  };

  return (
    <div style={{
      width: '280px',
      background: 'rgba(13, 13, 26, 0.9)',
      borderLeft: '3px solid #e94560',
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      overflow: 'hidden',
    }}>
      <div style={{ textAlign: 'center', marginBottom: '8px' }}>
        <div className="pixel-text" style={{ color: '#e94560', fontSize: '16px' }}>
          {typeLabels[raceType] || raceType}
        </div>
        <div style={{ color: '#666', fontSize: '11px' }}>{raceName}</div>
      </div>

      {sorted.map((entry, idx) => (
        <div key={entry.playerId} style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px',
          background: idx === 0 ? 'rgba(255, 215, 0, 0.1)' : 'rgba(255,255,255,0.03)',
          border: idx === 0 ? '1px solid #ffd700' : '1px solid transparent',
          borderRadius: '4px',
        }}>
          <div style={{
            width: '28px',
            height: '28px',
            background: idx === 0 ? '#ffd700' : idx === 1 ? '#c0c0c0' : idx === 2 ? '#cd7f32' : '#333',
            color: idx < 3 ? '#000' : '#888',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: '14px',
            fontFamily: '"Courier New", monospace',
          }}>
            {entry.position}
          </div>

          <div style={{
            width: '12px',
            height: '12px',
            background: entry.colorScheme,
            border: '1px solid rgba(255,255,255,0.3)',
          }} />

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: '13px',
              fontWeight: 'bold',
              color: idx === 0 ? '#ffd700' : '#eee',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {entry.displayName}
            </div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Lap {entry.laps + 1} • {entry.powerUps}⚡ {entry.spinouts}💨
            </div>
          </div>

          <div style={{
            fontSize: '14px',
            fontWeight: 'bold',
            color: '#e94560',
            fontFamily: '"Courier New", monospace',
          }}>
            {formatScore(entry.score, raceType)}
          </div>
        </div>
      ))}

      {(!entries || entries.length === 0) && (
        <div style={{ textAlign: 'center', color: '#555', padding: '20px', fontSize: '13px' }}>
          Waiting for racers...
          <br />
          <span style={{ fontSize: '11px' }}>Scan the QR code to join!</span>
        </div>
      )}
    </div>
  );
}
