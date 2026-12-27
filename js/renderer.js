import { CONFIG } from "./config.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  render(state, environment) {
    const { ctx } = this;
    const width = this.canvas.width;
    const height = this.canvas.height;

    ctx.clearRect(0, 0, width, height);

    environment.render(ctx, state.elapsed);
    this._drawAutoclaveCore(width / 2, height / 2, state.elapsed);
    this._drawPlaceholderPlayer(state.player);
    this._drawDebugWatermark(width, height, state);
  }

  _drawAutoclaveCore(cx, cy, elapsed) {
    const { ctx } = this;
    const pulse = 1 + Math.sin(elapsed * 1.8) * 0.04;
    const glowRadius = 110 * pulse;

    const gradient = ctx.createRadialGradient(cx, cy, 12, cx, cy, glowRadius);
    gradient.addColorStop(0, CONFIG.COLORS.CORE_GLOW);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // Faceted geode silhouette placeholder
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = CONFIG.COLORS.CORE_FILL;
    ctx.strokeStyle = CONFIG.COLORS.CORE_STROKE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sides = 7;
    const radius = 42 * pulse;
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
      const jitter = i % 2 === 0 ? 1.0 : 0.86;
      const px = Math.cos(angle) * radius * jitter;
      const py = Math.sin(angle) * radius * jitter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawPlaceholderPlayer(player) {
    const { ctx } = this;

    ctx.save();
    // Subtle headlamp / aura glow against the dark hollow
    const aura = ctx.createRadialGradient(
      player.x,
      player.y,
      4,
      player.x,
      player.y,
      68
    );
    aura.addColorStop(0, "rgba(232, 224, 245, 0.2)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e6e3ea";
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(159, 111, 214, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawDebugWatermark(width, height, state) {
    const { ctx } = this;
    ctx.fillStyle = CONFIG.COLORS.TEXT_MUTED;
    ctx.font = "12px 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `PHASE 2 // ${state.mode.toUpperCase()}`,
      width - 40,
      height - 40
    );
  }
}
