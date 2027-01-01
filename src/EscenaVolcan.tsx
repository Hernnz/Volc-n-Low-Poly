import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { getCoastRadius, hash2 } from "./caldera-geometry";
import { createTerrainTextureBlend } from "./procedural-textures";

// Geometría facetada del volcán antiguo con faldas amplias y altura proporcional dentro de la toma
function createAncientVolcanoGeometry(): THREE.BufferGeometry {
  const height = 6.8;
  const geo = new THREE.CylinderGeometry(1.2, 9.4, height, 28, 7, false);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);

    if (r < 0.05) {
      if (y > height - 0.8) pos.setY(i, y - 0.85);
      continue;
    }

    const ang = Math.atan2(z, x);
    const hNorm = y / height;
    // Faldas amplias y proporcionadas siguiendo la silueta del lago sin salirse del encuadre
    const lakeRatio = getCoastRadius(ang) / 7.8;
    const ridge =
      Math.sin(ang * 7 + 1.1) * 0.13 +
      Math.cos(ang * 11 - 0.7) * 0.08 +
      (hash2(x * 0.8 + 4.2, z * 0.8 - 2.3) - 0.5) * 0.13;

    const concave = 1 + Math.pow(1 - hNorm, 2.2) * 0.28;
    const scale =
      THREE.MathUtils.lerp(lakeRatio, 1, hNorm * 0.72) *
      concave *
      (1 + ridge * (1 - hNorm * 0.25));

    if (hNorm > 0.06 && hNorm < 0.94) {
      y += (hash2(ang * 5.3, hNorm * 9.1) - 0.5) * 0.42;
    }

    pos.setXYZ(i, x * scale, y, z * scale);
  }

  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  // Paleta exacta de tu imagen del volcán: base verde oliva luminoso -> ladera bosque -> roca marrón-carbón -> cumbre quemada
  const cGrassBase = new THREE.Color("#84A44C");
  const cOliveMid = new THREE.Color("#567434");
  const cVolcanicRock = new THREE.Color("#4E433C");
  const cCharSummit = new THREE.Color("#322C2A");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgY = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
    const avgX = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const avgZ = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const hNorm = THREE.MathUtils.clamp(avgY / height, 0, 1);

    if (hNorm < 0.28) {
      tmp.copy(cGrassBase).lerp(cOliveMid, hNorm / 0.28);
    } else if (hNorm < 0.56) {
      tmp.copy(cOliveMid).lerp(cVolcanicRock, (hNorm - 0.28) / 0.28);
    } else {
      tmp.copy(cVolcanicRock).lerp(cCharSummit, (hNorm - 0.56) / 0.44);
    }

    const jitter = (hash2(avgX * 2.7, avgZ * 2.7) - 0.5) * 0.07;
    tmp.offsetHSL(0, 0.02, jitter);

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }

  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

