// Procedural "This War of Mine" Charcoal Art Engine:
// - Tileable organic plaster & animated 6-FPS graphite cross-hatching (ZERO repeating polka-dots!)
// - Dramatic Low-Key Noir Charcoal Portraits (heavy shadow + delicate graphite rim highlights, NOT bright mask ovals!)
// - Crisp monochrome SVG line-art icons (ZERO emojis anywhere!)

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const SVG_ICONS = {
  food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><ellipse cx="12" cy="6.5" rx="6.5" ry="2.5"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11"/><path d="M5.5 11.5c1.8 1 4.1 1.4 6.5 1.4s4.7-.4 6.5-1.4"/></svg>`,
  water: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3.2C9.5 7.4 6 11.2 6 14.8a6 6 0 0 0 12 0c0-3.6-3.5-7.4-6-11.6z"/><path d="M9.5 15.2a2.8 2.8 0 0 0 2.6 2.6"/></svg>`,
  wood: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3.5 9.5l14-4.5 3 4-14 4.5z"/><path d="M4.5 14.5l14-4.5 2.5 3.5-14 4.5z"/><path d="M8 9.2l4-1.3M11 14.2l4-1.3"/></svg>`,
  parts: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.4M12 18.1v2.4M3.5 12h2.4M18.1 12h2.4M6 6l1.7 1.7M16.3 16.3L18 18M18 6l-1.7 1.7M7.7 16.3L6 18"/></svg>`,
  meds: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="6" width="16" height="12" rx="1"/><path d="M12 9v6M9 12h6"/></svg>`,
  antibiotics: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8.5 15.5l7-7a3.2 3.2 0 1 0-4.5-4.5l-7 7a3.2 3.2 0 1 0 4.5 4.5z"/><path d="M8 11l5 5"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8.5 5.5v13M15.5 5.5v13"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7.5 5.5l11 6.5-11 6.5z"/></svg>`,
  bulbOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 18h6M10 21h4M12 3a5.5 5.5 0 0 0-3.5 9.7c.7.6 1 1.4 1 2.3h5c0-.9.3-1.7 1-2.3A5.5 5.5 0 0 0 12 3z"/></svg>`,
  bulbOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 18h6M10 21h4M12 3a5.5 5.5 0 0 0-3.5 9.7c.7.6 1 1.4 1 2.3h5c0-.9.3-1.7 1-2.3A5.5 5.5 0 0 0 12 3z"/><path d="M4 4l16 16"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4.5 9.5h4l5-4v13l-5-4h-4z"/><path d="M16.5 9a4.2 4.2 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4.5 9.5h4l5-4v13l-5-4h-4z"/><path d="M16.5 9.5l4.5 5M21 9.5l-4.5 5"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/></svg>`,
  door: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5.5 20.5h13M7 20.5V4h10v16.5"/><circle cx="14.5" cy="12" r="1"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5.5" y="10.5" width="13" height="9.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg>`,
  journal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5.5 4h11a2 2 0 0 1 2 2v14H7.5a2 2 0 0 1-2-2V4z"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5"/></svg>`,
  radio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="8.5" width="16" height="10.5"/><path d="M6.5 8.5L16.5 4"/><circle cx="9.5" cy="13.8" r="2.2"/><path d="M14.5 12h3M14.5 15h3"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M19 14.8A7.5 7.5 0 0 1 9.2 5a7.5 7.5 0 1 0 9.8 9.8z"/></svg>`,
  step: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5.5 6.5l7 5.5-7 5.5zM13 6.5l7 5.5-7 5.5z"/></svg>`,
  breath: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12c2.5-3.2 5.5-3.2 8 0s5.5 3.2 8 0"/><path d="M6 16.5c2-1.8 4-1.8 6 0s4 1.8 6 0"/></svg>`,
  talk: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4.5 5.5h15v10h-9l-4.5 3.5v-3.5H4.5z"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3.5l7 3v5.2c0 4.4-3 7.5-7 8.8-4-1.3-7-4.4-7-8.8V6.5z"/></svg>`
};

// 3 tileable hand-drawn graphite cross-hatching frames (6-FPS TWoM charcoal grain boil)
export function createCharcoalHatchPatterns() {
  const frames = [];
  for (let f = 0; f < 3; f++) {
    const c = document.createElement('canvas');
    c.width = 180;
    c.height = 180;
    const ctx = c.getContext('2d');
    const rand = seededRand(4109 + f * 7919);

    // Subtle matte analog paper grain
    for (let i = 0; i < 720; i++) {
      const x = rand() * 180;
      const y = rand() * 180;
      const dark = rand() > 0.35;
      ctx.fillStyle = dark ? `rgba(0,0,0,${0.035 + rand() * 0.065})` : `rgba(255,250,240,${0.015 + rand() * 0.03})`;
      ctx.fillRect(x, y, 1 + rand() * 1.4, 1);
    }

    // Fine irregular diagonal graphite pencil strokes
    ctx.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const x = rand() * 180;
      const y = rand() * 180;
      const len = 14 + rand() * 32;
      const angle = rand() > 0.24 ? -0.78 + (rand() - 0.5) * 0.12 : 0.64 + (rand() - 0.5) * 0.14;
      ctx.strokeStyle = `rgba(0, 0, 0, ${0.05 + rand() * 0.09})`;
      ctx.lineWidth = 0.55 + rand() * 0.95;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    }
    frames.push(c);
  }
  return frames;
}

// Seamless distressed plaster texture (NO repetitive shapes — organic mottling & weathered grain only!)
export function createPlasterWallTexture(phase = 'mid') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rand = seededRand(phase === 'pre' ? 101 : phase === 'mid' ? 202 : 303);

  const base = phase === 'pre' ? '#493c30' : phase === 'mid' ? '#252429' : '#1b1c20';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical aged wallpaper seam lines
  ctx.strokeStyle = phase === 'pre' ? 'rgba(255, 232, 198, 0.03)' : 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, 256);
    ctx.stroke();
  }

  // Soft cloudy aged plaster mottling (wrap-friendly low opacity so zero visible tiling!)
  for (let i = 0; i < 160; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 16 + rand() * 44;
    const light = rand() > 0.52;
    const col = light ? 'rgba(255,244,225,0.032)' : 'rgba(0,0,0,0.075)';
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > 256 || py + r < 0 || py - r > 256) continue;
        const g = ctx.createRadialGradient(px, py, 1, px, py, r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
  }

  // Micro matte plaster grit
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,250,242,0.025)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  return c;
}

// Dramatic Low-Key Noir Charcoal Portrait (75% shadow + crisp painterly graphite side-lit silhouette & features!)
export function drawCharcoalPortrait(canvas, who, opts = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const rand = seededRand(who === 'chen' ? 771 : who === 'su' ? 882 : 993);

  ctx.clearRect(0, 0, w, h);

  // Moody off-center dark film-noir studio backdrop
  const bg = ctx.createRadialGradient(w * 0.3, h * 0.34, w * 0.04, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, opts.sick ? '#323030' : '#3d3b38');
  bg.addColorStop(0.55, '#19191c');
  bg.addColorStop(1, '#08080a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sc = w / 160;
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(sc, sc);

  // 1. Heavy Noir Silhouette: Shoulders, Coat & Head in 3/4 Turn (Facing slightly left toward light!)
  ctx.fillStyle = '#0e0f12';
  // Shoulders & coat
  ctx.beginPath();
  ctx.moveTo(-74, 86);
  ctx.bezierCurveTo(-66, 38, -34, 24, -14, 20);
  ctx.lineTo(18, 22);
  ctx.bezierCurveTo(46, 30, 66, 48, 74, 86);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillRect(-13, 6, 22, 22);

  // Cranium & Hair Mass (3/4 turned natural human profile — NOT a symmetrical egg!)
  ctx.beginPath();
  if (who === 'su') {
    // Female portrait with graceful jawline & low hair bun
    ctx.moveTo(-21, -26);
    ctx.bezierCurveTo(-24, -50, 26, -50, 27, -18);
    ctx.bezierCurveTo(32, -2, 34, 16, 22, 24); // back hair mass + bun
    ctx.lineTo(10, 14);
    ctx.bezierCurveTo(4, 22, -10, 22, -16, 12); // chin
    ctx.bezierCurveTo(-22, 2, -24, -12, -21, -26);
  } else if (who === 'chen') {
    // Male draftsman sharper jaw + tousled hair
    ctx.moveTo(-22, -26);
    ctx.bezierCurveTo(-25, -52, 26, -52, 28, -22);
    ctx.bezierCurveTo(28, -4, 20, 14, 12, 20);
    ctx.lineTo(-4, 22);
    ctx.bezierCurveTo(-16, 20, -22, 10, -23, -6);
    ctx.closePath();
  } else {
    // Old Zhou slightly hunched older silhouette
    ctx.moveTo(-23, -22);
    ctx.bezierCurveTo(-24, -48, 28, -48, 29, -18);
    ctx.bezierCurveTo(28, 2, 20, 20, 8, 24);
    ctx.lineTo(-8, 24);
    ctx.bezierCurveTo(-20, 18, -25, 4, -23, -22);
    ctx.closePath();
  }
  ctx.fill();

  // 2. Sculptural Rim-Lit Rembrandt Chiaroscuro Planes (Left side emerging from shadow!)
  // Lit cheek, forehead & nose-bridge polygon (softly graded, blends smoothly into dark charcoal!)
  const rimGrad = ctx.createLinearGradient(-26, -24, 12, 16);
  rimGrad.addColorStop(0, opts.sick ? 'rgba(202, 198, 190, 0.85)' : 'rgba(222, 216, 206, 0.88)');
  rimGrad.addColorStop(0.45, 'rgba(136, 132, 126, 0.45)');
  rimGrad.addColorStop(0.85, 'rgba(42, 42, 45, 0.08)');
  rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = rimGrad;
  // Forehead + nose bridge + left cheek plane (natural 3/4 Rembrandt lighting!)
  ctx.beginPath();
  ctx.moveTo(-19, -28);
  ctx.quadraticCurveTo(-8, -32, 2, -26);
  ctx.lineTo(0, -14);
  ctx.lineTo(-10, -13);
  ctx.lineTo(-12, -4);
  ctx.lineTo(-2, 4);
  ctx.lineTo(-6, 18);
  ctx.quadraticCurveTo(-18, 14, -21, -2);
  ctx.quadraticCurveTo(-22, -16, -19, -28);
  ctx.closePath();
  ctx.fill();

  // Subtle Rembrandt triangle catch-light on right cheekbone
  ctx.fillStyle = 'rgba(186, 182, 174, 0.24)';
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(13, -4);
  ctx.lineTo(7, 5);
  ctx.closePath();
  ctx.fill();

  // Delicate shadowed eye sockets (merged naturally into the dark brow — NOT black panda circles!)
  ctx.fillStyle = 'rgba(8, 8, 10, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-13, -11, 5.5, 2.8, -0.1, 0, Math.PI * 2);
  ctx.ellipse(2, -10.5, 6.2, 3.0, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Tiny authentic human eye glint (only 1.5px whisper of light in shadow)
  if (opts.glitch) {
    ctx.fillStyle = 'rgba(220, 228, 234, 0.78)';
    ctx.fillRect(-14.5, -11.5, 3, 1.5);
    ctx.fillRect(0.5, -11, 3, 1.5);
  } else {
    ctx.fillStyle = 'rgba(232, 228, 220, 0.52)';
    ctx.fillRect(-13.8, -11.4, 1.6, 1.2);
    ctx.fillRect(0.6, -10.9, 1.4, 1.1);
  }

  // Nose ridge & lower lip delicate chalk stroke
  ctx.strokeStyle = 'rgba(228, 222, 212, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -13);
  ctx.lineTo(-10.5, 1.5);
  ctx.lineTo(-7.5, 3);
  ctx.stroke();

  // Mouth line in shadow + tiny lower-lip highlight
  ctx.strokeStyle = 'rgba(10, 10, 12, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-12, 10.5);
  ctx.quadraticCurveTo(-6, 11.2, 1, 10.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210, 204, 195, 0.3)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-10, 12.6);
  ctx.lineTo(-4, 12.8);
  ctx.stroke();

  // Dramatic left-edge coat/scarf/collar rim strokes
  ctx.strokeStyle = 'rgba(215, 210, 200, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-66, 76);
  ctx.bezierCurveTo(-56, 40, -32, 28, -14, 22);
  ctx.stroke();

  if (who === 'chen') {
    // Textured wool scarf folds around neck
    ctx.strokeStyle = 'rgba(175, 170, 162, 0.34)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-22, 24);
    ctx.quadraticCurveTo(-2, 38, 20, 26);
    ctx.moveTo(-18, 34);
    ctx.quadraticCurveTo(0, 44, 16, 36);
    ctx.stroke();
  } else if (who === 'su') {
    // Subtle white nurse collar fold peeking under dark cardigan
    ctx.strokeStyle = 'rgba(218, 214, 206, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 24);
    ctx.lineTo(-4, 42);
    ctx.lineTo(10, 26);
    ctx.stroke();
  } else {
    // Old Zhou wrinkled sweater folds + faint crimson bandage stain on lower left forearm
    ctx.strokeStyle = 'rgba(180, 176, 168, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-2, 24, 18, 0.25 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    if (opts.sick) {
      // Hand clutching collar/shoulder shadow + faint dark blood smear on sleeve
      ctx.fillStyle = 'rgba(128, 38, 34, 0.5)';
      ctx.fillRect(-46, 52, 20, 10);
    }
  }

  // Sketchy stray hair strokes in graphite
  ctx.strokeStyle = 'rgba(210, 206, 198, 0.22)';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 8; i++) {
    const hx = -20 + rand() * 34;
    const hy = -44 + rand() * 14;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + (rand() - 0.5) * 10, hy + 8 + rand() * 8);
    ctx.stroke();
  }

  ctx.restore();

  // 3. Expressive Graphite Cross-Hatching Pass + Heavy Dark Vignette
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const darkBias = (x / w) * 0.7 + 0.25;
    if (rand() > darkBias) continue;
    const len = 8 + rand() * 26;
    const ang = -0.78 + (rand() - 0.5) * 0.18;
    ctx.strokeStyle = rand() > 0.14 ? `rgba(0, 0, 0, ${0.14 + rand() * 0.24})` : 'rgba(235, 228, 216, 0.08)';
    ctx.lineWidth = 0.65 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const vig = ctx.createRadialGradient(w * 0.44, h * 0.42, w * 0.2, w * 0.5, h * 0.5, w * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.72, 'rgba(0,0,0,0.42)');
  vig.addColorStop(1, 'rgba(5,5,7,0.95)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  if (opts.locked) {
    ctx.fillStyle = 'rgba(4, 5, 7, 0.72)';
    ctx.fillRect(0, 0, w * 0.22, h);
    ctx.fillRect(w * 0.78, 0, w * 0.22, h);
  }
  ctx.restore();
}

// Hand-sketched monochrome chalk station icon on canvas (ZERO emojis!)
export function drawChalkStationIcon(ctx, stationId, cx, cy, color = '#ece7dc') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (stationId) {
    case 'door':
      ctx.strokeRect(-6, -8, 12, 16);
      ctx.beginPath();
      ctx.arc(3, 0, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, -3);
      ctx.lineTo(8, -3);
      ctx.moveTo(-8, 3);
      ctx.lineTo(8, 3);
      ctx.stroke();
      break;
    case 'switch':
      ctx.beginPath();
      ctx.arc(0, -2, 5, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3, 5);
      ctx.lineTo(3, 5);
      ctx.moveTo(-2, 8);
      ctx.lineTo(2, 8);
      ctx.stroke();
      break;
    case 'storage':
      ctx.strokeRect(-7, -5, 14, 11);
      ctx.beginPath();
      ctx.moveTo(-7, -1);
      ctx.lineTo(7, -1);
      ctx.moveTo(-2, 2);
      ctx.lineTo(2, 2);
      ctx.stroke();
      break;
    case 'stove':
      ctx.strokeRect(-7, -1, 14, 7);
      ctx.beginPath();
      ctx.moveTo(-9, -1);
      ctx.lineTo(9, -1);
      ctx.moveTo(-3, -4);
      ctx.quadraticCurveTo(-4, -7, -2, -9);
      ctx.moveTo(2, -4);
      ctx.quadraticCurveTo(1, -7, 3, -9);
      ctx.stroke();
      break;
    case 'radio':
      ctx.strokeRect(-7, -3, 14, 9);
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(5, -8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-2.5, 1.5, 2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'workbench':
      ctx.beginPath();
      ctx.moveTo(-7, -6);
      ctx.lineTo(6, 7);
      ctx.moveTo(6, -6);
      ctx.lineTo(-7, 7);
      ctx.stroke();
      break;
    case 'window':
      ctx.strokeRect(-6.5, -7, 13, 14);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 7);
      ctx.moveTo(-6.5, 0);
      ctx.lineTo(6.5, 0);
      ctx.stroke();
      break;
    case 'bed':
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-8, -5);
      ctx.moveTo(8, 6);
      ctx.lineTo(8, 0);
      ctx.moveTo(-8, 2);
      ctx.lineTo(8, 2);
      ctx.stroke();
      ctx.strokeRect(-6, -2, 5, 3);
      break;
    case 'neighbor_cot':
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(0, -6.5, 8, 0);
      ctx.quadraticCurveTo(0, 6.5, -8, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rain_collector':
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(6, 1, 0, 7);
      ctx.quadraticCurveTo(-6, 1, 0, -7);
      ctx.stroke();
      break;
  }
  ctx.restore();
}
