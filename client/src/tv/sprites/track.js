// Generate oval track path points
// Returns an array of {x, y} points that form the track centerline

export function generateTrackPath(centerX, centerY, radiusX, radiusY, numPoints = 200) {
  const points = [];
  for (let i = 0; i < numPoints; i++) {
    const angle = (i / numPoints) * Math.PI * 2;
    points.push({
      x: centerX + Math.cos(angle) * radiusX,
      y: centerY + Math.sin(angle) * radiusY,
    });
  }
  return points;
}

export function drawTrack(ctx, path, trackWidth = 60) {
  // Track background (dark asphalt)
  ctx.strokeStyle = '#2a2a3a';
  ctx.lineWidth = trackWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(path[i].x, path[i].y);
  }
  ctx.closePath();
  ctx.stroke();

  // Track border (outer)
  ctx.strokeStyle = '#444';
  ctx.lineWidth = trackWidth + 4;
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(path[i].x, path[i].y);
  }
  ctx.closePath();
  ctx.stroke();

  // Re-draw track surface on top of border
  ctx.strokeStyle = '#2a2a3a';
  ctx.lineWidth = trackWidth;
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(path[i].x, path[i].y);
  }
  ctx.closePath();
  ctx.stroke();

  // Lane markings (dashed center line)
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 15]);
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(path[i].x, path[i].y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish line
  const start = path[0];
  const next = path[1];
  const angle = Math.atan2(next.y - start.y, next.x - start.x);
  const perpAngle = angle + Math.PI / 2;
  const halfWidth = trackWidth / 2;

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(
    start.x + Math.cos(perpAngle) * halfWidth,
    start.y + Math.sin(perpAngle) * halfWidth
  );
  ctx.lineTo(
    start.x - Math.cos(perpAngle) * halfWidth,
    start.y - Math.sin(perpAngle) * halfWidth
  );
  ctx.stroke();

  // Checkered pattern on start line
  const checkerSize = 6;
  const numCheckers = Math.floor(trackWidth / checkerSize);
  for (let i = 0; i < numCheckers; i++) {
    const t = (i / numCheckers - 0.5) * trackWidth;
    const cx = start.x + Math.cos(perpAngle) * t;
    const cy = start.y + Math.sin(perpAngle) * t;
    if (i % 2 === 0) {
      ctx.fillStyle = '#fff';
    } else {
      ctx.fillStyle = '#111';
    }
    ctx.fillRect(cx - checkerSize / 2, cy - checkerSize / 2, checkerSize, checkerSize);
  }
}

export function getPositionOnTrack(path, progress) {
  // progress is 0.0 to 1.0 (fraction of one lap)
  const idx = Math.floor(progress * path.length) % path.length;
  return path[idx];
}
