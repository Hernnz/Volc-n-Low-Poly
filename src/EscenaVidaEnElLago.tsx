import React from "react";
import { useCurrentFrame } from "remotion";
import { keepOutsideIsland, PALETTE, WATER_LEVEL } from "./caldera-geometry";

// Moto acuática (jet ski) low-poly con piloto y estela curva de espuma blanca
const JetSkiAnimado: React.FC<{
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  bodyColor: string;
  riderColor: string;
}> = ({
  centerX,
  centerZ,
  radiusX,
  radiusZ,
  speed,
  phase,
  bodyColor,
  riderColor,
}) => {
  const frame = useCurrentFrame();
  const t = frame * speed + phase;

  const getPos = (time: number) =>
    keepOutsideIsland(
      centerX + Math.cos(time) * radiusX,
      centerZ + Math.sin(time) * radiusZ,
      0.65,
    );

  const curr = getPos(t);
  const next = getPos(t + 0.08);
  const rotY = Math.atan2(next.x - curr.x, next.z - curr.z);
  const bob = Math.sin(frame * 0.28 + phase) * 0.02;

  // 7 segmentos de estela curva blanca detrás del jet ski
  const wakeSteps = [1, 2, 3, 4, 5, 6, 7];

  return (
    <group>
      {/* Estela curva de espuma */}
      {wakeSteps.map((step) => {
        const prev = getPos(t - step * 0.065);
        const wScale = 0.09 + step * 0.036;
        const opacity = Math.max(0.08, 0.72 - step * 0.09);
        return (
          <mesh
            key={step}
            position={[prev.x, WATER_LEVEL + 0.025, prev.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[wScale, 8]} />
            <meshBasicMaterial
              color={PALETTE.foam}
              transparent
              opacity={opacity}
            />
          </mesh>
        );
      })}

      {/* Moto acuática + piloto inclinado hacia adelante (escala proporcional al lago) */}
      <group
        position={[curr.x, WATER_LEVEL + 0.05 + bob, curr.z]}
        rotation={[0, rotY, -0.14]}
        scale={0.58}
      >
        {/* Casco del jet ski */}
        <mesh position={[0, 0.04, 0]} castShadow>
          <boxGeometry args={[0.28, 0.12, 0.72]} />
          <meshStandardMaterial color="#FFFFFF" flatShading roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.12, 0.04]} castShadow>
          <boxGeometry args={[0.26, 0.1, 0.56]} />
          <meshStandardMaterial color={bodyColor} flatShading roughness={0.4} />
        </mesh>
        {/* Proa afilada */}
        <mesh position={[0, 0.08, 0.44]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.14, 0.24, 4]} />
          <meshStandardMaterial color={bodyColor} flatShading roughness={0.4} />
        </mesh>
        {/* Manubrio */}
        <mesh position={[0, 0.24, 0.18]}>
          <boxGeometry args={[0.26, 0.04, 0.04]} />
          <meshStandardMaterial color="#1F2429" flatShading />
        </mesh>

        {/* Piloto inclinado conduciendo */}
        <group position={[0, 0.22, -0.06]} rotation={[0.28, 0, 0]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <boxGeometry args={[0.2, 0.28, 0.14]} />
            <meshStandardMaterial color={riderColor} flatShading />
          </mesh>
          <mesh position={[0, 0.36, 0.02]} castShadow>
            <dodecahedronGeometry args={[0.095, 0]} />
            <meshStandardMaterial color="#D9A37C" flatShading />
          </mesh>
          {/* Brazos al manubrio */}
          <mesh position={[-0.12, 0.18, 0.14]} rotation={[0.9, 0, 0]}>
            <boxGeometry args={[0.06, 0.22, 0.06]} />
            <meshStandardMaterial color="#D9A37C" flatShading />
          </mesh>
          <mesh position={[0.12, 0.18, 0.14]} rotation={[0.9, 0, 0]}>
            <boxGeometry args={[0.06, 0.22, 0.06]} />
            <meshStandardMaterial color="#D9A37C" flatShading />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// Persona nadando o flotando con salvavidas disfrutando del lago
const Nadador: React.FC<{
  x: number;
  z: number;
  phase: number;
  floatColor?: string;
  swimDir: number;
}> = ({ x, z, phase, floatColor, swimDir }) => {
  const frame = useCurrentFrame();
  const safePos = keepOutsideIsland(
    x + Math.sin(frame * 0.018 + phase) * 0.35,
    z + Math.cos(frame * 0.015 + phase) * 0.28,
    0.55,
  );
  const stroke = Math.sin(frame * 0.22 + phase);
  const rippleCycle = ((frame + phase * 15) % 45) / 45;

  return (
    <group
      position={[safePos.x, WATER_LEVEL + 0.02, safePos.z]}
      rotation={[0, swimDir, 0]}
      scale={0.58}
    >
      {/* Onda suave alrededor del nadador */}
      <mesh
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={0.45 + rippleCycle * 1.1}
      >
        <ringGeometry args={[0.18, 0.23, 14]} />
        <meshBasicMaterial
          color={PALETTE.foam}
          transparent
          opacity={(1 - rippleCycle) * 0.55}
        />
      </mesh>

      {/* Salvavidas colorido opcional */}
      {floatColor && (
        <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.17, 0.06, 6, 10]} />
          <meshStandardMaterial color={floatColor} flatShading roughness={0.5} />
        </mesh>
      )}

      {/* Cabeza y brazos nadando */}
      <mesh position={[0, 0.1, 0.06]} castShadow>
        <dodecahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color="#D9A37C" flatShading />
      </mesh>
      <mesh position={[0, 0.14, 0.04]} scale={[1.05, 0.6, 1.05]}>
        <dodecahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color="#382518" flatShading />
      </mesh>
      {/* Brazada */}
      <mesh position={[-0.14, 0.06 + Math.max(0, stroke) * 0.1, 0.12]} rotation={[stroke * 0.9, 0, 0.2]}>
        <boxGeometry args={[0.055, 0.2, 0.055]} />
        <meshStandardMaterial color="#D9A37C" flatShading />
      </mesh>
      <mesh position={[0.14, 0.06 + Math.max(0, -stroke) * 0.1, 0.12]} rotation={[-stroke * 0.9, 0, -0.2]}>
        <boxGeometry args={[0.055, 0.2, 0.055]} />
        <meshStandardMaterial color="#D9A37C" flatShading />
      </mesh>
    </group>
  );
};

