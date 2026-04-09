// Particle effects for power-ups and spinouts

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  emit(x, y, type) {
    const count = type === 'boost' ? 8 : type === 'nitro' ? 12 : 6;
    const colors = type === 'boost' ? ['#ff6', '#f90', '#f60']
      : type === 'nitro' ? ['#f0f', '#0ff', '#ff0', '#0f0']
      : type === 'spinout' ? ['#888', '#aaa', '#666']
      : ['#f00', '#ff0', '#f80'];

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.03,
        size: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      p.size *= 0.97;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

// Flash overlay for lead changes
export class FlashOverlay {
  constructor() {
    this.alpha = 0;
    this.color = '#fff';
  }

  trigger(color = '#fff') {
    this.alpha = 0.4;
    this.color = color;
  }

  update() {
    if (this.alpha > 0) {
      this.alpha -= 0.02;
    }
  }

  draw(ctx, width, height) {
    if (this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
}
