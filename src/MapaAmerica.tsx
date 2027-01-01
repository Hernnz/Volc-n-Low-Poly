import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { interpolate, useCurrentFrame } from "remotion";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import countriesAtlas from "world-atlas/countries-110m.json";
import { createMapPinGeometry, fbm, hash2, PALETTE } from "./caldera-geometry";

// Proyección centrada en El Salvador (-88.9°, 13.75°) -> corona superior del globo en [0, 0, 0]
const LON_CENTER = -88.9;
const LAT_CENTER = 13.75;
const SCALE_X = 0.2;
const SCALE_Z = 0.22;

// Radio de curvatura terrestre: El Salvador está en (0, 0, 0) y el planeta cae suavemente hacia el horizonte
const EARTH_RADIUS = 38;

function projectLonLat(lon: number, lat: number): [number, number] {
  return [(lon - LON_CENTER) * SCALE_X, -(lat - LAT_CENTER) * SCALE_Z];
}

// Altura de la superficie curva terrestre en (x, z): 0 en el origen, curvándose hacia abajo lejos del centro
function getGlobeDrop(x: number, z: number): number {
  const r2 = x * x + z * z;
  const maxR2 = (EARTH_RADIUS - 1.5) * (EARTH_RADIUS - 1.5);
  const clamped = Math.min(r2, maxR2);
  return Math.sqrt(EARTH_RADIUS * EARTH_RADIUS - clamped) - EARTH_RADIUS;
}