// Escena 11: Vida recreativa en el lago (jet skis con estelas curvas + personas nadando)
export const EscenaVidaEnElLago: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();

  // Visible durante la escena final (y desde unos frames antes para que ya estén en movimiento al alejarse la cámara)
  if (frame < startFrame - 90) return null;

  return (
    <group>
      {/* 2 Jet Skis en bahías abiertas completamente alejadas de la isla sólida y el bote */}
      <JetSkiAnimado
        centerX={1.25}
        centerZ={3.15}
        radiusX={1.55}
        radiusZ={1.25}
        speed={0.032}
        phase={0.4}
        bodyColor="#E53935"
        riderColor="#1E2B38"
      />
      <JetSkiAnimado
        centerX={-3.05}
        centerZ={0.65}
        radiusX={1.35}
        radiusZ={1.55}
        speed={-0.028}
        phase={2.2}
        bodyColor="#F4C430"
        riderColor="#20B0A0"
      />

      {/* 5 personas nadando y flotando en bahías soleadas sin tocar la isla */}
      <Nadador x={3.85} z={2.65} phase={0.5} floatColor="#FF7B00" swimDir={0.8} />
      <Nadador x={4.35} z={1.85} phase={1.9} swimDir={-0.5} />
      <Nadador x={-1.35} z={4.25} phase={3.1} floatColor="#20B0A0" swimDir={1.6} />
      <Nadador x={-0.25} z={4.65} phase={4.4} swimDir={-1.2} />
      <Nadador x={-4.25} z={2.45} phase={5.2} floatColor="#F4C430" swimDir={0.3} />
    </group>
  );
};
