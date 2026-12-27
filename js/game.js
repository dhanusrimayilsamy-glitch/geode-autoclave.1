import { CONFIG } from "./config.js";
import { createInitialState, GAME_MODES } from "./state.js";
import { InputManager } from "./input.js";
import { Renderer } from "./renderer.js";
import { Environment } from "./environment.js";

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.canvas.width = CONFIG.CANVAS_WIDTH;
    this.canvas.height = CONFIG.CANVAS_HEIGHT;

    this.ui = ui;
    this.state = createInitialState();
    this.input = new InputManager(canvas);
    this.environment = new Environment(this.canvas.width, this.canvas.height);
    this.renderer = new Renderer(canvas);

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
    this.state = createInitialState();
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
    if (this.state.mode !== GAME_MODES.PLAYING) return;

    this.state.elapsed += dt;

    // Basic placeholder movement to verify input + loop wiring
    const { player } = this.state;
    let dx = 0;
    let dy = 0;

    if (this.input.isDown("KeyW", "ArrowUp")) dy -= 1;
    if (this.input.isDown("KeyS", "ArrowDown")) dy += 1;
    if (this.input.isDown("KeyA", "ArrowLeft")) dx -= 1;
    if (this.input.isDown("KeyD", "ArrowRight")) dx += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    const clamped = this.environment.clampToHollow(
      player.x + dx * player.speed * dt,
      player.y + dy * player.speed * dt,
      player.radius
    );
    player.x = clamped.x;
    player.y = clamped.y;

    this.environment.update(dt);

    // Subtle ambient pressure drift for HUD feedback
    this.state.pressure = 12.4 + Math.sin(this.state.elapsed * 0.9) * 0.6;
    this.ui.pressureValue.textContent = `${this.state.pressure.toFixed(1)} PSI`;
  }

  _syncUI() {
    const { mode } = this.state;
    this.ui.titleScreen.classList.toggle("hidden", mode !== GAME_MODES.TITLE);
    this.ui.pauseScreen.classList.toggle("hidden", mode !== GAME_MODES.PAUSED);
    this.ui.hudOverlay.classList.toggle("hidden", mode === GAME_MODES.TITLE);
    this.ui.chamberValue.textContent = this.state.chamberStatus;
    this.ui.pressureValue.textContent = `${this.state.pressure.toFixed(1)} PSI`;
  }
}
