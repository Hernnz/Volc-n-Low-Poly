import * as THREE from "three";

// Paleta afinada para el acabado cinematográfico low-poly de Coatepeque
export const PALETTE = {
  skyZenith: "#5D97C6",
  skyMid: "#94C0DE",
  skyHorizon: "#E3EFF2",
  fog: "#DAE9EE",
  cloud: "#FFFFFF",
  cloudShade: "#AEC7DA",
  waterBright: "#72AEC1",
  waterShallow: "#5696A8",
  waterMid: "#3E7D91",
  waterDeep: "#265A6B",
  waterPulse: "#2EA89C",
  foam: "#EBF4F6",
  sand: "#C9B791",
  road: "#CDB386",
  cliffDirt: "#A3987B",
  stone: "#8B8C7E",
  meadowSun: "#9DA668",
  grassSun: "#8A9758",
  oliveLight: "#71824B",
  oliveMid: "#55683B",
  oliveDark: "#3E502C",
  foliageDeep: "#2C3B20",
  trunk: "#5E482E",
  woodDock: "#7A6143",
  houseWall: "#F0ECE3",
  roofWarm: "#A85E43",
  roofWood: "#7A5E45",
  roofSlate: "#67727A",
  volcanoPeak: "#95A8B2",
  volcanoMid: "#7F968E",
  volcanoBase: "#8B9C7A",
  pinRed: "#D42E28",
  pinDark: "#991B1B",
  sunWarm: "#FFF6E5",
  fillCool: "#A6CBE3",
} as const;

export const WATER_LEVEL = 0.0;
// Isla Teopán ubicada en la bahía centro-derecha del lago (como en tu imagen de referencia del lago)
export const ISLAND_POS: readonly [number, number] = [2.45, -0.95];
export const ISLAND_RADIUS_X = 1.58;
export const ISLAND_RADIUS_Z = 1.38;
// Pin rojo flotando sobre el centro del lago
export const PIN_POS: readonly [number, number] = [0.0, 0.35];

// Barrera sólida de Isla Teopán: impide que cualquier embarcación, moto acuática o nadador atraviese la isla
export function keepOutsideIsland(
  x: number,
  z: number,
  margin = 0.45,
): { x: number; z: number } {
  const rx = ISLAND_RADIUS_X + margin;
  const rz = ISLAND_RADIUS_Z + margin;
  const dx = x - ISLAND_POS[0];
  const dz = z - ISLAND_POS[1];
  const nx = dx / rx;
  const nz = dz / rz;
  const distSq = nx * nx + nz * nz;
  if (distSq >= 1) return { x, z };

  const dist = Math.max(0.0001, Math.sqrt(distSq));
  return {
    x: ISLAND_POS[0] + (nx / dist) * rx,
    z: ISLAND_POS[1] + (nz / dist) * rz,
  };
}

// Hash 2D determinista (0..1)
export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Value noise suave 2D
export function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Fractional Brownian Motion (fBM)
export function fbm(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise(x * freq, y * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.5;
  }
  return value;
}

// Ridged noise para crestas volcánicas afiladas y barrancos
export function ridgedFbm(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise(x * freq, y * freq) * 2 - 1;
    const ridge = 1 - Math.abs(n);
    value += ridge * ridge * amp;
    freq *= 2.1;
    amp *= 0.48;
  }
  return value;
}

// Silueta real alargada y orgánica del Lago de Coatepeque (igual a tu imagen de referencia del lago):
// eje largo casi norte-sur (~9.4), ancho este-oeste (~5.9), cintura/península en el costado derecho y bahía amplia al sur
export function getCoastRadius(angle: number): number {
  const majorAxis = 9.4; // eje largo N-S / NNE-SSW
  const minorAxis = 5.85; // eje ancho E-W
  const phi0 = -1.38; // ligeramente inclinado NNE-SSW
  const d = angle - phi0;

  const ellipseR =
    (majorAxis * minorAxis) /
    Math.hypot(minorAxis * Math.cos(d), majorAxis * Math.sin(d));

  // Península pronunciada en el costado derecho (entre la isla y la bahía sur)
  const rightPenDiff = Math.atan2(Math.sin(angle - 0.32), Math.cos(angle - 0.32));
  const rightPeninsula = -Math.exp(-Math.pow(rightPenDiff / 0.34, 2)) * 1.45;

  // Entrante orgánica en el costado izquierdo
  const leftPenDiff = Math.atan2(Math.sin(angle - 2.65), Math.cos(angle - 2.65));
  const leftPeninsula = -Math.exp(-Math.pow(leftPenDiff / 0.36, 2)) * 1.1;

  // Bahía abierta al sur-sureste y al suroeste
  const southBayDiff = Math.atan2(Math.sin(angle - 1.55), Math.cos(angle - 1.55));
  const southBay = Math.exp(-Math.pow(southBayDiff / 0.55, 2)) * 0.65;

  const organicRipples =
    Math.sin(angle * 3 + 0.4) * 0.32 +
    Math.cos(angle * 5 - 0.8) * 0.22 +
    Math.sin(angle * 7 + 1.3) * 0.12;

  return Math.max(4.2, ellipseR + rightPeninsula + leftPeninsula + southBay + organicRipples);
}

