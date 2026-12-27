import { CONFIG } from "./config.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  render(state) {
    const { ctx } = this;
    const width = this.canvas.width;
    const height = this.canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Base chamber floor
    ctx.fillStyle = CONFIG.COLORS.BACKGROUND;
    ctx.fillRect(0, 0, width, height);

    this._drawChamberGrid(width, height);
    this._drawChamberBorder(width, height);
    this._drawAutoclaveCore(width / 2, height / 2, state.elapsed);
    this._drawPlaceholderPlayer(state.player);
    this._drawDebugWatermark(width, height, state);
  }

  _drawChamberGrid(width, height) {
    const { ctx } = this;
    const step = 48;

    ctx.strokeStyle = CONFIG.COLORS.GRID_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  _drawChamberBorder(width, height) {
    const { ctx } = this;
    const pad = 28;

    ctx.strokeStyle = CONFIG.COLORS.CHAMBER_BORDER;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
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
    ctx.fillStyle = "#e6e3ea";
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(159, 111, 214, 0.7)";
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
      `PHASE 1 // ${state.mode.toUpperCase()}`,
      width - 40,
      height - 40
    );
  }
}
