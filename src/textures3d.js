// Procedural Weathered PBR Textures & Bump Maps for the 3D "This War of Mine" Cutaway Apartment
import * as THREE from '../vendor/three.module.min.js';

function randFactory(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTex(size, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMaterialLibrary() {
  // 1. Weathered Peeling Plaster Wall (Crisp 3x1 square-texel tiling, soft AO, subtle dado, hairline micro-cracks)
  const plasterColor = makeCanvasTex(512, (ctx, s) => {
    const r = randFactory(1013);
    ctx.fillStyle = '#a49d93';
    ctx.fillRect(0, 0, s, s);

    // Subtle organic multi-scale plaster mottling (zero harsh blotches)
    for (let i = 0; i < 180; i++) {
      const x = r() * s, y = r() * s, rad = 22 + r() * 72;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      const light = r() > 0.48;
      g.addColorStop(0, light ? 'rgba(244,238,228,0.09)' : 'rgba(38,34,30,0.11)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Soft ceiling ambient-occlusion shadow band (smooth, never streaky)
    const ceilAO = ctx.createLinearGradient(0, 0, 0, s * 0.22);
    ceilAO.addColorStop(0, 'rgba(18,16,14,0.34)');
    ceilAO.addColorStop(1, 'rgba(18,16,14,0)');
    ctx.fillStyle = ceilAO;
    ctx.fillRect(0, 0, s, s * 0.22);

    // Classic old Chinese apartment celadon-gray lower dado wall paint
    const dado = ctx.createLinearGradient(0, s * 0.64, 0, s);
    dado.addColorStop(0, 'rgba(64, 74, 68, 0.30)');
    dado.addColorStop(0.82, 'rgba(42, 48, 45, 0.42)');
    dado.addColorStop(1, 'rgba(18, 20, 19, 0.62)');
    ctx.fillStyle = dado;
    ctx.fillRect(0, s * 0.64, s, s * 0.36);
    ctx.fillStyle = 'rgba(28, 26, 24, 0.36)';
    ctx.fillRect(0, s * 0.64, s, 2.5);

    // Ultra-delicate hairline plaster micro-fractures (never cartoon zigzags!)
    ctx.strokeStyle = 'rgba(24,22,20,0.22)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 9; i++) {
      let cx = r() * s, cy = 30 + r() * (s - 60);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        cx += (r() - 0.5) * 14;
        cy += 6 + r() * 14;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Fine mineral stucco grain
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,250,240,0.05)';
      ctx.fillRect(r() * s, r() * s, 1.5, 1.5);
    }
  }, 3, 1, true);

  const plasterBump = makeCanvasTex(256, (ctx, s) => {
    const r = randFactory(2029);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const v = Math.floor(96 + r() * 64);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(r() * s, r() * s, 2, 2);
    }
  }, 3, 1, false);

  // 2. Aged Wooden Floorboards
  const woodFloorColor = makeCanvasTex(512, (ctx, s) => {
    const r = randFactory(3037);
    ctx.fillStyle = '#5a4838';
    ctx.fillRect(0, 0, s, s);
    const plankH = 32;
    for (let y = 0; y < s; y += plankH) {
      const shade = Math.floor((r() - 0.5) * 28);
      ctx.fillStyle = `rgb(${94 + shade}, ${76 + shade}, ${60 + shade})`;
      ctx.fillRect(0, y, s, plankH - 2);
      // Wood grain lines
      ctx.strokeStyle = 'rgba(24, 18, 12, 0.22)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gy = y + 3 + r() * (plankH - 6);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.33, gy + (r() - 0.5) * 4, s * 0.66, gy + (r() - 0.5) * 4, s, gy);
        ctx.stroke();
      }
      // Dark seam + vertical plank joints
      ctx.fillStyle = '#1d1610';
      ctx.fillRect(0, y + plankH - 2, s, 2);
      const jx = Math.floor(r() * s);
      ctx.fillRect(jx, y, 2, plankH);
    }
  }, 2, 1, true);

  const woodBump = makeCanvasTex(256, (ctx, s) => {
    const r = randFactory(3111);
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      ctx.fillStyle = '#252525';
      ctx.fillRect(0, y + 14, s, 2);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = r() > 0.5 ? '#a8a8a8' : '#727272';
        ctx.fillRect(r() * s, y + r() * 14, 18 + r() * 40, 1);
      }
    }
  }, 2, 1, false);

  // 3. Aged Dark Furniture Wood
  const woodDarkColor = makeCanvasTex(256, (ctx, s) => {
    const r = randFactory(4049);
    ctx.fillStyle = '#4a3829';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(110,85,62,0.16)' : 'rgba(20,14,10,0.25)';
      ctx.fillRect(0, r() * s, s, 1 + r() * 4);
    }
  }, 1, 1, true);

  // 4. Kitchen Grimy Ceramic Tiles
  const tileColor = makeCanvasTex(256, (ctx, s) => {
    const r = randFactory(5051);
    ctx.fillStyle = '#9d988c';
    ctx.fillRect(0, 0, s, s);
    const step = 32;
    for (let y = 0; y < s; y += step) {
      for (let x = 0; x < s; x += step) {
        const d = Math.floor((r() - 0.5) * 20);
        ctx.fillStyle = `rgb(${156 + d},${151 + d},${140 + d})`;
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
    // Grease & grime near stove area
    const gr = ctx.createRadialGradient(s * 0.5, s * 0.6, 10, s * 0.5, s * 0.6, s * 0.6);
    gr.addColorStop(0, 'rgba(38,32,24,0.34)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, s, s);
  }, 2, 1, true);

  // 5. Raw Concrete (Stairwell, Sidewalk, Exterior)
  const concreteColor = makeCanvasTex(512, (ctx, s) => {
    const r = randFactory(6067);
    ctx.fillStyle = '#6f6e6c';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const x = r() * s, y = r() * s, rad = 14 + r() * 54;
      const g = ctx.createRadialGradient(x, y, 1, x, y, rad);
      g.addColorStop(0, r() > 0.5 ? 'rgba(180,178,174,0.1)' : 'rgba(20,20,22,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Formwork seam lines
    ctx.strokeStyle = 'rgba(20,20,22,0.28)';
    ctx.lineWidth = 2;
    for (let y = 64; y < s; y += 128) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
    }
  }, 1, 1, true);

  // 6. Scratched Steel Security Door
  const steelDoorColor = makeCanvasTex(256, (ctx, s) => {
    const r = randFactory(7079);
    ctx.fillStyle = '#3b3e42';
    ctx.fillRect(0, 0, s, s);
    // Steel recessed panels
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 16, s - 36, s * 0.42);
    ctx.strokeRect(18, s * 0.52, s - 36, s * 0.42);
    // Rust & frantic fingernail/claw scratches!
    ctx.strokeStyle = 'rgba(165, 160, 150, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 36; i++) {
      const sx = 24 + r() * (s - 48), sy = 24 + r() * (s - 48);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (r() - 0.5) * 28, sy + 10 + r() * 24);
      ctx.stroke();
    }
    // Rivet dots
    ctx.fillStyle = '#191a1e';
    for (let y = 20; y < s - 16; y += 36) {
      ctx.beginPath(); ctx.arc(10, y, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s - 10, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }, 1, 1, true);

  // 7. Distant Apartment Facade Texture (Recessed Windows Grid)
  const facadeColor = makeCanvasTex(256, (ctx, s) => {
    const r = randFactory(8081);
    ctx.fillStyle = '#4c4e52';
    ctx.fillRect(0, 0, s, s);
    for (let y = 14; y < s - 14; y += 42) {
      for (let x = 14; x < s - 14; x += 36) {
        ctx.fillStyle = r() > 0.2 ? '#16181c' : '#2a2d34';
        ctx.fillRect(x, y, 22, 26);
        ctx.strokeStyle = '#34363b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, 22, 26);
      }
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(r() * s, r() * s, 8 + r() * 24, 10 + r() * 40);
    }
  }, 1, 2, true);

  // 8. Checkered Blanket Cloth
  const clothColor = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#6f6b64';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(32, 34, 40, 0.45)';
    for (let i = 0; i < s; i += 16) {
      ctx.fillRect(i, 0, 5, s);
      ctx.fillRect(0, i, s, 5);
    }
  }, 2, 2, true);

  // 9. Soft circular particle sprite for cinematic floating sun motes / falling ash
  const softParticleTex = makeCanvasTex(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 1, s * 0.5, s * 0.5, s * 0.48);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 1, 1, true);
  softParticleTex.wrapS = THREE.ClampToEdgeWrapping;
  softParticleTex.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Moody Overcast Sky Cloud Backdrop Texture (tinted dynamically per phase!)
  const skyCloudTex = makeCanvasTex(512, (ctx, s) => {
    const r = randFactory(9091);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#5a5f68');
    g.addColorStop(0.48, '#a6acb5');
    g.addColorStop(0.84, '#d8dde4');
    g.addColorStop(1, '#4c5056');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Soft painted storm/overcast cloud billows
    for (let i = 0; i < 65; i++) {
      const cx = r() * s, cy = r() * s * 0.78, rad = 36 + r() * 110;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      const bright = r() > 0.46;
      cg.addColorStop(0, bright ? 'rgba(255,255,255,0.16)' : 'rgba(24,26,32,0.22)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }, 1, 1, true);
  skyCloudTex.wrapS = THREE.ClampToEdgeWrapping;
  skyCloudTex.wrapT = THREE.ClampToEdgeWrapping;

  return {
    softParticleTex,
    skyCloudTex,
    cutawayBlack: new THREE.MeshBasicMaterial({ color: 0x040405 }),
    plaster: new THREE.MeshStandardMaterial({
      map: plasterColor,
      bumpMap: plasterBump,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.02
    }),
    plasterWarm: new THREE.MeshStandardMaterial({
      map: plasterColor,
      bumpMap: plasterBump,
      bumpScale: 0.07,
      color: new THREE.Color('#c8bfb2'),
      roughness: 0.9,
      metalness: 0.02
    }),
    kitchenTile: new THREE.MeshStandardMaterial({
      map: tileColor,
      bumpMap: plasterBump,
      bumpScale: 0.03,
      roughness: 0.58,
      metalness: 0.08
    }),
    woodFloor: new THREE.MeshStandardMaterial({
      map: woodFloorColor,
      bumpMap: woodBump,
      bumpScale: 0.06,
      roughness: 0.84,
      metalness: 0.04
    }),
    woodDark: new THREE.MeshStandardMaterial({
      map: woodDarkColor,
      bumpMap: woodBump,
      bumpScale: 0.05,
      roughness: 0.78,
      metalness: 0.05
    }),
    plank: new THREE.MeshStandardMaterial({
      map: woodFloorColor,
      color: new THREE.Color('#9e8264'),
      roughness: 0.9,
      metalness: 0.02
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: concreteColor,
      bumpMap: plasterBump,
      bumpScale: 0.1,
      roughness: 0.95,
      metalness: 0.02
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: concreteColor,
      color: new THREE.Color('#32343a'),
      bumpMap: plasterBump,
      bumpScale: 0.06,
      roughness: 0.36, // wet specular rain reflections!
      metalness: 0.18
    }),
    steelDoor: new THREE.MeshStandardMaterial({
      map: steelDoorColor,
      bumpMap: plasterBump,
      bumpScale: 0.04,
      roughness: 0.62,
      metalness: 0.42
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: 0x2a2c30,
      roughness: 0.55,
      metalness: 0.68
    }),
    metalRust: new THREE.MeshStandardMaterial({
      color: 0x4b3f36,
      roughness: 0.75,
      metalness: 0.45
    }),
    cardboard: new THREE.MeshStandardMaterial({
      color: 0x867054,
      bumpMap: plasterBump,
      bumpScale: 0.04,
      roughness: 0.94
    }),
    cloth: new THREE.MeshStandardMaterial({
      map: clothColor,
      roughness: 0.95
    }),
    pillow: new THREE.MeshStandardMaterial({
      color: 0xbcb6aa,
      roughness: 0.95
    }),
    curtain: new THREE.MeshStandardMaterial({
      color: 0xcbc4b6,
      transparent: true,
      opacity: 0.78,
      roughness: 0.95,
      side: THREE.DoubleSide
    }),
    bucketBlue: new THREE.MeshStandardMaterial({
      color: 0x3b5875,
      roughness: 0.55,
      metalness: 0.05
    }),
    plantPot: new THREE.MeshStandardMaterial({
      color: 0x7c4f38,
      roughness: 0.9
    }),
    plantLeaf: new THREE.MeshStandardMaterial({
      color: 0x5c8a48,
      roughness: 0.85,
      side: THREE.DoubleSide
    }),
    facade: new THREE.MeshStandardMaterial({
      map: facadeColor,
      roughness: 0.95
    }),
    redBolt: new THREE.MeshStandardMaterial({
      color: 0xa8322c,
      emissive: 0x420c0a,
      roughness: 0.5,
      metalness: 0.4
    })
  };
}