// Altura de la caldera en cualquier punto (x, z)
export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const coastR = getCoastRadius(angle);
  const relDist = dist - coastR;

  const macro = fbm(x * 0.15 + 3.1, z * 0.15 - 1.7, 3);
  const ridges = ridgedFbm(x * 0.28 - 2.4, z * 0.28 + 4.2, 4);
  const detail = fbm(x * 0.72, z * 0.72, 2) * 0.14;

  // Cuenca submarina profunda del lago (espacio amplio para las ruinas sumergidas)
  if (relDist < 0) {
    const depthT = Math.min(1, -relDist / 2.4);
    return -0.06 - depthT * depthT * 3.15 + macro * 0.1;
  }

  // Valle frontal abierto (z > 1.0) para mostrar carretera, pueblo, arroyo y praderas;
  // laterales y fondo con paredes dramáticas de caldera
  const frontOpening = THREE.MathUtils.clamp((z - 1.0) / 7.8, 0, 1);
  const sideBoost = THREE.MathUtils.clamp(Math.abs(x) / 5.4, 0.22, 1.0);
  const wallStrength = Math.max(1 - frontOpening * 0.9, sideBoost * 0.85);

  // Pequeña depresión del arroyo que baja por el centro del valle frontal
  const creekCenterX = -0.35 + Math.sin(z * 0.45) * 0.55;
  const creekCut =
    z > coastR - 0.2 && z < 11.5
      ? Math.exp(-Math.pow((x - creekCenterX) / 0.55, 2)) * 0.22
      : 0;

  // Playa y terraza costera suave
  const shelfWidth = 1.35 + frontOpening * 2.8;
  const shoreShelf =
    Math.min(1, relDist / shelfWidth) * (0.26 + frontOpening * 0.16);

  // Anillo principal de crestas de la caldera
  const rimCenter = 2.75 + frontOpening * 3.8;
  const rimWidth = 2.25 + frontOpening * 1.5;
  const rimProfile = Math.exp(
    -Math.pow((relDist - rimCenter) / rimWidth, 2),
  );

  // Transición hacia las praderas exteriores detrás de la caldera
  const outerSlope =
    relDist > rimCenter
      ? Math.max(0.22, 1 - (relDist - rimCenter) * 0.06)
      : 1;

  const ridgeHeight =
    rimProfile *
    (0.68 + wallStrength * 2.45) *
    (0.52 + ridges * 0.86) *
    outerSlope;

  // Lomas suaves en primer plano + cresta rocosa de mirador al centro-derecha (como el video)
  const farFrontHills =
    z > 7.2 && relDist > 3.4
      ? Math.min(1.5, (relDist - 3.4) * 0.24) * (0.55 + ridges * 0.65)
      : 0;

  // Mirador elevado en primer plano desplazado fuera de la nueva orilla sur alargada
  const ridgeCenterX = 2.0 - Math.max(0, 17.5 - z) * 0.08;
  const overlookRidge =
    z > 11.2 && z < 22.5
      ? Math.exp(-Math.pow((x - ridgeCenterX) / 3.0, 2)) *
        Math.exp(-Math.pow((z - 15.6) / 3.8, 2)) *
        (2.65 + ridges * 0.75)
      : 0;

  return Math.max(
    0.01,
    0.03 +
      shoreShelf +
      ridgeHeight +
      farFrontHills +
      overlookRidge +
      macro * (0.14 + wallStrength * 0.18) +
      detail * (0.45 + wallStrength * 0.55) -
      creekCut,
  );
}

