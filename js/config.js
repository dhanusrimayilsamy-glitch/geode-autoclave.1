export const CONFIG = {
  CANVAS_WIDTH: 960,
  CANVAS_HEIGHT: 540,
  MAX_DELTA_SECONDS: 0.05,
  COLORS: {
    BACKGROUND: "#07060a",
    CRUST_OUTER: "#1a1721",
    AGATE_BAND_A: "#241d2f",
    AGATE_BAND_B: "#1a1426",
    CORE_GLOW: "rgba(159, 111, 214, 0.28)",
    CORE_FILL: "#1c1528",
    CORE_STROKE: "#c29bf0",
    TEXT_MUTED: "rgba(230, 227, 234, 0.45)",
  },
  PRESSURE: {
    MIN: 0,
    SAFE_MIN: 30,
    SAFE_MAX: 65,
    MAX: 100,
    INITIAL: 24,
  },
  STERILIZE: {
    REQUIRED_SECONDS: 12,
    DECAY_RATE: 0.35,
  },
  PLAYER: {
    START_X: 480,
    START_Y: 360,
    RADIUS: 10,
    SPEED: 160,
  },
};
