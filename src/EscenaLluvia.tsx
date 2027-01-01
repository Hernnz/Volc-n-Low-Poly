import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { getCoastRadius, hash2, PALETTE } from "./caldera-geometry";

// Nubes de tormenta low-poly que convergen sobre el cráter, descargan lluvia y luego se abren al cielo azul
const NubesTormenta: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const clouds = useMemo(
    () => [
      { start: [-13.5, 9.6, -2.5] as const, hover: [-2.4, 8.6, -1.2] as const, end: [-15.5, 11.2, -4.0] as const, s: 2.05 },
      { start: [14.0, 9.8, -1.8] as const, hover: [2.5, 8.8, -0.6] as const, end: [16.0, 11.4, -3.5] as const, s: 2.15 },
      { start: [-11.0, 10.4, 3.2] as const, hover: [-1.4, 9.2, 1.8] as const, end: [-14.0, 11.6, 2.5] as const, s: 1.9 },
      { start: [12.5, 10.2, 2.8] as const, hover: [1.8, 9.0, 1.6] as const, end: [15.0, 11.5, 2.2] as const, s: 1.95 },
      { start: [0.5, 11.8, -14.0] as const, hover: [0.1, 9.5, -2.2] as const, end: [0.8, 12.2, -14.5] as const, s: 2.25 },
      { start: [-7.5, 10.8, -12.5] as const, hover: [-3.4, 8.9, 0.5] as const, end: [-12.0, 11.8, -9.5] as const, s: 1.8 },
      { start: [8.5, 10.6, -12.0] as const, hover: [3.6, 8.9, 0.3] as const, end: [12.5, 11.6, -9.0] as const, s: 1.85 },
    ],
    [],
  );

  // 0-58: convergen sobre el cráter | 58-138: llueven | 138-205: se abren y despejan
  const gatherT = interpolate(localFrame, [0, 58], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const partT = interpolate(localFrame, [138, 205], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // De gris tormentoso denso a blanco soleado al despejarse
  const stormDarkness = interpolate(
    localFrame,
    [10, 55, 130, 175],
    [0.2, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const cloudColor = useMemo(() => new THREE.Color(), []);
  cloudColor
    .set("#FFFFFF")
    .lerp(new THREE.Color("#738494"), stormDarkness * 0.85);

  const cloudEmissive = useMemo(() => new THREE.Color(), []);
  cloudEmissive
    .set(PALETTE.cloudShade)
    .lerp(new THREE.Color("#3C4B59"), stormDarkness);

  const matProps = {
    color: `#${cloudColor.getHexString()}`,
    emissive: `#${cloudEmissive.getHexString()}`,
    emissiveIntensity: 0.22,
    flatShading: true,
    roughness: 0.96,
  } as const;

  return (
    <group>
      {clouds.map((c, idx) => {
        const hoverX = interpolate(gatherT, [0, 1], [c.start[0], c.hover[0]]);
        const hoverY = interpolate(gatherT, [0, 1], [c.start[1], c.hover[1]]);
        const hoverZ = interpolate(gatherT, [0, 1], [c.start[2], c.hover[2]]);

        const x =
          interpolate(partT, [0, 1], [hoverX, c.end[0]]) +
          Math.sin(localFrame * 0.04 + idx) * 0.14;
        const y =
          interpolate(partT, [0, 1], [hoverY, c.end[1]]) +
          Math.cos(localFrame * 0.035 + idx) * 0.1;
        const z = interpolate(partT, [0, 1], [hoverZ, c.end[2]]);

        return (
          <group key={idx} position={[x, y, z]} scale={c.s}>
            <mesh position={[0, 0.22, 0]} scale={[1.15, 0.85, 0.95]} castShadow>
              <icosahedronGeometry args={[1.0, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
            <mesh position={[0.9, -0.1, 0.1]} scale={[0.9, 0.68, 0.82]} castShadow>
              <icosahedronGeometry args={[0.92, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
            <mesh position={[-0.88, -0.12, -0.06]} scale={[0.88, 0.66, 0.8]} castShadow>
              <icosahedronGeometry args={[0.92, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
            <mesh position={[0.35, -0.24, 0.38]} scale={[0.72, 0.52, 0.7]}>
              <icosahedronGeometry args={[0.8, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

interface RainDropSpec {
  readonly x: number;
  readonly z: number;
  readonly phase: number;
  readonly speed: number;
  readonly len: number;
}

// 180 trazos de lluvia low-poly cayendo de las nubes hacia el interior del cráter (1 draw call)
const LluviaInstanciada: React.FC<{ localFrame: number }> = ({
  localFrame,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const drops = useMemo<RainDropSpec[]>(() => {
    const list: RainDropSpec[] = [];
    for (let i = 0; i < 180; i++) {
      const ang = hash2(i * 1.37, 4.1) * Math.PI * 2;
      const radNorm = Math.sqrt(hash2(i * 2.71, 9.8));
      const r = radNorm * getCoastRadius(ang) * 0.94;
      list.push({
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        phase: hash2(i * 3.19, 17.2),
        speed: 0.048 + hash2(i * 5.13, 23.4) * 0.028,
        len: 0.45 + hash2(i * 6.7, 11.9) * 0.38,
      });
    }
    return list;
  }, []);

  const rainIntensity = interpolate(
    localFrame,
    [42, 62, 132, 156],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    drops.forEach((d, idx) => {
      if (rainIntensity < 0.02) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      } else {
        const cycle = (localFrame * d.speed + d.phase) % 1;
        const y = interpolate(cycle, [0, 1], [8.3, -0.4]);
        dummy.position.set(d.x, y, d.z);
        dummy.rotation.set(0, 0, 0.05);
        dummy.scale.set(0.032, d.len * rainIntensity, 0.032);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
  }, [drops, localFrame, rainIntensity]);

  if (rainIntensity < 0.02) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, drops.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial
        color="#D8F2FA"
        transparent
        opacity={0.72 * rainIntensity}
      />
    </instancedMesh>
  );
};

// Escena 4 (frames 540-750 = 7 segundos):
// Nubes de tormenta cubren el cráter, llueve llenando el lago y el cielo vuelve a despejarse
export const EscenaLluvia: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - startFrame;

  if (localFrame < 0) return null;

  return (
    <group>
      <NubesTormenta localFrame={localFrame} />
      <LluviaInstanciada localFrame={localFrame} />
    </group>
  );
};