// Simulación determinista de erosión hidráulica por gotas de lluvia sobre las laderas de la caldera
function runHydraulicErosion(
  heights: Float32Array,
  erosionMap: Float32Array,
  sedimentMap: Float32Array,
  gridW: number,
  size: number,
): void {
  const numDroplets = 4200;
  const maxSteps = 38;
  const inertia = 0.32;
  const sedimentCapacityFactor = 3.8;
  const minSedimentCapacity = 0.012;
  const erodeSpeed = 0.34;
  const depositSpeed = 0.28;
  const evaporateSpeed = 0.035;
  const gravity = 4.0;
  const halfSize = size * 0.5;
  const cellScale = (gridW - 1) / size;

  const getIndex = (ix: number, iz: number) => iz * gridW + ix;

  const sampleHeightAndGrad = (gx: number, gz: number) => {
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;

    const h00 = heights[getIndex(ix, iz)];
    const h10 = heights[getIndex(ix + 1, iz)];
    const h01 = heights[getIndex(ix, iz + 1)];
    const h11 = heights[getIndex(ix + 1, iz + 1)];

    const gradX = (h10 - h00) * (1 - fz) + (h11 - h01) * fz;
    const gradZ = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;
    const h =
      h00 * (1 - fx) * (1 - fz) +
      h10 * fx * (1 - fz) +
      h01 * (1 - fx) * fz +
      h11 * fx * fz;
    return { h, gradX, gradZ };
  };

  for (let d = 0; d < numDroplets; d++) {
    // Sembrar gotas concentradas en las paredes y crestas de la caldera (sin tocar el fondo del lago)
    let gx = 4 + hash2(d * 1.37, 7.19) * (gridW - 9);
    let gz = 4 + hash2(d * 2.91, 13.43) * (gridW - 9);
    const wx = gx / cellScale - halfSize;
    const wz = gz / cellScale - halfSize;
    const startH = heights[getIndex(Math.floor(gx), Math.floor(gz))];
    if (startH < 0.85 || Math.hypot(wx, wz) > halfSize * 0.92) continue;

    let dirX = 0;
    let dirZ = 0;
    let speed = 1.0;
    let water = 1.0;
    let sediment = 0.0;

    for (let step = 0; step < maxSteps; step++) {
      const ix = Math.floor(gx);
      const iz = Math.floor(gz);
      if (ix < 2 || ix >= gridW - 3 || iz < 2 || iz >= gridW - 3) break;

      const { h: hOld, gradX, gradZ } = sampleHeightAndGrad(gx, gz);
      // Proteger la playa plana y el fondo submarino (donde están casas, muelles y ruinas)
      if (hOld < 0.58) break;

      dirX = dirX * inertia - gradX * (1 - inertia);
      dirZ = dirZ * inertia - gradZ * (1 - inertia);
      const len = Math.hypot(dirX, dirZ);
      if (len < 0.0001) {
        const randAng = hash2(d + step * 3.1, gx + gz) * Math.PI * 2;
        dirX = Math.cos(randAng);
        dirZ = Math.sin(randAng);
      } else {
        dirX /= len;
        dirZ /= len;
      }

      const nextX = gx + dirX;
      const nextZ = gz + dirZ;
      if (
        nextX < 2 ||
        nextX >= gridW - 3 ||
        nextZ < 2 ||
        nextZ >= gridW - 3
      ) {
        break;
      }

      const { h: hNew } = sampleHeightAndGrad(nextX, nextZ);
      const deltaH = hNew - hOld;
      const capacity = Math.max(
        -deltaH * speed * water * sedimentCapacityFactor,
        minSedimentCapacity,
      );

      // Atenuación suave cerca de la terraza costera para no desnivelar edificios ni carretera
      const shoreMask = THREE.MathUtils.clamp((hOld - 0.58) / 0.65, 0, 1);

      if (sediment > capacity || deltaH > 0) {
        const amountToDeposit =
          deltaH > 0
            ? Math.min(deltaH, sediment)
            : (sediment - capacity) * depositSpeed;
        const dep = amountToDeposit * shoreMask;
        sediment -= dep;

        const fx = gx - ix;
        const fz = gz - iz;
        const w00 = (1 - fx) * (1 - fz);
        const w10 = fx * (1 - fz);
        const w01 = (1 - fx) * fz;
        const w11 = fx * fz;

        heights[getIndex(ix, iz)] += dep * w00;
        heights[getIndex(ix + 1, iz)] += dep * w10;
        heights[getIndex(ix, iz + 1)] += dep * w01;
        heights[getIndex(ix + 1, iz + 1)] += dep * w11;

        sedimentMap[getIndex(ix, iz)] += dep * w00;
        sedimentMap[getIndex(ix + 1, iz)] += dep * w10;
        sedimentMap[getIndex(ix, iz + 1)] += dep * w01;
        sedimentMap[getIndex(ix + 1, iz + 1)] += dep * w11;
      } else {
        const amountToErode =
          Math.min((capacity - sediment) * erodeSpeed, -deltaH * 0.92) *
          shoreMask;

        // Brocha 3x3 suave para esculpir quebradas/barrancos en V sin picos artificiales
        const brushWeights = [
          [0, 0, 0.36],
          [1, 0, 0.12],
          [-1, 0, 0.12],
          [0, 1, 0.12],
          [0, -1, 0.12],
          [1, 1, 0.04],
          [-1, 1, 0.04],
          [1, -1, 0.04],
          [-1, -1, 0.04],
        ] as const;

        for (const [ox, oz, w] of brushWeights) {
          const idx = getIndex(ix + ox, iz + oz);
          const deltaErode = Math.min(
            amountToErode * w,
            Math.max(0, heights[idx] - 0.55),
          );
          heights[idx] -= deltaErode;
          erosionMap[idx] += deltaErode;
          sediment += deltaErode;
        }
      }

      speed = Math.sqrt(Math.max(0.04, speed * speed + Math.max(0, -deltaH) * gravity));
      water *= 1 - evaporateSpeed;
      gx = nextX;
      gz = nextZ;
    }
  }
}

