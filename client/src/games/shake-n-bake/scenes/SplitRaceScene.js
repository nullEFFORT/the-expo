import Phaser from 'phaser';

const ROAD_STRIP_SPACING = 1200;
const STRIP_W = 800;
const STRIP_H = 800;
const BASE_SCROLL_SPEED = 1;
const ACTIVE_SCROLL_SPEED = 8;
const BOOST_SCROLL_SPEED = 20;

export default class SplitRaceScene extends Phaser.Scene {
  constructor() {
    super({ key: 'SplitRaceScene' });
    this.players = {};
    this.playerCameras = {};
    this.lapThreshold = 500;
    this.layouts = [];
  }

  create() {
    // We don't use Phaser's built-in rendering for the road —
    // each player gets a canvas texture that we draw Mode 7 style.
    // Phaser just manages the cameras/viewports and effects.

    this.cameras.main.setVisible(false);
  }

  // ── Player Management ──────────────────────────────────────────

  addPlayer(playerId, entry) {
    if (this.players[playerId]) return;

    const stripIndex = Object.keys(this.players).length;
    const stripX = stripIndex * ROAD_STRIP_SPACING;
    const cx = stripX + STRIP_W / 2;
    const cy = STRIP_H / 2;

    // Create a CanvasTexture for this player's Mode 7 road
    const texKey = `road_${playerId}`;
    const canvasTex = this.textures.createCanvas(texKey, STRIP_W, STRIP_H);
    const roadSprite = this.add.image(cx, cy, texKey).setDepth(0);

    // Kart sprite (drawn on top of road canvas)
    const kartTexKey = `kart_${playerId}`;
    this.createKartTexture(kartTexKey, this.hexToInt(entry.colorScheme));
    const kart = this.add.sprite(cx, cy + 180, kartTexKey).setDepth(50).setScale(3);

    // Particles
    const boostEmitter = this.add.particles(0, 0, 'star', {
      speed: { min: 100, max: 250 }, scale: { start: 2, end: 0 },
      lifespan: 500, blendMode: 'ADD', emitting: false, quantity: 12,
    }).setDepth(90);

    const smokeEmitter = this.add.particles(0, 0, 'smoke', {
      speed: { min: 20, max: 60 }, scale: { start: 2, end: 4 },
      alpha: { start: 0.7, end: 0 }, lifespan: 1000, emitting: false, quantity: 8,
    }).setDepth(90);

    this.players[playerId] = {
      stripX, cx, cy,
      canvasTex, roadSprite, kart,
      boostEmitter, smokeEmitter,
      // Mode 7 state
      roadOffset: 0,        // Vertical scroll position
      scrollSpeed: BASE_SCROLL_SPEED,
      targetScrollSpeed: BASE_SCROLL_SPEED,
      curvature: 0,          // Current road curve (-1 to 1)
      curveTarget: 0,
      curvePhase: Math.random() * 100,
      hillPhase: Math.random() * 100,
      boostTimer: 0,
      spinoutTimer: 0,
      lastScore: entry.score || 0,
      lastScoreTime: Date.now(),
      entry,
    };

    // Create particle textures if not yet done
    if (!this.textures.exists('star')) {
      const s = this.make.graphics({ add: false });
      s.fillStyle(0xffff00, 1);
      s.fillRect(1, 0, 2, 4); s.fillRect(0, 1, 4, 2);
      s.generateTexture('star', 4, 4); s.destroy();
    }
    if (!this.textures.exists('smoke')) {
      const s = this.make.graphics({ add: false });
      s.fillStyle(0x999999, 1); s.fillCircle(6, 6, 6);
      s.generateTexture('smoke', 12, 12); s.destroy();
    }
  }

  createKartTexture(key, color) {
    if (this.textures.exists(key)) return;
    const g = this.make.graphics({ add: false });

    // Back view of kart — wider, seen from behind
    // Body
    g.fillStyle(color, 1);
    g.fillRect(4, 8, 24, 18);
    // Rear wing/spoiler
    g.fillRect(2, 6, 28, 4);
    // Wheels (visible from behind — wider)
    g.fillStyle(0x222222, 1);
    g.fillRect(0, 12, 6, 12);   // left
    g.fillRect(26, 12, 6, 12);  // right
    g.fillStyle(0x444444, 1);
    g.fillRect(1, 13, 4, 4);
    g.fillRect(27, 13, 4, 4);
    // Exhaust pipes
    g.fillStyle(0x666666, 1);
    g.fillRect(10, 24, 3, 4);
    g.fillRect(19, 24, 3, 4);

    // Driver helmet (FOH)
    g.fillStyle(color, 1);
    g.fillCircle(13, 4, 5);
    g.fillStyle(0xffeedd, 1);
    g.fillCircle(13, 3, 3);

    // Rider helmet (BOH — slightly right and behind)
    g.fillStyle(0xffffff, 1);
    g.fillCircle(20, 6, 4);
    g.fillStyle(0xffeedd, 1);
    g.fillCircle(20, 5, 2);

    g.generateTexture(key, 32, 28);
    g.destroy();
  }

