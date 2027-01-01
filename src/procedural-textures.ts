import * as THREE from "three";

// Hash determinista rápido para texturas procedurales sin dependencias externas (100% compatible con swangle/CPU)
function tileHash(ix: number, iy: number, period: number, seed: number): number {
  const wx = ((ix % period) + period) % period;
  const wy = ((iy % period) + period) % period;
  const s = Math.sin(wx * 127.1 + wy * 311.7 + seed * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Ruido de valor 2D perfectamente repetible (seamless tileable)
function tileValueNoise(
  u: number,
  v: number,
  freq: number,
  seed: number,
): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = tileHash(ix, iy, freq, seed);
  const b = tileHash(ix + 1, iy, freq, seed);
  const c = tileHash(ix, iy + 1, freq, seed);
  const d = tileHash(ix + 1, iy + 1, freq, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function tileFbm(u: number, v: number, baseFreq: number, seed: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = baseFreq;
  for (let i = 0; i < 4; i++) {
    sum += amp * tileValueNoise(u, v, freq, seed + i * 19.3);
    freq *= 2;
    amp *= 0.5;
  }
  return sum;
}

export interface ProceduralTextureSet {
  readonly map: THREE.DataTexture;
  readonly bumpMap: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  readonly dispose: () => void;
}

// Mezcla de texturas orgánicas para montañas y caldera:
// combina fibra de pasto/musgo + estrías de roca volcánica + grano mineral fino sobre los vertexColors
export function createTerrainTextureBlend(repeat = 18): ProceduralTextureSet {
  const size = 256;
  const colorData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Capa 1: parches orgánicos de musgo y follaje (escala media)
      const mossPatch = tileFbm(u, v, 8, 1.7);
      // Capa 2: estrías/estratos minerales de roca volcánica erosionada
      const strata = tileFbm(u * 1.0, (v * 2.0) % 1, 12, 11.4);
      // Capa 3: micro-grano fino de tierra/pasto
      const microGrain = tileValueNoise(u, v, 64, 27.9);
      // Capa 4: pequeñas vetas/grietas sutiles
      const crackRaw = Math.abs(tileValueNoise(u, v, 16, 43.2) * 2 - 1);
      const crack = crackRaw < 0.14 ? 1 - crackRaw / 0.14 : 0;

      // Mezcla luminosa centrada cerca del blanco (0.84..1.05) para enriquecer vertexColors sin oscurecer la paleta
      const blend =
        0.87 +
        (mossPatch - 0.5) * 0.22 +
        (strata - 0.5) * 0.14 +
        (microGrain - 0.5) * 0.1 -
        crack * 0.1;

      // Ligero matiz cálido en zonas rocosas y fresco en zonas de musgo
      const r = THREE.MathUtils.clamp(
        Math.round((blend + (strata - 0.5) * 0.05) * 255),
        175,
        255,
      );
      const g = THREE.MathUtils.clamp(
        Math.round((blend + (mossPatch - 0.5) * 0.05) * 255),
        178,
        255,
      );
      const b = THREE.MathUtils.clamp(
        Math.round((blend - (strata - 0.5) * 0.04) * 255),
        168,
        250,
      );

      colorData[idx] = r;
      colorData[idx + 1] = g;
      colorData[idx + 2] = b;
      colorData[idx + 3] = 255;

      // Mapa de relieve (bump): combina strata + micrograno - grietas
      const bumpVal = THREE.MathUtils.clamp(
        Math.round(
          (0.45 * strata + 0.35 * mossPatch + 0.2 * microGrain - crack * 0.28) *
            255,
        ),
        0,
        255,
      );
      bumpData[idx] = bumpVal;
      bumpData[idx + 1] = bumpVal;
      bumpData[idx + 2] = bumpVal;
      bumpData[idx + 3] = 255;

      // Mapa de rugosidad: pasto/roca ligeramente satinada (0.76) vs tierra seca mate (0.98)
      const roughVal = THREE.MathUtils.clamp(
        Math.round((0.76 + (1 - mossPatch) * 0.16 + crack * 0.08) * 255),
        185,
        252,
      );
      roughData[idx] = roughVal;
      roughData[idx + 1] = roughVal;
      roughData[idx + 2] = roughVal;
      roughData[idx + 3] = 255;
    }
  }

  const configure = (data: Uint8Array, isSRGB: boolean) => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(colorData, true);
  const bumpMap = configure(bumpData, false);
  const roughnessMap = configure(roughData, false);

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

// Mezcla de texturas para el agua del Lago de Coatepeque: micro-ondas + cáusticas sutiles + brillo solar
export function createWaterTextureBlend(repeat = 11): ProceduralTextureSet {
  const size = 256;
  const colorData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Ondas cruzadas suaves + micro-rizos del viento sobre el lago
      const waveA = tileFbm(u, (v * 1.5) % 1, 10, 5.2);
      const waveB = tileFbm((u * 1.5) % 1, v, 14, 17.8);
      const ripple = 0.55 * waveA + 0.45 * waveB;
      // Red sutil de cáusticas luminosas
      const caustic = Math.pow(Math.max(0, 1 - Math.abs(waveA * 2 - 1) * 2.2), 2);

      const lum = THREE.MathUtils.clamp(
        0.92 + (ripple - 0.5) * 0.14 + caustic * 0.1,
        0.84,
        1.0,
      );
      const r = Math.round(lum * 246);
      const g = Math.round(lum * 253);
      const b = Math.round(lum * 255);

      colorData[idx] = r;
      colorData[idx + 1] = g;
      colorData[idx + 2] = b;
      colorData[idx + 3] = 255;

      const bumpVal = THREE.MathUtils.clamp(Math.round(ripple * 255), 0, 255);
      bumpData[idx] = bumpVal;
      bumpData[idx + 1] = bumpVal;
      bumpData[idx + 2] = bumpVal;
      bumpData[idx + 3] = 255;

      // Brillo especular variado en las crestas de las micro-olas
      const roughVal = THREE.MathUtils.clamp(
        Math.round((0.12 + (1 - caustic) * 0.18 + (1 - ripple) * 0.1) * 255),
        24,
        125,
      );
      roughData[idx] = roughVal;
      roughData[idx + 1] = roughVal;
      roughData[idx + 2] = roughVal;
      roughData[idx + 3] = 255;
    }
  }

  const configure = (data: Uint8Array, isSRGB: boolean) => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(colorData, true);
  const bumpMap = configure(bumpData, false);
  const roughnessMap = configure(roughData, false);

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
