// Entry point wiring SoundEngine, GameEngine, ShelterRenderer3D (Three.js), and GameUI
import { SoundEngine } from './audio.js';
import { GameEngine } from './engine.js';
import { ShelterRenderer3D } from './renderer3d.js';
import { GameUI } from './ui.js';

const sound = new SoundEngine();

const shelterCanvas = document.getElementById('shelter-canvas');
const overlayCanvas = document.getElementById('overlay-canvas');
const waveCanvas = document.getElementById('noise-wave-canvas');
const peepholeCanvas = document.getElementById('peephole-canvas');
const neighborCanvas = document.getElementById('neighbor-portrait-canvas');

const renderer = new ShelterRenderer3D(
  shelterCanvas,
  overlayCanvas,
  waveCanvas,
  peepholeCanvas,
  neighborCanvas
);

let ui = null;
const engine = new GameEngine(sound, () => {
  if (ui) ui.renderUI();
});

ui = new GameUI(engine, renderer, sound);

// Expose handle for debugging / headless self-testing inspection
window.__GAME__ = { engine, renderer, ui, sound };

window.addEventListener('resize', () => {
  renderer.resize();
});
window.addEventListener('orientationchange', () => {
  setTimeout(() => renderer.resize(), 120);
});

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  if (engine.state && engine.state.started) {
    engine.update(dt);
    renderer.render(engine.state, ts / 1000);
    ui.renderFastTick();
  } else {
    // Live atmospheric 3D cutaway diorama right behind the frameless title screen!
    renderer.renderBackdropDemo(ts / 1000);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