  hexToInt(hex) {
    if (!hex) return 0xff0000;
    return parseInt(hex.replace('#', ''), 16);
  }

  // ── Mode 7 Road Renderer ───────────────────────────────────────

  drawMode7Road(player) {
    const canvas = player.canvasTex.canvas;
    const ctx = player.canvasTex.context;
    const W = canvas.width;
    const H = canvas.height;

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.4);
    skyGrad.addColorStop(0, '#1a1a3e');
    skyGrad.addColorStop(0.5, '#2a2a5e');
    skyGrad.addColorStop(1, '#4a6a8e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H * 0.4);

    // Horizon line
    const horizonY = Math.floor(H * 0.4);

    // Road parameters
    const roadWidth = 0.6;   // Road width as fraction of screen at bottom
    const curve = player.curvature;
    const offset = player.roadOffset;

    // Draw road scanlines from horizon to bottom
    for (let y = horizonY; y < H; y++) {
      const depth = (y - horizonY) / (H - horizonY); // 0 at horizon, 1 at bottom
      const perspective = depth * depth; // Non-linear for better depth feel

      // Road width scales with perspective
      const rw = roadWidth * perspective * W;
      const centerX = W / 2 + curve * perspective * W * 0.8;

      const roadLeft = centerX - rw / 2;
      const roadRight = centerX + rw / 2;

      // Grass (alternating green stripes for speed indication)
      const grassStripe = Math.floor((offset * (1 - depth * 0.8) + y) / 12) % 2;
      ctx.fillStyle = grassStripe ? '#2d6a27' : '#247a1e';
      ctx.fillRect(0, y, W, 1);

      // Rumble strips (red/white alternating)
      const rumbleStripe = Math.floor((offset * (1 - depth * 0.8) + y) / 8) % 2;
      const rumbleW = Math.max(4, rw * 0.06);
      ctx.fillStyle = rumbleStripe ? '#cc2222' : '#eeeeee';
      ctx.fillRect(roadLeft - rumbleW, y, rumbleW, 1);
      ctx.fillRect(roadRight, y, rumbleW, 1);

      // Road surface
      const roadStripe = Math.floor((offset * (1 - depth * 0.8) + y) / 10) % 2;
      ctx.fillStyle = roadStripe ? '#3a3a4a' : '#353545';
      ctx.fillRect(roadLeft, y, rw, 1);

      // Center lane marking (dashed)
      const laneStripe = Math.floor((offset * (1 - depth * 0.8) + y) / 16) % 2;
      if (laneStripe && depth > 0.05) {
        const dashW = Math.max(2, rw * 0.01);
        ctx.fillStyle = '#cccccc';
        ctx.fillRect(centerX - dashW / 2, y, dashW, 1);
      }

      // Side lane markings
      if (depth > 0.1) {
        const sideStripe = Math.floor((offset * (1 - depth * 0.8) + y) / 20) % 2;
        if (sideStripe) {
          const sw = Math.max(1, rw * 0.008);
          ctx.fillStyle = '#aaaaaa';
          ctx.fillRect(roadLeft + rw * 0.3 - sw / 2, y, sw, 1);
          ctx.fillRect(roadLeft + rw * 0.7 - sw / 2, y, sw, 1);
        }
      }
    }

    // Vanishing point glow
    ctx.fillStyle = 'rgba(100, 150, 200, 0.15)';
    ctx.beginPath();
    ctx.arc(W / 2 + curve * W * 0.1, horizonY, 60, 0, Math.PI * 2);
    ctx.fill();

    player.canvasTex.refresh();
  }

  // ── Camera Management ──────────────────────────────────────────