// Geometría de terreno low-poly de alta densidad (124×124) con erosión hidráulica en las montañas
export function createCalderaGeometry(): THREE.BufferGeometry {
  const size = 76;
  const segs = 124;
  const gridW = segs + 1;
  const plane = new THREE.PlaneGeometry(size, size, segs, segs);
  plane.rotateX(-Math.PI / 2);

  const step = size / segs;
  const pos = plane.attributes.position;

  // 1) Muestrear grilla regular base y ejecutar simulación de erosión hidráulica
  const baseHeights = new Float32Array(gridW * gridW);
  const erosionMap = new Float32Array(gridW * gridW);
  const sedimentMap = new Float32Array(gridW * gridW);

  for (let iz = 0; iz < gridW; iz++) {
    for (let ix = 0; ix < gridW; ix++) {
      const idx = iz * gridW + ix;
      const gx = -size * 0.5 + ix * step;
      const gz = -size * 0.5 + iz * step;
      baseHeights[idx] = getTerrainHeight(gx, gz);
    }
  }

  runHydraulicErosion(baseHeights, erosionMap, sedimentMap, gridW, size);

  const sampleGrid = (grid: Float32Array, wx: number, wz: number) => {
    const gx = THREE.MathUtils.clamp(((wx + size * 0.5) / size) * segs, 0, segs - 0.001);
    const gz = THREE.MathUtils.clamp(((wz + size * 0.5) / size) * segs, 0, segs - 0.001);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const i00 = iz * gridW + ix;
    return (
      grid[i00] * (1 - fx) * (1 - fz) +
      grid[i00 + 1] * fx * (1 - fz) +
      grid[i00 + gridW] * (1 - fx) * fz +
      grid[i00 + gridW + 1] * fx * fz
    );
  };

  // 2) Aplicar jitter orgánico low-poly + alturas erosionadas + surcos radiales en las crestas
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let z = pos.getZ(i);

    const isBorder =
      Math.abs(x) > size * 0.49 || Math.abs(z) > size * 0.49;
    if (!isBorder) {
      const jx = (hash2(x * 1.7 + 11.3, z * 1.7 - 5.1) - 0.5) * step * 0.72;
      const jz = (hash2(x * 1.7 - 8.7, z * 1.7 + 19.4) - 0.5) * step * 0.72;
      x += jx;
      z += jz;
    }

    let y = sampleGrid(baseHeights, x, z);

    // Cárcavas / quebradas hidráulicas radiales acentuadas en las paredes altas de la caldera
    if (y > 1.05) {
      const ang = Math.atan2(z, x);
      const wallMask = THREE.MathUtils.clamp((y - 1.05) / 1.4, 0, 1);
      const primaryRill = Math.pow(Math.abs(Math.sin(ang * 19 + fbm(x * 0.25, z * 0.25, 2) * 1.6)), 0.72);
      const secondaryRill = Math.pow(Math.abs(Math.sin(ang * 34 - 0.9)), 0.78);
      const gullyCarve = (1 - primaryRill) * 0.38 + (1 - secondaryRill) * 0.14;
      y = Math.max(0.65, y - gullyCarve * wallMask);
    }

    pos.setXYZ(i, x, y, z);
  }

  const faceted = plane.toNonIndexed();
  plane.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const fNorm = faceted.attributes.normal;
  const colors = new Float32Array(fPos.count * 3);

  const cDeep = new THREE.Color(PALETTE.waterDeep);
  const cSand = new THREE.Color(PALETTE.sand);
  const cMeadow = new THREE.Color(PALETTE.meadowSun);
  const cGrassSun = new THREE.Color(PALETTE.grassSun);
  const cOliveLight = new THREE.Color(PALETTE.oliveLight);
  const cOliveMid = new THREE.Color(PALETTE.oliveMid);
  const cOliveDark = new THREE.Color(PALETTE.oliveDark);
  const cCliffDirt = new THREE.Color(PALETTE.cliffDirt);
  const cStone = new THREE.Color(PALETTE.stone);
  const cErodedRock = new THREE.Color("#8F856B");
  const cAlluvial = new THREE.Color("#9EA562");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgY = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const ny = fNorm.getY(i);

    if (avgY < -0.04) {
      tmp.copy(cDeep);
    } else if (avgY < 0.13) {
      tmp.copy(cSand);
    } else if (avgY < 0.65) {
      const t = (avgY - 0.13) / 0.52;
      tmp.copy(cMeadow).lerp(cGrassSun, t);
    } else if (avgY < 1.55) {
      const t = (avgY - 0.65) / 0.9;
      tmp.copy(cGrassSun).lerp(cOliveLight, t);
    } else if (avgY < 2.4) {
      const t = (avgY - 1.55) / 0.85;
      tmp.copy(cOliveLight).lerp(cOliveMid, t);
    } else {
      const t = Math.min(1, (avgY - 2.4) / 1.2);
      tmp.copy(cOliveMid).lerp(cOliveDark, t * 0.65);
    }

    // Sombreado de erosión hidráulica: roca/tierra expuesta en cauces excavados y tonos aluviales en abanicos
    const erodedAmt = THREE.MathUtils.clamp(sampleGrid(erosionMap, avgX, avgZ) * 4.5, 0, 1);
    const sedimentAmt = THREE.MathUtils.clamp(sampleGrid(sedimentMap, avgX, avgZ) * 5.0, 0, 1);
    if (avgY > 0.6 && erodedAmt > 0.05) {
      tmp.lerp(cErodedRock, erodedAmt * 0.52);
    }
    if (avgY > 0.45 && sedimentAmt > 0.05) {
      tmp.lerp(cAlluvial, sedimentAmt * 0.34);
    }

    // Laderas escarpadas muestran tierra/roca clara y sombras oliva marcadas
    if (avgY > 0.35 && ny < 0.78) {
      const steepness = THREE.MathUtils.clamp((0.78 - ny) / 0.34, 0, 1);
      const isSunSide = fNorm.getX(i) + fNorm.getZ(i) > 0.15;
      const cliffColor = isSunSide ? cCliffDirt : avgY > 1.7 ? cStone : cOliveDark;
      tmp.lerp(cliffColor, steepness * 0.62);
    }

    // Oclusión ambiental procedural (AO) en grietas, quebradas hidráulicas y bases de laderas
    const aoProbe =
      (sampleGrid(baseHeights, avgX + 0.58, avgZ) +
        sampleGrid(baseHeights, avgX - 0.58, avgZ) +
        sampleGrid(baseHeights, avgX, avgZ + 0.58) +
        sampleGrid(baseHeights, avgX, avgZ - 0.58)) *
        0.25 -
      avgY;
    const creviceAO = THREE.MathUtils.clamp(aoProbe * 0.55 + erodedAmt * 0.14, 0, 0.3);
    if (creviceAO > 0.02) {
      tmp.multiplyScalar(1 - creviceAO);
    }

    // Contraste limpio por faceta triangular
    const facetTone = (hash2(avgX * 3.7, avgZ * 3.7) - 0.5) * 0.065;
    tmp.offsetHSL(0, 0.02, facetTone);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

