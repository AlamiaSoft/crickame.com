import * as THREE from 'three';

export type StudioBackdropPreset = 'none' | 'obsidian-chamber' | 'warm-music-studio';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  dispose: () => void;
}

export interface StudioBackdropRig {
  group: THREE.Group;
  update: (elapsed: number, accentHex?: string) => void;
  dispose: () => void;
}

// ============================================================================
// DETERMINISTIC PSEUDO-RANDOM NOISE HELPERS (Zero external dependencies)
// ============================================================================

function hash2D(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi, seed);
  const b = hash2D(xi + 1, yi, seed);
  const c = hash2D(xi, yi + 1, seed);
  const d = hash2D(xi + 1, yi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2D(x * freq, y * freq, seed + i * 19.3) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

function makeCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 1. THREE REUSABLE "GLASSY LOOKS" MATERIAL FACTORIES
// ============================================================================

export interface LuminousGlassOptions {
  color: string;
  emissive: string;
  emissiveIntensity?: number;
  opacity?: number;
  roughness?: number;
  clearcoat?: number;
  fresnelColor?: string;
  fresnelPower?: number;
  fresnelStrength?: number;
  sparkleMap?: THREE.Texture | null;
  isSoftwareGl?: boolean;
}

/**
 * Tier 1 Glass: Luminous Inner-Lit Resin / Gem Glass (Fast — 50+ pieces at 60 FPS).
 * Translucent glossy shell with custom Fresnel glowing rim & internal core glow.
 * Ideal for Domino Spark amber/sapphire resin tiles, Stack Snap Ice blocks, and glowing discs.
 */
export function createLuminousGlassMaterial(
  opts: LuminousGlassOptions
): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial {
  const isSoft = Boolean(opts.isSoftwareGl);
  const mat = isSoft
    ? new THREE.MeshStandardMaterial({
        color: opts.color,
        emissive: opts.emissive,
        emissiveIntensity: opts.emissiveIntensity ?? 0.55,
        roughness: opts.roughness ?? 0.14,
        metalness: 0.06,
        transparent: true,
        opacity: opts.opacity ?? 0.84,
        map: opts.sparkleMap ?? null,
        envMapIntensity: 0.65,
      })
    : new THREE.MeshPhysicalMaterial({
        color: opts.color,
        emissive: opts.emissive,
        emissiveIntensity: opts.emissiveIntensity ?? 0.55,
        roughness: opts.roughness ?? 0.12,
        metalness: 0.04,
        clearcoat: opts.clearcoat ?? 0.92,
        clearcoatRoughness: 0.08,
        reflectivity: 0.95,
        ior: 1.48,
        transparent: true,
        opacity: opts.opacity ?? 0.82,
        map: opts.sparkleMap ?? null,
        envMapIntensity: 0.72,
      });

  // Inject crisp Fresnel edge glow into fragment shader so edges blaze like backlit crystal/resin
  if (!isSoft) {
    const fresnelCol = new THREE.Color(opts.fresnelColor ?? opts.emissive);
    const fresnelPower = opts.fresnelPower ?? 2.35;
    const fresnelStrength = opts.fresnelStrength ?? 0.95;

    mat.userData.fresnelUniforms = {
      uFresnelColor: { value: fresnelCol },
      uFresnelPower: { value: fresnelPower },
      uFresnelStrength: { value: fresnelStrength },
    };

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFresnelColor = mat.userData.fresnelUniforms.uFresnelColor;
      shader.uniforms.uFresnelPower = mat.userData.fresnelUniforms.uFresnelPower;
      shader.uniforms.uFresnelStrength = mat.userData.fresnelUniforms.uFresnelStrength;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uFresnelColor;
        uniform float uFresnelPower;
        uniform float uFresnelStrength;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 fViewDir = normalize(vViewPosition);
        float fRim = pow(1.0 - clamp(abs(dot(normal, fViewDir)), 0.0, 1.0), uFresnelPower);
        totalEmissiveRadiance += uFresnelColor * (fRim * uFresnelStrength);`
      );
    };
    mat.customProgramCacheKey = () => 'arcade_luminous_fresnel_glass_v1';
  }

  return mat;
}

export interface FrostedAcrylicOptions {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  roughness?: number;
  isSoftwareGl?: boolean;
}

/**
 * Tier 2 Glass: Frosted Architectural / Acrylic Glass.
 * Satin-matte translucent glass with crisp specular clearcoat and subtle sheen.
 * Ideal for shatterable walls, handheld shells, ghost previews, and luminous dividers.
 */
export function createFrostedAcrylicMaterial(
  opts: FrostedAcrylicOptions
): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial {
  if (opts.isSoftwareGl) {
    return new THREE.MeshStandardMaterial({
      color: opts.color,
      emissive: opts.emissive ?? '#000000',
      emissiveIntensity: opts.emissiveIntensity ?? 0.18,
      roughness: opts.roughness ?? 0.34,
      metalness: 0.05,
      transparent: true,
      opacity: opts.opacity ?? 0.72,
      envMapIntensity: 0.6,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: opts.color,
    emissive: opts.emissive ?? '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 0.22,
    roughness: opts.roughness ?? 0.32,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    iridescence: 0.28,
    iridescenceIOR: 1.32,
    transparent: true,
    opacity: opts.opacity ?? 0.72,
    envMapIntensity: 0.75,
  });
}

export interface RefractiveHeroGlassOptions {
  color: string;
  attenuationColor?: string;
  emissive?: string;
  emissiveIntensity?: number;
  ior?: number;
  thickness?: number;
  roughness?: number;
  isSoftwareGl?: boolean;
}

/**
 * Tier 3 Glass: True Refractive Hero Glass (Reserve for 1–8 focal objects per scene).
 * Real physical optical transmission + index-of-refraction bending for crystals, jewels, and marbles.
 */
export function createRefractiveHeroGlassMaterial(
  opts: RefractiveHeroGlassOptions
): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial {
  if (opts.isSoftwareGl) {
    return createLuminousGlassMaterial({
      color: opts.color,
      emissive: opts.emissive ?? opts.color,
      emissiveIntensity: opts.emissiveIntensity ?? 0.45,
      opacity: 0.82,
      isSoftwareGl: true,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: opts.color,
    emissive: opts.emissive ?? '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 0.32,
    transmission: 0.84,
    ior: opts.ior ?? 1.54,
    thickness: opts.thickness ?? 1.05,
    attenuationColor: new THREE.Color(opts.attenuationColor ?? opts.color),
    attenuationDistance: 1.4,
    roughness: opts.roughness ?? 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.15,
  });
}

// ============================================================================
// 2. PROCEDURAL HIGH-FIDELITY PBR SURFACE TEXTURE SETS
// ============================================================================

export type FiligreeVariant = 'CYAN' | 'AMBER' | 'GOLD' | 'MAGNET' | 'VELVET';

/**
 * Art-Deco Obsidian Filigree PBR Texture Set (directly inspired by Stack Snap cover art).
 * Glossy pitch-black obsidian etched with glowing neon/gold geometric arches, double borders,
 * diamond crests, and architectural windows.
 */
export function createObsidianFiligreeTextureSet(
  variant: FiligreeVariant,
  primaryHex: string,
  secondaryHex: string,
  baseHex = '#070B14'
): PBRTextureSet {
  const w = 512;
  const h = 256;

  const colorCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');

  for (const c of [colorCanvas, emissiveCanvas, bumpCanvas, roughCanvas]) {
    c.width = w;
    c.height = h;
  }

  const cCtx = colorCanvas.getContext('2d')!;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base obsidian glass-stone fill
  const baseGrad = cCtx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, baseHex);
  baseGrad.addColorStop(0.5, '#090E1B');
  baseGrad.addColorStop(1, '#04070E');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, w, h);

  // Subtle brushed dark metallic micro-streaks in obsidian
  cCtx.save();
  for (let i = 0; i < 48; i++) {
    const y = (i / 48) * h;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.08)';
    cCtx.fillRect(0, y, w, 2);
  }
  cCtx.restore();

  // Emissive starts pure black (only etched lines glow!)
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Bump starts neutral mid-high; etched channels carve slightly recessed
  bCtx.fillStyle = '#B8B8B8';
  bCtx.fillRect(0, 0, w, h);

  // Roughness: obsidian is smooth glossy (#3A3A3A), etched inlays gleam brighter (#1E1E1E)
  rCtx.fillStyle = variant === 'VELVET' ? '#B5B5B5' : variant === 'GOLD' ? '#363636' : '#3E3E3E';
  rCtx.fillRect(0, 0, w, h);

  const drawEtchedStroke = (
    drawPath: (ctx: CanvasRenderingContext2D) => void,
    color: string,
    lineW: number,
    glowMult = 1.0
  ) => {
    // Color channel
    cCtx.save();
    cCtx.strokeStyle = color;
    cCtx.lineWidth = lineW;
    cCtx.lineJoin = 'miter';
    cCtx.beginPath();
    drawPath(cCtx);
    cCtx.stroke();
    cCtx.restore();

    // Emissive channel (crisp bright line + soft inner halo)
    eCtx.save();
    eCtx.strokeStyle = color;
    eCtx.globalAlpha = Math.min(1, 0.35 * glowMult);
    eCtx.lineWidth = lineW * 2.5;
    eCtx.beginPath();
    drawPath(eCtx);
    eCtx.stroke();

    eCtx.globalAlpha = Math.min(1, 0.96 * glowMult);
    eCtx.lineWidth = lineW;
    eCtx.beginPath();
    drawPath(eCtx);
    eCtx.stroke();
    eCtx.restore();

    // Bump & roughness
    bCtx.save();
    bCtx.strokeStyle = '#FFFFFF';
    bCtx.lineWidth = lineW + 2;
    bCtx.beginPath();
    drawPath(bCtx);
    bCtx.stroke();
    bCtx.restore();

    rCtx.save();
    rCtx.strokeStyle = '#181818';
    rCtx.lineWidth = lineW + 1;
    rCtx.beginPath();
    drawPath(rCtx);
    rCtx.stroke();
    rCtx.restore();
  };

  const drawEtchedFill = (
    drawPath: (ctx: CanvasRenderingContext2D) => void,
    color: string,
    glowMult = 0.95
  ) => {
    cCtx.save();
    cCtx.fillStyle = color;
    cCtx.beginPath();
    drawPath(cCtx);
    cCtx.fill();
    cCtx.restore();

    eCtx.save();
    eCtx.fillStyle = color;
    eCtx.globalAlpha = glowMult;
    eCtx.beginPath();
    drawPath(eCtx);
    eCtx.fill();
    eCtx.restore();

    bCtx.save();
    bCtx.fillStyle = '#EAEAEA';
    bCtx.beginPath();
    drawPath(bCtx);
    bCtx.fill();
    bCtx.restore();
  };

  // 1. Crisp double Art-Deco outer frame border
  drawEtchedStroke(
    (ctx) => {
      ctx.rect(14, 16, w - 28, h - 32);
    },
    primaryHex,
    5.5,
    1.1
  );
  drawEtchedStroke(
    (ctx) => {
      ctx.rect(28, 30, w - 56, h - 60);
    },
    secondaryHex,
    2.6,
    0.85
  );

  // 2. Architectural Art-Deco stepped corner brackets
  const corners: [number, number, number, number][] = [
    [28, 30, 1, 1],
    [w - 28, 30, -1, 1],
    [28, h - 30, 1, -1],
    [w - 28, h - 30, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    drawEtchedStroke(
      (ctx) => {
        ctx.moveTo(cx, cy + sy * 34);
        ctx.lineTo(cx + sx * 22, cy + sy * 34);
        ctx.lineTo(cx + sx * 36, cy + sy * 20);
        ctx.lineTo(cx + sx * 36, cy);
      },
      primaryHex,
      3.0,
      0.95
    );
  }

  // 3. Variant-specific Art-Deco centerpiece motif (arches, bullion chevron, coil rings, velvet diamond)
  if (variant === 'CYAN' || variant === 'AMBER') {
    // Twin luminous architectural arches + triple window slits
    const panels = [w * 0.27, w * 0.5, w * 0.73];
    for (let p = 0; p < panels.length; p++) {
      const px = panels[p];
      const isCenter = p === 1;
      const pw = isCenter ? 76 : 56;
      const ph = isCenter ? 128 : 104;
      const topY = h * 0.5 - ph * 0.5;

      drawEtchedStroke(
        (ctx) => {
          ctx.moveTo(px - pw * 0.5, topY + ph);
          ctx.lineTo(px - pw * 0.5, topY + 26);
          ctx.lineTo(px, topY);
          ctx.lineTo(px + pw * 0.5, topY + 26);
          ctx.lineTo(px + pw * 0.5, topY + ph);
        },
        isCenter ? primaryHex : secondaryHex,
        isCenter ? 4.2 : 3.0,
        isCenter ? 1.15 : 0.85
      );

      // Glowing Art-Deco window bars inside each arch
      const bars = isCenter ? [-16, 0, 16] : [-10, 10];
      for (const bx of bars) {
        drawEtchedFill(
          (ctx) => {
            ctx.rect(px + bx - 4, topY + 38, 8, ph - 52);
          },
          isCenter ? primaryHex : secondaryHex,
          isCenter ? 0.95 : 0.72
        );
      }
    }

    // Horizontal stepped bridge rail linking the arches
    drawEtchedStroke(
      (ctx) => {
        ctx.moveTo(32, h * 0.5);
        ctx.lineTo(w * 0.19, h * 0.5);
        ctx.moveTo(w * 0.81, h * 0.5);
        ctx.lineTo(w - 32, h * 0.5);
      },
      primaryHex,
      3.5,
      1.0
    );
  } else if (variant === 'GOLD') {
    // Royal Gold Bullion Vault Filigree (bright gold body with luminous chevron & crown diamond)
    cCtx.fillStyle = 'rgba(245, 158, 11, 0.34)';
    cCtx.fillRect(28, 30, w - 56, h - 60);

    drawEtchedStroke(
      (ctx) => {
        ctx.moveTo(w * 0.5, 42);
        ctx.lineTo(w * 0.66, h * 0.5);
        ctx.lineTo(w * 0.5, h - 42);
        ctx.lineTo(w * 0.34, h * 0.5);
        ctx.closePath();
      },
      primaryHex,
      5.2,
      1.2
    );
    drawEtchedFill(
      (ctx) => {
        ctx.moveTo(w * 0.5, 74);
        ctx.lineTo(w * 0.58, h * 0.5);
        ctx.lineTo(w * 0.5, h - 74);
        ctx.lineTo(w * 0.42, h * 0.5);
        ctx.closePath();
      },
      primaryHex,
      1.0
    );
    for (const side of [-1, 1]) {
      drawEtchedStroke(
        (ctx) => {
          ctx.moveTo(w * 0.5 + side * 105, 58);
          ctx.lineTo(w * 0.5 + side * 145, h * 0.5);
          ctx.lineTo(w * 0.5 + side * 105, h - 58);
          ctx.moveTo(w * 0.5 + side * 145, 58);
          ctx.lineTo(w * 0.5 + side * 185, h * 0.5);
          ctx.lineTo(w * 0.5 + side * 145, h - 58);
        },
        secondaryHex,
        4.0,
        0.95
      );
    }
  } else if (variant === 'MAGNET') {
    // Magnetic Coil Concentric Conduit Rings + Glowing Pulse Lines
    for (const r of [34, 58, 82]) {
      drawEtchedStroke(
        (ctx) => {
          ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
        },
        r === 58 ? primaryHex : secondaryHex,
        r === 58 ? 4.8 : 3.0,
        r === 58 ? 1.2 : 0.9
      );
    }
    drawEtchedFill(
      (ctx) => {
        ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
      },
      primaryHex,
      1.0
    );
    for (const dy of [-34, 0, 34]) {
      drawEtchedStroke(
        (ctx) => {
          ctx.moveTo(42, h * 0.5 + dy);
          ctx.lineTo(w * 0.5 - 98, h * 0.5 + dy);
          ctx.moveTo(w * 0.5 + 98, h * 0.5 + dy);
          ctx.lineTo(w - 42, h * 0.5 + dy);
        },
        primaryHex,
        3.5,
        0.95
      );
    }
  } else {
    // VELVET: Quilted Art-Deco Crimson Diamond Lattice with Glowing Rose Studs
    cCtx.fillStyle = 'rgba(136, 19, 55, 0.42)';
    cCtx.fillRect(28, 30, w - 56, h - 60);
    const cols = 5;
    const step = (w - 96) / cols;
    for (let i = 0; i < cols; i++) {
      const cx = 48 + (i + 0.5) * step;
      drawEtchedStroke(
        (ctx) => {
          ctx.moveTo(cx, 48);
          ctx.lineTo(cx + step * 0.44, h * 0.5);
          ctx.lineTo(cx, h - 48);
          ctx.lineTo(cx - step * 0.44, h * 0.5);
          ctx.closePath();
        },
        secondaryHex,
        3.2,
        0.92
      );
      drawEtchedFill(
        (ctx) => {
          ctx.arc(cx, h * 0.5, 7, 0, Math.PI * 2);
        },
        primaryHex,
        1.0
      );
    }
  }

  const map = makeCanvasTexture(colorCanvas, true);
  const emissiveMap = makeCanvasTexture(emissiveCanvas, true);
  const bumpMap = makeCanvasTexture(bumpCanvas, false);
  const roughnessMap = makeCanvasTexture(roughCanvas, false);

  return {
    map,
    emissiveMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      emissiveMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Tactile Cleft Dark Slate Stone PBR Texture Set (directly inspired by Domino Spark cover art).
 * Natural fractured stone layers, subtle grain, bump height map, and realistic roughness map
 * so domino light pools and golden soundwaves graze across stone ridges!
 */
export function createCleftSlateTextureSet(
  innerHex: string,
  outerHex: string,
  rimHex: string,
  dotHex: string,
  seed = 11
): PBRTextureSet {
  const w = 1024;
  const h = 640;

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  for (const c of [colorCanvas, bumpCanvas, roughCanvas]) {
    c.width = w;
    c.height = h;
  }

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cInner = new THREE.Color(innerHex);
  const cOuter = new THREE.Color(outerHex);

  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);

  // Sample at half-res bilinear grid for instant fast startup (~15ms) while retaining sharp cleft strata
  const hw = w >> 1;
  const hh = h >> 1;
  const heightGrid = new Float32Array(hw * hh);

  for (let y = 0; y < hh; y++) {
    const ny = y / hh;
    for (let x = 0; x < hw; x++) {
      const nx = x / hw;
      // Anisotropic stretched noise mimics real cleft slate rock strata
      const strata = fbm2D(nx * 5.8, ny * 11.5, seed, 4);
      const ridge = Math.abs(fbm2D(nx * 14.0, ny * 14.0, seed + 51, 3) - 0.5) * 2.0;
      const fine = hash2D(x, y, seed + 99) * 0.12;
      // Stepped slate cleft shelves
      const shelf = Math.floor(strata * 5.5) / 5.5;
      heightGrid[y * hw + x] = Math.max(0, Math.min(1, strata * 0.52 + shelf * 0.24 + ridge * 0.16 + fine));
    }
  }

  for (let y = 0; y < h; y++) {
    const gy = Math.min(hh - 1, y >> 1);
    const dy = (y / h - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const gx = Math.min(hw - 1, x >> 1);
      const dx = (x / w - 0.5) * 2;
      const rad = Math.min(1, Math.hypot(dx * 0.92, dy * 1.05));
      const hVal = heightGrid[gy * hw + gx];

      // Mix theme inner/outer stone tones modulated by natural cleft elevation
      const mixT = Math.pow(rad, 1.35);
      const rBase = THREE.MathUtils.lerp(cInner.r, cOuter.r, mixT);
      const gBase = THREE.MathUtils.lerp(cInner.g, cOuter.g, mixT);
      const bBase = THREE.MathUtils.lerp(cInner.b, cOuter.b, mixT);

      const shade = 0.72 + hVal * 0.48;
      const idx = (y * w + x) * 4;

      cImg.data[idx] = Math.min(255, Math.floor(rBase * shade * 255));
      cImg.data[idx + 1] = Math.min(255, Math.floor(gBase * shade * 255));
      cImg.data[idx + 2] = Math.min(255, Math.floor(bBase * shade * 255));
      cImg.data[idx + 3] = 255;

      const bByte = Math.min(255, Math.floor(hVal * 255));
      bImg.data[idx] = bByte;
      bImg.data[idx + 1] = bByte;
      bImg.data[idx + 2] = bByte;
      bImg.data[idx + 3] = 255;

      // Higher slate facets are slightly smoother (catch subtle grazing glints); cracks are rougher
      const rByte = Math.min(255, Math.max(95, Math.floor((0.88 - hVal * 0.34) * 255)));
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Add subtle carved natural slate seam lines (like real split architectural stone tiles)
  cCtx.save();
  bCtx.save();
  for (const frac of [0.33, 0.67]) {
    const sx = w * frac;
    cCtx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.moveTo(sx, 20);
    cCtx.lineTo(sx, h - 20);
    cCtx.stroke();

    bCtx.strokeStyle = '#181818';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(sx, 20);
    bCtx.lineTo(sx, h - 20);
    bCtx.stroke();
  }
  cCtx.restore();
  bCtx.restore();

  // Subtle precision placement dot matrix + double brass inlay border
  cCtx.save();
  cCtx.fillStyle = dotHex;
  const step = 32;
  for (let x = step; x < w; x += step) {
    for (let y = step; y < h; y += step) {
      cCtx.beginPath();
      cCtx.arc(x, y, 1.5, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  cCtx.strokeStyle = rimHex;
  cCtx.lineWidth = 2.6;
  cCtx.strokeRect(18, 18, w - 36, h - 36);
  cCtx.globalAlpha = 0.45;
  cCtx.lineWidth = 1.2;
  cCtx.strokeRect(26, 26, w - 52, h - 52);
  cCtx.restore();

  const map = makeCanvasTexture(colorCanvas, true);
  const bumpMap = makeCanvasTexture(bumpCanvas, false);
  const roughnessMap = makeCanvasTexture(roughCanvas, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Brushed Machined Titanium / Steel PBR Texture Set (radial for circular turntables!).
 */
export function createBrushedMetalTextureSet(baseHex = '#1F2937', radial = true): PBRTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  for (const c of [colorCanvas, bumpCanvas, roughCanvas]) {
    c.width = size;
    c.height = size;
  }

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, size, size);

  if (radial) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    // Concentric lathe-turned machined grooves
    for (let r = 8; r < size * 0.5; r += 2.2) {
      const n = hash2D(r, 3.1, 7);
      cCtx.strokeStyle = n > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.08)';
      cCtx.lineWidth = 1.2;
      cCtx.beginPath();
      cCtx.arc(cx, cy, r, 0, Math.PI * 2);
      cCtx.stroke();

      const bTone = Math.floor(110 + n * 45);
      bCtx.strokeStyle = `rgb(${bTone},${bTone},${bTone})`;
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.arc(cx, cy, r, 0, Math.PI * 2);
      bCtx.stroke();

      const rTone = Math.floor(65 + n * 48);
      rCtx.strokeStyle = `rgb(${rTone},${rTone},${rTone})`;
      rCtx.lineWidth = 1.4;
      rCtx.beginPath();
      rCtx.arc(cx, cy, r, 0, Math.PI * 2);
      rCtx.stroke();
    }
  } else {
    for (let y = 0; y < size; y += 2) {
      const n = hash2D(y, 1.7, 13);
      cCtx.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
      cCtx.fillRect(0, y, size, 1.5);
    }
  }

  const map = makeCanvasTexture(colorCanvas, true);
  const bumpMap = makeCanvasTexture(bumpCanvas, false);
  const roughnessMap = makeCanvasTexture(roughCanvas, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Suspended luminous resin sparkle & filament map for inner-lit glass dominoes & gems.
 */
export function createInternalSparkleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Clean luminous base so material color tint passes cleanly at full brightness
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.5, '#E2E8F0');
  grad.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Delicate internal resin light threads & bright pinpoint sparkles
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const x = hash2D(i, 1.3, 41) * size;
    const y = hash2D(i, 7.9, 41) * size;
    const r = 1.4 + hash2D(i, 3.7, 41) * 4.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return makeCanvasTexture(canvas, true);
}

// ============================================================================
// 3. REUSABLE OPTICAL FX TEXTURES (Light Pools, Feathered Ripples, Streaks)
// ============================================================================

/** Soft Gaussian additive light pool decal for bounced surface illumination */
export function createSoftLightPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.52)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Multi-band Gaussian soft-feathered concentric acoustic soundwave ripple */
export function createFeatheredRippleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.5);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.14)');
  grad.addColorStop(0.46, 'rgba(255,255,255,0.03)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.96)');
  grad.addColorStop(0.9, 'rgba(255,255,255,0.34)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Tapered glowing energy comet streak for whipped blocks, pucks, and dashes */
export function createSpeedStreakTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const horiz = ctx.createLinearGradient(0, 0, w, 0);
  horiz.addColorStop(0, 'rgba(255,255,255,0)');
  horiz.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  horiz.addColorStop(0.88, 'rgba(255,255,255,0.98)');
  horiz.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, w, h);

  // Soft vertical Gaussian fade mask
  ctx.globalCompositeOperation = 'destination-in';
  const vert = ctx.createLinearGradient(0, 0, 0, h);
  vert.addColorStop(0, 'rgba(255,255,255,0)');
  vert.addColorStop(0.32, 'rgba(255,255,255,0.65)');
  vert.addColorStop(0.5, 'rgba(255,255,255,1)');
  vert.addColorStop(0.68, 'rgba(255,255,255,0.65)');
  vert.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft volumetric vertical spotlight cone texture */
export function createVolumetricShaftTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.16, 12, w * 0.5, h * 0.48, w * 0.52);
  grad.addColorStop(0, 'rgba(255,255,255,0.46)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fade bottom softly
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(255,255,255,0.9)');
  fade.addColorStop(0.7, 'rgba(255,255,255,0.55)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 4. REUSABLE ARCHITECTURAL STUDIO BACKDROP PRESETS
// ============================================================================

export function createArcadeStudioBackdrop(preset: StudioBackdropPreset): StudioBackdropRig | null {
  if (preset === 'none') return null;

  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackT = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  let shaftMat: THREE.MeshBasicMaterial | null = null;
  let motePoints: THREE.Points | null = null;
  let warmGlowMats: THREE.MeshBasicMaterial[] = [];

  if (preset === 'obsidian-chamber') {
    // Moody architectural industrial chamber behind the tower (matches Stack Snap card art!)
    const pillarMat = trackM(
      new THREE.MeshStandardMaterial({
        color: '#0D1322',
        roughness: 0.58,
        metalness: 0.45,
      })
    );
    const pillarGeo = trackG(new THREE.BoxGeometry(2.6, 26, 2.6));
    const strutGeo = trackG(new THREE.BoxGeometry(1.1, 14, 1.1));
    const amberStripMat = trackM(
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.45,
        toneMapped: false,
      })
    );
    warmGlowMats.push(amberStripMat);

    const pillarX = [-12.5, -7.8, 7.8, 12.5];
    for (let i = 0; i < pillarX.length; i++) {
      const px = pillarX[i];
      const pz = Math.abs(px) > 10 ? -9.5 : -13.5;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(px, 9.5, pz);
      group.add(p);

      // Subtle warm amber vertical architectural accent strip on outer chamber walls
      if (Math.abs(px) > 10) {
        const strip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 13, 0.2)), amberStripMat);
        strip.position.set(px + (px < 0 ? 1.35 : -1.35), 4.2, pz + 1.25);
        group.add(strip);

        const strut = new THREE.Mesh(strutGeo, pillarMat);
        strut.position.set(px + (px < 0 ? 2.6 : -2.6), 2.5, pz + 0.6);
        strut.rotation.z = px < 0 ? -0.45 : 0.45;
        group.add(strut);
      }
    }

    // Soft vertical volumetric spotlight shaft descending behind the tower
    const shaftTex = trackT(createVolumetricShaftTexture());
    shaftMat = trackM(
      new THREE.MeshBasicMaterial({
        map: shaftTex,
        color: '#38BDF8',
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const shaft = new THREE.Mesh(trackG(new THREE.PlaneGeometry(11, 22)), shaftMat);
    shaft.position.set(0, 8.8, -5.8);
    group.add(shaft);

    // Subtle warm horizon bounce accents on far left & right chamber walls
    const poolTex = trackT(createSoftLightPoolTexture());
    for (const sx of [-10.8, 10.8]) {
      const warmMat = trackM(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: '#F59E0B',
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      warmGlowMats.push(warmMat);
      const glow = new THREE.Mesh(trackG(new THREE.PlaneGeometry(7.5, 7.5)), warmMat);
      glow.position.set(sx, 2.2, -9.6);
      group.add(glow);
    }

    // Subtle drifting luminous studio dust motes
    const moteCount = 36;
    const posArr = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      posArr[i * 3] = (hash2D(i, 1, 71) - 0.5) * 22;
      posArr[i * 3 + 1] = hash2D(i, 2, 71) * 14 + 0.5;
      posArr[i * 3 + 2] = -3.8 - hash2D(i, 3, 71) * 8;
    }
    const moteGeo = trackG(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const moteMat = trackM(
      new THREE.PointsMaterial({
        map: poolTex,
        color: '#93C5FD',
        size: 0.2,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    motePoints = new THREE.Points(moteGeo, moteMat);
    group.add(motePoints);
  } else if (preset === 'warm-music-studio') {
    // Cozy warm acoustic music-studio surround behind the Domino Spark walnut tabletop!
    const poolTex = trackT(createSoftLightPoolTexture());

    // Compact, subtle desk-lamp warm accents (kept strictly behind the board with zero washout!)
    const lampSpots: [number, number, number, string, number][] = [
      [-13.2, 0.9, -11.0, '#D97706', 4.6],
      [-4.4, 1.1, -11.4, '#D97706', 4.2],
      [13.4, 0.8, -10.8, '#0284C7', 4.4],
    ];
    for (const [lx, ly, lz, hex, size] of lampSpots) {
      const m = trackM(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: hex,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      warmGlowMats.push(m);
      const quad = new THREE.Mesh(trackG(new THREE.PlaneGeometry(size, size)), m);
      quad.position.set(lx, ly, lz);
      quad.rotation.x = -0.35;
      group.add(quad);
    }

    // Stylized silhouette studio props resting on the walnut desk behind the board
    const darkPropMat = trackM(
      new THREE.MeshStandardMaterial({
        color: '#171312',
        roughness: 0.55,
        metalness: 0.28,
      })
    );
    const lampShadeMat = trackM(
      new THREE.MeshStandardMaterial({
        color: '#FDE68A',
        emissive: '#D97706',
        emissiveIntensity: 0.62,
        roughness: 0.55,
      })
    );

    // Two warm glowing tabletop studio lamps flanking the far back corners
    const lampGeo = trackG(new THREE.CylinderGeometry(0.56, 0.66, 1.4, 20));
    const lampBaseGeo = trackG(new THREE.CylinderGeometry(0.46, 0.54, 0.35, 18));
    for (const lx of [-13.2, -4.4]) {
      const shade = new THREE.Mesh(lampGeo, lampShadeMat);
      shade.position.set(lx, 0.85, -10.8);
      group.add(shade);
      const base = new THREE.Mesh(lampBaseGeo, darkPropMat);
      base.position.set(lx, -0.1, -10.8);
      group.add(base);
    }

    // Minimalist backlit synth keyboard & audio console silhouettes along the rear right/left
    const consoleMesh = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.6, 0.55, 3.2)), darkPropMat);
    consoleMesh.position.set(-8.6, -0.55, -10.4);
    consoleMesh.rotation.y = 0.14;
    group.add(consoleMesh);

    const synthBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.8, 0.5, 2.8)), darkPropMat);
    synthBody.position.set(11.6, -0.55, -9.8);
    synthBody.rotation.y = -0.22;
    group.add(synthBody);

    // Crisp glowing LED console indicator dots (subtle atmospheric depth)
    const ledDotGeo = trackG(new THREE.BoxGeometry(0.15, 0.08, 0.15));
    const cyanLedMat = trackM(
      new THREE.MeshBasicMaterial({ color: '#38BDF8' })
    );
    const amberLedMat = trackM(
      new THREE.MeshBasicMaterial({ color: '#FBBF24' })
    );
    for (let i = 0; i < 6; i++) {
      const led = new THREE.Mesh(ledDotGeo, i % 2 === 0 ? cyanLedMat : amberLedMat);
      led.position.set(-10.4 + i * 0.72, -0.22, -9.7);
      group.add(led);
    }
  }

  return {
    group,
    update: (elapsed: number, accentHex?: string) => {
      if (shaftMat) {
        if (accentHex) shaftMat.color.set(accentHex);
        shaftMat.opacity = 0.18 + Math.sin(elapsed * 1.4) * 0.03;
      }
      if (motePoints) {
        motePoints.position.y = Math.sin(elapsed * 0.45) * 0.42;
      }
      for (let i = 0; i < warmGlowMats.length; i++) {
        warmGlowMats[i].opacity = 0.13 + Math.sin(elapsed * 1.1 + i * 1.3) * 0.025;
      }
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
