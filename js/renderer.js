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

    // Phase 12: Subtle screen shake during high tension / crystal impact
    const tension = state.horrorTension || 0;
    const shakeAmt =
      state.hazardHitFlash > 0.05
        ? state.hazardHitFlash * 5
        : tension > 0.65
          ? (tension - 0.65) * 4.5
          : 0;
    ctx.save();
    if (shakeAmt > 0.05) {
      ctx.translate(
        (Math.random() - 0.5) * shakeAmt,
        (Math.random() - 0.5) * shakeAmt
      );
    }

    environment.render(ctx, state.elapsed);
    this._drawAutoclaveNodes(state);
    this._drawBumperWalls(state);
    this._drawResonantShards(state);
    this._drawInteractables(state);
    this._drawSteamPuffs(state.steamPuffs);
    this._drawAutoclaveCore(width / 2, height / 2, state.elapsed);
    this._drawPlaceholderPlayer(state.player);
    this._drawHorrorOverlay(width, height, state);
    this._drawDebugWatermark(width, height, state);
    ctx.restore();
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

  _drawAutoclaveNodes(state) {
    if (!state.nodes) return;
    const { ctx } = this;
    const valveById = {};
    for (const item of state.interactables) {
      if (item.type === "valve") valveById[item.id] = item;
    }

    ctx.save();
    for (const node of state.nodes) {
      // Draw indirect steam rebound paths (valve → angled bumper → node)
      for (const vid of node.valveIds) {
        const valve = valveById[vid];
        if (!valve) continue;
        const bumper = (state.bumpers || []).find((b) => b.valveId === vid);
        const flow = valve.openLevel || 0;

        ctx.strokeStyle = "#262333";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(valve.x, valve.y);
        if (bumper) ctx.lineTo(bumper.x, bumper.y);
        ctx.lineTo(node.x, node.y);
        ctx.stroke();

        // Animated indirect steam pulse rebounding off the bumper into the node
        ctx.strokeStyle =
          flow > 0.05
            ? `rgba(122, 209, 255, ${(0.28 + flow * 0.65).toFixed(2)})`
            : "rgba(120, 108, 145, 0.2)";
        ctx.lineWidth = flow > 0.05 ? 3 : 1.5;
        if (flow > 0.05) {
          ctx.setLineDash([8, 8]);
          ctx.lineDashOffset = -state.elapsed * (42 + flow * 72);
        }
        ctx.beginPath();
        ctx.moveTo(valve.x, valve.y);
        if (bumper) ctx.lineTo(bumper.x, bumper.y);
        ctx.lineTo(node.x, node.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw node housing
      const x = node.x - node.width / 2;
      const y = node.y - node.height / 2;
      const isComplete = node.trayComplete;
      const hasFlow = node.steamFlow > 0.05;

      ctx.fillStyle = "#14131c";
      ctx.strokeStyle = isComplete
        ? "#58cc94"
        : hasFlow
          ? "#7ad1ff"
          : "rgba(159, 111, 214, 0.45)";
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, node.width, node.height);
      ctx.strokeRect(x, y, node.width, node.height);

      // Sealed sterilization tray slot inside the node
      const trayPad = 8;
      const trayX = x + trayPad;
      const trayY = y + 20;
      const trayW = node.width - trayPad * 2;
      const trayH = node.height - 32;

      ctx.fillStyle = "#0b0a10";
      ctx.strokeStyle = node.traySealed
        ? "rgba(214, 198, 250, 0.45)"
        : "rgba(217, 140, 63, 0.6)";
      ctx.lineWidth = 1.2;
      ctx.fillRect(trayX, trayY, trayW, trayH);
      ctx.strokeRect(trayX, trayY, trayW, trayH);

      // Tray sterilization fill rising from bottom
      const fillH = (node.trayProgress / 100) * (trayH - 2);
      if (fillH > 0) {
        ctx.fillStyle = isComplete
          ? "rgba(88, 204, 148, 0.72)"
          : "rgba(122, 209, 255, 0.55)";
        ctx.fillRect(trayX + 1, trayY + trayH - 1 - fillH, trayW - 2, fillH);
      }

      // Node label & sterilization hold duration
      ctx.font = "10px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = isComplete
        ? "#6fe0aa"
        : node.sterilizing
          ? "#8be8ba"
          : "rgba(230, 227, 234, 0.9)";
      ctx.fillText(node.label, node.x, y + 13);
      ctx.fillText(
        isComplete
          ? "STERILIZED"
          : `${Math.round(node.trayProgress)}% (${node.safeHoldTime.toFixed(1)}s)`,
        node.x,
        y + node.height + 14
      );
    }
    ctx.restore();
  }

  _drawBumperWalls(state) {
    if (!state.bumpers) return;
    const { ctx } = this;
    const valveById = {};
    for (const item of state.interactables) {
      if (item.type === "valve") valveById[item.id] = item;
    }

    ctx.save();
    for (const b of state.bumpers) {
      const valve = valveById[b.valveId];
      const activeFlow = valve ? valve.openLevel : 0;
      const glow = Math.max(b.hitGlow || 0, activeFlow);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      // Subtle glow aura when steam rebounds off the deflector
      if (glow > 0.05) {
        ctx.shadowColor = "rgba(122, 209, 255, 0.8)";
        ctx.shadowBlur = 10 + glow * 10;
      }

      // Angled steel deflector plate
      ctx.fillStyle = "#202430";
      ctx.strokeStyle =
        glow > 0.05 ? "#8be0ff" : "rgba(180, 165, 205, 0.6)";
      ctx.lineWidth = 2;
      ctx.fillRect(-b.halfLen, -5, b.halfLen * 2, 10);
      ctx.strokeRect(-b.halfLen, -5, b.halfLen * 2, 10);

      // Specular reflective inner edge
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(210, 240, 255, ${(0.25 + glow * 0.65).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-b.halfLen + 4, 0);
      ctx.lineTo(b.halfLen - 4, 0);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  _drawResonantShards(state) {
    if (!state.resonantShards) return;
    const { ctx } = this;
    const player = state.player;

    ctx.save();
    for (const s of state.resonantShards) {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      const isNear = dist <= s.warnRange;
      const pulse = 0.7 + Math.sin(state.elapsed * 3.4 + s.phase) * 0.3;

      ctx.save();
      ctx.translate(s.x, s.y);

      // Proximity warning zone ring
      if (isNear) {
        ctx.strokeStyle = `rgba(235, 92, 110, ${(0.45 + pulse * 0.4).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, s.warnRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Expanding resonance aura
      const auraR = s.radius + 14 + pulse * 14;
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
      grad.addColorStop(
        0,
        isNear
          ? `rgba(235, 82, 108, ${(0.45 * pulse).toFixed(2)})`
          : `rgba(196, 75, 130, ${(0.28 * pulse).toFixed(2)})`
      );
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Jagged resonant crystal silhouette with proximity vibration
      const vibe = isNear ? 2.1 : 0.4;
      const vx = Math.sin(state.elapsed * 42 + s.phase) * vibe;
      const vy = Math.cos(state.elapsed * 37 + s.phase) * vibe;
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(s.angle + Math.sin(state.elapsed * 1.6 + s.phase) * 0.05);
      ctx.fillStyle = isNear ? "#6b1f38" : "#44172b";
      ctx.strokeStyle = isNear ? "#ff6b84" : "#d95b7a";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const spikes = 6;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2;
        const r = i % 2 === 0 ? s.radius : s.radius * 0.48;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Floating warning indicator when player approaches
      if (isNear) {
        ctx.font = "bold 11px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ff8599";
        ctx.fillText("! RESONANT SHARD", 0, -s.radius - 12);
      }

      ctx.restore();
    }

    // Brief crimson flash vignette on crystal collision
    if (state.hazardHitFlash > 0.01) {
      ctx.fillStyle = `rgba(220, 50, 75, ${(state.hazardHitFlash * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    ctx.restore();
  }

  _drawInteractables(state) {
    const { ctx } = this;
    for (const item of state.interactables) {
      const isNearby = item.id === state.nearbyInteractableId;

      ctx.save();
      ctx.translate(item.x, item.y);

      if (isNearby) {
        ctx.strokeStyle = "rgba(194, 155, 240, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, item.radius + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (item.type === "valve") {
        const level = item.openLevel || 0;

        // Directional steam jet cone when open
        if (level > 0.05) {
          ctx.save();
          ctx.rotate(item.ventAngle);
          const jetLen = 28 + level * 52;
          const jetGrad = ctx.createLinearGradient(item.radius, 0, item.radius + jetLen, 0);
          jetGrad.addColorStop(0, `rgba(180, 228, 255, ${(0.28 * level).toFixed(3)})`);
          jetGrad.addColorStop(1, "rgba(180, 228, 255, 0)");
          ctx.fillStyle = jetGrad;
          ctx.beginPath();
          ctx.moveTo(item.radius, -4);
          ctx.lineTo(item.radius + jetLen, -14 - level * 12);
          ctx.lineTo(item.radius + jetLen, 14 + level * 12);
          ctx.lineTo(item.radius, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Valve housing
        ctx.fillStyle = "#1c1a24";
        ctx.strokeStyle = level > 0.05 ? "#7ad1ff" : "rgba(180, 165, 200, 0.55)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Circular flow-level arc gauge around the valve
        if (level > 0.01) {
          ctx.strokeStyle = "#88e0ff";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            item.radius + 5,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * level
          );
          ctx.stroke();
        }

        // Rotating wheel spokes
        ctx.save();
        ctx.rotate(item.rotation);
        ctx.strokeStyle = level > 0.05 ? "#9ae0ff" : "#8b7da0";
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(
            Math.cos(a) * (item.radius - 2),
            Math.sin(a) * (item.radius - 2)
          );
          ctx.stroke();
        }
        ctx.restore();
      } else if (item.type === "console") {
        ctx.fillStyle = "#181c24";
        ctx.strokeStyle = item.active ? "#c29bf0" : "#d98c3f";
        ctx.lineWidth = 2;
        ctx.fillRect(-16, -11, 32, 22);
        ctx.strokeRect(-16, -11, 32, 22);

        // Status LED
        ctx.fillStyle = item.active ? "#b482f0" : "#e39542";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isNearby) {
        ctx.font = "10px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(230, 227, 234, 0.92)";
        const label =
          item.type === "valve"
            ? `${Math.round((item.openLevel || 0) * 100)}% [E/CLICK • Q/R • SCROLL]`
            : `[E / CLICK] ${item.active ? "UNSEAL" : "SEAL"}`;
        ctx.fillText(label, 0, -item.radius - 16);
      }

      ctx.restore();
    }
  }

  _drawSteamPuffs(puffs) {
    if (!puffs || puffs.length === 0) return;
    const { ctx } = this;
    ctx.save();
    for (const p of puffs) {
      const alpha = (1 - p.life / p.maxLife) * 0.32;
      ctx.fillStyle = `rgba(210, 232, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPlaceholderPlayer(player) {
    const { ctx } = this;

    ctx.save();
    // Directional headlamp cone toward mouse / facing direction
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.facing);
    const cone = ctx.createRadialGradient(0, 0, 6, 0, 0, 150);
    cone.addColorStop(0, "rgba(232, 224, 245, 0.24)");
    cone.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 150, -0.42, 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Soft personal aura
    const aura = ctx.createRadialGradient(
      player.x,
      player.y,
      4,
      player.x,
      player.y,
      68
    );
    aura.addColorStop(0, "rgba(232, 224, 245, 0.16)");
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

  _drawHorrorOverlay(width, height, state) {
    const { ctx } = this;
    const tension = state.horrorTension || 0;

    // Subtle light flicker (kept gentle so controls remain readable)
    const flickerWave =
      Math.sin(state.elapsed * 19) * Math.sin(state.elapsed * 7.3);
    if (flickerWave > 0.72) {
      const darkAlpha = (0.04 + tension * 0.14).toFixed(3);
      ctx.fillStyle = `rgba(4, 2, 8, ${darkAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Pulsing dark claustrophobic vignette
    const pulse = 0.04 * Math.sin(state.elapsed * 2.2);
    const vigAlpha = Math.min(0.68, 0.28 + tension * 0.28 + pulse);
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      height * 0.28,
      width / 2,
      height / 2,
      width * 0.65
    );
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, `rgba(6, 2, 10, ${vigAlpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  _drawDebugWatermark(width, height, state) {
    const { ctx } = this;
    ctx.fillStyle = CONFIG.COLORS.TEXT_MUTED;
    ctx.font = "12px 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `PHASE 15 // LVL ${state.level} // ${state.mode.toUpperCase()}`,
      width - 40,
      height - 40
    );
  }
}