// Geometría de agua facetada con la corriente turquesa-esmeralda serpenteante característica de Coatepeque
export function createWaterGeometry(): THREE.BufferGeometry {
  const size = 27.0;
  const segs = 32;
  const plane = new THREE.PlaneGeometry(size, size, segs, segs);
  plane.rotateX(-Math.PI / 2);

  const step = size / segs;
  const pos = plane.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let z = pos.getZ(i);
    const jx = (hash2(x * 2.3 + 4.1, z * 2.3 - 3.7) - 0.5) * step * 0.72;
    const jz = (hash2(x * 2.3 - 6.2, z * 2.3 + 9.8) - 0.5) * step * 0.72;
    x += jx;
    z += jz;
    const microY = (hash2(x * 4.7, z * 4.7) - 0.5) * 0.024;
    pos.setXYZ(i, x, microY, z);
  }

  const faceted = plane.toNonIndexed();
  plane.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const colors = new Float32Array(fPos.count * 3);

  const cDeepSapphire = new THREE.Color("#185278");
  const cMidBlue = new THREE.Color("#2A789E");
  const cSkySheen = new THREE.Color("#7BC2D8");
  const cEmeraldSwirl = new THREE.Color("#1EC9A5");
  const cBrightAqua = new THREE.Color("#5BE0D0");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const dist = Math.hypot(avgX, avgZ);
    const angle = Math.atan2(avgZ, avgX);
    const coastR = getCoastRadius(angle);
    const shoreProximity = THREE.MathUtils.clamp(
      1 - Math.max(0, coastR - dist) / 2.0,
      0,
      1,
    );

    // Corriente turquesa-esmeralda en S atravesando el lago de sur a norte (como en tu imagen)
    const swirlCenterX = Math.sin(avgZ * 0.42 + 0.5) * 2.25 + 0.45;
    const swirlDist = Math.abs(avgX - swirlCenterX);
    const swirlBand = Math.exp(-Math.pow(swirlDist / 1.55, 2));
    const swirlCore = Math.exp(-Math.pow(swirlDist / 0.65, 2));

    const skyReflect = THREE.MathUtils.clamp((-avgZ + 3.5) / 11.5, 0, 1);

    tmp.copy(cDeepSapphire).lerp(cMidBlue, 0.35 + skyReflect * 0.5);
    if (skyReflect > 0.45) {
      tmp.lerp(cSkySheen, (skyReflect - 0.45) * 0.72);
    }
    if (swirlBand > 0.08) {
      tmp.lerp(cEmeraldSwirl, Math.min(0.88, swirlBand * 0.85));
    }
    if (swirlCore > 0.15) {
      tmp.lerp(cBrightAqua, Math.min(0.75, swirlCore * 0.68));
    }
    if (shoreProximity > 0.15) {
      tmp.lerp(cEmeraldSwirl, shoreProximity * 0.42);
    }

    const facetJitter = (hash2(avgX * 4.1, avgZ * 4.1) - 0.5) * 0.085;
    tmp.offsetHSL(0, 0, facetJitter);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

