// Real-Time Three.js 3D Cutaway Shelter Renderer
// - Loads the sculpted Blender 3D Chinese workers' housing cutaway (assets/shelter_yushuli.glb)
// - Fuses tactile PBR brickwork/plaster/wood/furniture & misty Brutalist skyline with real-time 3-phase lighting
// - Dynamic 3D gameplay props: barricade planks, window boards, living potted fern, 3F isolation lock bolt, swaying bulbs
// - Soft-edged GLSL volumetric sunbeams, 3D rain streaks, sweeping red/blue sirens, shadow-casting blackout flashlight
// - Custom GLSL 6-FPS boiling charcoal cross-hatching post-processing shader + 3-phase film grading
// - Interactive telephoto 3D perspective camera (mouse parallax, drag pan, wheel zoom, portrait touch pan)
// - Projected 2D overlay for TWoM solid-black chalk medallions, floating wrapped thought ribbons & acoustic ripples

import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { STATIONS } from './data.js';
import { createMaterialLibrary } from './textures3d.js';
import { drawChalkStationIcon, createCharcoalHatchPatterns } from './art.js';

function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}

// Exact Three.js Y-up floor heights matching shelter_yushuli.glb (Blender Z -> Three.js Y)
const FLOOR_Y = [0.29, 2.85, 5.58];

// Normalized rx (0..1) -> World X inside the sculpted 3-story building (-7.6 .. +10.6)
// Note: rx = 0.41 maps to X = -0.14, aligning cleanly with the central switchback stairwell!
const ROOM_X_MIN = -7.6;
const ROOM_X_SPAN = 18.2;

// Exact 3D world positions of our 10 interactive stations mapped onto sculpted Blender props
const STATION_WORLD = {
  stove:          { x: -5.45, y: 1.42, z:  0.45 }, // 1F West tiled kitchen/sink counter
  door:           { x: -1.96, y: 1.48, z:  2.20 }, // 1F Central entrance doorway
  switch:         { x: -0.55, y: 1.80, z: -1.40 }, // 1F Stairwell electrical switch
  storage:        { x:  8.55, y: 1.32, z:  0.40 }, // 1F East bicycle & storage bench
  bed:            { x: -5.55, y: 3.92, z:  0.25 }, // 2F West bedroom iron bed
  window:         { x:  3.90, y: 4.48, z: -1.60 }, // 2F East living room recessed window
  radio:          { x:  6.05, y: 3.92, z:  0.55 }, // 2F East sofa & CRT/radio cabinet
  workbench:      { x:  8.95, y: 4.02, z:  0.30 }, // 2F Far-east wooden cabinet/workbench
  neighbor_cot:   { x:  4.25, y: 6.72, z:  0.40 }, // 3F Room behind lockable teal door
  rain_collector: { x:  8.65, y: 6.72, z:  0.35 }  // 3F Far-east cistern under broken-brick corner
};

// Soft-Edged Volumetric Light Beam Shader (Fresnel radial feather + vertical fade, ZERO hard triangle edges)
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
    float fresnel = pow(abs(dot(N, V)), 2.2);
    float vertFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    gl_FragColor = vec4(uColor, fresnel * vertFade * uOpacity);
  }