// Deforma cualquier BufferGeometry plana (ya rotada a XZ) para que abrace la curvatura del globo 3D
function bendGeometryToGlobe(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setY(i, y + getGlobeDrop(x, z));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

interface PolyRing {
  readonly pts: ReadonlyArray<readonly [number, number]>;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

interface CountryPiece {
  readonly geo: THREE.BufferGeometry;
  readonly coastGeo: THREE.BufferGeometry;
}

interface MountainPeak {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
  readonly rot: number;
  readonly color: string;
  readonly hasSnow: boolean;
}

interface MiniTree {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly s: number;
  readonly rot: number;
  readonly color: string;
}

function pointInRing(x: number, z: number, ring: PolyRing): boolean {
  if (x < ring.minX || x > ring.maxX || z < ring.minZ || z > ring.maxZ) {
    return false;
  }
  const pts = ring.pts;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Cordilleras reales (lon, lat)
const ROCKIES_LINE: ReadonlyArray<[number, number]> = [
  [-148, 62], [-136, 58], [-124, 53], [-116, 47], [-111, 42], [-106, 37], [-106, 33],
];
const SIERRA_MADRE_LINE: ReadonlyArray<[number, number]> = [
  [-108, 29], [-105, 24], [-102, 20], [-98, 18], [-94, 16], [-90.5, 14.8], [-85.5, 11.5],
];
const ANDES_LINE: ReadonlyArray<[number, number]> = [
  [-75.5, 6], [-78, 0], [-77, -8], [-71.5, -15], [-68, -21], [-69.5, -31], [-71.5, -40], [-73, -49], [-70, -54],
];

// Colores satelitales por bioma y faceta (desiertos cálidos, selvas profundas, praderas)
function paintContinentBiomeColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const fNorm = faceted.attributes.normal;
  const colors = new Float32Array(fPos.count * 3);

  const cDesert = new THREE.Color("#D4B47C");
  const cSand = new THREE.Color(PALETTE.sand);
  const cMeadow = new THREE.Color("#889E4F");
  const cOliveLight = new THREE.Color(PALETTE.oliveLight);
  const cOliveMid = new THREE.Color(PALETTE.oliveMid);
  const cJungle = new THREE.Color("#3D5B2B");
  const cTundra = new THREE.Color("#9BA88C");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const ny = fNorm.getY(i);

    const lon = LON_CENTER + avgX / SCALE_X;
    const lat = LAT_CENTER - avgZ / SCALE_Z;

    if (ny < 0.55) {
      // Borde costero cálido
      tmp.copy(cSand);
    } else {
      const n = fbm(avgX * 0.45 + 2.1, avgZ * 0.45 - 1.4, 3);
      // Desierto del suroeste de EE. UU. y norte de México (Sonora / Chihuahua)
      const desertWeight =
        Math.exp(-Math.pow((lat - 31) / 8.5, 2)) *
        Math.exp(-Math.pow((lon + 109) / 11, 2));
      // Selva amazónica y Centroamérica húmeda
      const jungleWeight =
        Math.exp(-Math.pow((lat + 3) / 11, 2)) *
        Math.exp(-Math.pow((lon + 64) / 15, 2)) +
        Math.exp(-Math.pow((lat - 12) / 6, 2)) *
          Math.exp(-Math.pow((lon + 86) / 7, 2)) *
          0.7;
      // Tundra norte de Canadá
      const tundraWeight = THREE.MathUtils.clamp((lat - 57) / 14, 0, 1);

      tmp.copy(cMeadow).lerp(cOliveLight, THREE.MathUtils.clamp(0.45 - n * 0.6, 0, 1));
      if (jungleWeight > 0.15) {
        tmp.lerp(cJungle, Math.min(0.78, jungleWeight * 0.72));
      } else {
        tmp.lerp(cOliveMid, Math.max(0, -n * 0.45));
      }
      if (desertWeight > 0.12) {
        tmp.lerp(cDesert, Math.min(0.88, desertWeight * 0.95));
      }
      if (tundraWeight > 0.1) {
        tmp.lerp(cTundra, tundraWeight * 0.55);
      }
    }

    const shift = (hash2(avgX * 3.7, avgZ * 3.7) - 0.5) * 0.055;
    tmp.offsetHSL(0, 0.02, shift);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

function buildAmericasMeshes(): {
  countries: CountryPiece[];
  svFillGeo: THREE.BufferGeometry;
  svBorderGeo: THREE.BufferGeometry;
  peaks: MountainPeak[];
  trees: MiniTree[];
} {
  const topology = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const fc = feature(
    topology,
    topology.objects.countries,
  ) as unknown as FeatureCollection<Geometry, { name?: string }>;

  const countries: CountryPiece[] = [];
  const landRings: PolyRing[] = [];
  let svRing: Array<[number, number]> = [];

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 1,
  };

  const coastExtrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.09,
    bevelSegments: 1,
  };

  const addPolygon = (rings: Position[][], isSV: boolean) => {
    if (rings.length === 0 || rings[0].length < 3) return;
    const outer = rings[0];

    let minLon = Infinity;
    let maxLon = -Infinity;
    let sumLon = 0;
    let sumLat = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const projected: Array<[number, number]> = [];

    for (let i = 0; i < outer.length; i++) {
      const lon = outer[i][0];
      const lat = outer[i][1];
      sumLon += lon;
      sumLat += lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      const [px, pz] = projectLonLat(lon, lat);
      projected.push([px, pz]);
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }

    const avgLon = sumLon / outer.length;
    const avgLat = sumLat / outer.length;
    if (maxLon - minLon > 170) return;
    const inAmericas =
      avgLon >= -168 && avgLon <= -32 && avgLat >= -58 && avgLat <= 74;
    if (!inAmericas && !isSV) return;

    landRings.push({ pts: projected, minX, maxX, minZ, maxZ });
    if (isSV) svRing = projected;

    const shape = new THREE.Shape();
    projected.forEach(([x, z], i) => {
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();

    const rawGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    rawGeo.rotateX(-Math.PI / 2);
    bendGeometryToGlobe(rawGeo);
    const geo = paintContinentBiomeColors(rawGeo);

    const coastGeo = new THREE.ExtrudeGeometry(shape, coastExtrudeSettings);
    coastGeo.rotateX(-Math.PI / 2);
    bendGeometryToGlobe(coastGeo);

    countries.push({ geo, coastGeo });
  };

  for (const feat of fc.features as Feature<Geometry, { name?: string }>[]) {
    if (!feat.geometry) continue;
    const isSV =
      String(feat.id) === "222" || feat.properties?.name === "El Salvador";

    if (feat.geometry.type === "Polygon") {
      addPolygon(feat.geometry.coordinates, isSV);
    } else if (feat.geometry.type === "MultiPolygon") {
      for (const poly of feat.geometry.coordinates) {
        addPolygon(poly, isSV);
      }
    }
  }

  if (svRing.length < 3) {
    svRing = [
      [-0.25, -0.06], [0.02, -0.15], [0.26, -0.04],
      [0.24, 0.08], [-0.04, 0.1], [-0.24, 0.04],
    ];
  }

  const svShape = new THREE.Shape();
  svRing.forEach(([x, z], i) => {
    if (i === 0) svShape.moveTo(x, -z);
    else svShape.lineTo(x, -z);
  });
  svShape.closePath();

  const svFillGeo = new THREE.ExtrudeGeometry(svShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  svFillGeo.rotateX(-Math.PI / 2);
  bendGeometryToGlobe(svFillGeo);

  const borderPositions: number[] = [];
  const bw = 0.055;
  const yBorder = 0.33;
  for (let i = 0; i < svRing.length; i++) {
    const [x0, z0] = svRing[i];
    const [x1, z1] = svRing[(i + 1) % svRing.length];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * bw * 0.5;
    const nz = (dx / len) * bw * 0.5;

    const p0L = [x0 - nx, z0 - nz];
    const p0R = [x0 + nx, z0 + nz];
    const p1L = [x1 - nx, z1 - nz];
    const p1R = [x1 + nx, z1 + nz];

    borderPositions.push(
      p0L[0], yBorder + getGlobeDrop(p0L[0], p0L[1]), p0L[1],
      p0R[0], yBorder + getGlobeDrop(p0R[0], p0R[1]), p0R[1],
      p1R[0], yBorder + getGlobeDrop(p1R[0], p1R[1]), p1R[1],
      p0L[0], yBorder + getGlobeDrop(p0L[0], p0L[1]), p0L[1],
      p1R[0], yBorder + getGlobeDrop(p1R[0], p1R[1]), p1R[1],
      p1L[0], yBorder + getGlobeDrop(p1L[0], p1L[1]), p1L[1],
    );
  }
  const svBorderGeo = new THREE.BufferGeometry();
  svBorderGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(borderPositions, 3),
  );
  svBorderGeo.computeVertexNormals();

  // Cordilleras 3D siguiendo la curvatura del globo
  const peaks: MountainPeak[] = [];
  const addRidge = (
    line: ReadonlyArray<[number, number]>,
    density: number,
    maxH: number,
    snowThreshold: number,
    seedOffset: number,
  ) => {
    for (let i = 0; i < line.length - 1; i++) {
      const [lon0, lat0] = line[i];
      const [lon1, lat1] = line[i + 1];
      for (let s = 0; s < density; s++) {
        const t = s / density;
        const lon = lon0 + (lon1 - lon0) * t;
        const lat = lat0 + (lat1 - lat0) * t;
        const [bx, bz] = projectLonLat(lon, lat);
        const k = i * 17 + s + seedOffset;
        const x = bx + (hash2(k, 1.3) - 0.5) * 0.45;
        const z = bz + (hash2(k, 5.7) - 0.5) * 0.45;
        const h = (0.35 + hash2(k, 9.1) * 0.65) * maxH;
        const r = 0.28 + hash2(k, 13.4) * 0.3;

        peaks.push({
          x,
          y: 0.22 + getGlobeDrop(x, z),
          z,
          radius: r,
          height: h,
          rot: hash2(k, 21.2) * Math.PI * 2,
          color: h > maxH * 0.65 ? PALETTE.stone : PALETTE.cliffDirt,
          hasSnow: h > snowThreshold,
        });
      }
    }
  };

  addRidge(ROCKIES_LINE, 4, 0.95, 0.72, 10);
  addRidge(SIERRA_MADRE_LINE, 3, 0.62, 0.99, 100);
  addRidge(ANDES_LINE, 5, 1.15, 0.76, 200);

  // Bosques instanciados siguiendo la curvatura del globo
  const trees: MiniTree[] = [];
  const treeColors = [
    PALETTE.oliveDark,
    PALETTE.oliveMid,
    PALETTE.foliageDeep,
    "#4F6D32",
  ];
  const forestRegions: ReadonlyArray<{
    lonMin: number;
    lonMax: number;
    latMin: number;
    latMax: number;
    attempts: number;
  }> = [
    { lonMin: -74, lonMax: -46, latMin: -14, latMax: 6, attempts: 240 },
    { lonMin: -96, lonMax: -79, latMin: 8, latMax: 21, attempts: 80 },
    { lonMin: -125, lonMax: -68, latMin: 32, latMax: 58, attempts: 180 },
  ];

  let treeSeed = 1;
  for (const reg of forestRegions) {
    for (let i = 0; i < reg.attempts; i++) {
      treeSeed++;
      const lon =
        reg.lonMin + hash2(treeSeed * 1.7, 4.3) * (reg.lonMax - reg.lonMin);
      const lat =
        reg.latMin + hash2(treeSeed * 2.9, 9.7) * (reg.latMax - reg.latMin);
      const [tx, tz] = projectLonLat(lon, lat);

      if (Math.hypot(tx, tz) < 0.75) continue;

      let onLand = false;
      for (let r = 0; r < landRings.length; r++) {
        if (pointInRing(tx, tz, landRings[r])) {
          onLand = true;
          break;
        }
      }
      if (!onLand) continue;

      trees.push({
        x: tx,
        y: 0.24 + getGlobeDrop(tx, tz),
        z: tz,
        s: 0.12 + hash2(treeSeed, 17.1) * 0.11,
        rot: hash2(treeSeed, 31.4) * Math.PI * 2,
        color: treeColors[treeSeed % treeColors.length],
      });
    }
  }

  return { countries, svFillGeo, svBorderGeo, peaks, trees };
}

const BosquesMapa: React.FC<{ trees: ReadonlyArray<MiniTree> }> = ({ trees }) => {
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const canopy = canopyRef.current;
    const trunk = trunkRef.current;
    if (!canopy || !trunk) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    trees.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + t.s * 0.35, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s * 0.4, t.s * 0.7, t.s * 0.4);
      dummy.updateMatrix();
      trunk.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y + t.s * 1.15, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s * 1.15, t.s * 1.4, t.s * 1.15);
      dummy.updateMatrix();
      canopy.setMatrixAt(idx, dummy.matrix);

      color.set(t.color);
      canopy.setColorAt(idx, color);
    });

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  }, [trees]);

  if (trees.length === 0) return null;

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        castShadow
      >
        <cylinderGeometry args={[0.16, 0.22, 1, 5]} />
        <meshStandardMaterial color={PALETTE.trunk} flatShading roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        ref={canopyRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial flatShading roughness={0.9} />
      </instancedMesh>
    </group>
  );
};