// Borde fino de espuma blanca siguiendo el contorno orgánico de la costa
export function createShoreFoamGeometry(): THREE.BufferGeometry {
  const segments = 128;
  const width = 0.14;
  const positions: number[] = [];

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const r0 = getCoastRadius(a0) - 0.04;
    const r1 = getCoastRadius(a1) - 0.04;

    const y = WATER_LEVEL + 0.018;
    const x0In = Math.cos(a0) * (r0 - width);
    const z0In = Math.sin(a0) * (r0 - width);
    const x0Out = Math.cos(a0) * (r0 + width * 0.4);
    const z0Out = Math.sin(a0) * (r0 + width * 0.4);

    const x1In = Math.cos(a1) * (r1 - width);
    const z1In = Math.sin(a1) * (r1 - width);
    const x1Out = Math.cos(a1) * (r1 + width * 0.4);
    const z1Out = Math.sin(a1) * (r1 + width * 0.4);

    positions.push(
      x0In, y, z0In,
      x0Out, y, z0Out,
      x1Out, y, z1Out,
      x0In, y, z0In,
      x1Out, y, z1Out,
      x1In, y, z1In,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// Volcán lejano con erosión hidráulica radial (barrancas en V y aristas afiladas)
export function createVolcanoGeometry(
  radius: number,
  height: number,
  craterRadius: number,
  seed: number,
  isNearer = false,
): THREE.BufferGeometry {
  const radialSegs = 32;
  const heightSegs = 7;
  const geo = new THREE.CylinderGeometry(
    craterRadius,
    radius,
    height,
    radialSegs,
    heightSegs,
    false,
  );
  geo.translate(0, height / 2, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) {
      if (y > height * 0.9) {
        pos.setY(i, y - height * 0.14);
      }
      continue;
    }
    const ang = Math.atan2(z, x);
    const hNorm = y / height;
    // Surcos radiales de erosión hidráulica (barrancas que bajan desde la cumbre abriéndose en las faldas)
    const warp = Math.sin(hNorm * 4.2 + seed) * 0.18;
    const primaryChute = Math.pow(Math.abs(Math.sin((ang + warp) * 7 + seed)), 0.72);
    const secondaryChute = Math.pow(Math.abs(Math.sin((ang - warp * 0.6) * 13 - seed * 1.3)), 0.8);
    const erosionCarve = -(1 - primaryChute) * 0.2 - (1 - secondaryChute) * 0.08;
    const apron = 1 + Math.pow(1 - hNorm, 2.2) * 0.24;
    const micro = (hash2(x * 0.6 + seed, z * 0.6 + y) - 0.5) * 0.1;
    const scale = apron * (1 + erosionCarve * (1 - hNorm * 0.35) + micro);
    // Jitter vertical suave en anillos intermedios
    if (hNorm > 0.08 && hNorm < 0.92) {
      y += (hash2(ang * 4.3 + seed, hNorm * 7.1) - 0.5) * height * 0.09;
    }
    pos.setXYZ(i, x * scale, y, z * scale);
  }

  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const cBase = new THREE.Color(isNearer ? PALETTE.oliveLight : PALETTE.volcanoBase);
  const cMid = new THREE.Color(isNearer ? PALETTE.volcanoMid : "#7B9382");
  const cPeak = new THREE.Color(isNearer ? "#6F856B" : PALETTE.volcanoPeak);
  const cGully = new THREE.Color(isNearer ? "#4C6040" : "#677B72");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgY = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const hNorm = THREE.MathUtils.clamp(avgY / height, 0, 1);
    const ang = Math.atan2(avgZ, avgX);
    const inGully = 1 - Math.pow(Math.abs(Math.sin(ang * 7 + seed)), 0.72);

    if (hNorm < 0.42) {
      tmp.copy(cBase).lerp(cMid, hNorm / 0.42);
    } else {
      tmp.copy(cMid).lerp(cPeak, (hNorm - 0.42) / 0.58);
    }
    if (inGully > 0.25) {
      tmp.lerp(cGully, (inGully - 0.25) * 0.55);
    }
    tmp.offsetHSL(0, 0, (hash2(avgX * 1.9, avgZ * 1.9) - 0.5) * 0.05);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

// Carretera costera + ramal frontal atravesando el valle (cinta pegada al terreno)
export function createCoastalRoadGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];

  const addRibbonSegment = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    halfW: number,
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;

    const p0L = [x0 + nx * halfW, z0 + nz * halfW];
    const p0R = [x0 - nx * halfW, z0 - nz * halfW];
    const p1L = [x1 + nx * halfW, z1 + nz * halfW];
    const p1R = [x1 - nx * halfW, z1 - nz * halfW];

    const lift = 0.135;
    const y0L = Math.max(0.06, getTerrainHeight(p0L[0], p0L[1])) + lift;
    const y0R = Math.max(0.06, getTerrainHeight(p0R[0], p0R[1])) + lift;
    const y1L = Math.max(0.06, getTerrainHeight(p1L[0], p1L[1])) + lift;
    const y1R = Math.max(0.06, getTerrainHeight(p1R[0], p1R[1])) + lift;

    positions.push(
      p0L[0], y0L, p0L[1],
      p0R[0], y0R, p0R[1],
      p1R[0], y1R, p1R[1],
      p0L[0], y0L, p0L[1],
      p1R[0], y1R, p1R[1],
      p1L[0], y1L, p1L[1],
    );
  };

  // 1) Anillo costero completo
  const segments = 120;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const r0 = getCoastRadius(a0) + 0.72 + Math.sin(a0 * 4) * 0.16;
    const r1 = getCoastRadius(a1) + 0.72 + Math.sin(a1 * 4) * 0.16;
    addRibbonSegment(
      Math.cos(a0) * r0,
      Math.sin(a0) * r0,
      Math.cos(a1) * r1,
      Math.sin(a1) * r1,
      0.16,
    );
  }

  // 2) Sendero de tierra serpenteando sobre la cresta del mirador en primer plano (ajustado a la orilla ampliada)
  const trailSteps = 28;
  for (let i = 0; i < trailSteps; i++) {
    const t0 = i / trailSteps;
    const t1 = (i + 1) / trailSteps;
    const z0 = 9.4 + t0 * 8.6;
    const z1 = 9.4 + t1 * 8.6;
    const x0 = 2.0 - Math.max(0, 15.5 - z0) * 0.08 + Math.sin(t0 * 6.5) * 0.34;
    const x1 = 2.0 - Math.max(0, 15.5 - z1) * 0.08 + Math.sin(t1 * 6.5) * 0.34;
    addRibbonSegment(x0, z0, x1, z1, 0.24);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geo.computeVertexNormals();
  return geo;
}

