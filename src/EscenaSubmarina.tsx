import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { interpolate, useCurrentFrame } from "remotion";
import { hash2, PALETTE } from "./caldera-geometry";

// Monolito tallado low-poly con relieves geométricos y musgo submarino
const Monolito: React.FC<{
  pos: readonly [number, number, number];
  height: number;
  width: number;
  rotY: number;
  tilt?: number;
}> = ({ pos, height, width, rotY, tilt = 0 }) => (
  <group position={[pos[0], pos[1], pos[2]]} rotation={[tilt, rotY, tilt * 0.6]}>
    {/* Pedestal de piedra */}
    <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
      <boxGeometry args={[width * 1.45, 0.36, width * 1.35]} />
      <meshStandardMaterial color="#7C7966" flatShading roughness={0.95} />
    </mesh>
    {/* Cuerpo principal tallado */}
    <mesh position={[0, height * 0.5 + 0.25, 0]} castShadow receiveShadow>
      <boxGeometry args={[width, height, width * 0.72]} />
      <meshStandardMaterial color={PALETTE.stone} flatShading roughness={0.92} />
    </mesh>
    {/* Relieve frontal tallado (estela maya/pipil estilizada) */}
    <mesh position={[0, height * 0.58 + 0.25, width * 0.39]} castShadow>
      <boxGeometry args={[width * 0.62, height * 0.32, 0.12]} />
      <meshStandardMaterial color="#B7AE94" flatShading roughness={0.9} />
    </mesh>
    <mesh position={[0, height * 0.28 + 0.25, width * 0.38]}>
      <boxGeometry args={[width * 0.48, height * 0.16, 0.1]} />
      <meshStandardMaterial color="#6F6B5B" flatShading roughness={0.94} />
    </mesh>
    {/* Coronamiento escalonado */}
    <mesh position={[0, height + 0.32, 0]} castShadow>
      <cylinderGeometry args={[width * 0.35, width * 0.58, 0.35, 5]} />
      <meshStandardMaterial color="#7F826A" flatShading roughness={0.94} />
    </mesh>
  </group>
);

// Pequeña pirámide escalonada sumergida al fondo
const PiramideSumergida: React.FC<{ pos: readonly [number, number, number] }> = ({
  pos,
}) => (
  <group position={[pos[0], pos[1], pos[2]]} rotation={[0, 0.35, 0]}>
    <mesh position={[0, 0.3, 0]} receiveShadow castShadow>
      <boxGeometry args={[2.6, 0.6, 2.6]} />
      <meshStandardMaterial color="#7A7866" flatShading roughness={0.95} />
    </mesh>
    <mesh position={[0, 0.82, 0]} receiveShadow castShadow>
      <boxGeometry args={[1.95, 0.5, 1.95]} />
      <meshStandardMaterial color={PALETTE.stone} flatShading roughness={0.93} />
    </mesh>
    <mesh position={[0, 1.28, 0]} receiveShadow castShadow>
      <boxGeometry args={[1.3, 0.45, 1.3]} />
      <meshStandardMaterial color="#9E987C" flatShading roughness={0.92} />
    </mesh>
    {/* Templo superior */}
    <mesh position={[0, 1.72, 0]} castShadow>
      <boxGeometry args={[0.72, 0.46, 0.68]} />
      <meshStandardMaterial color="#B7AE94" flatShading roughness={0.9} />
    </mesh>
    {/* Escalinata frontal */}
    <mesh position={[0, 0.72, 0.95]} rotation={[-0.65, 0, 0]}>
      <boxGeometry args={[0.62, 1.7, 0.22]} />
      <meshStandardMaterial color="#87836F" flatShading roughness={0.94} />
    </mesh>
  </group>
);

