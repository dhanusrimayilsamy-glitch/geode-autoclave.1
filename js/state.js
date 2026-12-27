import { CONFIG } from "./config.js";

export const GAME_MODES = {
  TITLE: "title",
  PLAYING: "playing",
  PAUSED: "paused",
  GAME_OVER: "game_over",
};

export function createInitialState() {
  const cx = CONFIG.CANVAS_WIDTH / 2;
  const cy = CONFIG.CANVAS_HEIGHT / 2;

  return {
    mode: GAME_MODES.TITLE,
    elapsed: 0,
    level: 1,
    pressure: 12.4,
    sterilization: 0,
    steamStatus: "NOMINAL",
    chamberStatus: "SEALED",
    chamberSealed: true,
    nearbyInteractableId: null,
    player: {
      x: CONFIG.PLAYER.START_X,
      y: CONFIG.PLAYER.START_Y,
      vx: 0,
      vy: 0,
      facing: -Math.PI / 2,
      radius: CONFIG.PLAYER.RADIUS,
      speed: CONFIG.PLAYER.SPEED,
      accel: 900,
      friction: 7.5,
    },
    interactables: [
      {
        id: "valve_nw",
        type: "valve",
        label: "NW VALVE",
        x: cx - 220,
        y: cy - 122,
        radius: 16,
        interactRange: 62,
        open: false,
        rotation: 0,
      },
      {
        id: "valve_ne",
        type: "valve",
        label: "NE VALVE",
        x: cx + 220,
        y: cy - 122,
        radius: 16,
        interactRange: 62,
        open: false,
        rotation: 0,
      },
      {
        id: "valve_sw",
        type: "valve",
        label: "SW VALVE",
        x: cx - 220,
        y: cy + 122,
        radius: 16,
        interactRange: 62,
        open: false,
        rotation: 0,
      },
      {
        id: "valve_se",
        type: "valve",
        label: "SE VALVE",
        x: cx + 220,
        y: cy + 122,
        radius: 16,
        interactRange: 62,
        open: false,
        rotation: 0,
      },
      {
        id: "console_core",
        type: "console",
        label: "SEAL CONSOLE",
        x: cx,
        y: cy + 78,
        radius: 18,
        interactRange: 64,
        active: true,
      },
    ],
    steamPuffs: [],
  };
}