// Pequeño arroyo turquesa serpenteando en el valle frontal hacia el lago
export function createCreekGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const steps = 20;

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const z0 = 7.2 + t0 * 6.2;
    const z1 = 7.2 + t1 * 6.2;
    const x0 = -0.35 + Math.sin(z0 * 0.45) * 0.55;
    const x1 = -0.35 + Math.sin(z1 * 0.45) * 0.55;
    const w0 = 0.24 - t0 * 0.1;
    const w1 = 0.24 - t1 * 0.1;

    const lift = 0.06;
    const y0 = Math.max(0.03, getTerrainHeight(x0, z0)) + lift;
    const y1 = Math.max(0.03, getTerrainHeight(x1, z1)) + lift;

    positions.push(
      x0 - w0, y0, z0,
      x0 + w0, y0, z0,
      x1 + w1, y1, z1,
      x0 - w0, y0, z0,
      x1 + w1, y1, z1,
      x1 - w1, y1, z1,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// Pin de mapa 3D real en forma de gota con agujero central y bisel facetado
export function createMapPinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.18, 0.35, -0.56, 0.68, -0.56, 1.05);
  shape.absarc(0, 1.05, 0.56, Math.PI, 0, true);
  shape.bezierCurveTo(0.56, 0.68, 0.18, 0.35, 0, 0);

  const hole = new THREE.Path();
  hole.absarc(0, 1.05, 0.22, 0, Math.PI * 2, false);
  shape.holes.push(hole);

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 10,
  });

  extrude.translate(0, 0, -0.11);
  const faceted = extrude.toNonIndexed();
  extrude.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

// Isla Teopán orgánica low-poly
export function createIslandGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.2, 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(z, x);
    const radialScale =
      1.0 + Math.sin(ang * 3 + 0.5) * 0.14 + Math.cos(ang * 5 - 0.7) * 0.08;
    x *= radialScale * 1.15;
    z *= radialScale * 0.95;

    if (y < 0) {
      y *= 0.28;
    } else {
      const n = fbm(x * 1.4 + 2.0, z * 1.4 - 1.0, 2);
      y = y * 0.66 + n * 0.07;
    }
    pos.setXYZ(i, x, y, z);
  }

  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const cSand = new THREE.Color(PALETTE.sand);
  const cGrass = new THREE.Color(PALETTE.meadowSun);
  const cOlive = new THREE.Color(PALETTE.oliveMid);
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgY = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;

    if (avgY < 0.08) {
      tmp.copy(cSand);
    } else if (avgY < 0.44) {
      tmp.copy(cOlive).lerp(cGrass, (avgY - 0.08) / 0.36);
    } else {
      tmp.copy(cGrass);
    }
    tmp.offsetHSL(0, 0, (hash2(avgX * 5.0, avgZ * 5.0) - 0.5) * 0.06);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}
