// Bootstrap: canvas, input, ?seed= and ?shot=, window.__shotReady.
// One job: start the game and hand the page over to it. The canvas is a
// fixed 1280x800 stage, scaled by CSS to fit the window; mouse clicks
// are mapped back into stage coordinates.

import { VIEW_W, VIEW_H } from './config.js';
import { Game } from './game.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const game = new Game(canvas, seed);
window.__game = game;
window.__shotReady = false;

function toStage(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('click', (e) => {
  const p = toStage(e);
  game.mouse = p;
  game.clickAt(p.x, p.y);
});

canvas.addEventListener('mousemove', (e) => {
  game.mouse = toStage(e);
});

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) return;
  game.keyDown(e.code);
});

window.addEventListener('keyup', (e) => {
  game.keyUp(e.code);
});

// A staged screenshot: arrange the scene, render one frame, then raise
// the flag the screenshot script waits for.
if (shot) {
  stageShot(game, shot);
  game.draw();
  window.__shotReady = true;
} else {
  game.frame(performance.now());
  // Normal play still raises the flag once the first frame is drawn, so
  // a playtest script can wait on it too.
  requestAnimationFrame(() => {
    window.__shotReady = true;
  });
}
