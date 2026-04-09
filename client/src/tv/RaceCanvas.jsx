import { useRef, useEffect, useCallback } from 'react';
import { generateTrackPath, drawTrack, getPositionOnTrack } from './sprites/track.js';
import { drawCar } from './sprites/cars.js';
import { ParticleSystem, FlashOverlay } from './sprites/effects.js';

const PIXEL_SCALE = 4;
const FPS = 30;
const LERP_SPEED = 0.08;

export default function RaceCanvas({ entries, lapThreshold, powerUps, spinouts }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    trackPath: null,
    carPositions: {}, // playerId -> { current: 0-1, target: 0-1 }
    particles: new ParticleSystem(),
    flash: new FlashOverlay(),
    animFrame: null,
  });

  // Process new entries → update target positions
  useEffect(() => {
    if (!entries || entries.length === 0) return;

    const state = stateRef.current;
    for (const entry of entries) {
      const progress = lapThreshold > 0
        ? (entry.score % lapThreshold) / lapThreshold
        : 0;

      if (!state.carPositions[entry.playerId]) {
        state.carPositions[entry.playerId] = {
          current: progress,
          target: progress,
          color: entry.colorScheme,
          name: entry.displayName,
          position: entry.position,
          score: entry.score,
          laps: entry.laps,
        };
      } else {
        const car = state.carPositions[entry.playerId];
        // Handle lap wrapping — if target wraps around, adjust current
        if (progress < car.target - 0.5) {
          car.current -= 1;
        }
        car.target = progress;
        car.color = entry.colorScheme;
        car.name = entry.displayName;
        car.position = entry.position;
        car.score = entry.score;
        car.laps = entry.laps;
      }
    }
  }, [entries, lapThreshold]);

  // Process power-ups
  useEffect(() => {
    if (!powerUps || powerUps.length === 0) return;
    const state = stateRef.current;
    for (const pu of powerUps) {
      const car = state.carPositions[pu.playerId];
      if (car && state.trackPath) {
        const pos = getPositionOnTrack(state.trackPath, car.current);
        state.particles.emit(pos.x, pos.y, pu.type === 'big_check_nitro' ? 'nitro' : 'boost');
      }
      if (pu.type === 'big_check_nitro') {
        state.flash.trigger('#ff0');
      }
    }
  }, [powerUps]);

  // Process spinouts
  useEffect(() => {
    if (!spinouts || spinouts.length === 0) return;
    const state = stateRef.current;
    for (const so of spinouts) {
      const car = state.carPositions[so.playerId];
      if (car && state.trackPath) {
        const pos = getPositionOnTrack(state.trackPath, car.current);
        state.particles.emit(pos.x, pos.y, 'spinout');
      }
    }
  }, [spinouts]);

  // Main render loop
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const state = stateRef.current;

    // Size canvas to container
    const rect = canvas.parentElement.getBoundingClientRect();
    if (canvas.width !== rect.width || canvas.height !== rect.height) {
      canvas.width = rect.width;
      canvas.height = rect.height;
    }

    const W = canvas.width;
    const H = canvas.height;

    // Generate track if needed
    if (!state.trackPath || state.lastW !== W || state.lastH !== H) {
      const cx = W * 0.5;
      const cy = H * 0.5;
      const rx = W * 0.35;
      const ry = H * 0.38;
      state.trackPath = generateTrackPath(cx, cy, rx, ry);
      state.lastW = W;
      state.lastH = H;
    }

    // Clear
    ctx.fillStyle = '#0d0d1a';
    ctx.fillRect(0, 0, W, H);

    // Retro grid background
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < W; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Draw track
    drawTrack(ctx, state.trackPath, Math.min(60, W * 0.05));

    // Lerp car positions and draw
    const cars = Object.values(state.carPositions);
    cars.sort((a, b) => b.position - a.position); // Draw leader last (on top)

    for (const car of cars) {
      // Smooth interpolation
      car.current += (car.target - car.current) * LERP_SPEED;

      // Normalize
      const progress = ((car.current % 1) + 1) % 1;
      const pos = getPositionOnTrack(state.trackPath, progress);

      // Draw car
      drawCar(ctx, pos.x - 16, pos.y - 24, car.color, PIXEL_SCALE);

      // Name label above car
      ctx.fillStyle = car.color;
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(car.name, pos.x, pos.y - 30);

      // Position badge
      ctx.fillStyle = car.position === 1 ? '#ffd700' : '#fff';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText(`P${car.position}`, pos.x, pos.y - 42);
    }

    // Update and draw particles
    state.particles.update();
    state.particles.draw(ctx);

    // Flash overlay
    state.flash.update();
    state.flash.draw(ctx, W, H);

    // Title
    ctx.fillStyle = '#e94560';
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SHAKE N BAKE', 20, 35);

    ctx.fillStyle = '#888';
    ctx.font = '14px "Courier New", monospace';
    ctx.fillText('"If you ain\'t first, you\'re last."', 20, 55);

    state.animFrame = requestAnimationFrame(render);
  }, []);

  useEffect(() => {
    const interval = 1000 / FPS;
    let lastTime = 0;

    function loop(time) {
      if (time - lastTime >= interval) {
        lastTime = time;
        render();
      }
      stateRef.current.animFrame = requestAnimationFrame(loop);
    }

    stateRef.current.animFrame = requestAnimationFrame(loop);

    return () => {
      if (stateRef.current.animFrame) {
        cancelAnimationFrame(stateRef.current.animFrame);
      }
    };
  }, [render]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  );
}