// Vasijas cerámicas precolombinas, disco solar de piedra y columnas caídas (en el centro profundo del lago)
const ArtefactosArqueologicos: React.FC = () => (
  <group>
    {/* Vasija cerámica 1 (primer plano izquierdo) */}
    <group position={[-0.65, -2.55, 0.25]} rotation={[0.08, 0.4, -0.1]}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <dodecahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial color="#B56B43" flatShading roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.11, 0.08, 0.16, 6]} />
        <meshStandardMaterial color="#8C4E2E" flatShading roughness={0.9} />
      </mesh>
    </group>

    {/* Vasija cerámica 2 (volcada parcialmente en la arena a la derecha) */}
    <group position={[0.62, -2.52, -0.05]} rotation={[1.25, 0.7, 0.3]}>
      <mesh castShadow>
        <dodecahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#A8603A" flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.09, 0.07, 0.14, 6]} />
        <meshStandardMaterial color="#7C4428" flatShading roughness={0.9} />
      </mesh>
    </group>

    {/* Disco solar / anillo ceremonial tallado en piedra semienterrado */}
    <mesh
      position={[-0.18, -2.42, 0.05]}
      rotation={[-0.35, 0.55, 0.25]}
      castShadow
    >
      <torusGeometry args={[0.3, 0.085, 6, 10]} />
      <meshStandardMaterial color="#C2B89B" flatShading roughness={0.9} />
    </mesh>

    {/* Columna rota caída en la arena */}
    <mesh
      position={[0.82, -2.46, -0.75]}
      rotation={[1.48, 0.25, 0.65]}
      castShadow
    >
      <cylinderGeometry args={[0.18, 0.2, 1.35, 7]} />
      <meshStandardMaterial color={PALETTE.stone} flatShading roughness={0.94} />
    </mesh>

    {/* Cabeza monolítica tallada semienterrada */}
    <group position={[0.02, -2.25, -0.82]} rotation={[-0.1, 0.15, 0.04]}>
      <mesh castShadow receiveShadow>
        <dodecahedronGeometry args={[0.46, 0]} />
        <meshStandardMaterial color="#A8A185" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[-0.14, 0.08, 0.37]}>
        <boxGeometry args={[0.12, 0.07, 0.08]} />
        <meshStandardMaterial color="#3A423C" flatShading />
      </mesh>
      <mesh position={[0.14, 0.08, 0.37]}>
        <boxGeometry args={[0.12, 0.07, 0.08]} />
        <meshStandardMaterial color="#3A423C" flatShading />
      </mesh>
      <mesh position={[0, -0.14, 0.38]}>
        <boxGeometry args={[0.24, 0.06, 0.08]} />
        <meshStandardMaterial color="#3A423C" flatShading />
      </mesh>
    </group>
  </group>
);

