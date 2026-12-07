// High-Craft "This War of Mine" 2.5D Cutaway Renderer powered by real Codex painterly assets:
// - 3 pixel-aligned 1664x936 cutaway shelter stages (shelter_pre.jpg / shelter_mid.jpg / shelter_post.jpg)
// - Native-alpha 4x3 animated character & zombie sprite sheet (sprites_characters_alpha.png)
// - Real photographic fisheye peephole views (peep_*.jpg) with live flicker & grain FX
// - Real painterly Old Zhou portrait (portrait_zhou_sick.jpg) with locked-door & sanity-glitch FX
// - Dynamic wooden barricade planks, boarded windows, blackout flashlight cones, rain/ash & acoustic ripples.
import { STATIONS } from './data.js';
import { createCharcoalHatchPatterns, drawChalkStationIcon } from './art.js';

function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}

export class ShelterRenderer {
  constructor(canvas, waveCanvas, peepholeCanvas, neighborCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.waveCanvas = waveCanvas;
    this.waveCtx = waveCanvas ? waveCanvas.getContext('2d') : null;
    this.peepholeCanvas = peepholeCanvas;
    this.peepCtx = peepholeCanvas ? peepholeCanvas.getContext('2d') : null;
    this.neighborCanvas = neighborCanvas;
    this.nbCtx = neighborCanvas ? neighborCanvas.getContext('2d') : null;

    this.hoveredStationId = null;
    this.stationScreenRects = [];

    // Load studio-grade Codex visual assets
    this.assets = {
      shelters: {
        pre: loadImage('./assets/shelter_pre.jpg'),
        mid: loadImage('./assets/shelter_mid.jpg'),
        post: loadImage('./assets/shelter_post.jpg')
      },
      sprites: loadImage('./assets/sprites_characters_alpha.png'),
      peeps: {
        warm_zhou: loadImage('./assets/peep_warm_zhou.jpg'),
        bleeding_zhou: loadImage('./assets/peep_bleeding_zhou.jpg'),
        raider: loadImage('./assets/peep_raider.jpg'),
        mimic: loadImage('./assets/peep_mimic.jpg')
      },
      zhouSick: loadImage('./assets/portrait_zhou_sick.jpg'),
      zhouWarm: loadImage('./assets/portrait_zhou_warm.jpg')
    };

    // Subtle 6-FPS animated charcoal cross-hatching overlay
    this.hatchFrames = createCharcoalHatchPatterns();
    this.hatchPatterns = null;

    this.rainDrops = Array.from({ length: 120 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 20,
      speed: 0.8 + Math.random() * 0.9,
      alpha: 0.14 + Math.random() * 0.24
    }));
    this.dustMotes = Array.from({ length: 44 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.0 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2
    }));

    this.layout = null;
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.cameraVel = 0;
    this.canPan = false;
    this.maxPan = 0;
    this.isPortrait = false;
    this.resize();
  }

  _ensurePatterns() {
    if (!this.hatchPatterns && this.ctx) {
      this.hatchPatterns = this.hatchFrames.map((c) => this.ctx.createPattern(c, 'repeat'));
    }
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
    this._computeLayout();
  }

  _computeLayout() {
    const w = this.w;
    const h = this.h;
    const natW = 1664;
    const natH = 936;
    const aspect = w / h;
    this.isPortrait = aspect < 1.02;

    let scale;
    let imgY;
    if (this.isPortrait) {
      // Portrait mobile: zoom building to comfortable ~60% of screen height so rooms & sprites are big and thumb-friendly!
      const desiredH = Math.max(360, Math.min(h * 0.60, 560));
      scale = desiredH / natH;
      imgY = (h - natH * scale) * 0.47;
    } else {
      // Landscape / Desktop: full panoramic cutaway fits cleanly in view!
      scale = Math.min(w / natW, h / natH);
      imgY = (h - natH * scale) * 0.52;
    }

    const imgW = natW * scale;
    const imgH = natH * scale;
    this.maxPan = Math.max(0, (imgW - w) * 0.5);
    this.canPan = this.maxPan > 6;
    if (!this.canPan) {
      this.cameraX = 0;
      this.targetCameraX = 0;
      this.cameraVel = 0;
    } else {
      this.cameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.cameraX));
      this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.targetCameraX));
    }

    const baseImgX = (w - imgW) * 0.5;
    const imgX = baseImgX - this.cameraX;

    // Exact calibrated pixel anchors inside the 1664x936 artwork
    const houseLeft = imgX + 0.135 * imgW;
    const houseRight = imgX + 0.829 * imgW;
    const floorBaselines = [
      imgY + 0.918 * imgH,
      imgY + 0.636 * imgH,
      imgY + 0.378 * imgH
    ];
    const floorHeights = [
      0.270 * imgH,
      0.248 * imgH,
      0.236 * imgH
    ];

    this.layout = {
      w,
      h,
      scale,
      baseImgX,
      imgX,
      imgY,
      imgW,
      imgH,
      houseLeft,
      houseRight,
      houseW: houseRight - houseLeft,
      houseTop: imgY + 0.142 * imgH,
      houseBottom: imgY + 0.918 * imgH,
      floorBaselines,
      floorHeights,
      stairLeft: imgX + 0.012 * imgW,
      stairRight: imgX + 0.120 * imgW,
      streetLeft: imgX + 0.848 * imgW,
      streetRight: imgX + 0.985 * imgW,
      groundY: imgY + 0.924 * imgH
    };
  }

  panBy(dx) {
    if (!this.canPan) return;
    this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.targetCameraX - dx));
    this.cameraX = this.targetCameraX;
    this._syncLayoutCamera();
  }

  fling(vx) {
    if (!this.canPan) return;
    this.cameraVel = -vx;
  }

  focusOnRoomX(rx) {
    if (!this.canPan || !this.layout) return;
    // Map apartment rx (0..1) -> image normalized ix (0.135..0.829) -> desired cameraX
    const ix = 0.135 + rx * (0.829 - 0.135);
    const desired = (ix - 0.5) * this.layout.imgW;
    this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, desired));
    this.cameraVel = 0;
  }

  _syncLayoutCamera() {
    if (!this.layout) return;
    const L = this.layout;
    L.imgX = L.baseImgX - this.cameraX;
    L.houseLeft = L.imgX + 0.135 * L.imgW;
    L.houseRight = L.imgX + 0.829 * L.imgW;
    L.stairLeft = L.imgX + 0.012 * L.imgW;
    L.stairRight = L.imgX + 0.120 * L.imgW;
    L.streetLeft = L.imgX + 0.848 * L.imgW;
    L.streetRight = L.imgX + 0.985 * L.imgW;
  }

  _stepCamera() {
    if (!this.canPan) return;
    if (Math.abs(this.cameraVel) > 0.25) {
      this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.targetCameraX + this.cameraVel));
      this.cameraVel *= 0.88;
      if (this.targetCameraX <= -this.maxPan || this.targetCameraX >= this.maxPan) this.cameraVel = 0;
    }
    const diff = this.targetCameraX - this.cameraX;
    if (Math.abs(diff) > 0.2) {
      this.cameraX += diff * 0.16;
    } else {
      this.cameraX = this.targetCameraX;
    }
    this._syncLayoutCamera();
  }

  // Convert image-normalized (ix, iy) -> canvas pixel (x, y)
  imgPt(ix, iy) {
    const L = this.layout;
    return { x: L.imgX + ix * L.imgW, y: L.imgY + iy * L.imgH };
  }

  // Convert (floor: 0=1F, 1=2F, 2=3F, rx: 0..1 inside apartment) -> character foot (x, y)
  roomPos(floor, rx) {
    const L = this.layout;
    const x = L.houseLeft + 24 * L.scale + rx * (L.houseW - 48 * L.scale);
    const y = L.floorBaselines[floor] ?? L.floorBaselines[0];
    const fh = L.floorHeights[floor] ?? L.floorHeights[0];
    return { x, y, floorTop: y - fh, floorBottom: y };
  }

  hitTestStation(px, py) {
    for (let i = this.stationScreenRects.length - 1; i >= 0; i--) {
      const s = this.stationScreenRects[i];
      const dx = px - s.cx;
      const dy = py - s.cy;
      if (dx * dx + dy * dy <= s.r * s.r) return s.id;
    }
    return null;
  }

  // Atmospheric live diorama behind the frameless title screen!
  renderBackdropDemo(t) {
    if (!this.layout) this.resize();
    const fakeState = {
      phase: 'mid',
      periodIndex: 3,
      lightsOn: true,
      powerOn: true,
      barricade: 75,
      windowBoarded: false,
      noise: 10,
      noiseRipples: [],
      stairwellThreat: 1,
      streetZombies: [
        { x: 0.28, dir: -1, alerted: false, seed: 1.2 },
        { x: 0.72, dir: 1, alerted: false, seed: 4.7 }
      ],
      survivors: [
        { id: 'chen', name: '', floor: 1, x: 0.83, targetFloor: 1, targetX: 0.83, task: null, alive: true }
      ],
      selectedSurvivorId: null,
      neighbor: { admitted: false, locked: false, status: 'none', suspicion: 0 },
      activeKnock: null,
      isHoldingBreath: false
    };
    this.render(fakeState, t, true);
  }

  render(state, t, isDemo = false) {
    if (!this.layout) this.resize();
    this._ensurePatterns();
    this._stepCamera();
    const ctx = this.ctx;
    const L = this.layout;
    const phase = state.phase;

    // Seamless edge bleed fill matching phase sky/ground
    ctx.fillStyle = phase === 'pre' ? '#1c1611' : phase === 'mid' ? '#090a0e' : '#0b0c0f';
    ctx.fillRect(0, 0, L.w, L.h);

    // 1. Master Cutaway Artwork (Phase 1 / 2 / 3 pixel-aligned 1664x936 diorama!)
    const bgImg = this.assets.shelters[phase] || this.assets.shelters.pre;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.drawImage(bgImg, L.imgX, L.imgY, L.imgW, L.imgH);
    }

    // Soft top & bottom gradient feather into screen margins so HUD sits over seamless dark negative space
    const topFade = ctx.createLinearGradient(0, 0, 0, L.imgY + 72);
    topFade.addColorStop(0, phase === 'pre' ? 'rgba(20, 15, 11, 0.92)' : 'rgba(7, 8, 11, 0.92)');
    topFade.addColorStop(0.55, phase === 'pre' ? 'rgba(20, 15, 11, 0.48)' : 'rgba(7, 8, 11, 0.5)');
    topFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, L.w, L.imgY + 72);

    const botFade = ctx.createLinearGradient(0, L.imgY + L.imgH - 54, 0, L.h);
    botFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    botFade.addColorStop(0.55, 'rgba(7, 8, 10, 0.68)');
    botFade.addColorStop(1, 'rgba(5, 5, 7, 0.96)');
    ctx.fillStyle = botFade;
    ctx.fillRect(0, L.imgY + L.imgH - 54, L.w, L.h - (L.imgY + L.imgH - 54));

    // 2. Dynamic Structural Modifications on the Building (Barricade Planks, Boarded Window, Isolation Lock Bolt)
    this._drawDynamicHouseProps(ctx, L, state, t);

    // 3. Real Animated Side-View Character & Zombie Sprites (Survivors, Old Zhou, Street & Stairwell Threats)
    this._drawSprites(ctx, L, state, t, phase, isDemo);

    // 4. Dynamic Lights-Off / Blackout Veil + Flickering Flashlight/Candle Aura
    this._drawDynamicLighting(ctx, L, state, t, phase);

    // 5. Acoustic Noise Ripple Rings
    this._drawNoiseRipples(ctx, L, state);

    // 6. Weather Particles & Subtle 6-FPS Charcoal Cross-Hatching Boil
    this._drawAtmosphereAndCharcoal(ctx, L, state, t, phase);

    // 7. Diegetic Chalk-Circle Station Markers & Auxiliary Canvases
    if (!isDemo) {
      this._drawStationMarkers(ctx, L, state, t);
      this._drawPanIndicator(ctx, L);
      this._drawNoiseWave(state, t);
      if (state.activeKnock) {
        this.renderPeephole(state, t);
      }
      if (state.neighbor.admitted && state.uiNeighborOpen) {
        this.renderNeighborPortrait(state, t);
      }
    }
  }

  _drawDynamicHouseProps(ctx, L, state, t) {
    ctx.save();

    // Wooden barricade planks visibly nailed across the 1F steel entrance door (when reinforced or damaged)
    const doorTL = this.imgPt(0.145, 0.688);
    const doorW = 0.078 * L.imgW;
    const doorH = 0.215 * L.imgH;
    const plankCount = Math.max(0, Math.min(4, Math.floor(state.barricade / 25)));
    if (state.phase !== 'pre' || state.barricade > 100) {
      for (let i = 0; i < plankCount; i++) {
        const py = doorTL.y + doorH * (0.16 + i * 0.22);
        const tilt = (i % 2 === 0 ? -0.025 : 0.02);
        ctx.save();
        ctx.translate(doorTL.x + doorW * 0.5, py);
        ctx.rotate(tilt);
        ctx.fillStyle = 'rgba(72, 52, 34, 0.9)';
        ctx.fillRect(-doorW * 0.54, -4 * L.scale, doorW * 1.08, 9 * L.scale);
        ctx.strokeStyle = 'rgba(15, 12, 10, 0.8)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-doorW * 0.54, -4 * L.scale, doorW * 1.08, 9 * L.scale);
        // Iron nail heads
        ctx.fillStyle = '#18181b';
        ctx.fillRect(-doorW * 0.45, -1, 2.5, 2.5);
        ctx.fillRect(doorW * 0.42, -1, 2.5, 2.5);
        ctx.restore();
      }
    }

    // Boarded timber planks over 2F street window when state.windowBoarded === true
    if (state.windowBoarded) {
      const winTL = this.imgPt(0.758, 0.418);
      const winW = 0.068 * L.imgW;
      const winH = 0.175 * L.imgH;
      for (let i = 0; i < 4; i++) {
        const py = winTL.y + winH * (0.14 + i * 0.24);
        ctx.save();
        ctx.translate(winTL.x + winW * 0.5, py);
        ctx.rotate(i % 2 === 0 ? 0.03 : -0.02);
        ctx.fillStyle = 'rgba(66, 49, 34, 0.92)';
        ctx.fillRect(-winW * 0.56, -4 * L.scale, winW * 1.12, 9 * L.scale);
        ctx.strokeStyle = 'rgba(12, 10, 8, 0.85)';
        ctx.strokeRect(-winW * 0.56, -4 * L.scale, winW * 1.12, 9 * L.scale);
        ctx.restore();
      }
    }

    // Red iron sliding lock bolt across the 3F North Isolation wooden door when locked!
    if (state.neighbor.locked) {
      const lockPt = this.imgPt(0.569, 0.295);
      ctx.fillStyle = 'rgba(162, 42, 38, 0.92)';
      ctx.fillRect(lockPt.x - 16 * L.scale, lockPt.y - 3 * L.scale, 32 * L.scale, 6 * L.scale);
      ctx.strokeStyle = '#140909';
      ctx.lineWidth = 1;
      ctx.strokeRect(lockPt.x - 16 * L.scale, lockPt.y - 3 * L.scale, 32 * L.scale, 6 * L.scale);
    }

    // Knock ripple right on the 1F steel door when someone/something is knocking!
    if (state.activeKnock) {
      const kPt = this.imgPt(0.184, 0.775);
      const p = (t * 1.7) % 1;
      ctx.strokeStyle = `rgba(206, 68, 58, ${(1 - p) * 0.88})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(kPt.x, kPt.y, 10 + p * 38, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw a single baseline-aligned sprite cell from sprites_characters_alpha.png (4x3 of 384x384)
  _drawSpriteCell(ctx, row, col, footX, footY, targetHeight, facing = 1, alpha = 1, tintDark = 0) {
    const sheet = this.assets.sprites;
    if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;

    const cellSize = 384;
    const sx = col * cellSize;
    const sy = row * cellSize;
    // Foot baseline inside each 384x384 cell is y = 359 (head top ~y=28, so visible figure height ≈ 331px)
    const drawSize = targetHeight * (cellSize / 330);
    const footRatio = 359 / cellSize;

    ctx.save();
    ctx.translate(footX, footY);

    // Grounded ambient occlusion shadow beneath boots
    ctx.fillStyle = `rgba(0, 0, 0, ${0.55 * alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, drawSize * 0.16, Math.max(3, drawSize * 0.032), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha;
    if (tintDark > 0) {
      ctx.filter = `brightness(${Math.max(0.42, 1 - tintDark)}) contrast(1.06)`;
    }
    ctx.scale(facing, 1);
    ctx.drawImage(
      sheet,
      sx,
      sy,
      cellSize,
      cellSize,
      -drawSize * 0.5,
      -drawSize * footRatio,
      drawSize,
      drawSize
    );
    ctx.restore();
  }

  _drawSprites(ctx, L, state, t, phase, isDemo = false) {
    const spriteH = 0.175 * L.imgH; // Natural human height (~74% of floor interior height!)
    const phaseDark = phase === 'pre' ? 0.04 : phase === 'mid' ? 0.24 : 0.34;

    // 1. Exterior Street Zombies (Right Sidewalk)
    for (const z of state.streetZombies) {
      const zx = L.streetLeft + z.x * (L.streetRight - L.streetLeft);
      const zy = L.groundY;
      const walkCol = Math.floor(t * (z.alerted ? 4.8 : 2.2) + z.seed) % 2 === 0 ? 2 : 3;
      this._drawSpriteCell(ctx, 2, walkCol, zx, zy, spriteH * 0.96, z.alerted ? -1 : z.dir, 0.94, phaseDark + 0.14);

      if (z.alerted) {
        const pulse = (t * 1.9 + z.seed) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(196, 56, 50, ${(1 - pulse) * 0.72})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(zx, zy - spriteH * 0.85, 6 + pulse * 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Exterior Left Stairwell Threats / Visitor Outside 1F Steel Door
    if (state.activeKnock || state.stairwellThreat > 0) {
      const count = state.activeKnock ? 1 : Math.min(2, state.stairwellThreat);
      for (let i = 0; i < count; i++) {
        const sx = L.stairRight - (16 + i * 28) * L.scale;
        const sy = L.floorBaselines[0];
        const isHostile = state.activeKnock
          ? ['zombie', 'mimic', 'hostile_human'].includes(state.activeKnock.threatLevel)
          : true;
        const row = isHostile ? 2 : 2;
        const col = isHostile ? (Math.floor(t * 2.4 + i) % 2 === 0 ? 2 : 3) : 0;
        this._drawSpriteCell(ctx, row, col, sx, sy, spriteH * 0.94, 1, 0.88, 0.36);
      }
    }

    // 3. Old Zhou Inside 3F North Isolation Room
    if (state.neighbor.admitted && state.neighbor.status === 'inside') {
      const cot = this.roomPos(2, 0.50);
      const eeriePose =
        (state.neighbor.truthId === 'latent_infected' && state.day >= 6 && state.periodIndex >= 2) ||
        state.neighbor.paranoia >= 55;
      this._drawSpriteCell(
        ctx,
        2,
        eeriePose ? 1 : 0,
        cot.x + 12 * L.scale,
        cot.y,
        spriteH * 0.95,
        eeriePose ? 1 : -1,
        0.96,
        phaseDark + 0.08
      );
      ctx.save();
      ctx.font = '11px "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = state.neighbor.suspicion > 55 ? '#df9f6c' : 'rgba(232, 226, 214, 0.78)';
      ctx.fillText('老周', cot.x + 12 * L.scale, cot.y - spriteH - 6);
      ctx.restore();
    }

    // 4. Playable Survivors (Chen Yu = Row 0, Su Wan = Row 1)
    for (const s of state.survivors) {
      if (!s.alive) continue;
      const pos = this.roomPos(s.floor, s.x);
      const isSelected = state.selectedSurvivorId === s.id;
      const isMoving = Math.abs(s.x - s.targetX) > 0.01 || s.floor !== s.targetFloor;
      const facing = s.targetX >= s.x ? 1 : -1;

      const row = s.id === 'su' ? 1 : 0;
      let col = 0; // Idle
      if (state.isHoldingBreath || (s.task && !isMoving)) {
        col = 3; // Crouching / Interacting / Holding breath!
      } else if (isMoving) {
        col = Math.floor(t * 7.2) % 2 === 0 ? 1 : 2; // Crisp 2-stride walking animation!
      }

      // Subtle selection ground ring beneath active survivor's boots
      if (isSelected && !isDemo) {
        ctx.save();
        ctx.strokeStyle = 'rgba(236, 230, 218, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, 18 * L.scale, 5 * L.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      this._drawSpriteCell(ctx, row, col, pos.x, pos.y, spriteH, facing, 1.0, phaseDark);

      if (!isDemo && s.name) {
        ctx.save();
        ctx.font = '11px "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isSelected ? '#f2ece0' : 'rgba(224, 218, 208, 0.65)';
        ctx.shadowColor = 'rgba(0,0,0,0.95)';
        ctx.shadowBlur = 4;
        ctx.fillText(s.name, pos.x, pos.y - spriteH - 6);
        ctx.shadowBlur = 0;

        if (s.task) {
          const pct = Math.min(1, s.task.elapsed / s.task.duration);
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y - spriteH - 22, 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#f0eae0';
          ctx.beginPath();
          ctx.arc(pos.x, pos.y - spriteH - 22, 9, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 5. Low-sanity fleeting corner hallucination
    if (!isDemo) {
      const alive = state.survivors.filter(sv => sv.alive);
      const avgSanity = alive.length ? alive.reduce((a, b) => a + b.sanity, 0) / alive.length : 100;
      if (avgSanity < 35 && Math.sin(t * 0.85) > 0.9) {
        const gp = this.roomPos(2, 0.85);
        this._drawSpriteCell(ctx, 2, 1, gp.x, gp.y, spriteH * 1.05, -1, 0.25, 0.6);
      }
    }
  }

  _drawDynamicLighting(ctx, L, state, t, phase) {
    ctx.save();
    const powerLit = state.lightsOn && state.powerOn;

    // When player intentionally turns OFF lights in Phase 1/2, or holds breath, dim interior dramatically
    // (In Phase 3, shelter_post.jpg is ALREADY painted in blackout, so we add subtle extra mood + active flashlight cone!)
    if (!powerLit || state.isHoldingBreath) {
      const extraDark = state.isHoldingBreath
        ? 0.56
        : phase === 'post'
          ? 0.22
          : 0.48;
      ctx.fillStyle = `rgba(4, 5, 8, ${extraDark})`;
      ctx.fillRect(L.houseLeft, L.houseTop, L.houseW, L.houseBottom - L.houseTop);

      const active = state.survivors.find(s => s.id === state.selectedSurvivorId && s.alive) || state.survivors.find(s => s.alive);
      if (active && !state.isHoldingBreath) {
        const p = this.roomPos(active.floor, active.x);
        const flick = 0.94 + Math.sin(t * 13) * 0.06;
        const r = 165 * L.scale * flick;
        const halo = ctx.createRadialGradient(p.x, p.y - 68 * L.scale, 6, p.x, p.y - 68 * L.scale, r);
        halo.addColorStop(0, 'rgba(245, 214, 158, 0.26)');
        halo.addColorStop(0.55, 'rgba(195, 162, 118, 0.08)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 68 * L.scale, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (phase === 'mid' && Math.sin(t * 27.3) > 0.89) {
      // Unstable mid-outbreak power grid voltage flicker!
      ctx.fillStyle = 'rgba(6, 7, 10, 0.28)';
      ctx.fillRect(L.houseLeft, L.houseTop, L.houseW, L.houseBottom - L.houseTop);
    }
    ctx.restore();
  }

  _drawNoiseRipples(ctx, L, state) {
    ctx.save();
    for (const r of state.noiseRipples) {
      const p = this.roomPos(r.floor, r.rx);
      const prog = r.age / r.maxAge;
      const radius = 14 + prog * (78 + r.intensity * 2.2) * L.scale;
      const alpha = Math.max(0, (1 - prog) * 0.86);
      ctx.strokeStyle =
        r.intensity >= 30
          ? `rgba(212, 62, 54, ${alpha})`
          : r.intensity >= 14
            ? `rgba(226, 184, 120, ${alpha * 0.85})`
            : `rgba(232, 228, 218, ${alpha * 0.6})`;
      ctx.lineWidth = r.intensity >= 30 ? 2.0 : 1.3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y - 52 * L.scale, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAtmosphereAndCharcoal(ctx, L, state, t, phase) {
    ctx.save();
    if (phase === 'pre') {
      // Warm drifting dust motes in the golden afternoon light
      ctx.fillStyle = 'rgba(255, 232, 182, 0.34)';
      for (const m of this.dustMotes) {
        const mx = ((m.x + t * 0.006) % 1) * L.w;
        const my = (m.y + Math.sin(t * 0.7 + m.phase) * 0.014) * L.groundY;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (phase === 'mid') {
      // Live animated storm rain streaks outside the building
      ctx.lineWidth = 1.05;
      for (const d of this.rainDrops) {
        const rx = ((d.x - t * 0.17 * d.speed) % 1 + 1) % 1 * L.w;
        const ry = ((d.y + t * 0.96 * d.speed) % 1) * L.groundY;
        if (rx > L.houseLeft && rx < L.houseRight && ry > L.houseTop && ry < L.houseBottom) continue;
        ctx.strokeStyle = `rgba(190, 206, 226, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + d.len);
        ctx.stroke();
      }
    } else {
      // Cold floating ash motes in post-outbreak silence
      ctx.fillStyle = 'rgba(210, 214, 220, 0.2)';
      for (const m of this.dustMotes) {
        const mx = ((m.x - t * 0.015) % 1 + 1) % 1 * L.w;
        const my = ((m.y + t * 0.024) % 1) * L.groundY;
        ctx.fillRect(mx, my, 1.8, 1.8);
      }
    }

    // Subtle 6-FPS animated "This War of Mine" graphite cross-hatching grain pass (gentle so painted detail shines!)
    const boilIdx = Math.floor(t * 6) % this.hatchPatterns.length;
    ctx.globalAlpha = phase === 'pre' ? 0.14 : phase === 'mid' ? 0.24 : 0.36;
    ctx.fillStyle = this.hatchPatterns[boilIdx];
    ctx.fillRect(0, 0, L.w, L.h);

    // Subtle dramatic edge vignette
    ctx.globalAlpha = 1;
    const vig = ctx.createRadialGradient(L.w * 0.5, L.h * 0.48, L.w * 0.3, L.w * 0.5, L.h * 0.5, L.w * 0.7);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, phase === 'pre' ? 'rgba(14, 10, 6, 0.34)' : phase === 'mid' ? 'rgba(5, 5, 8, 0.5)' : 'rgba(2, 3, 5, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, L.w, L.h);
    ctx.restore();
  }

  _drawStationMarkers(ctx, L, state, t) {
    this.stationScreenRects = [];
    ctx.save();
    for (const st of STATIONS) {
      const pt = this.imgPt(st.ix, st.iy);
      const cx = pt.x;
      const cy = pt.y;
      const hovered = this.hoveredStationId === st.id;
      const alertNb = st.id === 'neighbor_cot' && state.neighbor.admitted && state.neighbor.unreadAlert;

      this.stationScreenRects.push({ id: st.id, cx, cy, r: this.isPortrait ? 28 : 20 });

      ctx.save();
      ctx.globalAlpha = hovered ? 1.0 : alertNb ? 0.92 : 0.62;
      ctx.beginPath();
      ctx.arc(cx, cy, hovered ? 15.5 : 12.5, 0, Math.PI * 2);
      ctx.fillStyle = hovered
        ? 'rgba(12, 12, 14, 0.88)'
        : alertNb
          ? `rgba(136, 36, 32, ${0.55 + Math.sin(t * 5) * 0.2})`
          : 'rgba(10, 10, 13, 0.56)';
      ctx.fill();

      ctx.strokeStyle = hovered
        ? '#f4efe4'
        : alertNb
          ? '#e06b63'
          : 'rgba(238, 232, 220, 0.52)';
      ctx.lineWidth = hovered || alertNb ? 1.5 : 1.0;
      ctx.stroke();

      drawChalkStationIcon(ctx, st.id, cx, cy, hovered ? '#ffffff' : '#ede7db');
      ctx.restore();

      if (hovered) {
        ctx.font = '11px "Songti SC", serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(st.name).width;
        ctx.fillStyle = 'rgba(10, 10, 12, 0.9)';
        ctx.fillRect(cx - tw / 2 - 7, cy + 18, tw + 14, 18);
        ctx.fillStyle = '#f2ece0';
        ctx.fillText(st.name, cx, cy + 30);
        ctx.textAlign = 'left';
      }
    }
    ctx.restore();
  }

  // Subtle whisper-quiet scroll hairline indicator in Portrait pan mode only
  _drawPanIndicator(ctx, L) {
    if (!this.canPan) return;
    const trackW = Math.min(120, L.w * 0.34);
    const trackX = (L.w - trackW) * 0.5;
    const trackY = L.imgY + L.imgH + 14;
    if (trackY > L.h - 80) return;

    const ratio = L.w / L.imgW;
    const thumbW = Math.max(20, trackW * ratio);
    const norm = (this.cameraX + this.maxPan) / Math.max(1, this.maxPan * 2);
    const thumbX = trackX + norm * (trackW - thumbW);

    ctx.save();
    ctx.fillStyle = 'rgba(232, 226, 214, 0.14)';
    ctx.fillRect(trackX, trackY, trackW, 2);
    ctx.fillStyle = 'rgba(232, 226, 214, 0.58)';
    ctx.fillRect(thumbX, trackY, thumbW, 2);
    ctx.restore();
  }

  _drawNoiseWave(state, t) {
    if (!this.waveCtx) return;
    const ctx = this.waveCtx;
    const w = this.waveCanvas.width;
    const h = this.waveCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(225, 220, 210, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();

    const amp = Math.min(h * 0.44, 1.0 + (state.noise / 100) * (h * 0.43));
    ctx.strokeStyle = state.noise >= 56 ? '#d0544e' : state.noise >= 26 ? '#d4b586' : '#dcd6ca';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const env = Math.sin((x / w) * Math.PI);
      const n =
        (Math.sin(x * 0.11 + t * (4 + state.noise * 0.16)) * 0.65 +
          Math.sin(x * 0.29 - t * 12.5) * 0.35) *
        amp *
        env;
      const y = h * 0.5 + n;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Real Photographic Fisheye Peephole View + Live Hallway Flicker & Micro-Sway!
  renderPeephole(state, t) {
    if (!this.peepCtx || !state.activeKnock) return;
    const ctx = this.peepCtx;
    const w = this.peepholeCanvas.width;
    const h = this.peepholeCanvas.height;
    const type = state.activeKnock.peepholeType;

    // Pick best matching real photographic fisheye corridor scene
    const keyMap = {
      warm_zhou: 'warm_zhou',
      panicked_courier: 'bleeding_zhou',
      bleeding_zhou: 'bleeding_zhou',
      raider: 'raider',
      trader: 'raider',
      mother: 'bleeding_zhou',
      zombie: 'mimic',
      swarm: 'mimic',
      mimic: 'mimic'
    };
    const img = this.assets.peeps[keyMap[type] || 'mimic'];

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, w, h);

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      // Subtle living micro-sway / breathing tremor
      const swayX = Math.sin(t * (type === 'mimic' ? 0.6 : 1.9)) * (type === 'mimic' ? 0.8 : 2.2);
      const swayY = Math.cos(t * 1.4) * (type === 'mimic' ? 0.5 : 1.6);
      const flick = type === 'warm_zhou' ? 1 : (Math.sin(t * 18.7) > -0.64 ? 1.0 : 0.72);
      const desat = type === 'mimic' || type === 'zombie' || type === 'swarm' ? 'saturate(0.35) contrast(1.12)' : 'contrast(1.04)';
      ctx.filter = `brightness(${flick}) ${desat}`;
      ctx.drawImage(img, -6 + swayX, -6 + swayY, w + 12, h + 12);
      ctx.restore();
    }

    // Subtle animated charcoal grain & circular optical lens shadow
    this._ensurePatterns();
    const boilIdx = Math.floor(t * 6) % this.hatchPatterns.length;
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = this.hatchPatterns[boilIdx];
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, w * 0.52);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.82, 'rgba(0,0,0,0.38)');
    vig.addColorStop(1, 'rgba(0,0,0,0.96)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // Real Painterly Old Zhou Portrait inside Clinical Suspicion Dossier + Locked Slit & Low-Sanity Glitch!
  renderNeighborPortrait(state, t) {
    if (!this.nbCtx) return;
    const ctx = this.nbCtx;
    const w = this.neighborCanvas.width;
    const h = this.neighborCanvas.height;
    const nb = state.neighbor;
    const img = nb.status === 'cured' ? this.assets.zhouWarm : this.assets.zhouSick;

    ctx.clearRect(0, 0, w, h);
    if (img && img.complete && img.naturalWidth > 0) {
      const active = state.survivors.find(s => s.id === state.selectedSurvivorId) || state.survivors[0];
      const glitch = Boolean(active && active.sanity < 38 && Math.sin(t * 7.4) > 0.85);
      const jitter = glitch ? (Math.sin(t * 60) * 3) : 0;

      ctx.save();
      ctx.filter = glitch ? 'contrast(1.32) saturate(0.25) brightness(0.85)' : 'contrast(1.06) saturate(0.85)';
      ctx.drawImage(img, jitter, 0, w, h);
      ctx.restore();
    }

    // Locked isolation door shadow slit overlay
    if (nb.locked) {
      ctx.fillStyle = 'rgba(5, 5, 7, 0.68)';
      ctx.fillRect(0, 0, w * 0.20, h);
      ctx.fillRect(w * 0.80, 0, w * 0.20, h);
      ctx.strokeStyle = 'rgba(186, 62, 56, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.20, 0);
      ctx.lineTo(w * 0.20, h);
      ctx.moveTo(w * 0.80, 0);
      ctx.lineTo(w * 0.80, h);
      ctx.stroke();
    }

    const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.24, w * 0.5, h * 0.5, w * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5,5,7,0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}
