import React from "react";
import { useCurrentFrame } from "remotion";
import {
  getCoastRadius,
  getTerrainHeight,
  ISLAND_POS,
  PALETTE,
  WATER_LEVEL,
} from "./caldera-geometry";

// Posición exacta de la Tienda de Buceo en la playa sur-sureste mirando hacia el lago e Isla Teopán
const DIVE_ANGLE = 1.08;
const DIVE_R = getCoastRadius(DIVE_ANGLE) + 0.32;
export const DIVE_SHOP_X = Math.cos(DIVE_ANGLE) * DIVE_R;
export const DIVE_SHOP_Z = Math.sin(DIVE_ANGLE) * DIVE_R;
export const DIVE_SHOP_Y = Math.max(
  0.08,
  getTerrainHeight(DIVE_SHOP_X, DIVE_SHOP_Z),
);
// Dirección mirando hacia el centro del lago (-DIVE_SHOP_X, -DIVE_SHOP_Z)
export const DIVE_SHOP_ROT_Y = Math.atan2(-DIVE_SHOP_X, -DIVE_SHOP_Z);

// Monolito ceremonial de Isla Teopán (mismo lenguaje arquitectónico que los sumergidos)
const MonolitoIsla: React.FC<{
  pos: readonly [number, number, number];
  height: number;
  rotY: number;
  tilt?: number;
}> = ({ pos, height, rotY, tilt = 0 }) => (
  <group position={[pos[0], pos[1], pos[2]]} rotation={[tilt, rotY, -tilt * 0.5]}>
    <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.24, 0.1, 0.2]} />
      <meshStandardMaterial color="#7C7966" flatShading roughness={0.95} />
    </mesh>
    <mesh position={[0, height * 0.5 + 0.08, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.16, height, 0.12]} />
      <meshStandardMaterial color={PALETTE.stone} flatShading roughness={0.92} />
    </mesh>
    {/* Relieve frontal tallado */}
    <mesh position={[0, height * 0.58 + 0.08, 0.068]}>
      <boxGeometry args={[0.1, height * 0.3, 0.03]} />
      <meshStandardMaterial color="#C2B89B" flatShading roughness={0.9} />
    </mesh>
    <mesh position={[0, height + 0.11, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.1, 0.1, 5]} />
      <meshStandardMaterial color="#83826D" flatShading roughness={0.94} />
    </mesh>
  </group>
);

// Santuario antiguo sobre la cima de Isla Teopán: altar de sacrificio escalonado, braseros y monolitos
const SantuarioTeopan: React.FC = () => {
  const frame = useCurrentFrame();
  const emberPulse = 1.4 + Math.sin(frame * 0.18) * 0.45;
  const smokeY = (frame % 60) / 60;

  return (
    <group position={[ISLAND_POS[0], WATER_LEVEL + 0.66, ISLAND_POS[1]]} rotation={[0, 0.55, 0]}>
      {/* Plataforma escalonada antigua */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.1, 0.78]} />
        <meshStandardMaterial color="#7B7867" flatShading roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.14, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.09, 0.56]} />
        <meshStandardMaterial color={PALETTE.stone} flatShading roughness={0.94} />
      </mesh>
      {/* Escalinata frontal */}
      <mesh position={[0, 0.08, 0.34]} rotation={[-0.45, 0, 0]}>
        <boxGeometry args={[0.26, 0.24, 0.08]} />
        <meshStandardMaterial color="#9C967E" flatShading roughness={0.94} />
      </mesh>

      {/* Piedra / altar de sacrificio ceremonial en el centro */}
      <mesh position={[0, 0.24, 0]} rotation={[0.08, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.12, 0.22]} />
        <meshStandardMaterial color="#B7AE94" flatShading roughness={0.9} />
      </mesh>
      {/* Talla roja/ocre oscura en el borde superior de la piedra ceremonial */}
      <mesh position={[0, 0.305, 0]} rotation={[0.08, 0, 0]}>
        <boxGeometry args={[0.22, 0.015, 0.12]} />
        <meshStandardMaterial color="#7A3224" flatShading roughness={0.85} />
      </mesh>

      {/* Dos braseros ceremoniales encendidos flanqueando el altar */}
      {([-0.32, 0.32] as const).map((bx, idx) => (
        <group key={idx} position={[bx, 0.12, 0.18]}>
          <mesh position={[0, 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.055, 0.12, 6]} />
            <meshStandardMaterial color="#6F6B5D" flatShading roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.13, 0]}>
            <octahedronGeometry args={[0.045, 0]} />
            <meshStandardMaterial
              color="#FF9E00"
              emissive="#FF4D00"
              emissiveIntensity={emberPulse}
              flatShading
            />
          </mesh>
          {/* Hilo sutil de humo ceremonial */}
          <mesh
            position={[Math.sin(frame * 0.08 + idx) * 0.03, 0.2 + smokeY * 0.38, 0]}
            scale={0.045 + smokeY * 0.04}
          >
            <icosahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              color="#DDE3E6"
              transparent
              opacity={(1 - smokeY) * 0.45}
            />
          </mesh>
        </group>
      ))}

      {/* Monolitos tallados flanqueando el santuario */}
      <MonolitoIsla pos={[-0.44, 0.0, -0.18]} height={0.56} rotY={0.28} tilt={0.04} />
      <MonolitoIsla pos={[0.42, 0.0, -0.22]} height={0.62} rotY={-0.32} tilt={-0.05} />
      <MonolitoIsla pos={[0.0, 0.04, -0.34]} height={0.48} rotY={0.0} tilt={0.02} />
    </group>
  );
};

