import { CONFIG } from "./config.js";
import { createInitialState, GAME_MODES } from "./state.js";
import { InputManager } from "./input.js";
import { Renderer } from "./renderer.js";
import { Environment } from "./environment.js";
import { HorrorAudio } from "./audio.js";

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.canvas.width = CONFIG.CANVAS_WIDTH;
    this.canvas.height = CONFIG.CANVAS_HEIGHT;

    this.ui = ui;
    this.maxUnlockedLevel = 1;
    this.state = createInitialState(1);
    this.input = new InputManager(canvas);
    this.environment = new Environment(this.canvas.width, this.canvas.height);
    this.renderer = new Renderer(canvas);
    this.audio = new HorrorAudio();

    this._rafId = null;
    this._lastTimestamp = 0;
    this._onGlobalKeyDown = (event) => this._handleGlobalKey(event);
  }

  init() {
    this.input.attach();
    window.addEventListener("keydown", this._onGlobalKeyDown);
    this._syncUI();
    this.renderer.render(this.state, this.environment);

    this._lastTimestamp = performance.now();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  destroy() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this.input.detach();
    window.removeEventListener("keydown", this._onGlobalKeyDown);
  }

  start() {
    this.audio.unlock();
    this.state.mode = GAME_MODES.PLAYING;
    this._syncUI();
  }

  togglePause() {
    if (this.state.mode === GAME_MODES.PLAYING) {
      this.state.mode = GAME_MODES.PAUSED;
    } else if (this.state.mode === GAME_MODES.PAUSED) {
      this.state.mode = GAME_MODES.PLAYING;
    }
    this._syncUI();
  }

  reset() {
    this.state = createInitialState(this.state.level);
    this.state.mode = GAME_MODES.PLAYING;
    this._syncUI();
  }

  advanceLevel() {
    const nextLevel = this.state.level < 2 ? this.state.level + 1 : 1;
    this.maxUnlockedLevel = Math.max(this.maxUnlockedLevel, nextLevel);
    this.state = createInitialState(nextLevel);
    this.state.mode = GAME_MODES.PLAYING;
    this._syncUI();
  }

  _handleGlobalKey(event) {
    if (event.repeat) return;

    if (event.code === "Escape" || event.code === "KeyP") {
      if (
        this.state.mode === GAME_MODES.PLAYING ||
        this.state.mode === GAME_MODES.PAUSED
      ) {
        this.togglePause();
      }
    } else if (event.code === "Enter" && this.state.mode === GAME_MODES.TITLE) {
      this.start();
    } else if (event.code === "Enter" && this.state.levelComplete && this.state.level === 1) {
      this.state = createInitialState(2);
      this.state.mode = GAME_MODES.PLAYING;
      this._syncUI();
    }
  }

  _loop(timestamp) {
    const rawDt = (timestamp - this._lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DELTA_SECONDS);
    this._lastTimestamp = timestamp;

    this._update(dt);
    this.renderer.render(this.state, this.environment);

    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _update(dt) {
    if (this.state.mode !== GAME_MODES.PLAYING) {
      this.input.endFrame();
      return;
    }

    this.state.elapsed += dt;

    // 1. Smooth acceleration-based keyboard movement
    const { player } = this.state;
    let ix = 0;
    let iy = 0;

    if (this.input.isDown("KeyW", "ArrowUp")) iy -= 1;
    if (this.input.isDown("KeyS", "ArrowDown")) iy += 1;
    if (this.input.isDown("KeyA", "ArrowLeft")) ix -= 1;
    if (this.input.isDown("KeyD", "ArrowRight")) ix += 1;

    if (ix !== 0 && iy !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iy *= inv;
    }

    if (ix !== 0 || iy !== 0) {
      player.vx += ix * player.accel * dt;
      player.vy += iy * player.accel * dt;
    } else {
      const damping = Math.exp(-player.friction * dt);
      player.vx *= damping;
      player.vy *= damping;
      if (Math.hypot(player.vx, player.vy) < 1) {
        player.vx = 0;
        player.vy = 0;
      }
    }

    const speed = Math.hypot(player.vx, player.vy);
    if (speed > player.speed) {
      const scale = player.speed / speed;
      player.vx *= scale;
      player.vy *= scale;
    }

    let nextX = player.x + player.vx * dt;
    let nextY = player.y + player.vy * dt;

    // Keep outside the central autoclave core
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const coreMinDist = 48 + player.radius;
    const cdx = nextX - cx;
    const cdy = nextY - cy;
    const cdist = Math.hypot(cdx, cdy);
    if (cdist < coreMinDist && cdist > 0.001) {
      nextX = cx + (cdx / cdist) * coreMinDist;
      nextY = cy + (cdy / cdist) * coreMinDist;
    }

    const clamped = this.environment.clampToHollow(nextX, nextY, player.radius);
    player.x = clamped.x;
    player.y = clamped.y;

    // 1b. Resonant crystal shard proximity warning & collision detection
    this.state.hazardHitFlash = Math.max(0, this.state.hazardHitFlash - dt * 3);
    let nearHazard = false;
    for (const shard of this.state.resonantShards || []) {
      const sdx = player.x - shard.x;
      const sdy = player.y - shard.y;
      const sdist = Math.hypot(sdx, sdy);
      if (sdist <= shard.warnRange) {
        nearHazard = true;
      }
      const minDist = shard.radius + player.radius;
      if (sdist < minDist && sdist > 0.001) {
        const nx = sdx / sdist;
        const ny = sdy / sdist;
        player.x = shard.x + nx * minDist;
        player.y = shard.y + ny * minDist;
        player.vx = nx * 170;
        player.vy = ny * 170;
        this.state.hazardHitFlash = 1;
        this.audio.playImpact();
        this.state.pressure = Math.min(
          CONFIG.PRESSURE.MAX,
          this.state.pressure + 6 * dt + 2.5
        );
      }
    }
    this.state.nearCrystalHazard = nearHazard;

    // 2. Smooth facing toward mouse cursor (or movement direction)
    let targetAngle = player.facing;
    if (this.input.pointer.inside) {
      targetAngle = Math.atan2(
        this.input.pointer.y - player.y,
        this.input.pointer.x - player.x
      );
    } else if (speed > 8) {
      targetAngle = Math.atan2(player.vy, player.vx);
    }
    const deltaAngle =
      Math.atan2(
        Math.sin(targetAngle - player.facing),
        Math.cos(targetAngle - player.facing)
      );
    player.facing += deltaAngle * Math.min(1, dt * 12);

    // 3. Find nearest interactable within reach
    let nearest = null;
    let bestDist = Infinity;
    for (const item of this.state.interactables) {
      const d = Math.hypot(item.x - player.x, item.y - player.y);
      if (d <= item.interactRange && d < bestDist) {
        bestDist = d;
        nearest = item;
      }
    }
    this.state.nearbyInteractableId = nearest ? nearest.id : null;

    // 4. Handle E/Space, mouse click, and continuous valve rotation (Q/R or Wheel)
    const pressedInteract = this.input.consumePress("KeyE", "Space");
    const clicked = this.input.consumeClick();
    const wheelDelta = this.input.consumeWheel();

    if (nearest && nearest.type === "valve") {
      if (this.input.isDown("KeyR")) {
        nearest.targetOpenLevel = Math.min(1, nearest.targetOpenLevel + 0.85 * dt);
      }
      if (this.input.isDown("KeyQ")) {
        nearest.targetOpenLevel = Math.max(0, nearest.targetOpenLevel - 0.85 * dt);
      }
      if (wheelDelta !== 0) {
        const step = wheelDelta < 0 ? 0.12 : -0.12;
        nearest.targetOpenLevel = Math.min(
          1,
          Math.max(0, nearest.targetOpenLevel + step)
        );
      }
    }

    if (pressedInteract && nearest) {
      this._interactWith(nearest);
    } else if (clicked && nearest) {
      const ptrDist = Math.hypot(
        this.input.pointer.x - nearest.x,
        this.input.pointer.y - nearest.y
      );
      if (ptrDist <= nearest.radius + 22) {
        this._interactWith(nearest);
      }
    }

    // 5. Update valves (smooth rotation & proportional steam flow)
    let totalVentFlow = 0;
    let openValves = 0;
    const pressureFactor = Math.max(0.25, Math.min(1.6, this.state.pressure / 40));

    for (const item of this.state.interactables) {
      if (item.type === "valve") {
        // Smoothly ease openLevel toward targetOpenLevel
        const diff = item.targetOpenLevel - item.openLevel;
        item.openLevel += diff * Math.min(1, dt * 8);
        if (Math.abs(diff) < 0.004) item.openLevel = item.targetOpenLevel;

        item.open = item.openLevel > 0.05;
        item.rotation = item.openLevel * Math.PI * 3; // 1.5 full turns

        if (item.openLevel > 0.02) {
          totalVentFlow += item.openLevel;
          if (item.open) openValves += 1;

          // Emit directional steam puffs proportional to valve opening & pressure
          const spawnRate = item.openLevel * 22 * pressureFactor;
          if (Math.random() < spawnRate * dt) {
            const spread = (Math.random() - 0.5) * 0.42;
            const angle = item.ventAngle + spread;
            const speed = (38 + Math.random() * 54) * (0.4 + item.openLevel * 0.8) * pressureFactor;
            this.state.steamPuffs.push({
              x: item.x + Math.cos(item.ventAngle) * (item.radius + 2),
              y: item.y + Math.sin(item.ventAngle) * (item.radius + 2),
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              r: 3 + item.openLevel * 5 + Math.random() * 3,
              life: 0,
              maxLife: 0.55 + item.openLevel * 0.45 + Math.random() * 0.25,
            });
          }
        }
      }
    }

    for (const bumper of this.state.bumpers) {
      bumper.hitGlow = Math.max(0, bumper.hitGlow - dt * 2.5);
    }

    const coreCollisionRadius = 46;
    for (let i = this.state.steamPuffs.length - 1; i >= 0; i--) {
      const puff = this.state.steamPuffs[i];
      puff.life += dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;

      // 1. Collision with angled bumper walls (separate + reflect direction)
      for (const bumper of this.state.bumpers) {
        const dx = puff.x - bumper.x;
        const dy = puff.y - bumper.y;
        const cos = Math.cos(bumper.angle);
        const sin = Math.sin(bumper.angle);
        const along = dx * cos + dy * sin;
        const perp = -dx * sin + dy * cos;
        const threshold = puff.r + 6;
        if (Math.abs(along) <= bumper.halfLen + puff.r * 0.4 && Math.abs(perp) < threshold) {
          const nx = -sin;
          const ny = cos;
          const sign = perp >= 0 ? 1 : -1;
          const push = threshold - Math.abs(perp);
          puff.x += nx * sign * push;
          puff.y += ny * sign * push;

          const dot = puff.vx * nx + puff.vy * ny;
          if (dot * sign < 0) {
            puff.vx -= 2 * dot * nx;
            puff.vy -= 2 * dot * ny;
          }
          puff.bounces = (puff.bounces || 0) + 1;
          bumper.hitGlow = 1;
        }
      }

      // 2. Collision with central autoclave core (circular bounce)
      const cdx = puff.x - cx;
      const cdy = puff.y - cy;
      const cdist = Math.hypot(cdx, cdy);
      if (cdist < coreCollisionRadius + puff.r && cdist > 0.001) {
        const nx = cdx / cdist;
        const ny = cdy / cdist;
        puff.x = cx + nx * (coreCollisionRadius + puff.r);
        puff.y = cy + ny * (coreCollisionRadius + puff.r);
        const dot = puff.vx * nx + puff.vy * ny;
        if (dot < 0) {
          puff.vx -= 2 * dot * nx;
          puff.vy -= 2 * dot * ny;
        }
      }

      // 3. Collision with autoclave nodes (steam enters / is absorbed)
      let absorbed = false;
      for (const node of this.state.nodes) {
        const hw = node.width / 2;
        const hh = node.height / 2;
        if (
          puff.x + puff.r > node.x - hw &&
          puff.x - puff.r < node.x + hw &&
          puff.y + puff.r > node.y - hh &&
          puff.y - puff.r < node.y + hh
        ) {
          absorbed = true;
          break;
        }
      }

      // 4. Collision with outer geode hollow wall
      const bound = this.environment.clampToHollow(puff.x, puff.y, puff.r);
      if (bound.x !== puff.x || bound.y !== puff.y) {
        const nx = bound.x - puff.x;
        const ny = bound.y - puff.y;
        const len = Math.hypot(nx, ny);
        if (len > 0.001) {
          const ux = nx / len;
          const uy = ny / len;
          const dot = puff.vx * ux + puff.vy * uy;
          if (dot < 0) {
            puff.vx -= 1.6 * dot * ux;
            puff.vy -= 1.6 * dot * uy;
          }
        }
        puff.x = bound.x;
        puff.y = bound.y;
      }

      puff.vx *= Math.exp(-1.8 * dt);
      puff.vy *= Math.exp(-1.8 * dt);
      puff.r += dt * 12;
      if (absorbed || puff.life >= puff.maxLife) {
        this.state.steamPuffs.splice(i, 1);
      }
    }

    this.environment.update(dt);

    // Phase 12: Horror tension, subtle screen flicker & procedural audio
    const pressureTension = Math.max(0, (this.state.pressure - 50) / 50);
    const hazardTension = this.state.nearCrystalHazard ? 0.55 : 0;
    this.state.horrorTension = Math.min(
      1,
      Math.max(pressureTension, hazardTension, this.state.hazardHitFlash)
    );
    this.audio.update(dt, this.state.horrorTension, totalVentFlow);

    // 6. Two/three-node autoclave steam routing & sealed tray sterilization
    const { MIN, SAFE_MIN, SAFE_MAX, MAX } = CONFIG.PRESSURE;
    const baseDrift = this.state.chamberSealed
      ? this.state.level >= 2
        ? 2.25
        : 1.8
      : -0.6;
    const venting = totalVentFlow * 1.45;
    this.state.pressure = Math.min(
      MAX,
      Math.max(MIN, this.state.pressure + (baseDrift - venting) * dt)
    );

    const valveById = {};
    for (const item of this.state.interactables) {
      if (item.type === "valve") valveById[item.id] = item;
    }

    const inSafeBand =
      this.state.pressure >= SAFE_MIN && this.state.pressure <= SAFE_MAX;

    let nodeProgressSum = 0;
    for (const node of this.state.nodes) {
      let flow = 0;
      for (const vid of node.valveIds) {
        if (valveById[vid]) flow += valveById[vid].openLevel;
      }
      // Normalize 0..2 valves into 0..1 flow indicator
      node.steamFlow = Math.min(1, flow / 2);

      // Process sealed sterilization tray ONLY while pressure stays inside the safe band
      if (node.traySealed && !node.trayComplete) {
        if (this.state.chamberSealed && inSafeBand) {
          const steamBoost = 1 + node.steamFlow * 0.4;
          node.safeHoldTime = Math.min(
            node.requiredDuration,
            node.safeHoldTime + dt * steamBoost
          );
          node.sterilizing = true;
        } else {
          node.sterilizing = false;
          node.safeHoldTime = Math.max(
            0,
            node.safeHoldTime - CONFIG.STERILIZE.DECAY_RATE * dt
          );
        }

        node.trayProgress = (node.safeHoldTime / node.requiredDuration) * 100;
        if (node.safeHoldTime >= node.requiredDuration) {
          node.trayProgress = 100;
          node.trayComplete = true;
          node.sterilizing = false;
        }
      }
      nodeProgressSum += node.trayProgress;
    }

    this.state.sterilization =
      this.state.nodes.length > 0
        ? nodeProgressSum / this.state.nodes.length
        : 0;

    if (
      !this.state.levelComplete &&
      this.state.nodes.length > 0 &&
      this.state.nodes.every((n) => n.trayComplete)
    ) {
      this.state.levelComplete = true;
      if (this.state.level === 1) {
        this.maxUnlockedLevel = Math.max(this.maxUnlockedLevel, 2);
      }
      this._syncUI();
    }

    if (openValves > 0) {
      this.state.chamberStatus = "VENTING";
      this.state.steamStatus = `VENTING (${openValves}/4)`;
    } else if (this.state.chamberSealed) {
      this.state.chamberStatus = "SEALED";
      this.state.steamStatus =
        this.state.pressure >= 80
          ? "CRITICAL"
          : this.state.pressure > SAFE_MAX
            ? "OVERPRESSURE"
            : this.state.pressure >= SAFE_MIN
              ? "SAFE FLOW"
              : "LOW STEAM";
    } else {
      this.state.chamberStatus = "UNSEALED";
      this.state.steamStatus = "IDLE";
    }

    this._updateHUD(nearest);

    this.input.endFrame();
  }

  _updateHUD(nearest) {
    const { pressure, sterilization, steamStatus, chamberStatus, level } =
      this.state;
    const { MIN, SAFE_MIN, SAFE_MAX, MAX } = CONFIG.PRESSURE;

    this.ui.levelValue.textContent = String(level).padStart(2, "0");
    this.ui.pressureValue.textContent = `${pressure.toFixed(1)} PSI`;
    const pctPressure = ((pressure - MIN) / (MAX - MIN)) * 100;
    this.ui.pressureBar.style.width = `${Math.min(100, Math.max(0, pctPressure))}%`;

    const isDanger = pressure >= 80;
    const isWarn = !isDanger && pressure > SAFE_MAX;
    const isSafe = pressure >= SAFE_MIN && pressure <= SAFE_MAX;
    const isLow = pressure < SAFE_MIN;

    this.ui.pressureValue.classList.toggle("is-danger", isDanger);
    this.ui.pressureValue.classList.toggle("is-warning", isWarn);
    this.ui.pressureValue.classList.toggle("is-safe", isSafe);
    this.ui.pressureBar.classList.toggle("is-danger", isDanger);
    this.ui.pressureBar.classList.toggle("is-warning", isWarn);
    this.ui.pressureBar.classList.toggle("is-safe", isSafe);
    this.ui.pressureBar.classList.toggle("is-low", isLow);

    this.ui.steamValue.textContent = steamStatus;
    this.ui.steamValue.classList.toggle(
      "is-active",
      steamStatus.startsWith("VENTING")
    );
    this.ui.steamValue.classList.toggle("is-danger", steamStatus === "CRITICAL");
    this.ui.steamValue.classList.toggle(
      "is-warning",
      steamStatus === "OVERPRESSURE"
    );
    this.ui.steamValue.classList.toggle("is-safe", steamStatus === "SAFE FLOW");

    const pct = Math.round(sterilization);
    this.ui.sterilizationValue.textContent = `${pct}%`;
    this.ui.sterilizationBar.style.width = `${pct}%`;

    this.ui.chamberValue.textContent = chamberStatus;

    if (this.state.levelComplete) {
      this.ui.instructionValue.textContent =
        this.state.level === 1
          ? "LEVEL 01 COMPLETE — Press ENTER to advance to Level 02!"
          : "LEVEL 02 COMPLETE — All autoclave trays sterilized!";
    } else if (nearest) {
      if (nearest.type === "valve") {
        const vpct = Math.round(nearest.openLevel * 100);
        this.ui.instructionValue.textContent = `${nearest.label} (${vpct}%)  •  E/Click: Toggle  •  Q/R or Scroll: Rotate`;
      } else {
        const action = nearest.active ? "unseal the chamber" : "seal the chamber";
        this.ui.instructionValue.textContent = `Press E or Click to ${action}`;
      }
    } else if (this.state.nearCrystalHazard) {
      this.ui.instructionValue.textContent =
        "WARNING: Resonant crystal shard nearby! Keep your distance.";
    } else if (isDanger) {
      this.ui.instructionValue.textContent =
        "CRITICAL PRESSURE! Open steam valves immediately to vent below 65 PSI.";
    } else if (isWarn) {
      this.ui.instructionValue.textContent =
        "Pressure above safe range (30–65 PSI). Rotate a valve open to balance.";
    } else if (isLow && !this.state.chamberSealed) {
      this.ui.instructionValue.textContent =
        "Chamber unsealed. Interact with the SEAL CONSOLE to build pressure.";
    } else if (this.state.level === 1 && isLow) {
      this.ui.instructionValue.textContent =
        "LEVEL 1: Keep the chamber SEALED until pressure enters 30–65 PSI.";
    } else if (this.state.level === 1 && isSafe) {
      this.ui.instructionValue.textContent =
        "LEVEL 1: Great! Hold 30–65 PSI and open a valve (E/Click) to keep trays sterilizing.";
    } else {
      this.ui.instructionValue.textContent =
        "Keep pressure in the SAFE 30–65 PSI zone to sterilize at max speed.";
    }
  }

  _interactWith(item) {
    if (item.type === "valve") {
      item.targetOpenLevel = item.targetOpenLevel > 0.05 ? 0 : 1;
    } else if (item.type === "console") {
      this.state.chamberSealed = !this.state.chamberSealed;
      item.active = this.state.chamberSealed;
    }
  }

  _syncUI() {
    const { mode, level, levelComplete } = this.state;
    this.ui.titleScreen.classList.toggle("hidden", mode !== GAME_MODES.TITLE);
    this.ui.pauseScreen.classList.toggle("hidden", mode !== GAME_MODES.PAUSED);
    this.ui.hudOverlay.classList.toggle("hidden", mode === GAME_MODES.TITLE);

    if (this.ui.levelCompleteScreen) {
      const showComplete = mode === GAME_MODES.PLAYING && levelComplete;
      this.ui.levelCompleteScreen.classList.toggle("hidden", !showComplete);
      if (showComplete) {
        this.ui.levelCompleteHeading.textContent = `LEVEL ${String(level).padStart(2, "0")} COMPLETE`;
        if (level === 1) {
          this.ui.levelCompleteDesc.textContent =
            "Level 02 unlocked: NODE C added, 2 extra steam valves, active resonant crystal shards, and faster pressure buildup.";
          this.ui.nextLevelBtn.textContent = "START LEVEL 02";
        } else {
          this.ui.levelCompleteDesc.textContent =
            "All containment trays sterilized across every chamber. The geode autoclave cycle is stable.";
          this.ui.nextLevelBtn.textContent = "PLAY AGAIN";
        }
      }
    }

    this._updateHUD(null);
  }
}