// Cráter volcánico del MISMO tamaño y silueta exacta que el Lago de Coatepeque (getCoastRadius)
function createCraterRimGeometry(): THREE.BufferGeometry {
  const radialSegs = 40;
  const positions: number[] = [];
  const colors: number[] = [];

  const cOuter = new THREE.Color("#3D472B");
  const cCrest = new THREE.Color("#35302C");
  const cInner = new THREE.Color("#211D1C");
  const tmp = new THREE.Color();

  const getRimPoint = (ang: number, layer: "outer" | "crest" | "inner") => {
    const lakeR = getCoastRadius(ang);
    const jitter =
      Math.sin(ang * 6 + 0.7) * 0.25 +
      Math.cos(ang * 11 - 1.2) * 0.14;

    if (layer === "outer") {
      const r = lakeR * 1.32 + jitter;
      return [Math.cos(ang) * r, -0.35, Math.sin(ang) * r] as const;
    }
    if (layer === "crest") {
      const r = lakeR * 1.08 + jitter * 0.6;
      const h =
        1.75 +
        Math.sin(ang * 4 + 0.5) * 0.45 +
        Math.cos(ang * 7 - 0.9) * 0.28 +
        (hash2(ang * 3.1, 7.2) - 0.5) * 0.22;
      return [Math.cos(ang) * r, h, Math.sin(ang) * r] as const;
    }
    // Borde interior coincidiendo exactamente con el contorno del lago
    const r = lakeR * 0.92;
    return [Math.cos(ang) * r, -1.15, Math.sin(ang) * r] as const;
  };

  const pushTri = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    col: THREE.Color,
    seed: number,
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    tmp.copy(col).offsetHSL(0, 0, (hash2(seed, 4.1) - 0.5) * 0.06);
    for (let v = 0; v < 3; v++) {
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  };

  for (let i = 0; i < radialSegs; i++) {
    const a0 = (i / radialSegs) * Math.PI * 2;
    const a1 = ((i + 1) / radialSegs) * Math.PI * 2;

    const o0 = getRimPoint(a0, "outer");
    const o1 = getRimPoint(a1, "outer");
    const c0 = getRimPoint(a0, "crest");
    const c1 = getRimPoint(a1, "crest");
    const in0 = getRimPoint(a0, "inner");
    const in1 = getRimPoint(a1, "inner");

    pushTri(o0, c0, c1, cOuter, i * 2 + 1);
    pushTri(o0, c1, o1, cCrest, i * 2 + 2);
    pushTri(c0, in0, in1, cInner, i * 2 + 3);
    pushTri(c0, in1, c1, cCrest, i * 2 + 4);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Lecho de magma adaptado exactamente a la silueta ovalada del lago
function createMagmaBedGeometry(): THREE.BufferGeometry {
  const segs = 40;
  const positions: number[] = [];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const r0 = getCoastRadius(a0) * 0.98;
    const r1 = getCoastRadius(a1) * 0.98;

    positions.push(
      0, -0.06, 0,
      Math.cos(a1) * r1, -0.1, Math.sin(a1) * r1,
      Math.cos(a0) * r0, -0.1, Math.sin(a0) * r0,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

interface MagmaBombSpec {
  readonly delay: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly size: number;
  readonly spin: number;
  readonly color: string;
}

// 85 proyectiles balísticos de magma y rocas incandescentes
const ProyectilesMagma: React.FC<{ eruptFrame: number }> = ({ eruptFrame }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const bombs = useMemo<MagmaBombSpec[]>(() => {
    const list: MagmaBombSpec[] = [];
    const palette = ["#FFCC00", "#FF7B00", "#FF4500", "#E62200"];
    for (let i = 0; i < 85; i++) {
      const ang = hash2(i * 1.7, 3.1) * Math.PI * 2;
      const horizSpeed = 0.05 + hash2(i * 2.3, 8.4) * 0.15;
      const vy = 0.25 + hash2(i * 3.9, 14.2) * 0.27;
      const delay = hash2(i * 5.1, 21.7) * 32;
      list.push({
        delay,
        vx: Math.cos(ang) * horizSpeed,
        vy,
        vz: Math.sin(ang) * horizSpeed,
        size: 0.15 + hash2(i * 7.3, 2.9) * 0.27,
        spin: 0.12 + hash2(i, 41.2) * 0.22,
        color: palette[i % palette.length],
      });
    }
    return list;
  }, []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const gravity = 0.0082;

    bombs.forEach((b, idx) => {
      const t = eruptFrame - b.delay;
      if (t <= 0 || t > 75) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      } else {
        const x = b.vx * t;
        const y = 5.4 + b.vy * t - 0.5 * gravity * t * t;
        const z = b.vz * t;
        const shrink = interpolate(t, [0, 50, 75], [1, 0.85, 0.05], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        dummy.position.set(x, Math.max(-1, y), z);
        dummy.rotation.set(t * b.spin, t * b.spin * 0.8, 0);
        dummy.scale.setScalar(b.size * shrink);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.set(b.color);
      mesh.setColorAt(idx, col);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [bombs, eruptFrame]);

  if (eruptFrame < 0 || eruptFrame > 110) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, bombs.length]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        emissive="#FF5500"
        emissiveIntensity={2.2}
        flatShading
        roughness={0.35}
      />
    </instancedMesh>
  );
};

// 6 ríos de lava incandescente desbordando desde la boca del volcán por las laderas (como tu imagen de referencia)
const RiosDeLava: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const streams = useMemo(
    () => [
      { angle: 1.05, spread: 0.16, reach: 0.88, width: 0.36 },
      { angle: 1.55, spread: -0.14, reach: 0.94, width: 0.42 },
      { angle: 2.15, spread: 0.18, reach: 0.84, width: 0.34 },
      { angle: 0.42, spread: -0.12, reach: 0.78, width: 0.3 },
      { angle: -0.95, spread: 0.15, reach: 0.72, width: 0.28 },
      { angle: -2.25, spread: -0.16, reach: 0.75, width: 0.3 },
    ],
    [],
  );

  // La lava empieza a desbordar justo antes del clímax (localFrame 84) y fluye cuesta abajo (84-160)
  const flowT = interpolate(localFrame, [84, 152], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  if (flowT < 0.02) return null;

  const segments = 14;
  const pulse = 1.8 + Math.sin(localFrame * 0.28) * 0.45;

  return (
    <group>
      {streams.map((s, sIdx) => (
        <group key={sIdx}>
          {Array.from({ length: segments }, (_, i) => {
            const segT = (i + 0.5) / segments;
            if (segT > flowT * s.reach) return null;

            const y = interpolate(segT, [0, 1], [6.35, 1.55]);
            const hNorm = y / 6.8;
            const ang = s.angle + Math.sin(segT * 5.2 + sIdx) * s.spread;
            const lakeRatio = getCoastRadius(ang) / 7.8;
            const baseR = interpolate(hNorm, [0, 1], [9.4, 1.2]);
            const concave = 1 + Math.pow(1 - hNorm, 2.2) * 0.28;
            const r =
              baseR *
                THREE.MathUtils.lerp(lakeRatio, 1, hNorm * 0.72) *
                concave +
              0.22;

            // Amarillo-blanco brillante arriba -> naranja fundido en medio -> rojo incandescente abajo
            const color =
              segT < 0.25 ? "#FFF07A" : segT < 0.58 ? "#FF7B00" : "#E83200";
            const emissive =
              segT < 0.25 ? "#FFD000" : segT < 0.58 ? "#FF5500" : "#C91F00";
            const w = s.width * (1.12 - segT * 0.36);

            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * r, y, Math.sin(ang) * r]}
                rotation={[0, -ang, 0.85]}
              >
                <boxGeometry args={[w * 0.55, 0.88, w]} />
                <meshStandardMaterial
                  color={color}
                  emissive={emissive}
                  emissiveIntensity={pulse}
                  flatShading
                  roughness={0.3}
                />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
};

// Columna vertical de fuego y hongo gigante de ceniza crema-gris iluminado en naranja abajo (como tu imagen)
const ColumnaCenizaYVapor: React.FC<{ localFrame: number }> = ({
  localFrame,
}) => {
  const puffs = useMemo(() => {
    return Array.from({ length: 26 }, (_, i) => {
      const ang = hash2(i * 1.9, 5.4) * Math.PI * 2;
      const spread = 0.35 + hash2(i * 3.1, 11.2) * 2.15;
      return {
        delay: hash2(i * 4.3, 17.8) * 30,
        dx: Math.cos(ang) * spread,
        dz: Math.sin(ang) * spread,
        riseSpeed: 0.075 + hash2(i * 2.7, 9.3) * 0.065,
        baseScale: 0.9 + hash2(i * 6.1, 2.4) * 1.15,
        rot: hash2(i, 29.1) * Math.PI,
      };
    });
  }, []);

  const steamWisps = useMemo(() => {
    return Array.from({ length: 10 }, (_, i) => ({
      ang: (i / 10) * Math.PI * 2,
      rad: 0.6 + hash2(i, 12.1) * 3.2,
      phase: i * 11,
      scale: 0.8 + hash2(i, 31.2) * 0.65,
    }));
  }, []);

  const eruptFrame = localFrame - 100;
  const craterFrame = localFrame - 160;
  const steamFade = interpolate(localFrame, [300, 350], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Columna vertical de fuego saliendo del cráter hacia el hongo de ceniza
  const fireScaleY = interpolate(
    eruptFrame,
    [-4, 14, 52, 76],
    [0.01, 1.15, 0.95, 0.01],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <group>
      {/* Pilar vertical incandescente amarillo -> naranja (como en la foto del volcán) */}
      {fireScaleY > 0.05 && (
        <group position={[0, 6.05, 0]} scale={[1, fireScaleY, 1]}>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[1.15, 0.78, 3.4, 7]} />
            <meshStandardMaterial
              color="#FF8800"
              emissive="#FF5500"
              emissiveIntensity={2.6}
              flatShading
            />
          </mesh>
          <mesh position={[0, 1.0, 0]}>
            <coneGeometry args={[0.92, 2.4, 7]} />
            <meshStandardMaterial
              color="#FFF48A"
              emissive="#FFD000"
              emissiveIntensity={3.2}
              flatShading
            />
          </mesh>
        </group>
      )}

      {/* Gran hongo piroclástico crema-gris iluminado en naranja cálido por debajo */}
      {eruptFrame > -12 &&
        eruptFrame < 160 &&
        puffs.map((p, idx) => {
          const t = eruptFrame - p.delay;
          if (t <= 0 || t > 115) return null;
          const expand = interpolate(t, [0, 35, 115], [0.22, 1.15, 1.62], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const opacity = interpolate(t, [0, 12, 82, 115], [0, 0.96, 0.72, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const y = 8.2 + t * p.riseSpeed;
          const spreadGrow = 1 + t * 0.024;

          return (
            <mesh
              key={idx}
              position={[p.dx * spreadGrow, y, p.dz * spreadGrow]}
              rotation={[p.rot + t * 0.015, p.rot, 0]}
              scale={p.baseScale * expand}
            >
              <icosahedronGeometry args={[1.05, 1]} />
              <meshStandardMaterial
                color="#DED9D2"
                emissive="#E86A28"
                emissiveIntensity={Math.max(0.06, 0.58 - t * 0.009)}
                transparent
                opacity={opacity}
                flatShading
                roughness={0.95}
              />
            </mesh>
          );
        })}

      {craterFrame > 0 &&
        steamFade > 0.02 &&
        steamWisps.map((w, idx) => {
          const cycle = (craterFrame + w.phase) % 75;
          const y = 0.05 + cycle * 0.068;
          const sc = w.scale * (0.55 + (cycle / 75) * 1.15);
          const op =
            interpolate(cycle, [0, 18, 55, 75], [0, 0.42, 0.28, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }) * steamFade;

          return (
            <mesh
              key={`steam-${idx}`}
              position={[
                Math.cos(w.ang) * w.rad,
                y,
                Math.sin(w.ang) * w.rad,
              ]}
              rotation={[cycle * 0.02, w.ang, 0]}
              scale={sc}
            >
              <icosahedronGeometry args={[0.78, 0]} />
              <meshStandardMaterial
                color="#C8CED4"
                transparent
                opacity={op}
                flatShading
                roughness={0.98}
              />
            </mesh>
          );
        })}
    </group>
  );
};

// Escena 3 (frames 300-540) + enfriamiento/integración del cráter al llenarse de agua (frames 540-675)
export const EscenaVolcan: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - startFrame;

  const { volcanoGeo, craterRimGeo, magmaBedGeo, volcanoTex } = useMemo(
    () => ({
      volcanoGeo: createAncientVolcanoGeometry(),
      craterRimGeo: createCraterRimGeometry(),
      magmaBedGeo: createMagmaBedGeometry(),
      volcanoTex: createTerrainTextureBlend(8),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      volcanoGeo.dispose();
      craterRimGeo.dispose();
      magmaBedGeo.dispose();
      volcanoTex.dispose();
    };
  }, [volcanoGeo, craterRimGeo, magmaBedGeo, volcanoTex]);

  // Desaparece por completo una vez que la lluvia llenó el cráter y restauró las laderas verdes
  if (localFrame < 25 || localFrame > 380) return null;

  const riseScale = interpolate(localFrame, [32, 100], [0.01, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const collapseFactor = interpolate(localFrame, [162, 202], [1, 0.01], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const volcanoScaleY = riseScale * collapseFactor;
  const volcanoScaleXZ =
    interpolate(riseScale, [0, 1], [0.45, 1]) *
    interpolate(collapseFactor, [0, 1], [0.75, 1]);

  // El cráter del tamaño exacto del lago aparece al colapsar el cono y se funde en las laderas al llenarse de lluvia
  const craterAppear = interpolate(localFrame, [152, 196], [0.01, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const craterMerge = interpolate(localFrame, [315, 375], [1, 0.001], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const craterScaleY = craterAppear * craterMerge;

  // El magma se enfría rápidamente cuando comienza a llover (localFrame 250 -> 305)
  const magmaGlow = interpolate(
    localFrame,
    [70, 102, 128, 175, 240, 305],
    [0.15, 2.6, 3.2, 1.4, 0.65, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const flashLight = interpolate(
    localFrame,
    [92, 106, 138, 185, 245, 290],
    [0, 16, 11, 4.5, 1.4, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const eruptFrame = localFrame - 102;

  return (
    <group>
      {flashLight > 0.05 && (
        <pointLight
          position={[0, 5.5 * Math.max(0.25, volcanoScaleY) + 1.5, 0]}
          color="#FF6200"
          intensity={flashLight}
          distance={42}
          decay={1.4}
        />
      )}

      {volcanoScaleY > 0.02 && (
        <group scale={[volcanoScaleXZ, volcanoScaleY, volcanoScaleXZ]}>
          <mesh geometry={volcanoGeo} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={volcanoTex.map}
              bumpMap={volcanoTex.bumpMap}
              bumpScale={0.12}
              roughnessMap={volcanoTex.roughnessMap}
              flatShading
              roughness={0.94}
            />
          </mesh>

          <mesh position={[0, 6.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.15, 14]} />
            <meshStandardMaterial
              color="#FFB703"
              emissive="#FF4800"
              emissiveIntensity={magmaGlow}
              flatShading
            />
          </mesh>

          {/* Ríos de lava desbordando por las laderas durante la erupción */}
          <RiosDeLava localFrame={localFrame} />
        </group>
      )}

      {craterScaleY > 0.01 && (
        <group scale={[1, craterScaleY, 1]}>
          <mesh geometry={craterRimGeo} castShadow receiveShadow>
            <meshStandardMaterial vertexColors flatShading roughness={0.95} />
          </mesh>

          {/* Lecho de magma del mismo tamaño y forma del lago, enfriándose bajo la lluvia */}
          <mesh geometry={magmaBedGeo} receiveShadow>
            <meshStandardMaterial
              color="#2A1E1B"
              emissive="#E84200"
              emissiveIntensity={magmaGlow * 0.72}
              flatShading
              roughness={0.8}
            />
          </mesh>
        </group>
      )}

      <ProyectilesMagma eruptFrame={eruptFrame} />
      <ColumnaCenizaYVapor localFrame={localFrame} />
    </group>
  );
};