// Rayos de luz volumétricos diagonales (god rays) desde la superficie del agua
const RayosDeLuz: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const rays = useMemo(
    () => [
      { pos: [-1.1, -1.35, -0.5] as const, rTop: 0.2, rBot: 0.78, rotZ: -0.22, op: 0.14 },
      { pos: [-0.1, -1.35, -1.2] as const, rTop: 0.26, rBot: 0.95, rotZ: -0.18, op: 0.16 },
      { pos: [0.85, -1.35, -0.6] as const, rTop: 0.18, rBot: 0.72, rotZ: -0.24, op: 0.13 },
      { pos: [-0.55, -1.35, -2.0] as const, rTop: 0.28, rBot: 1.0, rotZ: -0.2, op: 0.15 },
    ],
    [],
  );

  // Solo visibles mientras la cámara está bajo el agua (nunca asoman por encima de la superficie)
  const rayFade = interpolate(
    localFrame,
    [94, 112, 278, 296],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  if (rayFade < 0.01) return null;

  return (
    <group>
      {rays.map((ray, idx) => {
        const sway = Math.sin(localFrame * 0.03 + idx * 1.4) * 0.06;
        const pulse = 0.85 + Math.sin(localFrame * 0.045 + idx) * 0.18;
        return (
          <mesh
            key={idx}
            position={[ray.pos[0] + sway, ray.pos[1], ray.pos[2]]}
            rotation={[0.08, 0, ray.rotZ]}
          >
            <cylinderGeometry args={[ray.rTop, ray.rBot, 2.55, 6, 1, true]} />
            <meshBasicMaterial
              color="#7CE0E0"
              transparent
              opacity={ray.op * pulse * rayFade}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

// Burbujas submarinas ascendentes + algas ondulantes (InstancedMesh)
const BurbujasYAlgas: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const bubbleRef = useRef<THREE.InstancedMesh>(null);

  const bubbles = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        x: (hash2(i * 1.7, 3.1) - 0.5) * 4.6,
        z: 1.4 - hash2(i * 2.9, 8.7) * 4.2,
        phase: hash2(i * 4.3, 14.2),
        speed: 0.008 + hash2(i * 5.1, 21.3) * 0.01,
        size: 0.03 + hash2(i * 7.3, 2.5) * 0.055,
      })),
    [],
  );

  const kelp = useMemo(
    () => [
      { pos: [-1.35, -2.55, -0.4] as const, h: 0.95, ph: 0.2 },
      { pos: [-1.15, -2.58, 0.3] as const, h: 0.72, ph: 1.5 },
      { pos: [1.15, -2.52, -0.2] as const, h: 0.88, ph: 2.8 },
      { pos: [1.25, -2.55, -1.2] as const, h: 1.05, ph: 0.9 },
      { pos: [-0.55, -2.6, -1.5] as const, h: 0.8, ph: 3.4 },
      { pos: [0.35, -2.58, 0.4] as const, h: 0.65, ph: 2.1 },
    ],
    [],
  );

  useLayoutEffect(() => {
    const mesh = bubbleRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();

    bubbles.forEach((b, idx) => {
      const cycle = (localFrame * b.speed + b.phase) % 1;
      const y = interpolate(cycle, [0, 1], [-2.5, -0.08]);
      const wobbleX = Math.sin(localFrame * 0.09 + idx) * 0.08;
      dummy.position.set(b.x + wobbleX, y, b.z);
      dummy.scale.setScalar(b.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
  }, [bubbles, localFrame]);

  return (
    <group>
      <instancedMesh ref={bubbleRef} args={[undefined, undefined, bubbles.length]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#BCEFEF" transparent opacity={0.62} />
      </instancedMesh>

      {kelp.map((k, idx) => {
        const sway = Math.sin(localFrame * 0.055 + k.ph) * 0.16;
        return (
          <mesh
            key={idx}
            position={[k.pos[0], k.pos[1] + k.h * 0.5, k.pos[2]]}
            rotation={[sway * 0.5, idx, sway]}
          >
            <coneGeometry args={[0.14, k.h, 5]} />
            <meshStandardMaterial color="#2C4F46" flatShading roughness={0.92} />
          </mesh>
        );
      })}
    </group>
  );
};

// Salpicadura low-poly al romper la superficie al final de la escena (frames locales 280-325)
const SalpicaduraSuperficie: React.FC<{ localFrame: number }> = ({
  localFrame,
}) => {
  const breachFrame = localFrame - 285;
  const drops = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const ang = (i / 28) * Math.PI * 2 + hash2(i, 4.1) * 0.3;
        const speed = 0.045 + hash2(i, 9.7) * 0.06;
        return {
          vx: Math.cos(ang) * speed,
          vy: 0.11 + hash2(i, 15.2) * 0.1,
          vz: Math.sin(ang) * speed,
          size: 0.06 + hash2(i, 21.8) * 0.08,
        };
      }),
    [],
  );

  if (breachFrame < 0 || breachFrame > 42) return null;

  return (
    <group position={[0.15, 0.02, -0.5]}>
      {drops.map((d, idx) => {
        const t = breachFrame;
        const y = d.vy * t - 0.0055 * t * t;
        if (y < -0.1) return null;
        const op = interpolate(t, [0, 8, 38], [0, 0.85, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <mesh
            key={idx}
            position={[d.vx * t, y, d.vz * t]}
            rotation={[t * 0.15, idx, 0]}
            scale={d.size}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={PALETTE.foam} transparent opacity={op} />
          </mesh>
        );
      })}
    </group>
  );
};

// Escena 5 (frames 750-1080 = 11 segundos):
// Fondo submarino con monolitos tallados, pirámide sumergida, artefactos arqueológicos,
// god rays turquesa, burbujas y salpicadura al salir a la superficie
export const EscenaSubmarina: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - startFrame;

  if (localFrame < 60) return null;

  return (
    <group>
      {/* Luz turquesa subacuática iluminando los monolitos y artefactos */}
      <pointLight
        position={[0.0, -0.7, -0.6]}
        color="#6CE0E0"
        intensity={5.2}
        distance={14}
        decay={1.3}
      />
      <pointLight
        position={[-0.4, -1.6, 0.8]}
        color="#20B0A0"
        intensity={2.8}
        distance={10}
        decay={1.4}
      />

      {/* Lecho arenoso amplio en el centro profundo del lago */}
      <mesh position={[0, -2.62, -0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[3.8, 20]} />
        <meshStandardMaterial color="#657A75" flatShading roughness={0.96} />
      </mesh>

      {/* Monolitos tallados visibles a lo lejos en el centro del lago */}
      <Monolito pos={[-1.05, -2.62, -1.15]} height={1.75} width={0.44} rotY={0.32} tilt={0.05} />
      <Monolito pos={[0.92, -2.62, -1.35]} height={1.95} width={0.48} rotY={-0.38} tilt={-0.06} />
      <Monolito pos={[-0.08, -2.62, -1.85]} height={1.45} width={0.4} rotY={0.1} tilt={0.06} />

      {/* Pirámide escalonada sumergida al fondo */}
      <PiramideSumergida pos={[-0.45, -2.62, -2.45]} />

      {/* Artefactos arqueológicos (vasijas, disco solar, cabeza monolítica, columna) */}
      <ArtefactosArqueologicos />

      {/* Rayos de luz volumétricos, burbujas y algas */}
      <RayosDeLuz localFrame={localFrame} />
      <BurbujasYAlgas localFrame={localFrame} />
      <SalpicaduraSuperficie localFrame={localFrame} />
    </group>
  );
};
