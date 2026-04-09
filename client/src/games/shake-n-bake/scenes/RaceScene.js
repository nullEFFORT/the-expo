import Phaser from 'phaser';

// ── Track geometry ───────────────────────────────────────────────────
// Mario Kart style oval with curves — defined as path points

function buildTrackPath(cx, cy, rx, ry, numPoints = 300) {
  const pts = [];
  for (let i = 0; i < numPoints; i++) {
    const t = i / numPoints;
    const angle = t * Math.PI * 2;
    // Add some wobble for a more organic MK track shape
    const wobbleX = Math.sin(angle * 3) * rx * 0.08;
    const wobbleY = Math.cos(angle * 2) * ry * 0.06;
    pts.push({
      x: cx + Math.cos(angle) * (rx + wobbleX),
      y: cy + Math.sin(angle) * (ry + wobbleY),
    });
  }
  return pts;
}

// ── Kart colors (MK-style bright palette) ────────────────────────────
const KART_COLORS = {
  '#ff0000': 0xff0000, '#00ff00': 0x00ff00, '#0000ff': 0x4444ff,
  '#ffff00': 0xffff00, '#ff00ff': 0xff00ff, '#00ffff': 0x00ffff,
  '#ff6600': 0xff6600, '#9900ff': 0x9900ff, '#ff3366': 0xff3366,
  '#33cc33': 0x33cc33, '#3366ff': 0x3366ff, '#ffcc00': 0xffcc00,
};

function getColor(hex) {
  return KART_COLORS[hex] || 0xff0000;
}

// ── Generate textures at runtime (no asset files) ────────────────────

function createKartTexture(scene, key, color) {
  const g = scene.add.graphics();

  // Kart body (top-down, chunky pixel style)
  g.fillStyle(color, 1);
  // Main body
  g.fillRect(6, 2, 20, 28);
  // Front bumper
  g.fillRect(8, 0, 16, 4);
  // Rear
  g.fillRect(8, 28, 16, 4);

  // Windshield
  g.fillStyle(0x334455, 1);
  g.fillRect(10, 4, 12, 6);

  // Wheels (dark)
  g.fillStyle(0x222222, 1);
  g.fillRect(2, 4, 5, 8);   // front-left
  g.fillRect(25, 4, 5, 8);  // front-right
  g.fillRect(2, 20, 5, 8);  // rear-left
  g.fillRect(25, 20, 5, 8); // rear-right

  // Wheel highlights
  g.fillStyle(0x444444, 1);
  g.fillRect(3, 5, 3, 2);
  g.fillRect(26, 5, 3, 2);
  g.fillRect(3, 21, 3, 2);
  g.fillRect(26, 21, 3, 2);

  // Driver helmet (circle on top)
  g.fillStyle(Phaser.Display.Color.Brighten(color, 30), 1);
  g.fillCircle(16, 16, 5);
  g.fillStyle(0xffeedd, 1);
  g.fillCircle(16, 14, 3); // visor

  g.generateTexture(key, 32, 32);
  g.destroy();
}

function createTrackTextures(scene) {
  // Grass tile
  const grass = scene.add.graphics();
  grass.fillStyle(0x2d5a27, 1);
  grass.fillRect(0, 0, 64, 64);
  // Grass detail
  grass.fillStyle(0x347a2e, 1);
  for (let i = 0; i < 8; i++) {
    const gx = Math.floor(Math.random() * 60);
    const gy = Math.floor(Math.random() * 60);
    grass.fillRect(gx, gy, 3, 5);
  }
  grass.generateTexture('grass', 64, 64);
  grass.destroy();

  // Track surface
  const road = scene.add.graphics();
  road.fillStyle(0x3a3a4a, 1);
  road.fillRect(0, 0, 8, 8);
  road.generateTexture('road', 8, 8);
  road.destroy();

  // Boost pad
  const boost = scene.add.graphics();
  boost.fillStyle(0xff8800, 1);
  boost.fillRect(0, 0, 24, 24);
  boost.fillStyle(0xffcc00, 1);
  boost.fillRect(4, 4, 16, 16);
  boost.fillStyle(0xffffff, 1);
  boost.fillRect(8, 8, 8, 8);
  boost.generateTexture('boostpad', 24, 24);
  boost.destroy();

  // Item box (MK question block style)
  const item = scene.add.graphics();
  item.fillStyle(0xffaa00, 1);
  item.fillRect(0, 0, 20, 20);
  item.fillStyle(0xffdd44, 1);
  item.fillRect(2, 2, 16, 16);
  item.fillStyle(0xffaa00, 1);
  // Question mark
  item.fillRect(7, 5, 6, 2);
  item.fillRect(11, 7, 2, 4);
  item.fillRect(9, 11, 2, 2);
  item.fillRect(9, 14, 2, 2);
  item.generateTexture('itembox', 20, 20);
  item.destroy();

  // Star (power-up particle)
  const star = scene.add.graphics();
  star.fillStyle(0xffff00, 1);
  star.fillRect(2, 0, 4, 8);
  star.fillRect(0, 2, 8, 4);
  star.generateTexture('star', 8, 8);
  star.destroy();

  // Smoke (spinout particle)
  const smoke = scene.add.graphics();
  smoke.fillStyle(0x888888, 1);
  smoke.fillCircle(6, 6, 6);
  smoke.generateTexture('smoke', 12, 12);
  smoke.destroy();

  // Checkered flag
  const flag = scene.add.graphics();
  const cs = 6;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      flag.fillStyle((r + c) % 2 === 0 ? 0xffffff : 0x111111, 1);
      flag.fillRect(c * cs, r * cs, cs, cs);
    }
  }
  flag.generateTexture('checkered', 24, 24);
  flag.destroy();
}

