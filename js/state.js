import { CONFIG } from "./config.js";

export const GAME_MODES = {
  TITLE: "title",
  PLAYING: "playing",
  PAUSED: "paused",
  GAME_OVER: "game_over",
};

export function createInitialState() {
  return {
    mode: GAME_MODES.TITLE,
    elapsed: 0,
    pressure: 12.4,
    chamberStatus: "SEALED",
    player: {
      x: CONFIG.PLAYER.START_X,
      y: CONFIG.PLAYER.START_Y,
      radius: CONFIG.PLAYER.RADIUS,
      speed: CONFIG.PLAYER.SPEED,
    },
  };
}