  updateCameras(layouts) {
    this.layouts = layouts;

    for (const [pid, cam] of Object.entries(this.playerCameras)) {
      if (!layouts.find(l => l.playerId === parseInt(pid))) {
        this.cameras.remove(cam);
        delete this.playerCameras[pid];
      }
    }

    for (const layout of layouts) {
      const pid = layout.playerId;
      const player = this.players[pid];
      if (!player) continue;

      let cam = this.playerCameras[pid];
      if (!cam) {
        cam = this.cameras.add(layout.x, layout.y, layout.w, layout.h);
        cam.setBackgroundColor(0x1a1a3e);
        this.playerCameras[pid] = cam;
      } else {
        cam.setViewport(layout.x, layout.y, layout.w, layout.h);
      }

      // Each camera shows its player's strip, fit to viewport
      const zoom = layout.h / STRIP_H;
      cam.setZoom(zoom);
      cam.centerOn(player.cx, player.cy);
      cam.setRoundPixels(true);
    }

    this.cameras.main.setVisible(false);
  }

  // ── Data Updates ───────────────────────────────────────────────

  updateRaceData(entries, lapThreshold) {
    if (!entries) return;
    this.lapThreshold = lapThreshold || 500;

    for (const entry of entries) {
      if (!this.players[entry.playerId]) {
        this.addPlayer(entry.playerId, entry);
      }

      const p = this.players[entry.playerId];
      const now = Date.now();
      const scoreDelta = entry.score - p.lastScore;
      const timeDelta = (now - p.lastScoreTime) / 1000;

      if (scoreDelta > 0) {
        const velocity = scoreDelta / Math.max(timeDelta, 0.5);
        p.targetScrollSpeed = ACTIVE_SCROLL_SPEED + velocity * 0.5;
        p.lastScore = entry.score;
        p.lastScoreTime = now;
      } else if (timeDelta > 10) {
        p.targetScrollSpeed = BASE_SCROLL_SPEED;
      }

      p.entry = entry;
    }
  }

  triggerPowerUp(pu) {
    const p = this.players[pu.playerId];
    if (!p) return;
    p.boostTimer = 90;
    p.targetScrollSpeed = BOOST_SCROLL_SPEED;
    p.boostEmitter.setPosition(p.kart.x, p.kart.y + 20);
    p.boostEmitter.explode(15);
    this.tweens.add({
      targets: p.kart, scaleX: 4, scaleY: 4,
      duration: 200, yoyo: true, ease: 'Back.easeOut',
    });
  }

  triggerSpinout(so) {
    const p = this.players[so.playerId];
    if (!p) return;
    p.spinoutTimer = 60;
    p.targetScrollSpeed = 0;
    p.smokeEmitter.setPosition(p.kart.x, p.kart.y);
    p.smokeEmitter.explode(10);
    this.tweens.add({
      targets: p.kart, rotation: p.kart.rotation + Math.PI * 4,
      duration: 1000, ease: 'Cubic.easeOut',
    });
  }

  // ── Frame Update ───────────────────────────────────────────────

  update(time, delta) {
    for (const [pid, p] of Object.entries(this.players)) {
      // Timers
      if (p.boostTimer > 0) {
        p.boostTimer--;
        if (p.boostTimer === 0) p.targetScrollSpeed = ACTIVE_SCROLL_SPEED;
      }
      if (p.spinoutTimer > 0) {
        p.spinoutTimer--;
        if (p.spinoutTimer === 0) {
          p.targetScrollSpeed = BASE_SCROLL_SPEED;
          p.kart.setRotation(0);
        }
      }

      // Ease scroll speed
      p.scrollSpeed += (p.targetScrollSpeed - p.scrollSpeed) * 0.05;

      // Advance road
      p.roadOffset += p.scrollSpeed;

      // Random gentle curves
      p.curvePhase += 0.003 + p.scrollSpeed * 0.0005;
      p.curveTarget = Math.sin(p.curvePhase) * 0.3 + Math.sin(p.curvePhase * 2.7) * 0.15;
      p.curvature += (p.curveTarget - p.curvature) * 0.02;

      // Draw the Mode 7 road
      this.drawMode7Road(p);

      // Kart sway with curve
      if (p.spinoutTimer <= 0) {
        p.kart.x = p.cx + p.curvature * -30;
        p.kart.rotation = p.curvature * 0.15;
      }

      // Position kart at bottom of viewport
      p.kart.y = p.cy + 220;

      // Boost trail particles while boosting
      if (p.boostTimer > 0 && p.boostTimer % 5 === 0) {
        p.boostEmitter.setPosition(p.kart.x, p.kart.y + 30);
        p.boostEmitter.explode(3);
      }
    }
  }
}
