import { CONFIG } from "./config.js";

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Environment {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.cx = width / 2;
    this.cy = height / 2;
    this.rx = width * 0.42;
    this.ry = height * 0.39;

    const rand = createSeededRandom(40927);

    this.outerWall = this._generateContour(44, 1.12, 1.18, rand);
    this.agateRingA = this._generateContour(44, 1.05, 1.09, rand);
    this.agateRingB = this._generateContour(44, 0.99, 1.03, rand);
    this.innerFloor = this._generateContour(44, 0.94, 0.98, rand);

    this.crystals = this._generateCrystals(26, rand);
    this.fissures = this._generateFissures(7, rand);
    this.conduits = this._generateConduits();
    this.spores = this._generateSpores(42, rand);
  }

  _generateContour(segments, minScale, maxScale, rand) {
    const points = [];
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const scale = minScale + rand() * (maxScale - minScale);
      points.push({
        angle,
        x: this.cx + Math.cos(angle) * this.rx * scale,
        y: this.cy + Math.sin(angle) * this.ry * scale,
      });
    }
    return points;
  }

  _generateCrystals(count, rand) {
    const clusters = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const anchorScale = 0.97 + rand() * 0.05;
      const bx = this.cx + Math.cos(angle) * this.rx * anchorScale;
      const by = this.cy + Math.sin(angle) * this.ry * anchorScale;

      // Point roughly inward toward the hollow center
      const inwardAngle = Math.atan2(this.cy - by, this.cx - bx);
      const shardCount = 2 + Math.floor(rand() * 3);
      const shards = [];

      for (let j = 0; j < shardCount; j++) {
        shards.push({
          angle: inwardAngle + (rand() - 0.5) * 0.7,
          length: 22 + rand() * 38,
          width: 7 + rand() * 10,
          hueShift: rand(),
          phase: rand() * Math.PI * 2,
        });
      }

      clusters.push({ bx, by, shards });
    }
    return clusters;
  }

  _generateFissures(count, rand) {
    const cracks = [];
    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.3;
      const segments = [];
      let dist = 48;
      let angle = baseAngle;
      segments.push({
        x: this.cx + Math.cos(angle) * dist,
        y: this.cy + Math.sin(angle) * dist,
      });

      const steps = 4 + Math.floor(rand() * 4);
      for (let s = 0; s < steps; s++) {
        dist += 28 + rand() * 34;
        angle += (rand() - 0.5) * 0.32;
        segments.push({
          x: this.cx + Math.cos(angle) * dist,
          y: this.cy + Math.sin(angle) * dist,
        });
      }
      cracks.push({
        points: segments,
        phase: rand() * Math.PI * 2,
      });
    }
    return cracks;
  }

  _generateConduits() {
    // 4 heavy autoclave containment anchors bolted into the geode crust
    const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    return angles.map((angle) => ({
      angle,
      outerX: this.cx + Math.cos(angle) * this.rx * 1.16,
      outerY: this.cy + Math.sin(angle) * this.ry * 1.16,
      innerX: this.cx + Math.cos(angle) * this.rx * 0.86,
      innerY: this.cy + Math.sin(angle) * this.ry * 0.86,
    }));
  }

  _generateSpores(count, rand) {
    const spores = [];
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 0.86;
      spores.push({
        x: this.cx + Math.cos(angle) * this.rx * dist,
        y: this.cy + Math.sin(angle) * this.ry * dist,
        r: 1 + rand() * 2.1,
        vx: (rand() - 0.5) * 8,
        vy: -4 - rand() * 9,
        alpha: 0.2 + rand() * 0.45,
        phase: rand() * Math.PI * 2,
      });
    }
    return spores;
  }

  update(dt) {
    for (const spore of this.spores) {
      spore.x += spore.vx * dt;
      spore.y += spore.vy * dt;

      const nx = (spore.x - this.cx) / (this.rx * 0.88);
      const ny = (spore.y - this.cy) / (this.ry * 0.88);
      if (nx * nx + ny * ny > 1) {
        spore.y = this.cy + this.ry * 0.72;
        spore.x = this.cx + (Math.sin(spore.phase) * 0.6) * this.rx;
      }
    }
  }

  clampToHollow(x, y, radius) {
    const maxRx = this.rx * 0.88 - radius;
    const maxRy = this.ry * 0.88 - radius;
    const dx = x - this.cx;
    const dy = y - this.cy;
    const norm = Math.sqrt((dx * dx) / (maxRx * maxRx) + (dy * dy) / (maxRy * maxRy));

    if (norm > 1) {
      return {
        x: this.cx + dx / norm,
        y: this.cy + dy / norm,
      };
    }
    return { x, y };
  }

  render(ctx, elapsed) {
    this._drawRockBackground(ctx);
    this._drawPolygon(ctx, this.outerWall, CONFIG.COLORS.CRUST_OUTER);
    this._drawPolygon(ctx, this.agateRingA, CONFIG.COLORS.AGATE_BAND_A);
    this._drawPolygon(ctx, this.agateRingB, CONFIG.COLORS.AGATE_BAND_B);
    this._drawFloor(ctx, elapsed);
    this._drawFissures(ctx, elapsed);
    this._drawConduits(ctx);
    this._drawCrystals(ctx, elapsed);
    this._drawSpores(ctx, elapsed);
  }

  _drawRockBackground(ctx) {
    const grad = ctx.createRadialGradient(
      this.cx,
      this.cy,
      this.ry * 0.4,
      this.cx,
      this.cy,
      this.width * 0.65
    );
    grad.addColorStop(0, "#120d1a");
    grad.addColorStop(1, CONFIG.COLORS.BACKGROUND);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawPolygon(ctx, points, fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
  }

  _drawFloor(ctx, elapsed) {
    const grad = ctx.createRadialGradient(
      this.cx,
      this.cy,
      24,
      this.cx,
      this.cy,
      this.rx * 0.96
    );
    const pulse = 0.03 * Math.sin(elapsed * 0.8);
    grad.addColorStop(0, `rgba(60, 38, 92, ${0.42 + pulse})`);
    grad.addColorStop(0.55, "#14101e");
    grad.addColorStop(1, "#0b0912");

    this._drawPolygon(ctx, this.innerFloor, grad);

    ctx.strokeStyle = "rgba(159, 111, 214, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  _drawFissures(ctx, elapsed) {
    ctx.save();
    for (const crack of this.fissures) {
      const glow = 0.22 + Math.sin(elapsed * 1.3 + crack.phase) * 0.12;
      ctx.strokeStyle = `rgba(176, 118, 240, ${glow})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      crack.points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      ctx.strokeStyle = "rgba(10, 6, 16, 0.85)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawConduits(ctx) {
    ctx.save();
    for (const conduit of this.conduits) {
      ctx.strokeStyle = "#262330";
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(conduit.outerX, conduit.outerY);
      ctx.lineTo(conduit.innerX, conduit.innerY);
      ctx.stroke();

      ctx.strokeStyle = "rgba(140, 128, 165, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(conduit.outerX, conduit.outerY);
      ctx.lineTo(conduit.innerX, conduit.innerY);
      ctx.stroke();

      // Anchor bolt cap
      ctx.fillStyle = "#181520";
      ctx.strokeStyle = "rgba(159, 111, 214, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(conduit.innerX, conduit.innerY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCrystals(ctx, elapsed) {
    ctx.save();
    for (const cluster of this.crystals) {
      for (const shard of cluster.shards) {
        const cos = Math.cos(shard.angle);
        const sin = Math.sin(shard.angle);
        const perpX = -sin;
        const perpY = cos;

        const tipX = cluster.bx + cos * shard.length;
        const tipY = cluster.by + sin * shard.length;
        const leftX = cluster.bx + perpX * (shard.width * 0.5);
        const leftY = cluster.by + perpY * (shard.width * 0.5);
        const rightX = cluster.bx - perpX * (shard.width * 0.5);
        const rightY = cluster.by - perpY * (shard.width * 0.5);

        const shimmer = 0.72 + Math.sin(elapsed * 1.4 + shard.phase) * 0.18;
        const fill =
          shard.hueShift > 0.45
            ? `rgba(116, 72, 174, ${shimmer})`
            : `rgba(82, 54, 132, ${shimmer})`;

        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(leftX, leftY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(rightX, rightY);
        ctx.closePath();
        ctx.fill();

        // Bright crystalline facet highlight
        ctx.fillStyle = `rgba(214, 188, 250, ${0.28 + (shimmer - 0.54) * 0.5})`;
        ctx.beginPath();
        ctx.moveTo(leftX, leftY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(cluster.bx, cluster.by);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "rgba(220, 198, 252, 0.35)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(leftX, leftY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(rightX, rightY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawSpores(ctx, elapsed) {
    ctx.save();
    for (const spore of this.spores) {
      const flicker = 0.65 + Math.sin(elapsed * 2.1 + spore.phase) * 0.35;
      ctx.fillStyle = `rgba(212, 186, 250, ${spore.alpha * flicker})`;
      ctx.beginPath();
      ctx.arc(spore.x, spore.y, spore.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