`;

// GLSL Post-Processing Shader: Crisp Tactile PBR Clarity + Subtle 6-FPS Charcoal Cross-Hatching + 3-Phase Grading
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
  uniform float uPhase;     // 0.0 = pre (warm nostalgic), 1.0 = mid (storm), 2.0 = post (silver-charcoal overcast)
  uniform float uSanityFx;  // 0..1 distortion when sanity low
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hatchLayer(vec2 px, float angle, float freq, float jitter) {
    float c = cos(angle), s = sin(angle);
    vec2 rot = vec2(px.x * c - px.y * s, px.x * s + px.y * c);
    float band = floor(rot.y / freq);
    float wave = sin(rot.x * 0.045 + band * 1.7 + jitter) * 0.55;
    float dist = abs(fract((rot.y + wave) / freq) - 0.5);
    float n = hash12(vec2(floor(rot.x * 0.12), band + jitter));
    return smoothstep(0.10, 0.27, dist + n * 0.14);
  }

  void main() {
    vec2 uv = vUv;
    if (uSanityFx > 0.01) {
      uv.x += sin(uv.y * 42.0 + uTime * 9.0) * 0.0022 * uSanityFx;
    }

    // Linear RT -> Filmic ACES -> sRGB
    vec3 col = texture2D(tDiffuse, uv).rgb * 1.24;
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
    float lum = dot(col, vec3(0.299, 0.587, 0.114));

    // Preserve Codex's iconic muted brick-and-plaster tactile palette across all 3 phases!
    // Phase 0: warm hazy sunlit nostalgia; Phase 1: desaturated rainy storm; Phase 2: bleak silver-charcoal overcast
    float sat = uPhase < 0.5 ? 0.88 : (uPhase < 1.5 ? 0.52 : 0.28);
    col = mix(vec3(lum), col, sat);

    // Subtle filmic contrast without crushing delicate room details
    col = mix(col, smoothstep(0.015, 0.97, col), uPhase < 0.5 ? 0.18 : 0.34);

    if (uPhase < 0.5) {
      col *= vec3(1.05, 1.00, 0.93);
    } else if (uPhase < 1.5) {
      col *= vec3(0.95, 0.98, 1.04);
    } else {
      col *= vec3(0.97, 0.99, 1.01);
    }

    // Delicate 6-FPS diagonal graphite hatching (like yushuli overcast sky + TWoM shadows)
    float boil = floor(uTime * 6.0) * 1.37;
    vec2 px = uv * uResolution;

    float h1 = hatchLayer(px, 0.74, 5.4, boil);
    float h2 = hatchLayer(px, -0.68, 6.6, boil * 0.7);

    float hatchStrength = uPhase < 0.5 ? 0.15 : (uPhase < 1.5 ? 0.34 : 0.44);
    float shadowMask = 1.0 - smoothstep(0.16, 0.72, lum);
    float skyHatchMask = smoothstep(0.35, 0.78, lum) * 0.22;

    float ink = 1.0;
    ink *= mix(1.0, 0.78 + 0.22 * h1, (shadowMask + skyHatchMask) * hatchStrength);
    ink *= mix(1.0, 0.76 + 0.24 * h2, shadowMask * 0.7 * hatchStrength);

    // Subtle film paper grain
    float grain = (hash12(floor(px * 0.85) + boil) - 0.5) * (uPhase < 0.5 ? 0.03 : 0.05);
    col = col * ink + grain;

    // Gentle theatrical edge vignette
    vec2 d = (uv - 0.5) * vec2(1.04, 1.0);
    float vig = 1.0 - smoothstep(0.46, 0.95, length(d));
    col *= mix(1.0, vig, uPhase < 0.5 ? 0.24 : 0.48);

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
    this.baseCamX = -0.45;
    this.cameraX = this.baseCamX;
    this.targetCameraX = this.baseCamX;
    this.cameraVel = 0;
    this.cameraZoom = 1.0;
    this.targetZoom = 1.0;
    this.mouseParallaxX = 0;
    this.mouseParallaxY = 0;
    this._phaseSmooth = 0;
    this.modelLoaded = false;

    this.floatingThought = null;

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
    this._loadBlenderShelter();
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

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8c9498);
    // Linear fog starting strictly BEHIND the main 3D building (camZ=45 -> building dist 41..48 = 0% fog;
    // distant Brutalist factory towers at dist 55..98 dissolve smoothly into misty overcast haze!)
    this.scene.fog = new THREE.Fog(0x8c9498, 49, 98);

    // Telephoto architectural 3D perspective camera (FOV 20° -> crisp straight cutaway bands + genuine 3D parallax!)
    this.camera = new THREE.PerspectiveCamera(20, 16 / 9, 1.0, 180);
    this.camera.position.set(this.baseCamX, 4.35, 44);
    this.camera.lookAt(this.baseCamX, 4.15, 0);

    this.mats = createMaterialLibrary();
    this.texLoader = new THREE.TextureLoader();

    // Load 3D-lit alpha-cutout character & zombie sprite sheet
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

  _loadBlenderShelter() {
    const loader = new GLTFLoader();
    loader.load(
      './assets/shelter_yushuli.glb',
      (gltf) => {
        const root = gltf.scene;
        root.traverse((obj) => {
          if (!obj.isMesh) return;
          const isDistant = obj.name.includes('DistantSkyline');
          obj.castShadow = !isDistant;
          obj.receiveShadow = !isDistant;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat) continue;
            // Ensure pure razor-sharp matte ink-black on structural cutaway cross-section (ZERO milky fog!)
            if (mat.name === '断面炭黑') {
              mat.color.setHex(0x030304);
              mat.roughness = 1.0;
              mat.metalness = 0.0;
              mat.fog = false;
            } else if (mat.name === '前景炭灰地基') {
              mat.color.setHex(0x070808);
              mat.roughness = 0.99;
              mat.metalness = 0.0;
              mat.fog = false;
            } else if (isDistant) {
              mat.roughness = 0.96;
              mat.metalness = 0.0;
              mat.fog = true;
            } else {
              // Main sculpted building stays crisp & velvety without milky foreground wash
              mat.fog = false;
              mat.metalness = Math.min(mat.metalness ?? 0, 0.14);
              mat.roughness = Math.max(mat.roughness ?? 0.85, 0.68);
            }
            mat.needsUpdate = true;
          }
        });
        this.world.add(root);
        this.shelterModel = root;
        this.modelLoaded = true;
      },
      undefined,
      (err) => {
        console.error('Failed to load shelter_yushuli.glb:', err);
      }
    );
  }

  _buildWorld3D() {
    const M = this.mats;
    const world = new THREE.Group();
    this.scene.add(world);
    this.world = world;

    // =========================================================
    // 1. SOLID INK-BLACK CUTAWAY EARTH BASE + MOODY OVERCAST SKY
    // =========================================================
    // Clean matte foreground earth section below ground level (matches Codex's dark earth band)
    world.add(this._box(78, 8.5, 2.4, M.cutawayBlack, -0.5, -4.29, 12.6, false, false));

    // Luminous misty overcast cloud backdrop behind the distant Brutalist towers
    this.skyMat = new THREE.MeshBasicMaterial({
      map: M.skyCloudTex,
      color: new THREE.Color(0xc4ccd0),
      fog: false
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 68), this.skyMat);
    skyPlane.position.set(0, 14, -68);
    world.add(skyPlane);

    // =========================================================
    // 2. DYNAMIC 3D GAMEPLAY PROPS MOUNTED ON CODEX'S BUILDING
    // =========================================================
    // 1F Entrance Doorway Barricade Planks (dynamically appear/break with state.barricade!)
    this.barricadePlanks = [];
    for (let i = 0; i < 4; i++) {
      const plank = this._box(1.18, 0.18, 0.10, M.plank, -1.96, 0.72 + i * 0.42, 2.38, true, true);
      plank.rotation.z = i % 2 === 0 ? 0.04 : -0.03;
      plank.visible = false;
      world.add(plank);
      this.barricadePlanks.push(plank);
    }

    // 2F Living Room Recessed Window: Boarded Planks + Living Potted Fern!
    this.windowPlanks = [];
    for (let i = 0; i < 4; i++) {
      const wp = this._box(1.55, 0.20, 0.08, M.plank, 3.92, 3.88 + i * 0.34, -2.52, true, true);
      wp.rotation.z = i % 2 === 0 ? 0.025 : -0.02;
      wp.visible = false;
      world.add(wp);
      this.windowPlanks.push(wp);
    }
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.28, 10), M.plantPot);
    pot.position.set(3.45, 3.88, -2.32);
    pot.castShadow = true;
    world.add(pot);
    this.fernGroup = new THREE.Group();
    this.fernGroup.position.set(3.45, 4.02, -2.32);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.44, 4), M.plantLeaf);
      leaf.position.set(Math.cos(ang) * 0.12, 0.12, Math.sin(ang) * 0.12);
      leaf.rotation.set(Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55);
      this.fernGroup.add(leaf);
    }
    world.add(this.fernGroup);

    // 3F Teal Isolation Door Red Lock Bolt (appears when locking Old Zhou inside!)
    this.isolationBolt = this._box(0.46, 0.13, 0.28, M.redBolt, 1.56, 6.72, 1.85, false, false);
    this.isolationBolt.visible = false;
    world.add(this.isolationBolt);

    // Hanging swaying room bulbs (physically sway in Phase 2 storm wind!)
    this.hangingBulbs = [];
    const bulbCoords = [
      [-5.2, 2.66, 0.55], // 1F West kitchen
      [-5.4, 5.24, 0.45], // 2F West bedroom
      [ 4.9, 5.24, 0.65], // 2F East living room
      [ 4.4, 8.15, 0.55]  // 3F East isolation room
    ];
    this.bulbGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
    for (const [bx, by, bz] of bulbCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(bx, by, bz);
      pivot.add(this._box(0.025, 0.44, 0.025, M.metalDark, 0, -0.22, 0, false, false));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), this.bulbGlassMat);
      bulb.position.set(0, -0.47, 0);
      pivot.add(bulb);
      world.add(pivot);
      this.hangingBulbs.push(pivot);
    }

    // Soft-Edged Volumetric Skylight Mist pouring through 3F broken-brick east corner!
    this.skylightShaftMat = this._makeVolumetricBeamMat(0xe8dfc8, 0.20);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.75, 2.75, 24, 1, true), this.skylightShaftMat);
    shaft.position.set(8.65, 6.95, 0.55);
    shaft.rotation.z = -0.24;
    world.add(shaft);

    // Physical courtyard wall lamp under left shed eaves + subtle mist glow
    this.courtyardLampMat = new THREE.MeshBasicMaterial({ color: 0xffd690 });
    world.add(this._box(0.28, 0.10, 0.18, this.courtyardLampMat, -10.35, 2.38, 3.0, false, false));
    this.streetConeMat = this._makeVolumetricBeamMat(0xffd084, 0.14);
    const streetCone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.45, 2.4, 24, 1, true), this.streetConeMat);
    streetCone.position.set(-10.35, 1.18, 3.0);
    world.add(streetCone);

    // =========================================================
    // 3. REAL-TIME 3D LIGHTING & SHADOW SYSTEM
    // =========================================================
    this.ambientLight = new THREE.HemisphereLight(0xbcc6cc, 0x262420, 0.95);
    this.scene.add(this.ambientLight);

    // Shadow-casting Key Sun / Overcast Directional Light
    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 1.85);
    this.sunLight.position.set(-16, 18, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 14;
    this.sunLight.shadow.camera.bottom = -4;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    // Dynamic Shadow-Casting Active Room / Blackout Flashlight PointLight!
    this.heroLight = new THREE.PointLight(0xffd79a, 14, 15, 1.5);
    this.heroLight.position.set(4.8, 4.4, 1.4);
    this.heroLight.castShadow = true;
    this.heroLight.shadow.mapSize.set(512, 512);
    this.heroLight.shadow.bias = -0.0014;
    this.scene.add(this.heroLight);

    // Room practical lights (individually illuminated when powered, off in blackout!)
    this.roomLight1FW = new THREE.PointLight(0xffd292, 9, 10, 1.6);
    this.roomLight1FW.position.set(-5.2, 2.1, 1.1);
    this.scene.add(this.roomLight1FW);

    this.roomLight1FE = new THREE.PointLight(0xebd0a2, 7, 11, 1.6);
    this.roomLight1FE.position.set(5.8, 2.1, 1.1);
    this.scene.add(this.roomLight1FE);

    this.roomLight2FW = new THREE.PointLight(0xffcf90, 9, 10, 1.6);
    this.roomLight2FW.position.set(-5.4, 4.7, 1.0);
    this.scene.add(this.roomLight2FW);

    this.roomLight2FE = new THREE.PointLight(0xffd69c, 12, 13, 1.5);
    this.roomLight2FE.position.set(5.4, 4.7, 1.2);
    this.scene.add(this.roomLight2FE);

    this.roomLight3F = new THREE.PointLight(0xe5d3b4, 8, 12, 1.6);
    this.roomLight3F.position.set(5.2, 7.5, 1.0);
    this.scene.add(this.roomLight3F);

    this.stairLight = new THREE.PointLight(0xebd8ae, 8, 10, 1.6);
    this.stairLight.position.set(-0.2, 3.6, 1.2);
    this.scene.add(this.stairLight);

    // Phase 2 Sweeping Emergency Red & Blue Siren Lights washing across courtyard & facade!
    this.sirenRed = new THREE.PointLight(0xe82c2c, 0, 32, 1.25);
    this.sirenRed.position.set(-13.5, 5.5, 7.5);
    this.scene.add(this.sirenRed);

    this.sirenBlue = new THREE.PointLight(0x2868ee, 0, 32, 1.25);
    this.sirenBlue.position.set(13.5, 5.2, 7.5);
    this.scene.add(this.sirenBlue);

    // =========================================================
    // 4. 3D WEATHER PARTICLES (Diagonal Rain + Soft Floating Ash)
    // =========================================================
    const rainCount = 300;
    const rainPos = new Float32Array(rainCount * 6);
    this.rainSeeds = [];
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 15;
      const rz = -12 + Math.random() * 24;
      this.rainSeeds.push({ x: rx, y: ry, z: rz, speed: 12 + Math.random() * 6 });
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.24;
      rainPos[i * 6 + 4] = ry - 0.92;
      rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xc2cedc, transparent: true, opacity: 0.34 })
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    const ashCount = 95;
    const ashPos = new Float32Array(ashCount * 3);
    for (let i = 0; i < ashCount; i++) {
      ashPos[i * 3] = (Math.random() - 0.5) * 34;
      ashPos[i * 3 + 1] = Math.random() * 13;
      ashPos[i * 3 + 2] = -6 + Math.random() * 14;
    }
    const ashGeo = new THREE.BufferGeometry();
    ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
    this.ashPoints = new THREE.Points(
      ashGeo,
      new THREE.PointsMaterial({
        color: 0xe2ddd4,
        map: M.softParticleTex,
        size: 0.16,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        alphaTest: 0.02
      })
    );
    this.scene.add(this.ashPoints);

    // =========================================================
    // 5. 3D-LIT ALPHA-CUTOUT CHARACTER & ZOMBIE PLANES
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

    // Scaled accurately to match Codex's ~1.72m architectural human scale inside the 2.55m floor height!
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.35,
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.02,
      fog: false
    });
    // Scaled accurately to match Codex's ~1.72m architectural human scale inside the 2.55m floor height!
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.96), mat);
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
    // Cell foot baseline is at 359/384 from top => offset upward by ~0.85 so boots rest flat on floor!
    entry.mesh.position.set(x, floorY + 0.85 * scale, z);
    entry.mesh.scale.set(facing * scale, scale, 1);
    entry.mesh.visible = true;
  }

  // Convert normalized apartment (floor: 0|1|2, rx: 0..1) -> Three.js 3D world coords inside shelter_yushuli.glb
  roomToWorld(floor, rx) {
    let x = ROOM_X_MIN + rx * ROOM_X_SPAN;
    // Clamp 3F to the existing right 3-story wing (X >= -1.6) so nobody walks into empty air above the 2F roof!
    if (floor === 2) x = Math.max(-1.4, x);
    const y = FLOOR_Y[floor] ?? FLOOR_Y[0];
    return { x, y, z: 0.85 };
  }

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
    this._updatePanBounds();
  }

  _updatePanBounds() {
    const aspect = this.w / Math.max(1, this.h);
    if (this.isPortrait) {
      this.maxPan = 11.2;
      this.canPan = true;
    } else {
      const baseZoomPan = Math.max(0, (1.0 - this.cameraZoom) * 16);
      const narrowExtra = aspect < 1.55 ? (1.55 - aspect) * 9.0 : 0;
      this.maxPan = 3.5 + baseZoomPan + narrowExtra;
      this.canPan = true;
    }
    const minX = this.baseCamX - this.maxPan;
    const maxX = this.baseCamX + this.maxPan;
    this.cameraX = Math.max(minX, Math.min(maxX, this.cameraX));
    this.targetCameraX = Math.max(minX, Math.min(maxX, this.targetCameraX));
  }

  panBy(dxPixels) {
    const worldPerPx = this.isPortrait ? 0.036 : 0.028 * this.cameraZoom;
    const minX = this.baseCamX - this.maxPan;
    const maxX = this.baseCamX + this.maxPan;
    this.targetCameraX = Math.max(minX, Math.min(maxX, this.targetCameraX - dxPixels * worldPerPx));
    this.cameraX = this.targetCameraX;
  }

  fling(vxPixels) {
    const worldPerPx = this.isPortrait ? 0.036 : 0.028 * this.cameraZoom;
    this.cameraVel = -vxPixels * worldPerPx;
  }

  zoomBy(deltaY) {
    if (this.isPortrait) return;
    this.targetZoom = Math.max(0.55, Math.min(1.12, this.targetZoom + deltaY * 0.0008));
    this._updatePanBounds();
  }

  setMouseParallax(nx, ny) {
    this.mouseParallaxX = nx;
    this.mouseParallaxY = ny;
  }

  focusOnRoomX(rx) {
    const wx = ROOM_X_MIN + rx * ROOM_X_SPAN;
    const minX = this.baseCamX - this.maxPan;
    const maxX = this.baseCamX + this.maxPan;
    this.targetCameraX = Math.max(minX, Math.min(maxX, wx));
    this.cameraVel = 0;
  }

  showThought(text, survivorId = null, duration = 5.5) {
    if (!text) return;
    this.floatingThought = {
      text: text.length > 42 ? `${text.slice(0, 42)}…` : text,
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
      periodIndex: 2,
      lightsOn: true,
      powerOn: true,
      barricade: 75,
      windowBoarded: false,
      cabinetChopped: false,
      noise: 8,
      noiseRipples: [],
      stairwellThreat: 0,
      streetZombies: [
        { x: 0.16, dir: 1, alerted: false, seed: 1.1 },
        { x: 0.85, dir: -1, alerted: false, seed: 3.7 }
      ],
      survivors: [
        { id: 'chen', name: '', floor: 1, x: 0.64, targetFloor: 1, targetX: 0.64, task: null, alive: true }
      ],
      selectedSurvivorId: 'chen',
      neighbor: { admitted: false, locked: false, status: 'none', suspicion: 0 },
      activeKnock: null,
      isHoldingBreath: false
    };
    this.render(demoState, t, true);
  }

  render(state, t, isDemo = false) {
    if (Math.abs(this.cameraVel) > 0.008) {
      const minX = this.baseCamX - this.maxPan;
      const maxX = this.baseCamX + this.maxPan;
      this.targetCameraX = Math.max(minX, Math.min(maxX, this.targetCameraX + this.cameraVel));
      this.cameraVel *= 0.88;
    }
    this.cameraX += (this.targetCameraX - this.cameraX) * 0.14;
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * 0.12;
    this._updatePanBounds();

    // Telephoto architectural framing showing full stepped building + noticeboard + dead trees!
    const baseZ = this.isPortrait ? 33.0 : (45.0 * this.cameraZoom);
    const parX = isDemo ? Math.sin(t * 0.22) * 1.1 : (this.isPortrait ? 0 : this.mouseParallaxX * 0.72);
    const parY = isDemo ? Math.cos(t * 0.18) * 0.18 : (this.isPortrait ? 0 : -this.mouseParallaxY * 0.25);
    const camX = this.cameraX + parX;
    const camY = (this.isPortrait ? 4.25 : 4.35) + parY;

    this.camera.position.set(camX, camY, baseZ);
    this.camera.lookAt(this.cameraX + parX * 0.25, 4.10, 0.0);

    this._syncDynamicScene(state, t);
    this._syncPhaseLighting(state, t);
    this._syncCharacters(state, t);

    const targetPhaseVal = state.phase === 'pre' ? 0.0 : state.phase === 'mid' ? 1.0 : 2.0;
    this._phaseSmooth += (targetPhaseVal - this._phaseSmooth) * 0.10;
    const alive = state.survivors.filter(s => s.alive);
    const avgSanity = alive.length ? alive.reduce((a, b) => a + b.sanity, 0) / alive.length : 100;

    this.postUniforms.uTime.value = t;
    this.postUniforms.uPhase.value = this._phaseSmooth;
    this.postUniforms.uSanityFx.value = avgSanity < 38 ? (38 - avgSanity) / 38 : 0.0;

    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);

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
    const plankCount = state.phase === 'pre' ? 0 : Math.max(0, Math.min(4, Math.floor(state.barricade / 25)));
    this.barricadePlanks.forEach((p, idx) => { p.visible = idx < plankCount; });
    this.windowPlanks.forEach((p) => { p.visible = Boolean(state.windowBoarded); });
    this.isolationBolt.visible = Boolean(state.neighbor.locked);

    if (state.phase === 'pre') {
      this.mats.plantLeaf.color.setHex(0x619248);
      this.fernGroup.scale.set(1, 1, 1);
    } else if (state.phase === 'mid') {
      this.mats.plantLeaf.color.setHex(0x7c7840);
      this.fernGroup.scale.set(1, 0.78, 1);
    } else {
      this.mats.plantLeaf.color.setHex(0x4a423a);
      this.fernGroup.scale.set(0.9, 0.45, 0.9);
    }

    const wind = state.phase === 'mid' ? 2.4 : 0.5;
    this.hangingBulbs.forEach((b, idx) => {
      b.rotation.z = Math.sin(t * (1.2 + idx * 0.3) + idx) * 0.035 * wind;
    });
  }

  _syncPhaseLighting(state, t) {
    const phase = state.phase;
    const lit = state.lightsOn && state.powerOn && !state.isHoldingBreath;

    if (phase === 'pre') {
      // Phase 1: Warm nostalgic hazy sunlit afternoon over the old Chinese residential yard
      this.scene.background.setHex(0x968c80);
      this.scene.fog.color.setHex(0x9a9084);
      this.scene.fog.near = 50;
      this.scene.fog.far = 104;
      this.skyMat.color.setHex(0xd8cab8);
      this.ambientLight.color.setHex(0xeadac4);
      this.ambientLight.groundColor.setHex(0x2e2820);
      this.ambientLight.intensity = 0.88;
      this.sunLight.color.setHex(0xffe0ad);
      this.sunLight.intensity = 1.65;
      this.sunLight.position.set(-16, 17, 22);
      this.skylightShaftMat.uniforms.uColor.value.setHex(0xffe4b2);
      this.skylightShaftMat.uniforms.uOpacity.value = 0.20;
      this.streetConeMat.uniforms.uOpacity.value = 0.0;
      this.courtyardLampMat.color.setHex(0x3a3834);
      this.sirenRed.intensity = 0;
      this.sirenBlue.intensity = 0;
      this.rainLines.visible = false;
      this.ashPoints.visible = true;
      this.ashPoints.material.color.setHex(0xffe8c2);
      this.ashPoints.material.opacity = 0.20;
    } else if (phase === 'mid') {
      // Phase 2: Stormy overcast rain + flickering lights + sweeping red/blue emergency sirens!
      this.scene.background.setHex(0x2e3640);
      this.scene.fog.color.setHex(0x323b46);
      this.scene.fog.near = 46;
      this.scene.fog.far = 92;
      this.skyMat.color.setHex(0x5c6876);
      this.ambientLight.color.setHex(0x667486);
      this.ambientLight.groundColor.setHex(0x101012);
      this.ambientLight.intensity = 0.42;
      this.sunLight.color.setHex(0x98aac0);
      this.sunLight.intensity = 0.62;
      this.sunLight.position.set(-12, 18, 20);
      this.skylightShaftMat.uniforms.uColor.value.setHex(0x9ab0cc);
      this.skylightShaftMat.uniforms.uOpacity.value = 0.14;
      const lampOn = Math.sin(t * 17.5) > -0.6;
      this.streetConeMat.uniforms.uColor.value.setHex(0xffc978);
      this.streetConeMat.uniforms.uOpacity.value = lampOn ? 0.22 : 0.02;
      this.courtyardLampMat.color.setHex(lampOn ? 0xffd284 : 0x262420);
      const s = Math.sin(t * 5.2);
      this.sirenRed.intensity = s > 0 ? 28 * s : 0;
      this.sirenBlue.intensity = s < 0 ? 28 * (-s) : 0;
      this.rainLines.visible = true;
      this.ashPoints.visible = false;
    } else {
      // Phase 3: Iconic Codex silver-gray misty overcast sky + deep velvety dark cutaway rooms!
      this.scene.background.setHex(0x889094);
      this.scene.fog.color.setHex(0x8a9296);
      this.scene.fog.near = 47;
      this.scene.fog.far = 94;
      this.skyMat.color.setHex(0xc4cccf);
      this.ambientLight.color.setHex(0x828c92);
      this.ambientLight.groundColor.setHex(0x0c0d0e);
      this.ambientLight.intensity = lit ? 0.56 : 0.20;
      this.sunLight.color.setHex(0xc8d2d8);
      this.sunLight.intensity = lit ? 0.85 : 0.30;
      this.sunLight.position.set(-14, 19, 20);
      this.skylightShaftMat.uniforms.uColor.value.setHex(0xd4dce2);
      this.skylightShaftMat.uniforms.uOpacity.value = 0.20;
      this.streetConeMat.uniforms.uOpacity.value = 0.0;
      this.courtyardLampMat.color.setHex(0x222325);
      this.sirenRed.intensity = 0;
      this.sirenBlue.intensity = 0;
      this.rainLines.visible = false;
      this.ashPoints.visible = true;
      this.ashPoints.material.color.setHex(0xdce2e6);
      this.ashPoints.material.opacity = 0.24;
    }

    // Room lighting vs Blackout Survivor Flashlight (true TWoM Fog-of-War lighting!)
    const flicker = phase === 'mid' && Math.sin(t * 24.3) > 0.86 ? 0.28 : 1.0;
    if (lit) {
      const k = phase === 'pre' ? 1.0 : phase === 'mid' ? 0.76 : 0.62;
      this.roomLight1FW.intensity = 9 * k * flicker;
      this.roomLight1FE.intensity = 7 * k * flicker;
      this.roomLight2FW.intensity = 9 * k * flicker;
      this.roomLight2FE.intensity = 12 * k * flicker;
      this.roomLight3F.intensity = 8 * k * flicker;
      this.stairLight.intensity = 8 * k * flicker;
      this.bulbGlassMat.color.setHex(0xffe4ad);

      this.heroLight.color.setHex(0xffd698);
      this.heroLight.intensity = 13 * k * flicker;
      this.heroLight.position.set(4.8, 4.6, 1.8);
    } else {
      // Power Out / Lights Off: rooms plunge into deep dramatic shadow, ONLY active survivor's lantern/flashlight illuminates!
      this.roomLight1FW.intensity = 0;
      this.roomLight1FE.intensity = 0;
      this.roomLight2FW.intensity = 0;
      this.roomLight2FE.intensity = 0;
      this.roomLight3F.intensity = 0;
      this.stairLight.intensity = phase === 'mid' ? 2.5 : 0;
      this.bulbGlassMat.color.setHex(0x282a2e);

      const active = state.survivors.find(s => s.id === state.selectedSurvivorId && s.alive) || state.survivors.find(s => s.alive);
      if (active && !state.isHoldingBreath) {
        const wPos = this.roomToWorld(active.floor, active.x);
        const candleFlick = 0.9 + Math.sin(t * 15.0) * 0.06 + Math.cos(t * 27.0) * 0.04;
        this.heroLight.color.setHex(0xffe0a8);
        this.heroLight.intensity = 16 * candleFlick;
        this.heroLight.position.set(wPos.x, wPos.y + 1.45, 1.75);
      } else {
        this.heroLight.intensity = 0.3;
      }
    }

    // Weather animation
    if (this.rainLines.visible) {
      const pos = this.rainLines.geometry.attributes.position.array;
      for (let i = 0; i < this.rainSeeds.length; i++) {
        const rs = this.rainSeeds[i];
        const ry = ((rs.y - t * rs.speed) % 15 + 15) % 15;
        const rx = ((rs.x - t * 2.4) % 44 + 66) % 44 - 22;
        pos[i * 6] = rx;
        pos[i * 6 + 1] = ry;
        pos[i * 6 + 3] = rx - 0.24;
        pos[i * 6 + 4] = ry - 0.92;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
    if (this.ashPoints.visible) {
      const pos = this.ashPoints.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += Math.sin(t * 0.7 + i) * 0.004;
        pos[i + 1] -= state.phase === 'pre' ? -0.0025 : 0.011;
        if (pos[i + 1] < 0) pos[i + 1] = 13;
        if (pos[i + 1] > 13) pos[i + 1] = 0;
      }
      this.ashPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  _syncCharacters(state, t) {
    // Playable survivors inside the 3-story building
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

      this._setCharFrame(entry, key === 'su' ? 1 : 0, col, wPos.x, wPos.y, key === 'su' ? 1.05 : 0.80, facing, 1.0);
    }

    // Old Zhou inside 3F Room (behind lockable teal door at X=+1.52!)
    const nb = state.neighbor;
    if (nb.admitted && nb.status === 'inside') {
      const eerie = (nb.truthId === 'latent_infected' && state.day >= 6 && state.periodIndex >= 2) || nb.paranoia >= 55;
      this._setCharFrame(this.charMeshes.zhou, 2, eerie ? 1 : 0, 3.85, FLOOR_Y[2], 0.75, eerie ? -1 : 1, 0.98);
    } else {
      this.charMeshes.zhou.mesh.visible = false;
    }

    // Street / Courtyard Zombies prowling left courtyard & right fence outside!
    let zIdx = 0;
    for (const z of state.streetZombies) {
      if (zIdx >= this.zombieMeshes.length) break;
      const onLeft = zIdx % 2 === 0;
      const zx = onLeft ? (-13.2 + z.x * 5.2) : (10.6 + z.x * 3.2);
      const walkCol = Math.floor(t * (z.alerted ? 4.6 : 2.1) + z.seed) % 2 === 0 ? 2 : 3;
      const facing = z.alerted ? (onLeft ? 1 : -1) : z.dir;
      this._setCharFrame(this.zombieMeshes[zIdx], 2, walkCol, zx, 0.16, 3.6 + (zIdx % 2) * 0.45, facing, 0.96);
      zIdx++;
    }

    // Door knock / stairwell threat lurking right outside 1F entrance!
    const stairCount = state.activeKnock ? 1 : Math.min(2, state.stairwellThreat);
    for (let i = 0; i < stairCount && zIdx < this.zombieMeshes.length; i++) {
      const isHostile = state.activeKnock
        ? ['zombie', 'mimic', 'hostile_human'].includes(state.activeKnock.threatLevel)
        : true;
      const col = isHostile ? (Math.floor(t * 2.4 + i) % 2 === 0 ? 2 : 3) : 0;
      this._setCharFrame(this.zombieMeshes[zIdx], 2, col, -2.55 - i * 0.85, 0.19, 3.2, 1, 0.95);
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
      const sp = this.worldToScreen(wp.x, wp.y + 1.1, wp.z);
      if (!sp.visible) continue;
      const prog = r.age / r.maxAge;
      const radius = 14 + prog * (64 + r.intensity * 1.8);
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

  // Iconic TWoM solid-black circular chalk medallions projected from exact 3D prop coords!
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
      ctx.globalAlpha = hovered ? 1.0 : alertNb ? 0.96 : 0.86;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fillStyle = alertNb ? 'rgba(138, 32, 28, 0.94)' : 'rgba(8, 8, 10, 0.90)';
      ctx.fill();
      ctx.lineWidth = hovered ? 2.2 : 1.6;
      ctx.strokeStyle = hovered ? '#ffffff' : alertNb ? '#f0867e' : 'rgba(242, 238, 228, 0.88)';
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

    for (const sv of state.survivors) {
      if (!sv.alive || !sv.task) continue;
      const wp = this.roomToWorld(sv.floor, sv.x);
      const sp = this.worldToScreen(wp.x, wp.y + 2.1, wp.z);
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
    const sp = this.worldToScreen(wp.x, wp.y + 2.2, wp.z);
    const alpha = Math.min(1, rem * 1.4);

    const ctx = this.oCtx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = this.isPortrait ? '11.5px "Songti SC", serif' : '12.5px "Songti SC", serif';
    const text = this.floatingThought.text;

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
    const trackY = this.h - 114;
    const norm = (this.cameraX - (this.baseCamX - this.maxPan)) / Math.max(1, this.maxPan * 2);
    const thumbW = 28;
    const thumbX = trackX + Math.max(0, Math.min(1, norm)) * (trackW - thumbW);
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
