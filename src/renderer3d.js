// Real 3D Three.js "This War of Mine" Cutaway Shelter Renderer
// - Authentic 3D modeled 3-story Chinese apartment + exterior concrete stairwell + wet street + parallax skyline
// - Real-time 3D shadow-casting lights, swaying bulbs, sweeping red/blue sirens, blackout flashlight cone
// - Custom GLSL screen-space luminance-driven charcoal cross-hatching post-processing shader
// - 3D-lit alpha-cutout character & zombie sprite planes casting real shadows inside rooms
// - Interactive 3D perspective camera (mouse parallax, drag pan, wheel zoom, portrait touch pan)
// - Projected 2D overlay for TWoM black-circle chalk medallions, floating thought ribbons & acoustic ripples

import * as THREE from '../vendor/three.module.min.js';
import { STATIONS } from './data.js';
import { createMaterialLibrary } from './textures3d.js';
import { drawChalkStationIcon, createCharcoalHatchPatterns } from './art.js';

function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}

// World-space 3D coordinates for every interactive station inside the 3-story cutaway
const STATION_WORLD = {
  door:           { x: -7.6, y: 1.45, z: -1.6 },
  switch:         { x: -4.2, y: 1.85, z: -3.5 },
  storage:        { x:  5.4, y: 1.25, z: -2.6 },
  stove:          { x: -5.4, y: 4.75, z: -2.8 },
  radio:          { x: -0.1, y: 4.95, z: -2.9 },
  workbench:      { x:  3.6, y: 4.85, z: -2.7 },
  window:         { x:  7.7, y: 5.05, z: -1.8 },
  bed:            { x: -5.6, y: 7.95, z: -2.8 },
  neighbor_cot:   { x:  0.6, y: 7.95, z: -2.6 },
  rain_collector: { x:  6.2, y: 7.95, z: -2.5 }
};

const FLOOR_Y = [0.02, 3.38, 6.74];

// Soft-Edged Volumetric Light Beam Shader (Fresnel radial feather + vertical mist fade — ZERO hard triangle edges!)
const BEAM_VERTEX = `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEAM_FRAGMENT = `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    // Soft radial feathering toward cone edges so silhouette completely dissolves into air
    float fresnel = pow(abs(dot(N, V)), 2.15);
    // Soft vertical fade at both floor contact & source apex
    float vertFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float alpha = fresnel * vertFade * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

