import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { hash2 } from "./caldera-geometry";

// Silueta humanoide legendaria de El Tabudo conjurando sus dos transformaciones mágicas:
// Beat 1 (0-95): convierte a un hombre en muchos peces de colores
// Beat 2 (95-200): convierte a una mujer en sirena
const SiluetaTabudo: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  // Flota majestuosamente a la izquierda, extendiendo sus brazos luminosos en cada conjuro
  const beat1Cast = interpolate(
    localFrame,
    [12, 34, 58, 86],
    [0, 1, 0.85, 0.15],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const beat2Cast = interpolate(
    localFrame,
    [104, 130, 162, 195],
    [0, 1, 0.9, 0.25],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const castPower = Math.max(beat1Cast, beat2Cast);

  const x = interpolate(localFrame, [0, 100, 200], [-1.55, -1.25, -1.1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y =
    interpolate(localFrame, [0, 100, 200], [-0.15, 0.05, 0.18], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) +
    Math.sin(localFrame * 0.08) * 0.08;
  const sway = Math.sin(localFrame * 0.11) * 0.1;

  return (
    <group position={[x, y, -0.35]} rotation={[0, 0.32, -0.08 + sway * 0.25]}>
      {/* Torso alargado sombrío */}
      <mesh position={[0, 0.15, 0]} castShadow>
        <coneGeometry args={[0.42, 1.48, 6]} />
        <meshStandardMaterial
          color="#08141B"
          emissive="#124252"
          emissiveIntensity={0.38 + castPower * 0.35}
          flatShading
          roughness={0.85}
        />
      </mesh>
      {/* Hombros anchos facetados */}
      <mesh position={[0, 0.58, 0]} scale={[1.25, 0.65, 0.85]}>
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial
          color="#071218"
          emissive="#103B4A"
          emissiveIntensity={0.35 + castPower * 0.3}
          flatShading
        />
      </mesh>

      {/* Zarcillos / manto sombrío flotando detrás */}
      {[-0.28, 0, 0.28].map((tz, idx) => (
        <mesh
          key={idx}
          position={[-0.45, -0.35 + idx * 0.18, tz]}
          rotation={[0, 0, 0.85 + Math.sin(localFrame * 0.12 + idx) * 0.18]}
        >
          <coneGeometry args={[0.14, 1.15, 4]} />
          <meshStandardMaterial
            color="#0A1B24"
            emissive="#0E303B"
            emissiveIntensity={0.28}
            flatShading
          />
        </mesh>
      ))}

      {/* Cabeza humanoide con ojos cian-blancos brillantes */}
      <group position={[0.18, 0.96, 0.05]} rotation={[0, 0.2, -0.06]}>
        <mesh>
          <dodecahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial
            color="#061015"
            emissive="#0E3440"
            emissiveIntensity={0.32}
            flatShading
          />
        </mesh>
        <mesh position={[0.22, 0.05, 0.12]}>
          <boxGeometry args={[0.06, 0.045, 0.09]} />
          <meshBasicMaterial color="#B8FFFF" />
        </mesh>
        <mesh position={[0.22, 0.05, -0.08]}>
          <boxGeometry args={[0.06, 0.045, 0.09]} />
          <meshBasicMaterial color="#B8FFFF" />
        </mesh>
      </group>

      {/* Brazo superior extendido conjurando el hechizo */}
      <group
        position={[0.22, 0.62, 0.24]}
        rotation={[0.08, -0.15, -0.05 + castPower * 0.24]}
      >
        <mesh
          position={[0.55 + castPower * 0.18, 0.06, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <cylinderGeometry args={[0.075, 0.11, 1.25, 5]} />
          <meshStandardMaterial
            color="#07131A"
            emissive="#144A5C"
            emissiveIntensity={0.35 + castPower * 0.4}
            flatShading
          />
        </mesh>
        {/* Orbe de energía mágica entre sus garras */}
        {castPower > 0.1 && (
          <mesh
            position={[1.25 + castPower * 0.18, 0.06, 0]}
            scale={0.14 + castPower * 0.14}
            rotation={[localFrame * 0.12, localFrame * 0.15, 0]}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              color={localFrame < 95 ? "#72FFF5" : "#80FFCC"}
              transparent
              opacity={0.85 * castPower}
            />
          </mesh>
        )}
      </group>

      {/* Brazo inferior extendido */}
      <group
        position={[0.18, 0.44, -0.22]}
        rotation={[-0.1, 0.12, -0.22 + castPower * 0.22]}
      >
        <mesh
          position={[0.5 + castPower * 0.15, -0.04, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <cylinderGeometry args={[0.07, 0.1, 1.15, 5]} />
          <meshStandardMaterial
            color="#07131A"
            emissive="#144A5C"
            emissiveIntensity={0.35 + castPower * 0.4}
            flatShading
          />
        </mesh>
      </group>
    </group>
  );
};

// Estela / anillos de energía mágica que viajan desde El Tabudo hacia la víctima
const HechizoMagico: React.FC<{
  localFrame: number;
  startF: number;
  endF: number;
  targetPos: readonly [number, number, number];
  color: string;
}> = ({ localFrame, startF, endF, targetPos, color }) => {
  const t = interpolate(localFrame, [startF, endF], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (localFrame < startF || localFrame > endF) return null;

  const opacity = interpolate(t, [0, 0.2, 0.78, 1], [0, 0.85, 0.7, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <group>
      {/* Partículas viajando desde las manos de El Tabudo hasta el objetivo */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const p = (t * 1.45 + i * 0.12) % 1;
        const px = interpolate(p, [0, 1], [-0.15, targetPos[0]]);
        const py =
          interpolate(p, [0, 1], [0.45, targetPos[1]]) +
          Math.sin(p * Math.PI * 3 + i) * 0.22;
        const pz =
          interpolate(p, [0, 1], [-0.25, targetPos[2]]) +
          Math.cos(p * Math.PI * 3 + i) * 0.18;
        return (
          <mesh
            key={i}
            position={[px, py, pz]}
            rotation={[localFrame * 0.18, i, 0]}
            scale={0.075 + (i % 3) * 0.025}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={color} transparent opacity={opacity} />
          </mesh>
        );
      })}

      {/* Anillos mágicos envolviendo al personaje durante la transformación */}
      {[0, 1, 2].map((rIdx) => {
        const ringScale =
          0.35 + ((t * 1.6 + rIdx * 0.33) % 1) * 0.85;
        const ringY = targetPos[1] - 0.35 + rIdx * 0.38;
        return (
          <mesh
            key={`ring-${rIdx}`}
            position={[targetPos[0], ringY, targetPos[2]]}
            rotation={[Math.PI / 2 + Math.sin(localFrame * 0.08 + rIdx) * 0.2, 0, localFrame * 0.08]}
            scale={ringScale}
          >
            <torusGeometry args={[0.58, 0.026, 5, 14]} />
            <meshBasicMaterial color={color} transparent opacity={opacity * 0.82} />
          </mesh>
        );
      })}
    </group>
  );
};

// Beat 1 (localFrame 0-108): Un hombre nadando es envuelto por el hechizo y se transforma en 32 peces de colores
const HombreAPeces: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const fishSpecs = useMemo(() => {
    const palette = [
      "#FF5252",
      "#FFB300",
      "#26E6D4",
      "#FF7A2F",
      "#B36BFF",
      "#5CE65C",
      "#FF5CA8",
      "#40C4FF",
    ];
    return Array.from({ length: 32 }, (_, i) => {
      const ang = (i / 32) * Math.PI * 2 + hash2(i, 4.1) * 0.4;
      const rad = 0.25 + hash2(i * 2.3, 9.7) * 0.85;
      return {
        ang,
        rad,
        vx: 0.028 + hash2(i * 3.1, 13.4) * 0.042,
        vy: (hash2(i * 5.7, 2.8) - 0.42) * 0.036,
        vz: (hash2(i * 7.3, 19.2) - 0.5) * 0.024,
        scale: 0.095 + hash2(i * 4.9, 27.1) * 0.075,
        color: palette[i % palette.length],
        phase: hash2(i, 31.5) * Math.PI * 2,
      };
    });
  }, []);

  if (localFrame > 112) return null;

  const originX = 1.05;
  const originY = 0.05;
  const originZ = -0.15;

  // 0-34: hombre flotando asustado | 34-54: se encoge y disuelve en un destello mágico
  const manScale = interpolate(localFrame, [32, 52], [1, 0.001], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const manGlow = interpolate(localFrame, [24, 44], [0, 2.4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const flail = Math.sin(localFrame * 0.35) * 0.45;

  // Destello central de transformación (localFrame 36-62)
  const flashScale = interpolate(
    localFrame,
    [34, 46, 62],
    [0.01, 1.15, 0.01],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const flashOp = interpolate(localFrame, [34, 46, 62], [0, 0.88, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 42-112: 32 peces multicolores brotan en espiral y nadan alejándose
  const fishT = localFrame - 40;
  const fishFade = interpolate(localFrame, [90, 112], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <group>
      {/* Hombre antes de transformarse */}
      {manScale > 0.02 && (
        <group
          position={[
            originX,
            originY + Math.sin(localFrame * 0.12) * 0.07,
            originZ,
          ]}
          rotation={[0, -0.25, Math.sin(localFrame * 0.1) * 0.12]}
          scale={manScale}
        >
          {/* Piernas */}
          <mesh position={[-0.1, -0.45, 0]} rotation={[flail * 0.5, 0, 0.08]}>
            <boxGeometry args={[0.14, 0.48, 0.14]} />
            <meshStandardMaterial
              color="#2D4054"
              emissive="#48E8DC"
              emissiveIntensity={manGlow * 0.6}
              flatShading
            />
          </mesh>
          <mesh position={[0.1, -0.45, 0]} rotation={[-flail * 0.5, 0, -0.08]}>
            <boxGeometry args={[0.14, 0.48, 0.14]} />
            <meshStandardMaterial
              color="#2D4054"
              emissive="#48E8DC"
              emissiveIntensity={manGlow * 0.6}
              flatShading
            />
          </mesh>
          {/* Torso */}
          <mesh position={[0, 0.02, 0]} castShadow>
            <boxGeometry args={[0.38, 0.52, 0.22]} />
            <meshStandardMaterial
              color="#E68A3E"
              emissive="#72FFF5"
              emissiveIntensity={manGlow}
              flatShading
            />
          </mesh>
          {/* Cabeza */}
          <mesh position={[0, 0.44, 0]} castShadow>
            <dodecahedronGeometry args={[0.16, 0]} />
            <meshStandardMaterial
              color="#D9A37C"
              emissive="#72FFF5"
              emissiveIntensity={manGlow * 0.8}
              flatShading
            />
          </mesh>
          {/* Brazos abiertos */}
          <mesh position={[-0.28, 0.12, 0]} rotation={[0, 0, 0.7 + flail]}>
            <boxGeometry args={[0.11, 0.42, 0.11]} />
            <meshStandardMaterial
              color="#D9A37C"
              emissive="#72FFF5"
              emissiveIntensity={manGlow * 0.8}
              flatShading
            />
          </mesh>
          <mesh position={[0.28, 0.12, 0]} rotation={[0, 0, -0.7 - flail]}>
            <boxGeometry args={[0.11, 0.42, 0.11]} />
            <meshStandardMaterial
              color="#D9A37C"
              emissive="#72FFF5"
              emissiveIntensity={manGlow * 0.8}
              flatShading
            />
          </mesh>
        </group>
      )}

      {/* Destello luminoso de la metamorfosis */}
      {flashOp > 0.02 && (
        <mesh
          position={[originX, originY, originZ]}
          scale={flashScale}
          rotation={[localFrame * 0.1, localFrame * 0.14, 0]}
        >
          <icosahedronGeometry args={[0.68, 0]} />
          <meshBasicMaterial color="#96FFF8" transparent opacity={flashOp} />
        </mesh>
      )}

      {/* Cardumen de 32 peces de colores brotando del hombre transformado */}
      {fishT > 0 &&
        fishFade > 0.02 &&
        fishSpecs.map((f, idx) => {
          const burst = interpolate(fishT, [0, 14], [0.05, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });
          const swirlAng = f.ang + fishT * 0.045;
          const fx =
            originX +
            Math.cos(swirlAng) * f.rad * burst +
            fishT * f.vx;
          const fy =
            originY +
            Math.sin(swirlAng) * f.rad * 0.72 * burst +
            fishT * f.vy +
            Math.sin(fishT * 0.25 + f.phase) * 0.08;
          const fz = originZ + fishT * f.vz;
          const tailWag = Math.sin(fishT * 0.65 + f.phase) * 0.45;
          const sc = f.scale * burst * fishFade;

          return (
            <group
              key={idx}
              position={[fx, fy, fz]}
              rotation={[0, -0.15, Math.atan2(f.vy, f.vx) * 0.5]}
              scale={sc}
            >
              {/* Cuerpo facetado del pez */}
              <mesh scale={[1.6, 0.85, 0.55]}>
                <octahedronGeometry args={[1, 0]} />
                <meshStandardMaterial
                  color={f.color}
                  emissive={f.color}
                  emissiveIntensity={0.45}
                  flatShading
                  roughness={0.35}
                />
              </mesh>
              {/* Aleta caudal moviéndose */}
              <mesh
                position={[-1.45, 0, 0]}
                rotation={[0, tailWag, Math.PI / 2]}
              >
                <coneGeometry args={[0.72, 1.05, 3]} />
                <meshStandardMaterial
                  color={f.color}
                  emissive={f.color}
                  emissiveIntensity={0.55}
                  flatShading
                />
              </mesh>
            </group>
          );
        })}
    </group>
  );
};

// Beat 2 (localFrame 92-200): Una mujer es envuelta por el hechizo y se transforma en una sirena luminosa
const MujerASirena: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  if (localFrame < 90) return null;

  // Entrada suave de la mujer (90-112)
  const enterT = interpolate(localFrame, [90, 112], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  // Transformación mágica de piernas -> cola de sirena (126-156)
  const morphT = interpolate(localFrame, [126, 156], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  // Ya como sirena, nada grácilmente hacia arriba-derecha (158-200)
  const swimAwayT = interpolate(localFrame, [158, 200], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });

  const x =
    interpolate(enterT, [0, 1], [1.95, 1.08]) +
    interpolate(swimAwayT, [0, 1], [0, 1.35]);
  const y =
    interpolate(enterT, [0, 1], [0.25, 0.14]) +
    interpolate(swimAwayT, [0, 1], [0, 0.92]) +
    Math.sin(localFrame * 0.1) * 0.07;
  const z = -0.15;

  const legScale = Math.max(0.001, 1 - morphT * 1.15);
  const tailScale = interpolate(morphT, [0.15, 1], [0.001, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const magicGlow = interpolate(
    localFrame,
    [122, 142, 166],
    [0, 1.8, 0.45],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const tailWave = Math.sin(localFrame * 0.24) * (0.22 + swimAwayT * 0.18);
  const bodyTilt = interpolate(swimAwayT, [0, 1], [0.05, -0.52]);

  return (
    <group position={[x, y, z]} rotation={[0, -0.18, bodyTilt]} scale={0.96}>
      {/* Cabello largo ondulante en el agua */}
      <mesh
        position={[-0.08, 0.36, -0.12]}
        rotation={[0.25, 0, 0.2 + Math.sin(localFrame * 0.14) * 0.14]}
      >
        <coneGeometry args={[0.22, 0.72, 5]} />
        <meshStandardMaterial color="#241816" flatShading roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.56, -0.02]}>
        <dodecahedronGeometry args={[0.175, 0]} />
        <meshStandardMaterial color="#241816" flatShading roughness={0.85} />
      </mesh>

      {/* Cabeza */}
      <mesh position={[0, 0.52, 0.04]} castShadow>
        <dodecahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial color="#DFAB86" flatShading />
      </mesh>

      {/* Torso (vestido coral que se fusiona con top turquesa de sirena) */}
      <mesh position={[0, 0.14, 0]} castShadow>
        <boxGeometry args={[0.3, 0.44, 0.19]} />
        <meshStandardMaterial
          color={morphT < 0.5 ? "#E86B82" : "#22C7B0"}
          emissive="#48F0D8"
          emissiveIntensity={magicGlow * 0.55}
          flatShading
        />
      </mesh>

      {/* Brazos extendidos con gracia */}
      <mesh
        position={[-0.22, 0.22, 0.02]}
        rotation={[0, 0, 0.65 + Math.sin(localFrame * 0.15) * 0.2]}
      >
        <boxGeometry args={[0.095, 0.38, 0.095]} />
        <meshStandardMaterial color="#DFAB86" flatShading />
      </mesh>
      <mesh
        position={[0.22, 0.22, 0.02]}
        rotation={[0, 0, -0.65 - Math.sin(localFrame * 0.15) * 0.2]}
      >
        <boxGeometry args={[0.095, 0.38, 0.095]} />
        <meshStandardMaterial color="#DFAB86" flatShading />
      </mesh>

      {/* Piernas humanas + falda (se disuelven al transformarse en sirena) */}
      {legScale > 0.02 && (
        <group position={[0, -0.1, 0]} scale={[1, legScale, 1]}>
          <mesh position={[0, -0.1, 0]}>
            <coneGeometry args={[0.24, 0.36, 6]} />
            <meshStandardMaterial
              color="#E86B82"
              emissive="#72FFE8"
              emissiveIntensity={magicGlow}
              flatShading
            />
          </mesh>
          <mesh position={[-0.08, -0.38, 0]}>
            <boxGeometry args={[0.1, 0.4, 0.1]} />
            <meshStandardMaterial color="#DFAB86" flatShading />
          </mesh>
          <mesh position={[0.08, -0.38, 0]}>
            <boxGeometry args={[0.1, 0.4, 0.1]} />
            <meshStandardMaterial color="#DFAB86" flatShading />
          </mesh>
        </group>
      )}

      {/* Cola de sirena turquesa-esmeralda brillante con aleta caudal bifurcada */}
      {tailScale > 0.02 && (
        <group position={[0, -0.08, 0]} scale={tailScale} rotation={[0, 0, tailWave * 0.55]}>
          {/* Segmento superior de la cola */}
          <mesh position={[0, -0.26, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.12, 0.48, 6]} />
            <meshStandardMaterial
              color="#1EC9A5"
              emissive="#32E8C8"
              emissiveIntensity={0.45 + magicGlow * 0.5}
              flatShading
              roughness={0.35}
            />
          </mesh>
          {/* Segmento inferior curvado y ondulante (se estrecha suavemente hacia la aleta) */}
          <group position={[0, -0.48, 0]} rotation={[0, 0, tailWave]}>
            <mesh position={[0, -0.24, 0]} rotation={[0, 0, Math.PI]} castShadow>
              <coneGeometry args={[0.125, 0.52, 6]} />
              <meshStandardMaterial
                color="#26D6BC"
                emissive="#4EF5D8"
                emissiveIntensity={0.5 + magicGlow * 0.5}
                flatShading
                roughness={0.3}
              />
            </mesh>
            {/* Aleta caudal bifurcada luminosa */}
            <mesh position={[-0.14, -0.58, 0]} rotation={[0, 0, -2.55]} scale={[1, 1, 0.35]}>
              <coneGeometry args={[0.14, 0.42, 4]} />
              <meshStandardMaterial
                color="#72FFF0"
                emissive="#48E8D4"
                emissiveIntensity={0.85}
                flatShading
              />
            </mesh>
            <mesh position={[0.14, -0.58, 0]} rotation={[0, 0, 2.55]} scale={[1, 1, 0.35]}>
              <coneGeometry args={[0.14, 0.42, 4]} />
              <meshStandardMaterial
                color="#72FFF0"
                emissive="#48E8D4"
                emissiveIntensity={0.85}
                flatShading
              />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
};

// Burbujas nocturnas ascendentes + rayos de luz de luna penetrando la superficie del agua
const AmbienteNocturnoSubmarino: React.FC<{ localFrame: number }> = ({
  localFrame,
}) => {
  const bubbleRef = useRef<THREE.InstancedMesh>(null);

  const bubbles = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        x: (hash2(i * 1.9, 4.3) - 0.5) * 9.0,
        z: (hash2(i * 2.7, 9.1) - 0.5) * 6.0 - 0.8,
        phase: hash2(i * 3.7, 15.2),
        speed: 0.009 + hash2(i * 5.3, 21.8) * 0.012,
        size: 0.03 + hash2(i * 7.1, 2.4) * 0.06,
      })),
    [],
  );

  useLayoutEffect(() => {
    const mesh = bubbleRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();

    bubbles.forEach((b, idx) => {
      const cycle = (localFrame * b.speed + b.phase) % 1;
      const y = interpolate(cycle, [0, 1], [-2.6, 2.6]);
      const wobble = Math.sin(localFrame * 0.1 + idx) * 0.09;
      dummy.position.set(b.x + wobble, y, b.z);
      dummy.scale.setScalar(b.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
  }, [bubbles, localFrame]);

  return (
    <group>
      {/* Superficie del agua nocturna vista desde abajo brillando con la luna */}
      <mesh position={[0, 2.75, -1.2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[24, 18, 16, 12]} />
        <meshStandardMaterial
          color="#3A96A8"
          emissive="#1C5C6E"
          emissiveIntensity={0.65}
          transparent
          opacity={0.78}
          flatShading
        />
      </mesh>

      {/* Rayos de luz de luna diagonales */}
      {[
        { x: -1.6, z: -1.2, rot: -0.22 },
        { x: 0.2, z: -1.6, rot: -0.18 },
        { x: 2.0, z: -1.0, rot: -0.24 },
      ].map((r, idx) => (
        <mesh
          key={idx}
          position={[r.x + Math.sin(localFrame * 0.03 + idx) * 0.08, 0.3, r.z]}
          rotation={[0, 0, r.rot]}
        >
          <cylinderGeometry args={[0.35, 1.25, 5.4, 6, 1, true]} />
          <meshBasicMaterial
            color="#7AE8EC"
            transparent
            opacity={0.11}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Fondo rocoso oscuro del abismo */}
      <mesh position={[0, -2.75, -1.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 18, 18, 14]} />
        <meshStandardMaterial color="#10252E" flatShading roughness={0.96} />
      </mesh>
      {[-3.2, -1.4, 1.2, 3.0].map((rx, idx) => (
        <mesh key={idx} position={[rx, -2.4, -2.2 - (idx % 2) * 1.1]} scale={[1.2, 0.7, 1.0]}>
          <dodecahedronGeometry args={[0.8, 0]} />
          <meshStandardMaterial color="#18323D" flatShading roughness={0.95} />
        </mesh>
      ))}

      {/* Burbujas ascendentes */}
      <instancedMesh ref={bubbleRef} args={[undefined, undefined, bubbles.length]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#B8F4F6" transparent opacity={0.62} />
      </instancedMesh>
    </group>
  );
};

// Escena 8: Leyenda de El Tabudo en el pensamiento del pescador (frames 1800-2000)
// 1) Convierte a un hombre en muchos peces de colores (localFrame 0-108)
// 2) Convierte a una mujer en una sirena luminosa (localFrame 92-200)
export const EscenaPensamientoTabudo: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const localFrame = Math.max(0, frame - startFrame);

  return (
    <group>
      <fog attach="fog" args={["#0B2736", 3.5, 14.5]} />

      {/* Iluminación lunar fría desde arriba + acento turquesa bioluminiscente */}
      <ambientLight intensity={0.45} color="#68C4D4" />
      <directionalLight position={[2, 8, 3]} intensity={1.55} color="#B4ECF6" />
      <pointLight
        position={[0.6, 0.4, 1.4]}
        color="#48E4D8"
        intensity={4.2}
        distance={11}
        decay={1.4}
      />

      <AmbienteNocturnoSubmarino localFrame={localFrame} />
      <SiluetaTabudo localFrame={localFrame} />

      {/* Hechizo 1: Hombre -> Peces de colores */}
      <HechizoMagico
        localFrame={localFrame}
        startF={18}
        endF={66}
        targetPos={[1.05, 0.05, -0.15]}
        color="#72FFF5"
      />
      <HombreAPeces localFrame={localFrame} />

      {/* Hechizo 2: Mujer -> Sirena */}
      <HechizoMagico
        localFrame={localFrame}
        startF={114}
        endF={166}
        targetPos={[1.08, 0.14, -0.15]}
        color="#78FFCC"
      />
      <MujerASirena localFrame={localFrame} />
    </group>
  );
};
