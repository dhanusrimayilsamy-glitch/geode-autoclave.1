import { CONFIG } from "./config.js";

export const GAME_MODES = {
  TITLE: "title",
  PLAYING: "playing",
  PAUSED: "paused",
  GAME_OVER: "game_over",
};

export function createInitialState(level = 1) {
  const cx = CONFIG.CANVAS_WIDTH / 2;
  const cy = CONFIG.CANVAS_HEIGHT / 2;
  const hazardsActive = level >= 2;
  const requiredDuration =
    level >= 2
      ? CONFIG.STERILIZE.REQUIRED_SECONDS + 4
      : CONFIG.STERILIZE.REQUIRED_SECONDS;

  const nodes = [
    {
      id: "node_a",
      label: "NODE A",
      x: cx - 122,
      y: cy,
      width: 58,
      height: 82,
      valveIds: ["valve_nw", "valve_sw"],
      steamFlow: 0,
      safeHoldTime: 0,
      requiredDuration,
      trayProgress: 0,
      traySealed: true,
      trayComplete: false,
      sterilizing: false,
    },
    {
      id: "node_b",
      label: "NODE B",
      x: cx + 122,
      y: cy,
      width: 58,
      height: 82,
      valveIds: ["valve_ne", "valve_se"],
      steamFlow: 0,
      safeHoldTime: 0,
      requiredDuration,
      trayProgress: 0,
      traySealed: true,
      trayComplete: false,
      sterilizing: false,
    },
  ];

  const bumpers = [
    { id: "bumper_nw", valveId: "valve_nw", nodeId: "node_a", x: cx - 220, y: cy - 36, halfLen: 26, angle: Math.PI * 0.25, hitGlow: 0 },
    { id: "bumper_sw", valveId: "valve_sw", nodeId: "node_a", x: cx - 220, y: cy + 36, halfLen: 26, angle: -Math.PI * 0.25, hitGlow: 0 },
    { id: "bumper_ne", valveId: "valve_ne", nodeId: "node_b", x: cx + 220, y: cy - 36, halfLen: 26, angle: -Math.PI * 0.25, hitGlow: 0 },
    { id: "bumper_se", valveId: "valve_se", nodeId: "node_b", x: cx + 220, y: cy + 36, halfLen: 26, angle: Math.PI * 0.25, hitGlow: 0 },
  ];

  const interactables = [
    {
      id: "valve_nw",
      type: "valve",
      label: "NW VALVE",
      x: cx - 220,
      y: cy - 122,
      radius: 16,
      interactRange: 66,
      open: false,
      openLevel: 0,
      targetOpenLevel: 0,
      ventAngle: Math.atan2(-122, -220),
      rotation: 0,
    },
    {
      id: "valve_ne",
      type: "valve",
      label: "NE VALVE",
      x: cx + 220,
      y: cy - 122,
      radius: 16,
      interactRange: 66,
      open: false,
      openLevel: 0,
      targetOpenLevel: 0,
      ventAngle: Math.atan2(-122, 220),
      rotation: 0,
    },
    {
      id: "valve_sw",
      type: "valve",
      label: "SW VALVE",
      x: cx - 220,
      y: cy + 122,
      radius: 16,
      interactRange: 66,
      open: false,
      openLevel: 0,
      targetOpenLevel: 0,
      ventAngle: Math.atan2(122, -220),
      rotation: 0,
    },
    {
      id: "valve_se",
      type: "valve",
      label: "SE VALVE",
      x: cx + 220,
      y: cy + 122,
      radius: 16,
      interactRange: 66,
      open: false,
      openLevel: 0,
      targetOpenLevel: 0,
      ventAngle: Math.atan2(122, 220),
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
  ];

  // Level 2: Add 3rd autoclave node (NODE C), 2 extra steam valves, and angled bumpers
  if (level >= 2) {
    nodes.push({
      id: "node_c",
      label: "NODE C",
      x: cx,
      y: cy - 122,
      width: 68,
      height: 52,
      valveIds: ["valve_cnw", "valve_cne"],
      steamFlow: 0,
      safeHoldTime: 0,
      requiredDuration,
      trayProgress: 0,
      traySealed: true,
      trayComplete: false,
      sterilizing: false,
    });
    bumpers.push(
      { id: "bumper_cnw", valveId: "valve_cnw", nodeId: "node_c", x: cx - 108, y: cy - 168, halfLen: 22, angle: Math.PI * 0.2, hitGlow: 0 },
      { id: "bumper_cne", valveId: "valve_cne", nodeId: "node_c", x: cx + 108, y: cy - 168, halfLen: 22, angle: -Math.PI * 0.2, hitGlow: 0 }
    );
    interactables.push(
      {
        id: "valve_cnw",
        type: "valve",
        label: "TOP-W VALVE",
        x: cx - 148,
        y: cy - 188,
        radius: 15,
        interactRange: 64,
        open: false,
        openLevel: 0,
        targetOpenLevel: 0,
        ventAngle: -Math.PI * 0.75,
        rotation: 0,
      },
      {
        id: "valve_cne",
        type: "valve",
        label: "TOP-E VALVE",
        x: cx + 148,
        y: cy - 188,
        radius: 15,
        interactRange: 64,
        open: false,
        openLevel: 0,
        targetOpenLevel: 0,
        ventAngle: -Math.PI * 0.25,
        rotation: 0,
      }
    );
  }

  return {
    mode: GAME_MODES.TITLE,
    elapsed: 0,
    level,
    levelComplete: false,
    pressure: CONFIG.PRESSURE.INITIAL,
    sterilization: 0,
    steamStatus: "NOMINAL",
    chamberStatus: "SEALED",
    chamberSealed: true,
    nearbyInteractableId: null,
    horrorTension: 0,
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
    nodes,
    nearCrystalHazard: false,
    hazardHitFlash: 0,
    resonantShards: hazardsActive
      ? [
          {
            id: "shard_w",
            x: cx - 156,
            y: cy + 144,
            radius: 17,
            warnRange: 76,
            angle: -0.6,
            phase: 2.1,
          },
          {
            id: "shard_e",
            x: cx + 156,
            y: cy + 144,
            radius: 17,
            warnRange: 76,
            angle: 0.6,
            phase: 3.8,
          },
          {
            id: "shard_n",
            x: cx,
            y: cy - 196,
            radius: 15,
            warnRange: 68,
            angle: 0,
            phase: 0.4,
          },
        ]
      : [],
    bumpers,
    interactables,
    steamPuffs: [],
  };
}