const AvionesMapa: React.FC = () => {
  const frame = useCurrentFrame();
  const routes = useMemo(
    () => [
      { start: [-7.2, 2.25, -6.8] as const, end: [-0.4, 2.05, -0.5] as const },
      { start: [6.5, 2.1, 6.2] as const, end: [0.5, 1.95, 0.4] as const },
    ],
    [],
  );

  const progress = interpolate(frame, [0, 95], [0, 0.82], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <group>
      {routes.map((r, idx) => {
        const x = interpolate(progress, [0, 1], [r.start[0], r.end[0]]);
        const z = interpolate(progress, [0, 1], [r.start[2], r.end[2]]);
        const y =
          interpolate(progress, [0, 1], [r.start[1], r.end[1]]) +
          getGlobeDrop(x, z) +
          Math.sin(frame * 0.1 + idx) * 0.05;
        const angle = Math.atan2(r.end[0] - r.start[0], r.end[2] - r.start[2]);

        return (
          <group key={idx} position={[x, y, z]} rotation={[0, angle, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.14, 0.12, 0.65]} />
              <meshStandardMaterial color="#FFFFFF" flatShading roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.04]} castShadow>
              <boxGeometry args={[0.78, 0.05, 0.18]} />
              <meshStandardMaterial color="#F1F5F9" flatShading roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.09, -0.26]}>
              <boxGeometry args={[0.24, 0.16, 0.1]} />
              <meshStandardMaterial color={PALETTE.pinRed} flatShading />
            </mesh>
            <mesh position={[0, 0, -1.15]}>
              <boxGeometry args={[0.06, 0.02, 1.5]} />
              <meshBasicMaterial color="#FFFFFF" transparent opacity={0.45} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const BarcosMapa: React.FC = () => {
  const frame = useCurrentFrame();
  const ships = useMemo(
    () => [
      { pos: [-5.4, 0.08, 3.8] as const, dir: [0.012, -0.008] as const },
      { pos: [-2.8, 0.08, 7.2] as const, dir: [0.008, -0.01] as const },
      { pos: [4.2, 0.08, -3.6] as const, dir: [-0.01, 0.009] as const },
      { pos: [7.8, 0.08, 1.6] as const, dir: [-0.008, -0.008] as const },
    ],
    [],
  );

  return (
    <group>
      {ships.map((s, idx) => {
        const localT = frame % 450;
        const x = s.pos[0] + localT * s.dir[0];
        const z = s.pos[2] + localT * s.dir[1];
        const y = s.pos[1] + getGlobeDrop(x, z);
        const angle = Math.atan2(s.dir[0], s.dir[1]);

        return (
          <group key={idx} position={[x, y, z]} rotation={[0, angle, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.16, 0.08, 0.36]} />
              <meshStandardMaterial color="#FFFFFF" flatShading roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.08, -0.04]} castShadow>
              <boxGeometry args={[0.1, 0.08, 0.14]} />
              <meshStandardMaterial color={PALETTE.roofWarm} flatShading />
            </mesh>
            <mesh position={[0, -0.02, -0.34]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.14, 0.42, 3]} />
              <meshBasicMaterial color={PALETTE.foam} transparent opacity={0.5} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// Océano curvo 3D (esfera terrestre facetada con brillo turquesa en el Caribe)
function createCurvedOceanGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(EARTH_RADIUS, 5);
  geo.translate(0, -EARTH_RADIUS, 0);

  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const cCaribbean = new THREE.Color("#49C0CE");
  const cMid = new THREE.Color("#2C7494");
  const cDeep = new THREE.Color("#184866");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const dist = Math.min(1, Math.hypot(avgX, avgZ) / 22);
    const caribGlow = Math.exp(-Math.pow(Math.hypot(avgX - 1.2, avgZ + 1.2) / 5.4, 2));
    tmp.copy(cMid).lerp(cDeep, dist * 0.8);
    if (caribGlow > 0.15) {
      tmp.lerp(cCaribbean, Math.min(0.85, caribGlow * 0.92));
    }
    const shift = (hash2(avgX * 2.1, avgZ * 2.1) - 0.5) * 0.065;
    tmp.offsetHSL(0, 0, shift);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

// Halo atmosférico Fresnel 3D alrededor de la esfera terrestre
const AtmosferaGlobo: React.FC = () => {
  const mat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color("#66C2EE") },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(clamp(1.0 + dot(vNormal, vViewDir), 0.0, 1.0), 3.2);
          gl_FragColor = vec4(uColor, fresnel * 0.85);
        }
      `,
    });
  }, []);

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  return (
    <mesh position={[0, -EARTH_RADIUS, 0]} material={mat}>
      <sphereGeometry args={[EARTH_RADIUS + 1.15, 48, 32]} />
    </mesh>
  );
};

const NubeMapa: React.FC<{
  basePos: readonly [number, number, number];
  scale: number;
  speed: number;
}> = ({ basePos, scale, speed }) => {
  const frame = useCurrentFrame();
  const driftX = basePos[0] + (frame % 400) * speed;
  const yCurved = basePos[1] + getGlobeDrop(driftX, basePos[2]);
  const matProps = {
    color: PALETTE.cloud,
    emissive: PALETTE.cloudShade,
    emissiveIntensity: 0.25,
    flatShading: true,
    roughness: 0.96,
  } as const;

  return (
    <group position={[driftX, yCurved, basePos[2]]} scale={scale}>
      <mesh position={[0, 0.12, 0]} scale={[1.1, 0.82, 0.9]} castShadow>
        <icosahedronGeometry args={[0.56, 1]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      <mesh position={[0.48, -0.04, 0.06]} scale={[0.85, 0.64, 0.76]} castShadow>
        <icosahedronGeometry args={[0.5, 1]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      <mesh position={[-0.46, -0.05, -0.04]} scale={[0.82, 0.62, 0.72]} castShadow>
        <icosahedronGeometry args={[0.5, 1]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
    </group>
  );
};

const MAP_CLOUDS: ReadonlyArray<{
  pos: readonly [number, number, number];
  scale: number;
  speed: number;
}> = [
  { pos: [-6.5, 3.0, -6.0], scale: 1.35, speed: 0.005 },
  { pos: [4.2, 3.2, -7.2], scale: 1.4, speed: 0.004 },
  { pos: [-5.8, 2.4, 3.2], scale: 1.2, speed: 0.0055 },
  { pos: [6.8, 2.6, -1.2], scale: 1.15, speed: 0.0045 },
  { pos: [7.2, 2.8, 5.8], scale: 1.3, speed: 0.004 },
  { pos: [-3.4, 2.3, 8.2], scale: 1.2, speed: 0.005 },
];

export const MapaAmerica: React.FC = () => {
  const frame = useCurrentFrame();
  const flotarPin = Math.sin(frame * 0.12) * 0.12;
  const giroPin = frame * 0.045;

  const pulso = (frame % 70) / 70;
  const ringScale = interpolate(pulso, [0, 1], [0.6, 2.6]);
  const ringOpacity = interpolate(pulso, [0, 0.2, 1], [0, 0.7, 0]);

  const { oceanGeo, countries, svFillGeo, svBorderGeo, peaks, trees, pinGeo } =
    useMemo(() => {
      const built = buildAmericasMeshes();
      return {
        oceanGeo: createCurvedOceanGeometry(),
        ...built,
        pinGeo: createMapPinGeometry(),
      };
    }, []);

  useEffect(() => {
    return () => {
      oceanGeo.dispose();
      svFillGeo.dispose();
      svBorderGeo.dispose();
      pinGeo.dispose();
      countries.forEach((c) => {
        c.geo.dispose();
        c.coastGeo.dispose();
      });
    };
  }, [oceanGeo, svFillGeo, svBorderGeo, pinGeo, countries]);

  return (
    <group>
      {/* Fondo espacial oscuro */}
      <color attach="background" args={["#07111C"]} />

      {/* Globo oceánico 3D facetado + halo atmosférico Fresnel */}
      <mesh geometry={oceanGeo} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.55} />
      </mesh>
      <AtmosferaGlobo />

      {countries.map((c, idx) => (
        <mesh
          key={`coast-${idx}`}
          geometry={c.coastGeo}
          position={[0, 0.02, 0]}
          receiveShadow
        >
          <meshStandardMaterial
            color="#58CED8"
            transparent
            opacity={0.58}
            flatShading
            roughness={0.35}
          />
        </mesh>
      ))}

      {countries.map((c, idx) => (
        <mesh key={idx} geometry={c.geo} castShadow receiveShadow>
          <meshStandardMaterial vertexColors flatShading roughness={0.9} />
        </mesh>
      ))}

      <BosquesMapa trees={trees} />

      {peaks.map((p, idx) => (
        <group key={idx} position={[p.x, p.y, p.z]} rotation={[0, p.rot, 0]}>
          <mesh position={[0, p.height * 0.5, 0]} castShadow receiveShadow>
            <coneGeometry args={[p.radius, p.height, 5]} />
            <meshStandardMaterial color={p.color} flatShading roughness={0.95} />
          </mesh>
          {p.hasSnow && (
            <mesh position={[0, p.height * 0.82, 0]}>
              <coneGeometry args={[p.radius * 0.36, p.height * 0.38, 5]} />
              <meshStandardMaterial color="#E6EFF2" flatShading roughness={0.9} />
            </mesh>
          )}
        </group>
      ))}

      {/* El Salvador resaltado en blanco luminoso bajo el pin */}
      <mesh geometry={svFillGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#F7F5EE"
          emissive="#FFF6E0"
          emissiveIntensity={0.3}
          flatShading
          roughness={0.5}
        />
      </mesh>
      <mesh geometry={svBorderGeo}>
        <meshBasicMaterial color="#FFFFFF" />
      </mesh>

      <mesh
        position={[0, 0.35, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[ringScale, ringScale, 1]}
      >
        <ringGeometry args={[0.35, 0.44, 24]} />
        <meshBasicMaterial
          color={PALETTE.waterPulse}
          transparent
          opacity={ringOpacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh
        geometry={pinGeo}
        position={[0, 0.55 + flotarPin, 0]}
        rotation={[0, giroPin, 0]}
        scale={1.35}
        castShadow
      >
        <meshStandardMaterial
          color={PALETTE.pinRed}
          emissive={PALETTE.pinDark}
          emissiveIntensity={0.2}
          flatShading
          roughness={0.3}
        />
      </mesh>

      <AvionesMapa />
      <BarcosMapa />

      {MAP_CLOUDS.map((cloud, idx) => (
        <NubeMapa
          key={idx}
          basePos={cloud.pos}
          scale={cloud.scale}
          speed={cloud.speed}
        />
      ))}
    </group>
  );
};