// Tienda / Cabaña de buceo low-poly en la playa con muelle, bandera de buceo, tanques, traje y kayak
const TiendaDeBuceo: React.FC = () => {
  return (
    <group
      position={[DIVE_SHOP_X, DIVE_SHOP_Y, DIVE_SHOP_Z]}
      rotation={[0, DIVE_SHOP_ROT_Y, 0]}
      scale={0.46}
    >
      {/* Plataforma de madera sobre pilotes en la orilla */}
      <mesh position={[0, 0.14, 0.15]} castShadow receiveShadow>
        <boxGeometry args={[1.55, 0.1, 1.45]} />
        <meshStandardMaterial color="#745B3B" flatShading roughness={0.92} />
      </mesh>
      {/* Pilotes */}
      {([-0.68, 0.68] as const).map((px) =>
        ([-0.48, 0.78] as const).map((pz) => (
          <mesh key={`${px}-${pz}`} position={[px, -0.08, pz]} castShadow>
            <cylinderGeometry args={[0.05, 0.055, 0.45, 5]} />
            <meshStandardMaterial color="#5B4C30" flatShading roughness={0.95} />
          </mesh>
        )),
      )}

      {/* Paredes de la cabaña de madera (con puerta frontal abierta al lago) */}
      {/* Pared trasera */}
      <mesh position={[0, 0.54, -0.45]} castShadow receiveShadow>
        <boxGeometry args={[1.38, 0.72, 0.08]} />
        <meshStandardMaterial color="#745B3B" flatShading roughness={0.92} />
      </mesh>
      {/* Paredes laterales */}
      <mesh position={[-0.65, 0.54, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 0.72, 0.86]} />
        <meshStandardMaterial color="#6B5335" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[0.65, 0.54, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 0.72, 0.86]} />
        <meshStandardMaterial color="#6B5335" flatShading roughness={0.92} />
      </mesh>
      {/* Frente con marco de puerta abierta */}
      <mesh position={[-0.45, 0.54, 0.36]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.72, 0.08]} />
        <meshStandardMaterial color="#745B3B" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[0.45, 0.54, 0.36]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.72, 0.08]} />
        <meshStandardMaterial color="#745B3B" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.82, 0.36]} castShadow>
        <boxGeometry args={[0.56, 0.16, 0.08]} />
        <meshStandardMaterial color="#61482B" flatShading roughness={0.92} />
      </mesh>

      {/* Luz cálida interior de lámpara colgante */}
      <pointLight
        position={[0, 0.68, -0.05]}
        color="#FFBE66"
        intensity={1.8}
        distance={3.5}
        decay={1.6}
      />
      <mesh position={[0, 0.72, -0.05]}>
        <octahedronGeometry args={[0.06, 0]} />
        <meshStandardMaterial
          color="#FFE394"
          emissive="#FFA834"
          emissiveIntensity={2.0}
          flatShading
        />
      </mesh>

      {/* Techo a dos aguas estilo tropical low-poly */}
      <mesh position={[0, 1.12, 0.08]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.28, 0.54, 4]} />
        <meshStandardMaterial color="#8A6C44" flatShading roughness={0.94} />
      </mesh>

      {/* Postes del porche frontal */}
      <mesh position={[-0.68, 0.54, 0.78]} castShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.74, 5]} />
        <meshStandardMaterial color="#5B4C30" flatShading />
      </mesh>
      <mesh position={[0.68, 0.54, 0.78]} castShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.74, 5]} />
        <meshStandardMaterial color="#5B4C30" flatShading />
      </mesh>

      {/* Letrero de Tienda de Buceo montado limpiamente al frente del alero */}
      <group position={[0, 0.98, 0.92]}>
        <mesh castShadow>
          <boxGeometry args={[0.66, 0.22, 0.05]} />
          <meshStandardMaterial color="#20B0A0" flatShading roughness={0.6} />
        </mesh>
        {/* Bandera de buceo a la izquierda del letrero */}
        <mesh position={[-0.19, 0, 0.032]}>
          <boxGeometry args={[0.2, 0.14, 0.015]} />
          <meshStandardMaterial color="#E53935" flatShading />
        </mesh>
        <mesh position={[-0.19, 0, 0.042]} rotation={[0, 0, -0.58]}>
          <boxGeometry args={[0.23, 0.035, 0.01]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        {/* Detalle estilizado de texto en el letrero */}
        <mesh position={[0.1, 0.03, 0.032]}>
          <boxGeometry args={[0.28, 0.032, 0.01]} />
          <meshBasicMaterial color="#F7FBFC" />
        </mesh>
        <mesh position={[0.08, -0.035, 0.032]}>
          <boxGeometry args={[0.22, 0.025, 0.01]} />
          <meshBasicMaterial color="#D4F2F0" />
        </mesh>
      </group>

      {/* Rack de 3 tanques de buceo (amarillos y turquesa) en el porche izquierdo */}
      <group position={[-0.46, 0.2, 0.58]}>
        {([-0.1, 0, 0.1] as const).map((tx, idx) => (
          <group key={idx} position={[tx, 0, 0]}>
            <mesh position={[0, 0.15, 0]} castShadow>
              <cylinderGeometry args={[0.038, 0.038, 0.26, 7]} />
              <meshStandardMaterial
                color={idx === 1 ? "#20B0A0" : "#F4C430"}
                flatShading
                roughness={0.35}
              />
            </mesh>
            <mesh position={[0, 0.29, 0]}>
              <cylinderGeometry args={[0.015, 0.02, 0.04, 6]} />
              <meshStandardMaterial color="#2A2D30" flatShading />
            </mesh>
          </group>
        ))}
      </group>

      {/* Traje de neopreno colgado + aletas en el porche derecho */}
      <group position={[0.48, 0.45, 0.55]}>
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.34, 0.05]} />
          <meshStandardMaterial color="#151512" flatShading roughness={0.85} />
        </mesh>
        {/* Aletas turquesa apoyadas abajo */}
        <mesh position={[0.08, -0.2, 0.08]} rotation={[-0.25, 0.3, 0]}>
          <boxGeometry args={[0.07, 0.16, 0.025]} />
          <meshStandardMaterial color="#20B0A0" flatShading />
        </mesh>
        <mesh position={[-0.02, -0.2, 0.1]} rotation={[-0.25, -0.2, 0]}>
          <boxGeometry args={[0.07, 0.16, 0.025]} />
          <meshStandardMaterial color="#20B0A0" flatShading />
        </mesh>
      </group>

      {/* Muelle de madera extendiéndose desde la tienda hacia el lago */}
      <mesh position={[0, 0.08, 1.35]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.06, 1.25]} />
        <meshStandardMaterial color="#7D6241" flatShading roughness={0.92} />
      </mesh>

      {/* Kayak turquesa/naranja amarrado junto al muelle */}
      <group position={[0.56, -0.02, 1.45]} rotation={[0, 0.25, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.2, 0.08, 0.72]} />
          <meshStandardMaterial color="#F27D3B" flatShading roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[0.12, 0.04, 0.28]} />
          <meshStandardMaterial color="#292C26" flatShading />
        </mesh>
      </group>
    </group>
  );
};

// Escena 6: Santuario antiguo en Isla Teopán + Tienda de Buceo en la orilla
// Ambos se ocultan durante la era volcánica y la tormenta (frames 305-685) para mantener coherencia histórica
export const EscenaTeopanYBuceo: React.FC = () => {
  const frame = useCurrentFrame();

  const showModernEra = frame < 305 || frame > 685;
  if (!showModernEra) return null;

  return (
    <group>
      <SantuarioTeopan />
      <TiendaDeBuceo />
    </group>
  );
};