// GLSL Post-Processing Shader: Authentic "This War of Mine" Charcoal Cross-Hatching + Phase Grading
const POST_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAGMENT = `
  precision highp float;
  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uPhase;     // 0.0 = pre (warm), 1.0 = mid (storm), 2.0 = post (bleak charcoal)
  uniform float uSanityFx;  // 0..1 distortion when sanity low
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  // Procedural diagonal graphite stroke field (clean & crisp, zero tiling artifacts)
  float hatchLayer(vec2 px, float angle, float freq, float jitter) {
    float c = cos(angle), s = sin(angle);
    vec2 rot = vec2(px.x * c - px.y * s, px.x * s + px.y * c);
    float band = floor(rot.y / freq);
    float wave = sin(rot.x * 0.045 + band * 1.7 + jitter) * 0.6;
    float dist = abs(fract((rot.y + wave) / freq) - 0.5);
    float n = hash12(vec2(floor(rot.x * 0.12), band + jitter));
    float stroke = smoothstep(0.11, 0.28, dist + n * 0.14);
    return stroke; // 0 = dark pencil line, 1 = paper
  }

  void main() {
    vec2 uv = vUv;
    if (uSanityFx > 0.01) {
      float glitch = sin(uv.y * 42.0 + uTime * 9.0) * 0.0022 * uSanityFx;
      uv.x += glitch;
    }

    // Convert linear render-target output -> proper sRGB + subtle exposure boost
    vec3 col = texture2D(tDiffuse, uv).rgb;
    col = col * 1.18;
    // Filmic shoulder (Reinhard-ACES hybrid) so bright bulbs stay creamy without clipping
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
    float lum = dot(col, vec3(0.299, 0.587, 0.114));

    // Phase color grading:
    // Phase 0 (pre): warm nostalgic golden film
    // Phase 1 (mid): desaturated storm bleach-bypass
    // Phase 2 (post): iconic TWoM silver-charcoal monochrome
    float sat = uPhase < 0.5 ? 0.78 : (uPhase < 1.5 ? 0.44 : 0.10);
    vec3 gray = vec3(lum);
    col = mix(gray, col, sat);

    // Subtle filmic S-curve contrast
    col = mix(col, smoothstep(0.02, 0.96, col), uPhase < 0.5 ? 0.25 : 0.48);

    // Subtle phase tint
    if (uPhase < 0.5) {
      col *= vec3(1.06, 0.99, 0.90);
    } else if (uPhase < 1.5) {
      col *= vec3(0.95, 0.98, 1.04);
    } else {
      col *= vec3(0.97, 0.99, 1.03);
    }

    // 6-FPS animated charcoal boil offset (11-bit studios signature!)
    float boil = floor(uTime * 6.0) * 1.37;
    vec2 px = uv * uResolution;

    float h1 = hatchLayer(px, 0.74, 4.8, boil);
    float h2 = hatchLayer(px, -0.66, 5.8, boil * 0.7);
    float h3 = hatchLayer(px, 0.24, 7.0, boil * 1.3);

    // Apply hatching in midtones & dark shadows — crisp hand-drawn graphite strokes like Ref 2 & 3!
    float hatchStrength = uPhase < 0.5 ? 0.26 : (uPhase < 1.5 ? 0.56 : 0.76);
    float midMask = 1.0 - smoothstep(0.22, 0.74, lum);
    float darkMask = 1.0 - smoothstep(0.05, 0.42, lum);
    float deepMask = 1.0 - smoothstep(0.01, 0.22, lum);

    float ink = 1.0;
    ink *= mix(1.0, 0.68 + 0.32 * h1, midMask * hatchStrength);
    ink *= mix(1.0, 0.62 + 0.38 * h2, darkMask * hatchStrength);
    ink *= mix(1.0, 0.68 + 0.32 * h3, deepMask * hatchStrength);

    // Fine charcoal paper tooth grain
    float grain = (hash12(floor(px * 0.8) + boil) - 0.5) * (uPhase < 0.5 ? 0.04 : 0.07);
    col = col * ink + grain;

    // Dramatic dark edge vignette
    vec2 d = (uv - 0.5) * vec2(1.08, 1.0);
    float vig = 1.0 - smoothstep(0.42, 0.92, length(d));
    col *= mix(1.0, vig, uPhase < 0.5 ? 0.38 : 0.66);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export class ShelterRenderer3D {
  constructor(glCanvas, overlayCanvas, waveCanvas, peepholeCanvas, neighborCanvas) {
    this.canvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.oCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this.waveCanvas = waveCanvas;
    this.waveCtx = waveCanvas ? waveCanvas.getContext('2d') : null;
    this.peepholeCanvas = peepholeCanvas;
    this.peepCtx = peepholeCanvas ? peepholeCanvas.getContext('2d') : null;
    this.neighborCanvas = neighborCanvas;
    this.nbCtx = neighborCanvas ? neighborCanvas.getContext('2d') : null;

    this.hoveredStationId = null;
    this.stationScreenRects = [];
    this.isPortrait = false;
    this.canPan = false;
    this.maxPan = 0;
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.cameraVel = 0;
    this.cameraZoom = 1.0; // 1.0 = full panorama, smaller = zoomed in closer!
    this.targetZoom = 1.0;
    this.mouseParallaxX = 0;
    this.mouseParallaxY = 0;
    this._phaseSmooth = 0;

    // Floating thought bubble above survivor head (classic TWoM!)
    this.floatingThought = null;

    // Peephole & Portrait photographic assets
    this.assets = {
      peeps: {
        warm_zhou: loadImage('./assets/peep_warm_zhou.jpg'),
        bleeding_zhou: loadImage('./assets/peep_bleeding_zhou.jpg'),
        raider: loadImage('./assets/peep_raider.jpg'),
        mimic: loadImage('./assets/peep_mimic.jpg')
      },
      zhouSick: loadImage('./assets/portrait_zhou_sick.jpg'),
      zhouWarm: loadImage('./assets/portrait_zhou_warm.jpg')
    };
    this.hatchFrames = createCharcoalHatchPatterns();
    this.hatchPatterns = null;

    this._initThree();
    this._buildWorld3D();
    this._initPostProcess();
    this.resize();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161414);
    this.scene.fog = new THREE.FogExp2(0x141518, 0.018);

    // Narrow cinematic perspective camera for rich 3D room side-wall parallax!
    this.camera = new THREE.PerspectiveCamera(31, 16 / 9, 0.5, 120);
    this.camera.position.set(0, 5.2, 24);
    this.camera.lookAt(0, 4.9, -1.6);

    this.mats = createMaterialLibrary();
    this.texLoader = new THREE.TextureLoader();

    // Load character sprite sheet for 3D-lit alpha-cutout character meshes
    this._allSpriteClones = [];
    this.spriteSheetTex = this.texLoader.load('./assets/sprites_characters_alpha.png', () => {
      for (const tex of this._allSpriteClones) {
        tex.source = this.spriteSheetTex.source;
        tex.needsUpdate = true;
      }
    });
    this.spriteSheetTex.colorSpace = THREE.SRGBColorSpace;
    this.spriteSheetTex.minFilter = THREE.LinearFilter;
    this.spriteSheetTex.magFilter = THREE.LinearFilter;
  }

  _initPostProcess() {
    this.rt = new THREE.WebGLRenderTarget(1024, 576, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postUniforms = {
      tDiffuse: { value: this.rt.texture },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uSanityFx: { value: 0 }
    };
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.postUniforms,
        vertexShader: POST_VERTEX,
        fragmentShader: POST_FRAGMENT,
        depthTest: false,
        depthWrite: false
      })
    );
    this.postScene.add(quad);
  }

  _makeVolumetricBeamMat(hexColor, opacity) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(hexColor) },
        uOpacity: { value: opacity }
      },
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide
    });
  }

  _box(w, h, d, mat, x, y, z, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    return m;
  }

  _buildWorld3D() {
    const M = this.mats;
    const world = new THREE.Group();
    this.scene.add(world);
    this.world = world;

    const D = 4.6; // Room interior Z-depth (-4.2 .. +0.4)
    const backZ = -4.2;
    const midZ = -1.9;
    const frontZ = 0.45;

    // =========================================================
    // 1. THREE-FLOOR RECESSED 3D ROOM SHELL + SOLID INK CUTAWAY
    // =========================================================
    // Back Interior Walls (each floor slightly distinct plaster tone)
    world.add(this._box(16.8, 3.12, 0.25, M.plaster, 0, 1.56, backZ - 0.12, false, true)); // 1F back
    world.add(this._box(16.8, 3.12, 0.25, M.plasterWarm, 0, 4.92, backZ - 0.12, false, true)); // 2F back
    world.add(this._box(16.8, 3.12, 0.25, M.plaster, 0, 8.28, backZ - 0.12, false, true)); // 3F back

    // Kitchen Ceramic Tile Backsplash (2F left)
    world.add(this._box(5.8, 1.9, 0.06, M.kitchenTile, -5.3, 4.75, backZ + 0.04, false, true));

    // Recessed Wooden Floor Slabs + Ceilings
    for (let f = 0; f < 3; f++) {
      const fy = FLOOR_Y[f];
      // Actual 3D floorboard surface receiving shadows
      world.add(this._box(16.8, 0.16, D, M.woodFloor, 0, fy - 0.08, midZ, false, true));
      // Ceiling concrete soffit above each floor
      world.add(this._box(16.8, 0.14, D, M.concrete, 0, fy + 3.18, midZ, true, true));
      // Thick SOLID INK-BLACK CUTAWAY front slab edge (signature TWoM framing!)
      world.add(this._box(17.4, 0.32, 0.36, M.cutawayBlack, 0, fy - 0.14, frontZ, false, false));
    }
    // Roof slab (with skylight hole cut at x = +5.2..+7.2!)
    world.add(this._box(13.8, 0.28, D + 0.4, M.concrete, -1.7, 10.02, midZ, true, true));
    world.add(this._box(1.4, 0.28, D + 0.4, M.concrete, 7.9, 10.02, midZ, true, true));
    world.add(this._box(2.4, 0.28, 1.4, M.concrete, 6.2, 10.02, -3.5, true, true));
    world.add(this._box(2.4, 0.28, 1.4, M.concrete, 6.2, 10.02, -0.3, true, true));
    // Solid Ink-Black Roof Cutaway Cap & Parapet
    world.add(this._box(17.6, 0.42, 0.4, M.cutawayBlack, 0, 10.06, frontZ, false, false));

    // Exterior Left & Right Side Walls (with 1F door cutout on left & 2F window cutout on right!)
    // Left wall (2F + 3F solid; 1F recessed around steel door)
    world.add(this._box(0.32, 6.8, D, M.concrete, -8.4, 6.65, midZ, true, true));
    world.add(this._box(0.32, 3.2, 1.4, M.concrete, -8.4, 1.6, -3.5, true, true));
    world.add(this._box(0.32, 3.2, 1.1, M.concrete, -8.4, 1.6, -0.1, true, true));
    world.add(this._box(0.32, 0.9, 2.2, M.concrete, -8.4, 2.75, -1.75, true, true));
    // Solid Ink-Black Left & Right Cutaway Frame Pillars
    world.add(this._box(0.38, 10.4, 0.42, M.cutawayBlack, -8.44, 5.05, frontZ, false, false));
    world.add(this._box(0.38, 10.4, 0.42, M.cutawayBlack,  8.44, 5.05, frontZ, false, false));

    // Right wall (1F & 3F solid; 2F has deep real 3D street window opening!)
    world.add(this._box(0.32, 3.3, D, M.concrete, 8.4, 1.65, midZ, true, true));
    world.add(this._box(0.32, 3.4, D, M.concrete, 8.4, 8.35, midZ, true, true));
    world.add(this._box(0.32, 1.1, D, M.concrete, 8.4, 3.9, midZ, true, true)); // below window sill
    world.add(this._box(0.32, 0.7, D, M.concrete, 8.4, 6.18, midZ, true, true)); // above window lintel
    world.add(this._box(0.32, 1.6, 1.3, M.concrete, 8.4, 5.1, -3.6, true, true)); // behind window
    world.add(this._box(0.32, 1.6, 1.1, M.concrete, 8.4, 5.1, -0.1, true, true)); // front of window

    // Deep Solid Ink-Black Underground Earth Cutaway below 1F (TWoM signature!)
    world.add(this._box(60, 7.5, 1.2, M.cutawayBlack, 0, -3.82, frontZ + 0.1, false, false));

    // Interior 3D Room Partition Walls (gives real multi-room depth!)
    // 3F Left/Center Bedroom Partition (with open doorway arch)
    world.add(this._box(0.22, 3.1, 1.8, M.plaster, -2.2, 8.28, -3.3, true, true));
    world.add(this._box(0.22, 3.1, 1.2, M.plaster, -2.2, 8.28, -0.2, true, true));
    world.add(this._box(0.22, 0.85, 1.6, M.plaster, -2.2, 9.4, -1.6, true, true));
    // 3F Center/Right North Isolation Partition Wall + REAL Lockable Wooden Door!
    world.add(this._box(0.22, 3.1, 1.7, M.plaster, 3.85, 8.28, -3.35, true, true));
    world.add(this._box(0.22, 3.1, 1.2, M.plaster, 3.85, 8.28, -0.2, true, true));
    world.add(this._box(0.22, 0.85, 1.7, M.plaster, 3.85, 9.4, -1.65, true, true));
    this.isolationDoor = this._box(0.14, 2.24, 1.55, M.woodDark, 3.85, 7.86, -1.65, true, true);
    world.add(this.isolationDoor);
    this.isolationBolt = this._box(0.34, 0.14, 0.56, M.redBolt, 3.85, 7.95, -1.1, false, false);
    this.isolationBolt.visible = false;
    world.add(this.isolationBolt);

    // 2F Kitchen/Living Archway Divider
    world.add(this._box(0.22, 3.1, 1.2, M.plaster, -2.1, 4.92, -3.6, true, true));
    world.add(this._box(0.22, 0.72, D, M.plaster, -2.1, 6.12, midZ, true, true));

    // Exposed vertical rusty iron heating pipes running vertically across all 3 floors!
    const pipeGeo = new THREE.CylinderGeometry(0.06, 0.06, 9.8, 8);
    for (const px of [-7.95, -7.72]) {
      const pipe = new THREE.Mesh(pipeGeo, M.metalRust);
      pipe.position.set(px, 4.95, -3.85);
      pipe.castShadow = true;
      world.add(pipe);
    }

    // =========================================================
    // 2. REAL 3D ROOM FURNITURE & INTERACTIVE PROPS
    // =========================================================

    // --- 1F ENTRY HALL ---
    // Reinforced Steel Entrance Door + 4 Dynamic 3D Wooden Barricade Planks!
    world.add(this._box(0.18, 2.32, 1.68, M.steelDoor, -8.32, 1.18, -1.75, true, true));
    this.barricadePlanks = [];
    for (let i = 0; i < 4; i++) {
      const plank = this._box(0.12, 0.22, 1.95, M.plank, -8.12, 0.52 + i * 0.48, -1.75, true, true);
      plank.rotation.x = (i % 2 === 0 ? 0.04 : -0.03);
      world.add(plank);
      this.barricadePlanks.push(plank);
    }

    // Wall Breaker Box + Emissive Status LED
    world.add(this._box(0.76, 0.58, 0.22, M.metalDark, -4.2, 1.85, backZ + 0.14, true, true));
    this.breakerLedMat = new THREE.MeshBasicMaterial({ color: 0xe6b85c });
    world.add(this._box(0.09, 0.09, 0.25, this.breakerLedMat, -4.05, 1.78, backZ + 0.16, false, false));

    // REAL 3D WOODEN STAIRCASE (1F -> 2F with 11 individual treads, stringers, posts & handrail!)
    const stairGroup = new THREE.Group();
    const steps = 11;
    for (let i = 0; i < steps; i++) {
      const frac = i / steps;
      const sx = -2.8 + frac * 4.4;
      const sy = 0.18 + frac * 3.16;
      stairGroup.add(this._box(0.46, 0.1, 1.25, M.woodDark, sx, sy, -2.55, true, true));
      if (i % 2 === 0) {
        stairGroup.add(this._box(0.06, 0.92, 0.06, M.woodDark, sx, sy + 0.46, -1.96, true, true));
      }
    }
    // Handrail angled beam
    const railLen = Math.hypot(4.5, 3.2);
    const rail = this._box(railLen, 0.09, 0.1, M.woodDark, -0.6, 2.58, -1.96, true, true);
    rail.rotation.z = Math.atan2(3.2, 4.5);
    stairGroup.add(rail);
    const stringer = this._box(railLen, 0.22, 0.12, M.woodDark, -0.6, 1.65, -1.96, true, true);
    stringer.rotation.z = Math.atan2(3.2, 4.5);
    stairGroup.add(stringer);
    world.add(stairGroup);

    // 2F -> 3F Rear Ladder/Stair Flight in background depth
    for (let i = 0; i < 9; i++) {
      const frac = i / 9;
      world.add(this._box(0.42, 0.09, 0.95, M.woodDark, -2.9 + frac * 3.4, 3.55 + frac * 3.15, -3.55, true, true));
    }

    // 1F Storage: Cardboard Cartons, Wooden Chest & Choppable Old Cabinet!
    world.add(this._box(0.88, 0.72, 0.78, M.cardboard, 3.4, 0.36, -3.1, true, true));
    world.add(this._box(0.76, 0.64, 0.72, M.cardboard, 4.3, 0.32, -3.0, true, true));
    world.add(this._box(0.68, 0.56, 0.64, M.cardboard, 3.7, 0.98, -3.15, true, true));
    world.add(this._box(1.7, 1.25, 0.85, M.woodDark, 6.2, 0.63, -3.45, true, true)); // Shoe cabinet
    this.chopCabinet = this._box(1.15, 0.78, 0.82, M.woodDark, 0.8, 0.39, -3.35, true, true);
    world.add(this.chopCabinet);

    // --- 2F KITCHEN & LIVING ROOM ---
    // Kitchen Counter, Stove, Range Hood, Duct, Hanging Cupboards & Kettle
    world.add(this._box(5.0, 0.98, 1.05, M.woodDark, -5.4, 3.87, -3.45, true, true));
    world.add(this._box(1.35, 1.02, 1.1, M.metalDark, -5.5, 3.89, -3.42, true, true)); // Stove
    world.add(this._box(1.5, 0.42, 0.95, M.metalDark, -5.5, 5.45, -3.55, true, true)); // Range hood
    world.add(this._box(0.32, 0.8, 0.32, M.metalRust, -5.5, 6.02, -3.7, true, true)); // Exhaust duct
    world.add(this._box(1.85, 0.82, 0.62, M.woodDark, -3.4, 5.58, -3.72, true, true)); // Wall cabinet
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.32, 12), M.metalRust);
    kettle.position.set(-5.25, 4.56, -3.35);
    kettle.castShadow = true;
    world.add(kettle);

    // 2F Living Sideboard + Vintage Knob Radio (glowing dial!)
    world.add(this._box(2.3, 1.02, 0.92, M.woodDark, -0.1, 3.89, -3.5, true, true));
    world.add(this._box(0.76, 0.46, 0.44, M.metalRust, -0.1, 4.62, -3.45, true, true));
    this.radioDialMat = new THREE.MeshBasicMaterial({ color: 0xe6ad52 });
    world.add(this._box(0.38, 0.12, 0.04, this.radioDialMat, -0.18, 4.66, -3.22, false, false));

    // Foreground 3D Wooden Balustrade Railing (Just like TWoM Image 1 — creates awesome 3D parallax!)
    world.add(this._box(4.8, 0.08, 0.1, M.woodDark, 0.4, 4.32, 0.15, true, true));
    for (let rx = -1.8; rx <= 2.6; rx += 0.55) {
      world.add(this._box(0.06, 0.94, 0.06, M.woodDark, rx, 3.85, 0.15, true, true));
    }

    // 2F Draftsman's Workbench + Tilted Drawing Board + Stool + Desk Lamp
    world.add(this._box(2.6, 0.12, 1.15, M.woodDark, 3.6, 4.35, -3.35, true, true));
    world.add(this._box(0.14, 0.96, 1.0, M.woodDark, 2.45, 3.86, -3.35, true, true));
    world.add(this._box(0.14, 0.96, 1.0, M.woodDark, 4.75, 3.86, -3.35, true, true));
    const draftBoard = this._box(1.55, 0.06, 0.92, M.pillow, 3.65, 4.56, -3.35, true, true);
    draftBoard.rotation.x = 0.28;
    world.add(draftBoard);
    world.add(this._box(0.54, 0.62, 0.54, M.woodDark, 3.6, 3.69, -2.55, true, true)); // Stool
    // Desk lamp arm & shade
    world.add(this._box(0.06, 0.68, 0.06, M.metalDark, 2.65, 4.75, -3.4, true, true));
    world.add(this._box(0.32, 0.18, 0.24, M.metalDark, 2.85, 5.12, -3.35, true, true));

    // 2F Street Window Mullions + Fluttering Curtain + Potted Fern + Boarded Planks!
    world.add(this._box(0.1, 1.6, 0.08, M.woodDark, 8.38, 5.1, -1.8, false, false));
    world.add(this._box(0.1, 0.08, 2.2, M.woodDark, 8.38, 5.1, -1.8, false, false));
    this.curtainMesh = this._box(0.06, 1.85, 0.72, M.curtain, 8.05, 5.05, -2.55, false, true);
    world.add(this.curtainMesh);
    // Potted fern on windowsill (color & droop respond to Phase 1/2/3!)
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 10), M.plantPot);
    pot.position.set(7.92, 4.55, -1.8);
    pot.castShadow = true;
    world.add(pot);
    this.fernGroup = new THREE.Group();
    this.fernGroup.position.set(7.92, 4.72, -1.8);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.58, 4), M.plantLeaf);
      leaf.position.set(Math.cos(ang) * 0.16, 0.16, Math.sin(ang) * 0.16);
      leaf.rotation.set(Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55);
      this.fernGroup.add(leaf);
    }
    world.add(this.fernGroup);

    this.windowPlanks = [];
    for (let i = 0; i < 4; i++) {
      const wp = this._box(0.1, 0.22, 2.4, M.plank, 8.12, 4.55 + i * 0.36, -1.8, true, true);
      wp.rotation.x = i % 2 === 0 ? 0.03 : -0.02;
      wp.visible = false;
      world.add(wp);
      this.windowPlanks.push(wp);
    }

    // --- 3F BEDROOM, ISOLATION ROOM & ATTIC ---
    // Iron Bed + Mattress + Checkered Blanket + Pillows + Nightstand + Crooked Family Photo!
    world.add(this._box(2.7, 0.42, 1.48, M.cloth, -5.5, 7.12, -3.2, true, true));
    world.add(this._box(0.1, 1.15, 1.54, M.metalDark, -6.88, 7.34, -3.2, true, true)); // Headboard
    world.add(this._box(0.1, 0.82, 1.54, M.metalDark, -4.12, 7.18, -3.2, true, true)); // Footboard
    world.add(this._box(0.62, 0.24, 1.1, M.pillow, -6.42, 7.42, -3.2, true, true));
    world.add(this._box(0.72, 0.78, 0.72, M.woodDark, -7.45, 7.13, -3.45, true, true)); // Nightstand
    // Family photo frame on bedroom wall (physically tilts crooked in Phase 3!)
    this.familyPhoto = new THREE.Group();
    this.familyPhoto.position.set(-6.0, 8.52, backZ + 0.08);
    this.familyPhoto.add(this._box(0.76, 0.58, 0.06, M.woodDark, 0, 0, 0, false, true));
    this.familyPhoto.add(this._box(0.62, 0.44, 0.08, M.pillow, 0, 0, 0.01, false, true));
    world.add(this.familyPhoto);

    // 3F Isolation Room: Metal Folding Cot + Bookshelf packed with individual 3D books!
    world.add(this._box(2.3, 0.16, 1.05, M.cloth, 0.6, 7.22, -2.9, true, true));
    world.add(this._box(0.08, 0.48, 0.96, M.metalDark, -0.45, 6.98, -2.9, true, true));
    world.add(this._box(0.08, 0.48, 0.96, M.metalDark, 1.65, 6.98, -2.9, true, true));
    // Bookshelf
    world.add(this._box(1.9, 2.05, 0.58, M.woodDark, 0.65, 7.78, -3.82, true, true));
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 7; b++) {
        const bh = 0.24 + ((row * 7 + b) % 3) * 0.06;
        world.add(this._box(0.16, bh, 0.34, b % 2 === 0 ? M.cardboard : M.metalRust, -0.1 + b * 0.24, 7.25 + row * 0.52, -3.68, false, true));
      }
    }

    // Framed architectural blueprint pinned above drafting desk + hallway fire extinguisher!
    world.add(this._box(1.32, 0.86, 0.05, M.woodDark, 3.65, 5.45, backZ + 0.06, false, true));
    world.add(this._box(1.18, 0.72, 0.07, M.pillow, 3.65, 5.45, backZ + 0.07, false, true));
    // Red fire extinguisher in 1F stairwell corner
    const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 10), M.redBolt);
    ext.position.set(-9.1, 0.34, -3.55);
    world.add(ext);

    // 3F Attic Corner: Rainwater Bucket + Crates + Soft Volumetric Skylight Beam!
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.72, 14), M.bucketBlue);
    bucket.position.set(6.2, 7.1, -2.4);
    bucket.castShadow = true;
    bucket.receiveShadow = true;
    world.add(bucket);
    world.add(this._box(0.88, 0.62, 0.76, M.cardboard, 4.75, 7.05, -3.2, true, true));
    world.add(this._box(0.76, 0.52, 0.68, M.woodDark, 4.75, 7.62, -3.25, true, true));
    // Soft-feathered volumetric skylight sunbeam (zero hard triangle edges!)
    this.skylightShaftMat = this._makeVolumetricBeamMat(0xffdea6, 0.24);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.85, 3.25, 24, 1, true), this.skylightShaftMat);
    shaft.position.set(6.05, 8.38, -2.35);
    shaft.rotation.z = -0.22;
    world.add(shaft);

    // =========================================================
    // 3. ROOFTOP BULKHEAD, PARAPET, WATER TANK, LAUNDRY & BULBS
    // =========================================================
    // Authentic Chinese apartment rooftop stairwell bulkhead (楼梯间出屋面) + sloped concrete roof
    world.add(this._box(3.5, 2.35, 3.8, M.concrete, -10.05, 11.4, -2.1, true, true));
    world.add(this._box(3.9, 0.24, 4.2, M.cutawayBlack, -10.05, 12.66, -2.1, true, false));
    world.add(this._box(3.7, 2.55, 0.38, M.cutawayBlack, -10.05, 11.45, frontZ, false, false));
    // Weathered iron rooftop parapet railing
    world.add(this._box(16.6, 0.06, 0.06, M.metalDark, 0, 10.92, -0.45, false, false));
    for (let rx = -7.8; rx <= 7.8; rx += 1.56) {
      world.add(this._box(0.05, 0.75, 0.05, M.metalDark, rx, 10.55, -0.45, false, false));
    }
    // Exterior wall-mounted AC compressor units on right facade
    world.add(this._box(0.45, 0.55, 0.78, M.concrete, 8.78, 7.85, -2.6, true, true));
    world.add(this._box(0.45, 0.55, 0.78, M.concrete, 8.78, 3.45, -2.6, true, true));

    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.55, 16), M.metalRust);
    tank.position.set(-3.2, 11.2, -2.2);
    tank.castShadow = true;
    world.add(tank);
    for (const lx of [-3.7, -2.7]) {
      world.add(this._box(0.1, 0.55, 0.1, M.metalDark, lx, 10.32, -2.2, true, false));
    }
    // Chimney & TV Antenna
    world.add(this._box(0.85, 1.15, 0.85, M.concrete, -7.2, 10.65, -2.6, true, true));
    world.add(this._box(0.08, 1.9, 0.08, M.metalDark, 5.4, 11.05, -2.4, false, false));
    world.add(this._box(1.4, 0.05, 0.05, M.metalDark, 5.4, 11.75, -2.4, false, false));
    world.add(this._box(0.95, 0.05, 0.05, M.metalDark, 5.4, 11.35, -2.4, false, false));
    // Rooftop Clothesline + Swaying Laundry!
    world.add(this._box(0.08, 1.45, 0.08, M.metalDark, -0.5, 10.82, -2.0, false, false));
    world.add(this._box(0.08, 1.45, 0.08, M.metalDark, 3.2, 10.82, -2.0, false, false));
    world.add(this._box(3.8, 0.03, 0.03, M.metalDark, 1.35, 11.42, -2.0, false, false));
    this.laundryItems = [];
    for (let i = 0; i < 3; i++) {
      const cloth = this._box(0.82 - i * 0.12, 0.92 - i * 0.1, 0.05, i === 0 ? M.pillow : M.cloth, 0.25 + i * 1.05, 10.94, -2.0, true, false);
      world.add(cloth);
      this.laundryItems.push(cloth);
    }

    // Hanging Ceiling Bulbs (physically sway in Phase 2!)
    this.hangingBulbs = [];
    const bulbCoords = [[-5.2, 9.75, -1.8], [-0.4, 6.42, -1.8], [0.4, 3.06, -1.8]];
    this.bulbGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe5ae });
    for (const [bx, by, bz] of bulbCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(bx, by, bz);
      pivot.add(this._box(0.03, 0.62, 0.03, M.metalDark, 0, -0.31, 0, false, false));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), this.bulbGlassMat);
      bulb.position.set(0, -0.66, 0);
      pivot.add(bulb);
      world.add(pivot);
      this.hangingBulbs.push(pivot);
    }

    // =========================================================
    // 4. LEFT EXTERIOR 3D CONCRETE STAIRWELL + RIGHT STREET + PARALLAX SKYLINE
    // =========================================================
    // Left Concrete Stairwell Shaft
    world.add(this._box(3.1, 10.4, 0.25, M.concrete, -10.1, 5.1, backZ - 0.12, false, true));
    world.add(this._box(0.32, 10.4, D, M.concrete, -11.6, 5.1, midZ, true, true));
    world.add(this._box(0.36, 10.6, 0.42, M.cutawayBlack, -11.65, 5.15, frontZ, false, false));
    world.add(this._box(3.4, 0.36, D + 0.3, M.concrete, -10.05, 10.22, midZ, true, true));
    world.add(this._box(3.5, 0.42, 0.42, M.cutawayBlack, -10.05, 10.24, frontZ, false, false));
    for (let f = 0; f < 3; f++) {
      const ly = FLOOR_Y[f];
      world.add(this._box(3.1, 0.16, D, M.concrete, -10.05, ly - 0.08, midZ, false, true));
      // Angled concrete stairwell flight
      const flight = this._box(3.4, 0.18, 1.4, M.concrete, -10.05, ly + 1.55, -2.4, true, true);
      flight.rotation.z = f % 2 === 0 ? 0.68 : -0.68;
      world.add(flight);
    }

    // Exterior Ground Sidewalk & Wet Street Asphalt (kept strictly behind ink-black front cutaway plane!)
    world.add(this._box(64, 0.2, 10.2, M.asphalt, 0, -0.1, -5.4, false, true));
    world.add(this._box(24, 0.24, 4.4, M.concrete, 20.5, 0.03, -2.4, false, true)); // Right sidewalk strictly outside wall
    // Concrete garden fence wall along street background
    world.add(this._box(18, 1.85, 0.24, M.concrete, 17, 0.95, -4.4, true, true));

    // Rusted Iron Streetlamp cleanly OUTSIDE right wall + Soft Volumetric Mist Cone + Overhead Power Cable!
    world.add(this._box(0.18, 6.4, 0.18, M.metalDark, 11.8, 3.2, -1.7, true, true));
    world.add(this._box(1.15, 0.11, 0.13, M.metalDark, 11.3, 6.32, -1.7, true, true));
    this.streetLampMat = new THREE.MeshBasicMaterial({ color: 0xffd288 });
    world.add(this._box(0.36, 0.13, 0.22, this.streetLampMat, 10.85, 6.2, -1.7, false, false));
    this.streetConeMat = this._makeVolumetricBeamMat(0xffc676, 0.22);
    const streetCone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 1.95, 6.1, 24, 1, true), this.streetConeMat);
    streetCone.position.set(10.85, 3.12, -1.7);
    world.add(streetCone);

    // Overhead sagging power cable stretching from rooftop mast to street pole!
    const cablePts = [];
    for (let i = 0; i <= 14; i++) {
      const f = i / 14;
      const cx = 5.4 + f * 6.4;
      const cy = 11.35 * (1 - f) + 6.35 * f - Math.sin(f * Math.PI) * 0.85;
      cablePts.push(new THREE.Vector3(cx, cy, -2.0));
    }
    const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePts);
    world.add(new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0x0b0b0d })));

    // Luminous Moody Overcast Cloud Sky Backdrop Plane (makes dark silhouettes pop like Ref 1 & 3!)
    this.skyMat = new THREE.MeshBasicMaterial({
      map: M.skyCloudTex,
      color: new THREE.Color(0xc8a482),
      fog: false
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(110, 44), this.skyMat);
    skyPlane.position.set(0, 12.5, -34);
    world.add(skyPlane);

    // Multi-Layer 3D Background Ruined City Apartment Blocks (DEEP Z PARALLAX!)
    const bgBlocks = [
      [-17.5, 6.5, -10.5, 6.8, 13.5, 5.5],
      [-12.5, 5.0, -17.0, 8.2, 11.0, 6.0],
      [ 15.5, 7.2,  -9.8, 7.0, 14.8, 5.5],
      [ 22.0, 6.0, -15.5, 8.5, 13.0, 6.0],
      [  2.0, 7.5, -23.0, 14.0, 16.0, 6.0]
    ];
    for (const [bx, by, bz, bw, bh, bd] of bgBlocks) {
      world.add(this._box(bw, bh, bd, M.facade, bx, by, bz, false, true));
      // External AC units on facades
      world.add(this._box(0.65, 0.45, 0.38, M.concrete, bx - bw * 0.25, by - 1.5, bz + bd * 0.5 + 0.18, false, true));
      world.add(this._box(0.65, 0.45, 0.38, M.concrete, bx + bw * 0.22, by + 1.8, bz + bd * 0.5 + 0.18, false, true));
    }

    // =========================================================
    // 5. REAL-TIME 3D LIGHTS & SHADOW MAPS
    // =========================================================
    this.ambientLight = new THREE.HemisphereLight(0x8892a2, 0x221f1c, 0.55);
    this.scene.add(this.ambientLight);

    // Key Shadow-Casting Sun / Moonlight Directional Light (casts angled shadows through windows & skylight!)
    this.sunLight = new THREE.DirectionalLight(0xffcf88, 2.1);
    this.sunLight.position.set(18, 15, 11);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -15;
    this.sunLight.shadow.camera.right = 15;
    this.sunLight.shadow.camera.top = 13;
    this.sunLight.shadow.camera.bottom = -2;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 45;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    // Dynamic Shadow-Casting Active Room / Flashlight PointLight!
    this.heroLight = new THREE.PointLight(0xffd79a, 14, 14, 1.55);
    this.heroLight.position.set(0, 5.4, -1.2);
    this.heroLight.castShadow = true;
    this.heroLight.shadow.mapSize.set(512, 512);
    this.heroLight.shadow.bias = -0.0015;
    this.scene.add(this.heroLight);

    // Non-shadow atmospheric room & street fill PointLights
    this.roomLight3F = new THREE.PointLight(0xffcf92, 9, 12, 1.6);
    this.roomLight3F.position.set(-4.6, 8.9, -1.6);
    this.scene.add(this.roomLight3F);

    this.roomLight2F = new THREE.PointLight(0xffd59c, 11, 13, 1.55);
    this.roomLight2F.position.set(2.4, 5.5, -1.5);
    this.scene.add(this.roomLight2F);

    this.roomLight1F = new THREE.PointLight(0xebd0a2, 8, 12, 1.6);
    this.roomLight1F.position.set(0.5, 2.5, -1.4);
    this.scene.add(this.roomLight1F);

    this.stairLight = new THREE.PointLight(0xebd29a, 7, 9, 1.7);
    this.stairLight.position.set(-9.9, 2.5, -1.5);
    this.scene.add(this.stairLight);

    this.streetLight = new THREE.PointLight(0xffbc68, 13, 14, 1.45);
    this.streetLight.position.set(9.8, 5.6, -1.3);
    this.scene.add(this.streetLight);

    // Phase 2 Sweeping Red & Blue Emergency Siren Lights outside!
    this.sirenRed = new THREE.PointLight(0xe62e2e, 0, 26, 1.3);
    this.sirenRed.position.set(14, 6.2, 1.5);
    this.scene.add(this.sirenRed);

    this.sirenBlue = new THREE.PointLight(0x2866e6, 0, 26, 1.3);
    this.sirenBlue.position.set(16.5, 4.8, 2.0);
    this.scene.add(this.sirenBlue);

    // =========================================================
    // 6. 3D WEATHER PARTICLES (Rain Streaks + Floating Dust/Ash)
    // =========================================================
    const rainCount = 260;
    const rainPos = new Float32Array(rainCount * 6);
    this.rainSeeds = [];
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 38;
      const ry = Math.random() * 16;
      const rz = -12 + Math.random() * 18;
      this.rainSeeds.push({ x: rx, y: ry, z: rz, speed: 12 + Math.random() * 6 });
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.25;
      rainPos[i * 6 + 4] = ry - 0.95;
      rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xbac6d8, transparent: true, opacity: 0.36 })
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    const ashCount = 120;
    const ashPos = new Float32Array(ashCount * 3);
    for (let i = 0; i < ashCount; i++) {
      ashPos[i * 3] = (Math.random() - 0.5) * 32;
      ashPos[i * 3 + 1] = Math.random() * 14;
      ashPos[i * 3 + 2] = -6 + Math.random() * 10;
    }
    const ashGeo = new THREE.BufferGeometry();
    ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
    this.ashPoints = new THREE.Points(
      ashGeo,
      new THREE.PointsMaterial({
        color: 0xded9cf,
        map: M.softParticleTex,
        size: 0.18,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        alphaTest: 0.02
      })
    );
    this.scene.add(this.ashPoints);

    // =========================================================
    // 7. 3D-LIT ALPHA-CUTOUT CHARACTER & ZOMBIE SPRITE MESHES
    // =========================================================
    this.charMeshes = {
      chen: this._makeCharPlane(0, 0),
      su: this._makeCharPlane(1, 0),
      zhou: this._makeCharPlane(2, 0)
    };
    this.zombieMeshes = [];
    for (let i = 0; i < 8; i++) {
      const zm = this._makeCharPlane(2, 2);
      zm.mesh.visible = false;
      this.zombieMeshes.push(zm);
    }
  }

  _makeCharPlane(row, col) {
    const tex = this.spriteSheetTex.clone();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.repeat.set(0.25, 1 / 3);
    tex.offset.set(col * 0.25, (2 - row) / 3);
    tex.needsUpdate = true;
    this._allSpriteClones.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.35,
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.02
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return { mesh, tex, row, col };
  }

  _setCharFrame(entry, row, col, x, floorY, z, facing = 1, scale = 1.0) {
    if (entry.row !== row || entry.col !== col) {
      entry.row = row;
      entry.col = col;
      entry.tex.offset.set(col * 0.25, (2 - row) / 3);
    }
    // Cell foot baseline is at 359/384 from top => offset upward by ~1.02 so boots sit flat on 3D floor!
    entry.mesh.position.set(x, floorY + 1.02 * scale, z);
    entry.mesh.scale.set(facing * scale, scale, 1);
    entry.mesh.visible = true;
  }

  // Convert normalized apartment (floor: 0|1|2, rx: 0..1) -> 3D world coords
  roomToWorld(floor, rx) {
    const x = -7.6 + rx * 15.2;
    const y = FLOOR_Y[floor] ?? 0.02;
    return { x, y, z: -1.65 };
  }

  // Project 3D world coordinates -> 2D screen pixel coords
  worldToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.w,
      y: (-v.y * 0.5 + 0.5) * this.h,
      visible: v.z < 1
    };
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.w = w;
    this.h = h;
    this.isPortrait = w / h < 1.02;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.rt.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    this.postUniforms.uResolution.value.set(w * dpr, h * dpr);

    if (this.overlayCanvas) {
      this.overlayCanvas.width = Math.floor(w * dpr);
      this.overlayCanvas.height = Math.floor(h * dpr);
      this.oCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    // Update horizontal pan limits based on aspect & zoom
    this._updatePanBounds();
  }

  _updatePanBounds() {
    const aspect = this.w / Math.max(1, this.h);
    if (this.isPortrait) {
      this.maxPan = 8.4;
      this.canPan = true;
    } else {
      const baseZoomPan = Math.max(0, (1.0 - this.cameraZoom) * 14);
      const narrowExtra = aspect < 1.55 ? (1.55 - aspect) * 7.5 : 0;
      this.maxPan = 2.8 + baseZoomPan + narrowExtra;
      this.canPan = true;
    }
    this.cameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.cameraX));
    this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.targetCameraX));
  }

  panBy(dxPixels) {
    const worldPerPx = this.isPortrait ? 0.032 : 0.024 * this.cameraZoom;
    this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.targetCameraX - dxPixels * worldPerPx));
    this.cameraX = this.targetCameraX;
  }

  fling(vxPixels) {
    const worldPerPx = this.isPortrait ? 0.032 : 0.024 * this.cameraZoom;
    this.cameraVel = -vxPixels * worldPerPx;
  }

  zoomBy(deltaY) {
    if (this.isPortrait) return;
    this.targetZoom = Math.max(0.56, Math.min(1.12, this.targetZoom + deltaY * 0.0008));
    this._updatePanBounds();
  }

  setMouseParallax(nx, ny) {
    // nx, ny in -1..+1
    this.mouseParallaxX = nx;
    this.mouseParallaxY = ny;
  }

  focusOnRoomX(rx) {
    const wx = -7.6 + rx * 15.2;
    this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, wx));
    this.cameraVel = 0;
  }

  showThought(text, survivorId = null, duration = 5.5) {
    if (!text) return;
    this.floatingThought = {
      text: text.length > 38 ? `${text.slice(0, 38)}…` : text,
      survivorId,
      until: performance.now() / 1000 + duration
    };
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

  renderBackdropDemo(t) {
    const demoState = {
      phase: 'post',
      periodIndex: 3,
      lightsOn: true,
      powerOn: true,
      barricade: 75,
      windowBoarded: false,
      chopDone: false,
      noise: 10,
      noiseRipples: [],
      stairwellThreat: 1,
      streetZombies: [
        { x: 0.25, dir: -1, alerted: false, seed: 1.1 },
        { x: 0.72, dir: 1, alerted: false, seed: 3.7 }
      ],
      survivors: [
        { id: 'chen', name: '', floor: 1, x: 0.80, targetFloor: 1, targetX: 0.80, task: null, alive: true }
      ],
      selectedSurvivorId: 'chen',
      neighbor: { admitted: false, locked: false, status: 'none', suspicion: 0 },
      activeKnock: null,
      isHoldingBreath: false
    };
    this.render(demoState, t, true);
  }

  render(state, t, isDemo = false) {
    // 1. Update smooth 3D camera (pan, zoom, subtle mouse parallax)
    if (Math.abs(this.cameraVel) > 0.008) {
      this.targetCameraX = Math.max(-this.maxPan, Math.min(this.maxPan, this.targetCameraX + this.cameraVel));
      this.cameraVel *= 0.88;
    }
    this.cameraX += (this.targetCameraX - this.cameraX) * 0.14;
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * 0.12;
    this._updatePanBounds();

    const baseZ = this.isPortrait ? 20.5 : (25.5 * this.cameraZoom);
    const parX = isDemo ? Math.sin(t * 0.25) * 1.4 : (this.isPortrait ? 0 : this.mouseParallaxX * 0.65);
    const parY = isDemo ? Math.cos(t * 0.2) * 0.2 : (this.isPortrait ? 0 : -this.mouseParallaxY * 0.28);
    const camX = this.cameraX + parX;
    const camY = (this.isPortrait ? 5.15 : 5.1) + parY;

    this.camera.position.set(camX, camY, baseZ);
    this.camera.lookAt(this.cameraX + parX * 0.35, 4.95, -2.1);

    // 2. Sync dynamic 3D scene mutations (planks, window boards, isolation bolt, crooked photo, fern, chopped cabinet)
    this._syncDynamicScene(state, t);

    // 3. Sync 3D lighting & weather for Phase 1 / 2 / 3
    this._syncPhaseLighting(state, t);

    // 4. Sync 3D-lit character & zombie planes
    this._syncCharacters(state, t);

    // 5. Render 3D scene to offscreen target, then composite with GLSL charcoal cross-hatching shader!
    const targetPhaseVal = state.phase === 'pre' ? 0.0 : state.phase === 'mid' ? 1.0 : 2.0;
    this._phaseSmooth += (targetPhaseVal - this._phaseSmooth) * 0.08;
    const alive = state.survivors.filter(s => s.alive);
    const avgSanity = alive.length ? alive.reduce((a, b) => a + b.sanity, 0) / alive.length : 100;

    this.postUniforms.uTime.value = t;
    this.postUniforms.uPhase.value = this._phaseSmooth;
    this.postUniforms.uSanityFx.value = avgSanity < 38 ? (38 - avgSanity) / 38 : 0.0;

    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);

    // 6. Draw 2D projected overlay (TWoM chalk medallions, floating thought ribbon, ripples)
    if (this.oCtx) {
      this.oCtx.clearRect(0, 0, this.w, this.h);
      if (!isDemo) {
        this._drawProjectedRipples(state);
        this._drawProjectedStations(state, t);
        this._drawFloatingThought(state, t);
        this._drawPanIndicator();
      }
    }

    if (!isDemo) {
      this._drawNoiseWave(state, t);
      if (state.activeKnock) this.renderPeephole(state, t);
      if (state.neighbor.admitted && state.uiNeighborOpen) this.renderNeighborPortrait(state, t);
    }
  }

  _syncDynamicScene(state, t) {
    // Barricade planks on 1F steel door
    const plankCount = state.phase === 'pre' ? 0 : Math.max(0, Math.min(4, Math.floor(state.barricade / 25)));
    this.barricadePlanks.forEach((p, idx) => { p.visible = idx < plankCount; });

    // Window boards on 2F street window
    this.windowPlanks.forEach((p) => { p.visible = Boolean(state.windowBoarded); });

    // Isolation room red lock bolt
    this.isolationBolt.visible = Boolean(state.neighbor.locked);

    // Bedroom wall family photo physically tilts crooked in Phase 3!
    this.familyPhoto.rotation.z = state.phase === 'post' ? 0.22 : state.phase === 'mid' ? 0.05 : 0.0;

    // Chopped cabinet disappears if wood was chopped (when wood increased via chopping)
    if (this.chopCabinet) {
      this.chopCabinet.visible = !state.cabinetChopped;
    }

    // Potted fern health across 3 phases
    if (state.phase === 'pre') {
      this.mats.plantLeaf.color.setHex(0x63944c);
      this.fernGroup.scale.set(1, 1, 1);
    } else if (state.phase === 'mid') {
      this.mats.plantLeaf.color.setHex(0x7c7840);
      this.fernGroup.scale.set(1, 0.78, 1);
    } else {
      this.mats.plantLeaf.color.setHex(0x4b423a);
      this.fernGroup.scale.set(0.9, 0.45, 0.9);
    }

    // Subtle organic swaying of hanging bulbs, curtains, and rooftop laundry
    const wind = state.phase === 'mid' ? 2.4 : 0.6;
    this.hangingBulbs.forEach((b, idx) => {
      b.rotation.z = Math.sin(t * (1.2 + idx * 0.3) + idx) * 0.035 * wind;
    });
    this.curtainMesh.rotation.z = Math.sin(t * 2.1) * 0.06 * wind;
    this.laundryItems.forEach((c, idx) => {
      c.rotation.x = Math.sin(t * 1.9 + idx * 1.4) * 0.08 * wind;
    });
  }

  _syncPhaseLighting(state, t) {
    const phase = state.phase;
    const lit = state.lightsOn && state.powerOn && !state.isHoldingBreath;

    // Sky & Fog colors + Volumetric Shader Uniforms + Moody Overcast Sky Backdrop!
    if (phase === 'pre') {
      this.scene.background.setHex(0x524136);
      this.scene.fog.color.setHex(0x635042);
      this.scene.fog.density = 0.011;
      this.skyMat.color.setHex(0xdcb48c);
      this.ambientLight.color.setHex(0xdfc09a);
      this.ambientLight.groundColor.setHex(0x3a2e25);
      this.ambientLight.intensity = 0.82;
      this.sunLight.color.setHex(0xffcf88);
      this.sunLight.intensity = 2.65;
      this.sunLight.position.set(18, 13, 10);
      this.skylightShaftMat.uniforms.uColor.value.setHex(0xffdfa6);
      this.skylightShaftMat.uniforms.uOpacity.value = 0.32;
      this.streetConeMat.uniforms.uColor.value.setHex(0xffc97a);
      this.streetConeMat.uniforms.uOpacity.value = 0.16;
      this.streetLight.intensity = 7;
      this.sirenRed.intensity = 0;
      this.sirenBlue.intensity = 0;
      this.rainLines.visible = false;
      this.ashPoints.visible = true;
      this.ashPoints.material.color.setHex(0xffe4b4);
      this.ashPoints.material.opacity = 0.24;
    } else if (phase === 'mid') {
      this.scene.background.setHex(0x141922);
      this.scene.fog.color.setHex(0x161c26);
      this.scene.fog.density = 0.020;
      this.skyMat.color.setHex(0x465266);
      this.ambientLight.color.setHex(0x56647a);
      this.ambientLight.groundColor.setHex(0x161414);
      this.ambientLight.intensity = 0.48;
      this.sunLight.color.setHex(0x90a4c4);
      this.sunLight.intensity = 0.78;
      this.sunLight.position.set(14, 16, 12);
      this.skylightShaftMat.uniforms.uColor.value.setHex(0x8ea6ca);
      this.skylightShaftMat.uniforms.uOpacity.value = 0.20;
      const lampOn = Math.sin(t * 17.5) > -0.6;
      this.streetConeMat.uniforms.uColor.value.setHex(0xffc472);
      this.streetConeMat.uniforms.uOpacity.value = lampOn ? 0.34 : 0.04;
      this.streetLight.intensity = lampOn ? 14 : 2;
      // Sweeping Red & Blue Siren Lights outside!
      const s = Math.sin(t * 5.2);
      this.sirenRed.intensity = s > 0 ? 22 * s : 0;
      this.sirenBlue.intensity = s < 0 ? 22 * (-s) : 0;
      this.rainLines.visible = true;
      this.ashPoints.visible = false;
    } else {
      // Phase 3: Iconic Reference Image 1 & 3 luminous pale silver-overcast sky behind stark dark cutaway!
      this.scene.background.setHex(0x3a404a);
      this.scene.fog.color.setHex(0x3e444e);
      this.scene.fog.density = 0.020;
      this.skyMat.color.setHex(0x9ea6b2);
      this.ambientLight.color.setHex(0x8892a0);
      this.ambientLight.groundColor.setHex(0x16181c);
      this.ambientLight.intensity = 0.46;
      this.sunLight.color.setHex(0xc8d2df);
      this.sunLight.intensity = 1.15;
      this.sunLight.position.set(15, 16, 11);
      this.skylightShaftMat.uniforms.uColor.value.setHex(0xd4dce6);
      this.skylightShaftMat.uniforms.uOpacity.value = 0.28;
      this.streetConeMat.uniforms.uOpacity.value = 0.0;
      this.streetLight.intensity = 0;
      this.sirenRed.intensity = 0;
      this.sirenBlue.intensity = 0;
      this.rainLines.visible = false;
      this.ashPoints.visible = true;
      this.ashPoints.material.color.setHex(0xd8dde4);
      this.ashPoints.material.opacity = 0.36;
    }

    // Interior ceiling bulbs vs Blackout Flashlight/Candlelight following active survivor!
    const flicker = phase === 'mid' && Math.sin(t * 24.3) > 0.86 ? 0.25 : 1.0;
    if (lit) {
      this.roomLight3F.intensity = (phase === 'pre' ? 11 : 8) * flicker;
      this.roomLight2F.intensity = (phase === 'pre' ? 14 : 11) * flicker;
      this.roomLight1F.intensity = (phase === 'pre' ? 9 : 7) * flicker;
      this.stairLight.intensity = (phase === 'pre' ? 8 : 6) * flicker;
      this.bulbGlassMat.color.setHex(0xffe5b0);
      this.breakerLedMat.color.setHex(0xe6b85c);
      this.radioDialMat.color.setHex(0xe6ad52);

      // Shadow-casting hero light illuminates central living room warmly
      this.heroLight.color.setHex(0xffd698);
      this.heroLight.intensity = 15 * flicker;
      this.heroLight.position.set(-0.2, 5.65, -1.2);
    } else {
      // Lights OFF or Power Out!
      this.roomLight3F.intensity = 0;
      this.roomLight2F.intensity = 0;
      this.roomLight1F.intensity = 0;
      this.stairLight.intensity = phase === 'mid' ? 3 : 0;
      this.bulbGlassMat.color.setHex(0x28292d);
      this.breakerLedMat.color.setHex(0x3a1818);
      this.radioDialMat.color.setHex(0x4c5856);

      const active = state.survivors.find(s => s.id === state.selectedSurvivorId && s.alive) || state.survivors.find(s => s.alive);
      if (active && !state.isHoldingBreath) {
        const wPos = this.roomToWorld(active.floor, active.x);
        const candleFlick = 0.88 + Math.sin(t * 15) * 0.08 + Math.sin(t * 27) * 0.04;
        this.heroLight.color.setHex(0xffc982);
        this.heroLight.intensity = 13.5 * candleFlick;
        this.heroLight.position.set(wPos.x, wPos.y + 1.65, -0.95);
      } else {
        this.heroLight.intensity = 0.4;
      }
    }

    // Animate 3D rain streaks or floating ash/dust particles
    if (this.rainLines.visible) {
      const pos = this.rainLines.geometry.attributes.position.array;
      for (let i = 0; i < this.rainSeeds.length; i++) {
        const rs = this.rainSeeds[i];
        const ry = ((rs.y - t * rs.speed) % 16 + 16) % 16;
        const rx = ((rs.x - t * 2.2) % 38 + 57) % 38 - 19;
        pos[i * 6] = rx;
        pos[i * 6 + 1] = ry;
        pos[i * 6 + 3] = rx - 0.22;
        pos[i * 6 + 4] = ry - 0.88;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
    if (this.ashPoints.visible) {
      const pos = this.ashPoints.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += Math.sin(t * 0.7 + i) * 0.004;
        pos[i + 1] -= state.phase === 'pre' ? -0.003 : 0.012;
        if (pos[i + 1] < 0) pos[i + 1] = 14;
        if (pos[i + 1] > 14) pos[i + 1] = 0;
      }
      this.ashPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  _syncCharacters(state, t) {
    // Playable survivors
    for (const key of ['chen', 'su']) {
      const s = state.survivors.find(sv => sv.id === key);
      const entry = this.charMeshes[key];
      if (!s || !s.alive) {
        entry.mesh.visible = false;
        continue;
      }
      const wPos = this.roomToWorld(s.floor, s.x);
      const isMoving = Math.abs(s.x - s.targetX) > 0.01 || s.floor !== s.targetFloor;
      const facing = s.targetX >= s.x ? 1 : -1;
      let col = 0;
      if (state.isHoldingBreath || (s.task && !isMoving)) col = 3;
      else if (isMoving) col = Math.floor(t * 7.2) % 2 === 0 ? 1 : 2;

      this._setCharFrame(entry, key === 'su' ? 1 : 0, col, wPos.x, wPos.y, key === 'su' ? -1.48 : -1.72, facing, 1.0);
    }

    // Old Zhou inside 3F North Isolation Room
    const nb = state.neighbor;
    if (nb.admitted && nb.status === 'inside') {
      const eerie = (nb.truthId === 'latent_infected' && state.day >= 6 && state.periodIndex >= 2) || nb.paranoia >= 55;
      this._setCharFrame(this.charMeshes.zhou, 2, eerie ? 1 : 0, 1.4, FLOOR_Y[2], -1.8, eerie ? 1 : -1, 0.98);
    } else {
      this.charMeshes.zhou.mesh.visible = false;
    }

    // Street & Stairwell Zombies
    let zIdx = 0;
    for (const z of state.streetZombies) {
      if (zIdx >= this.zombieMeshes.length) break;
      const zx = 9.0 + z.x * 7.2;
      const walkCol = Math.floor(t * (z.alerted ? 4.6 : 2.1) + z.seed) % 2 === 0 ? 2 : 3;
      this._setCharFrame(this.zombieMeshes[zIdx], 2, walkCol, zx, 0.06, -1.6 + (zIdx % 2) * 0.4, z.alerted ? -1 : z.dir, 0.96);
      zIdx++;
    }
    const stairCount = state.activeKnock ? 1 : Math.min(2, state.stairwellThreat);
    for (let i = 0; i < stairCount && zIdx < this.zombieMeshes.length; i++) {
      const isHostile = state.activeKnock
        ? ['zombie', 'mimic', 'hostile_human'].includes(state.activeKnock.threatLevel)
        : true;
      const col = isHostile ? (Math.floor(t * 2.4 + i) % 2 === 0 ? 2 : 3) : 0;
      this._setCharFrame(this.zombieMeshes[zIdx], 2, col, -9.2 - i * 0.9, 0.04, -1.7, 1, 0.95);
      zIdx++;
    }
    for (; zIdx < this.zombieMeshes.length; zIdx++) {
      this.zombieMeshes[zIdx].mesh.visible = false;
    }
  }

  _drawProjectedRipples(state) {
    const ctx = this.oCtx;
    ctx.save();
    for (const r of state.noiseRipples) {
      const wp = this.roomToWorld(r.floor, r.rx);
      const sp = this.worldToScreen(wp.x, wp.y + 1.2, wp.z);
      if (!sp.visible) continue;
      const prog = r.age / r.maxAge;
      const radius = 14 + prog * (68 + r.intensity * 1.9);
      const alpha = Math.max(0, (1 - prog) * 0.85);
      ctx.strokeStyle = r.intensity >= 30
        ? `rgba(218, 66, 56, ${alpha})`
        : r.intensity >= 14
          ? `rgba(226, 184, 120, ${alpha * 0.85})`
          : `rgba(236, 232, 224, ${alpha * 0.6})`;
      ctx.lineWidth = r.intensity >= 30 ? 2 : 1.3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Iconic TWoM solid-black circular chalk medallions projected from exact 3D room station coords!
  _drawProjectedStations(state, t) {
    const ctx = this.oCtx;
    this.stationScreenRects = [];
    ctx.save();

    for (const st of STATIONS) {
      const wc = STATION_WORLD[st.id];
      if (!wc) continue;
      const sp = this.worldToScreen(wc.x, wc.y, wc.z);
      if (!sp.visible || sp.x < -30 || sp.x > this.w + 30) continue;

      const hovered = this.hoveredStationId === st.id;
      const alertNb = st.id === 'neighbor_cot' && state.neighbor.admitted && state.neighbor.unreadAlert;
      const r = hovered ? 16 : 13.5;

      this.stationScreenRects.push({ id: st.id, cx: sp.x, cy: sp.y, r: this.isPortrait ? 28 : 21 });

      ctx.save();
      ctx.globalAlpha = hovered ? 1.0 : alertNb ? 0.96 : 0.82;
      // Solid black ink medallion with crisp white outer chalk ring (exact TWoM look from Reference Image 1 & 2!)
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fillStyle = alertNb ? 'rgba(138, 32, 28, 0.92)' : 'rgba(8, 8, 10, 0.88)';
      ctx.fill();
      ctx.lineWidth = hovered ? 2.2 : 1.6;
      ctx.strokeStyle = hovered ? '#ffffff' : alertNb ? '#f0867e' : 'rgba(242, 238, 228, 0.86)';
      ctx.stroke();

      drawChalkStationIcon(ctx, st.id, sp.x, sp.y, '#ffffff');
      ctx.restore();

      if (hovered) {
        ctx.font = '12px "Songti SC", serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(st.name).width;
        ctx.fillStyle = 'rgba(8, 8, 10, 0.92)';
        ctx.fillRect(sp.x - tw / 2 - 8, sp.y + 20, tw + 16, 20);
        ctx.fillStyle = '#f4efe4';
        ctx.fillText(st.name, sp.x, sp.y + 34);
        ctx.textAlign = 'left';
      }
    }

    // Active task progress rings projected above working survivors
    for (const sv of state.survivors) {
      if (!sv.alive || !sv.task) continue;
      const wp = this.roomToWorld(sv.floor, sv.x);
      const sp = this.worldToScreen(wp.x, wp.y + 2.45, wp.z);
      const pct = Math.min(1, sv.task.elapsed / sv.task.duration);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 10, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Iconic TWoM floating black charcoal thought ribbon right above the survivor's head (Reference Image 2!)
  _drawFloatingThought(state, t) {
    if (!this.floatingThought) return;
    const rem = this.floatingThought.until - t;
    if (rem <= 0) {
      this.floatingThought = null;
      return;
    }
    const sv =
      state.survivors.find(s => s.id === this.floatingThought.survivorId && s.alive) ||
      state.survivors.find(s => s.id === state.selectedSurvivorId && s.alive) ||
      state.survivors.find(s => s.alive);
    if (!sv) return;

    const wp = this.roomToWorld(sv.floor, sv.x);
    const sp = this.worldToScreen(wp.x, wp.y + 2.55, wp.z);
    const alpha = Math.min(1, rem * 1.4);

    const ctx = this.oCtx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = this.isPortrait ? '11.5px "Songti SC", serif' : '12.5px "Songti SC", serif';
    const text = this.floatingThought.text;

    // Auto-wrap Chinese/mixed lines cleanly so mobile portrait (390px) NEVER clips!
    const maxLineW = Math.min(340, this.w - 44);
    const lines = [];
    let cur = '';
    for (const ch of text) {
      if (ctx.measureText(cur + ch).width > maxLineW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= 2) break;
      } else {
        cur += ch;
      }
    }
    if (cur && lines.length < 2) lines.push(cur);
    if (lines.length === 2 && lines.join('').length < text.length) {
      lines[1] = `${lines[1].slice(0, -1)}…`;
    }

    const lineH = this.isPortrait ? 16 : 18;
    const tw = Math.max(...lines.map(l => ctx.measureText(l).width));
    const boxW = tw + 22;
    const boxH = lines.length * lineH + 10;
    const bx = Math.max(12, Math.min(this.w - boxW - 12, sp.x - boxW * 0.5));
    const by = Math.max(76, sp.y - boxH - 8);

    // Jagged charcoal ribbon behind thought text
    ctx.fillStyle = 'rgba(8, 8, 10, 0.90)';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + boxW, by - 1.5);
    ctx.lineTo(bx + boxW - 3, by + boxH);
    ctx.lineTo(bx + 3, by + boxH + 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f2eee4';
    lines.forEach((line, idx) => {
      ctx.fillText(line, bx + 10, by + 16 + idx * lineH);
    });
    ctx.restore();
  }

  _drawPanIndicator() {
    if (!this.isPortrait || !this.canPan) return;
    const ctx = this.oCtx;
    const trackW = Math.min(110, this.w * 0.3);
    const trackX = (this.w - trackW) * 0.5;
    const trackY = this.h - 118;
    const norm = (this.cameraX + this.maxPan) / Math.max(1, this.maxPan * 2);
    const thumbW = 28;
    const thumbX = trackX + norm * (trackW - thumbW);
    ctx.save();
    ctx.fillStyle = 'rgba(240, 236, 228, 0.16)';
    ctx.fillRect(trackX, trackY, trackW, 2);
    ctx.fillStyle = 'rgba(240, 236, 228, 0.65)';
    ctx.fillRect(thumbX, trackY, thumbW, 2);
    ctx.restore();
  }

  _drawNoiseWave(state, t) {
    if (!this.waveCtx) return;
    const ctx = this.waveCtx;
    const w = this.waveCanvas.width;
    const h = this.waveCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const amp = Math.min(h * 0.44, 1.0 + (state.noise / 100) * (h * 0.43));
    ctx.strokeStyle = state.noise >= 56 ? '#a82622' : '#1b1a19';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const env = Math.sin((x / w) * Math.PI);
      const n =
        (Math.sin(x * 0.13 + t * (4 + state.noise * 0.16)) * 0.65 +
          Math.sin(x * 0.31 - t * 12.5) * 0.35) *
        amp *
        env;
      const y = h * 0.5 + n;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  renderPeephole(state, t) {
    if (!this.peepCtx || !state.activeKnock) return;
    const ctx = this.peepCtx;
    const w = this.peepholeCanvas.width;
    const h = this.peepholeCanvas.height;
    const type = state.activeKnock.peepholeType;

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
      const swayX = Math.sin(t * (type === 'mimic' ? 0.6 : 1.9)) * (type === 'mimic' ? 0.8 : 2.2);
      const swayY = Math.cos(t * 1.4) * (type === 'mimic' ? 0.5 : 1.6);
      const flick = type === 'warm_zhou' ? 1 : (Math.sin(t * 18.7) > -0.64 ? 1.0 : 0.72);
      const desat = type === 'mimic' || type === 'zombie' || type === 'swarm' ? 'saturate(0.35) contrast(1.12)' : 'contrast(1.04)';
      ctx.filter = `brightness(${flick}) ${desat}`;
      ctx.drawImage(img, -6 + swayX, -6 + swayY, w + 12, h + 12);
      ctx.restore();
    }

    if (!this.hatchPatterns) {
      this.hatchPatterns = this.hatchFrames.map(c => ctx.createPattern(c, 'repeat'));
    }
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
      ctx.filter = glitch ? 'grayscale(1) contrast(1.45) brightness(0.82)' : 'grayscale(0.88) contrast(1.16)';
      ctx.drawImage(img, jitter, 0, w, h);
      ctx.restore();
    }
    if (nb.locked) {
      ctx.fillStyle = 'rgba(5, 5, 7, 0.68)';
      ctx.fillRect(0, 0, w * 0.20, h);
      ctx.fillRect(w * 0.80, 0, w * 0.20, h);
    }
  }
}
