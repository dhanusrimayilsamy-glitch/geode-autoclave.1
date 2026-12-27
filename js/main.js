import { Game } from "./game.js";

document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    titleScreen: document.getElementById("title-screen"),
    pauseScreen: document.getElementById("pause-screen"),
    hudOverlay: document.getElementById("hud-overlay"),
    levelValue: document.getElementById("hud-level"),
    pressureValue: document.getElementById("hud-pressure"),
    pressureBar: document.getElementById("hud-pressure-bar"),
    steamValue: document.getElementById("hud-steam"),
    sterilizationValue: document.getElementById("hud-sterilization"),
    sterilizationBar: document.getElementById("hud-sterilization-bar"),
    chamberValue: document.getElementById("hud-chamber"),
    instructionValue: document.getElementById("hud-instruction"),
  };

  const game = new Game(canvas, ui);
  game.init();

  document.getElementById("btn-start").addEventListener("click", () => {
    game.start();
  });

  document.getElementById("btn-pause").addEventListener("click", () => {
    game.togglePause();
  });

  document.getElementById("btn-resume").addEventListener("click", () => {
    game.togglePause();
  });

  document.getElementById("btn-restart").addEventListener("click", () => {
    game.reset();
  });
});