// ── Scene functions ──────────────────────────────────────────────────

export const RaceScene = {
  create() {
    this.karts = {};       // playerId -> { sprite, label, posLabel, targetProgress, currentProgress, ... }
    this.trackPath = null;
    this.raceData = null;
    this.lapThreshold = 200;

    createTrackTextures(this);

    // Tile the grass background
    const W = this.scale.width;
    const H = this.scale.height;

    this.grassTiles = this.add.tileSprite(0, 0, W * 2, H * 2, 'grass').setOrigin(0, 0).setDepth(0);

    // Build track
    this.rebuildTrack();

    // Title text
    this.titleText = this.add.text(20, 15, 'SHAKE N BAKE', {
      fontFamily: '"Courier New", monospace',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#e94560',
    }).setDepth(100).setShadow(2, 2, '#000', 4);

    this.subtitleText = this.add.text(20, 48, '"If you ain\'t first, you\'re last."', {
      fontFamily: '"Courier New", monospace',
      fontSize: '13px',
      color: '#888888',
    }).setDepth(100);

    // Position indicator text (top right)
    this.positionsText = this.add.text(W - 20, 15, '', {
      fontFamily: '"Courier New", monospace',
      fontSize: '14px',
      color: '#ffffff',
      align: 'right',
    }).setOrigin(1, 0).setDepth(100);

    // Handle resize
    this.scale.on('resize', (gameSize) => {
      this.rebuildTrack();
      this.grassTiles.setSize(gameSize.width * 2, gameSize.height * 2);
      this.positionsText.setX(gameSize.width - 20);
    });

    // Particle emitter for boosts
    this.boostEmitter = this.add.particles(0, 0, 'star', {
      speed: { min: 80, max: 200 },
      scale: { start: 1.5, end: 0 },
      lifespan: 600,
      blendMode: 'ADD',
      emitting: false,
      quantity: 8,
    }).setDepth(90);

    // Particle emitter for spinouts
    this.smokeEmitter = this.add.particles(0, 0, 'smoke', {
      speed: { min: 30, max: 80 },
      scale: { start: 1, end: 2 },
      alpha: { start: 0.8, end: 0 },
      lifespan: 800,
      emitting: false,
      quantity: 6,
    }).setDepth(90);
  },

  rebuildTrack() {
    const W = this.scale.width;
    const H = this.scale.height;
    const cx = W * 0.45;
    const cy = H * 0.5;
    const rx = W * 0.32;
    const ry = H * 0.36;

    this.trackPath = buildTrackPath(cx, cy, rx, ry);

    // Remove old track graphics
    if (this.trackGraphics) this.trackGraphics.destroy();
    if (this.trackBorder) this.trackBorder.destroy();
    if (this.startLine) this.startLine.destroy();
    if (this.trackDecorations) {
      this.trackDecorations.forEach(d => d.destroy());
    }

    const trackWidth = Math.max(50, W * 0.055);

    // Track border (darker edge — like MK rumble strips)
    this.trackBorder = this.add.graphics().setDepth(1);
    this.trackBorder.lineStyle(trackWidth + 12, 0xcc2222);
    this.trackBorder.beginPath();
    this.trackBorder.moveTo(this.trackPath[0].x, this.trackPath[0].y);
    for (const pt of this.trackPath) {
      this.trackBorder.lineTo(pt.x, pt.y);
    }
    this.trackBorder.closePath();
    this.trackBorder.strokePath();

    // White rumble strip
    const rumble = this.add.graphics().setDepth(1);
    rumble.lineStyle(trackWidth + 6, 0xeeeeee);
    rumble.beginPath();
    rumble.moveTo(this.trackPath[0].x, this.trackPath[0].y);
    for (const pt of this.trackPath) {
      rumble.lineTo(pt.x, pt.y);
    }
    rumble.closePath();
    rumble.strokePath();
    if (this.rumbleGraphics) this.rumbleGraphics.destroy();
    this.rumbleGraphics = rumble;

    // Main track surface
    this.trackGraphics = this.add.graphics().setDepth(2);
    this.trackGraphics.lineStyle(trackWidth, 0x3a3a4a);
    this.trackGraphics.beginPath();
    this.trackGraphics.moveTo(this.trackPath[0].x, this.trackPath[0].y);
    for (const pt of this.trackPath) {
      this.trackGraphics.lineTo(pt.x, pt.y);
    }
    this.trackGraphics.closePath();
    this.trackGraphics.strokePath();

    // Center dashed line
    const dashes = this.add.graphics().setDepth(3);
    dashes.lineStyle(2, 0x666666);
    for (let i = 0; i < this.trackPath.length; i += 8) {
      const a = this.trackPath[i];
      const b = this.trackPath[(i + 4) % this.trackPath.length];
      dashes.beginPath();
      dashes.moveTo(a.x, a.y);
      dashes.lineTo(b.x, b.y);
      dashes.strokePath();
    }
    if (this.dashGraphics) this.dashGraphics.destroy();
    this.dashGraphics = dashes;

    // Start/finish line (checkered)
    const start = this.trackPath[0];
    const next = this.trackPath[1];
    const angle = Math.atan2(next.y - start.y, next.x - start.x);
    this.startLine = this.add.sprite(start.x, start.y, 'checkered')
      .setDepth(4)
      .setScale(trackWidth / 24)
      .setRotation(angle + Math.PI / 2);

    // Decorative item boxes along the track
    this.trackDecorations = [];
    const decorSpacing = Math.floor(this.trackPath.length / 6);
    for (let i = 0; i < 6; i++) {
      const idx = (decorSpacing * i + Math.floor(decorSpacing / 2)) % this.trackPath.length;
      const pt = this.trackPath[idx];
      const box = this.add.sprite(pt.x, pt.y, 'itembox')
        .setDepth(5)
        .setScale(1.2);
      this.tweens.add({
        targets: box,
        y: pt.y - 4,
        duration: 800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.trackDecorations.push(box);
    }
  },

  update(time, delta) {
    if (!this.trackPath) return;

    // Lerp all karts toward their target positions
    for (const [pid, kart] of Object.entries(this.karts)) {
      if (kart.targetProgress === undefined) continue;

      // Smooth lerp
      const diff = kart.targetProgress - kart.currentProgress;
      kart.currentProgress += diff * 0.06;

      // Get position on track
      const progress = ((kart.currentProgress % 1) + 1) % 1;
      const idx = Math.floor(progress * this.trackPath.length) % this.trackPath.length;
      const nextIdx = (idx + 1) % this.trackPath.length;
      const pt = this.trackPath[idx];
      const npt = this.trackPath[nextIdx];

      // Angle toward next point
      const angle = Math.atan2(npt.y - pt.y, npt.x - pt.x);

      kart.sprite.setPosition(pt.x, pt.y);
      kart.sprite.setRotation(angle + Math.PI / 2);

      // Update name label position
      kart.label.setPosition(pt.x, pt.y - 28);
      kart.posLabel.setPosition(pt.x, pt.y - 42);

      // Wobble effect when moving fast
      if (Math.abs(diff) > 0.005) {
        kart.sprite.setScale(1.1 + Math.sin(time * 0.01) * 0.05);
      } else {
        kart.sprite.setScale(1.0);
      }
    }

    // Slowly rotate item boxes
    if (this.trackDecorations) {
      for (const box of this.trackDecorations) {
        box.rotation += 0.02;
      }
    }
  },
};

// ── Methods called from React ────────────────────────────────────────

RaceScene.create.prototype = {};

// Attach methods to scene instance via the create function
const originalCreate = RaceScene.create;
RaceScene.create = function () {
  originalCreate.call(this);

  this.updateRaceData = (entries, lapThreshold) => {
    if (!entries || !this.trackPath) return;
    this.lapThreshold = lapThreshold || 200;

    for (const entry of entries) {
      const pid = entry.playerId;
      const progress = lapThreshold > 0
        ? (entry.score % lapThreshold) / lapThreshold
        : 0;

      if (!this.karts[pid]) {
        // Create new kart
        const colorHex = getColor(entry.colorScheme);
        const texKey = `kart_${pid}`;
        createKartTexture(this, texKey, colorHex);

        const sprite = this.add.sprite(0, 0, texKey).setDepth(50 + entry.position);

        const label = this.add.text(0, 0, entry.displayName, {
          fontFamily: '"Courier New", monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: entry.colorScheme,
          stroke: '#000',
          strokeThickness: 3,
        }).setOrigin(0.5).setDepth(60);

        const posLabel = this.add.text(0, 0, `P${entry.position}`, {
          fontFamily: '"Courier New", monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: entry.position === 1 ? '#ffd700' : '#ffffff',
          stroke: '#000',
          strokeThickness: 3,
        }).setOrigin(0.5).setDepth(60);

        this.karts[pid] = {
          sprite, label, posLabel,
          currentProgress: progress,
          targetProgress: progress,
          data: entry,
        };
      } else {
        const kart = this.karts[pid];
        // Handle lap wrap
        if (progress < kart.targetProgress - 0.5) {
          kart.currentProgress -= 1;
        }
        kart.targetProgress = progress;
        kart.data = entry;

        // Update position label
        kart.posLabel.setText(`P${entry.position}`);
        kart.posLabel.setColor(entry.position === 1 ? '#ffd700' : '#ffffff');
        kart.sprite.setDepth(50 + (100 - entry.position)); // leader on top
      }
    }

    // Update positions text (top-right leaderboard)
    const sorted = [...entries].sort((a, b) => a.position - b.position);
    const lines = sorted.map(e => {
      const medal = e.position === 1 ? '🥇' : e.position === 2 ? '🥈' : e.position === 3 ? '🥉' : `P${e.position}`;
      return `${medal} ${e.displayName}  $${e.score.toFixed(0)}`;
    });
    if (this.positionsText) {
      this.positionsText.setText(lines.join('\n'));
    }
  };

  this.triggerPowerUp = (pu) => {
    const kart = this.karts[pu.playerId];
    if (!kart) return;

    // Emit stars at kart position
    this.boostEmitter.setPosition(kart.sprite.x, kart.sprite.y);
    this.boostEmitter.explode(12);

    // Flash the kart
    this.tweens.add({
      targets: kart.sprite,
      scaleX: 1.6,
      scaleY: 1.6,
      duration: 200,
      yoyo: true,
      ease: 'Back.easeOut',
    });

    // Show power-up text
    const txt = this.add.text(kart.sprite.x, kart.sprite.y - 60, `${pu.emoji} ${pu.label}`, {
      fontFamily: '"Courier New", monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffff00',
      stroke: '#000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(200);

    this.tweens.add({
      targets: txt,
      y: txt.y - 50,
      alpha: 0,
      duration: 1500,
      onComplete: () => txt.destroy(),
    });
  };

  this.triggerSpinout = (so) => {
    const kart = this.karts[so.playerId];
    if (!kart) return;

    // Emit smoke
    this.smokeEmitter.setPosition(kart.sprite.x, kart.sprite.y);
    this.smokeEmitter.explode(10);

    // Spin the kart
    this.tweens.add({
      targets: kart.sprite,
      rotation: kart.sprite.rotation + Math.PI * 4,
      duration: 1000,
      ease: 'Cubic.easeOut',
    });

    // Show spinout text
    const txt = this.add.text(kart.sprite.x, kart.sprite.y - 60, `${so.emoji} ${so.label}`, {
      fontFamily: '"Courier New", monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ff4444',
      stroke: '#000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(200);

    this.tweens.add({
      targets: txt,
      y: txt.y - 50,
      alpha: 0,
      duration: 1500,
      onComplete: () => txt.destroy(),
    });
  };

  this.updateRaceInfo = (race) => {
    // Could update title with race name, etc.
  };
};
