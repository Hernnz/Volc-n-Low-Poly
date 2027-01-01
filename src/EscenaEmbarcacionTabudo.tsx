import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import {
  hash2,
  keepOutsideIsland,
  PALETTE,
  WATER_LEVEL,
} from "./caldera-geometry";

// Posición base de la embarcación en aguas abiertas al oeste-noroeste del lago (lejos de la isla sólida)
export const BOAT_START_X = -2.25;
export const BOAT_START_Z = -2.65;
export const BOAT_END_X = -0.85;
export const BOAT_END_Z = -1.35;

// Pasajero low-poly en la embarcación que reacciona con asombro (se inclina y levanta los brazos)
const PasajeroBote: React.FC<{
  pos: readonly [number, number, number];
  shirtColor: string;
  hairColor: string;
  shockT: number;
  seed: number;
  localFrame: number;
}> = ({ pos, shirtColor, hairColor, shockT, seed, localFrame }) => {
  // Al asombrarse se inclinan hacia el borde derecho (+X del bote) y alzan ambos brazos
  const leanZ = interpolate(shockT, [0, 1], [0, -0.28]);
  const armRaise = interpolate(shockT, [0, 1], [0.2, -2.35]);
  const tremble = shockT > 0.5 ? Math.sin(localFrame * 0.45 + seed) * 0.06 : 0;

  return (
    <group position={[pos[0], pos[1], pos[2]]} rotation={[0, 0, leanZ]}>
      {/* Piernas / pantalón */}
      <mesh position={[0, 0.16, 0]} castShadow>
        <boxGeometry args={[0.2, 0.32, 0.16]} />
        <meshStandardMaterial color="#3B4958" flatShading />
      </mesh>
      {/* Torso / camisa colorida */}
      <mesh position={[0, 0.46, 0]} castShadow>
        <boxGeometry args={[0.24, 0.32, 0.16]} />
        <meshStandardMaterial color={shirtColor} flatShading roughness={0.85} />
      </mesh>
      {/* Cabeza mirando hacia donde cayó la persona */}
      <group position={[0, 0.74, 0]} rotation={[0.15 * shockT, -0.45 * shockT, 0]}>
        <mesh castShadow>
          <dodecahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#D9A37C" flatShading />
        </mesh>
        <mesh position={[0, 0.06, -0.02]} scale={[1.05, 0.65, 1.05]}>
          <dodecahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color={hairColor} flatShading />
        </mesh>
      </group>
      {/* Brazos levantados en señal de asombro */}
      <mesh
        position={[0.16, 0.54, 0]}
        rotation={[armRaise + tremble, 0, 0.25 + shockT * 0.35]}
        castShadow
      >
        <boxGeometry args={[0.075, 0.28, 0.075]} />
        <meshStandardMaterial color="#D9A37C" flatShading />
      </mesh>
      <mesh
        position={[-0.16, 0.54, 0]}
        rotation={[armRaise - tremble, 0, -0.25 - shockT * 0.35]}
        castShadow
      >
        <boxGeometry args={[0.075, 0.28, 0.075]} />
        <meshStandardMaterial color="#D9A37C" flatShading />
      </mesh>
    </group>
  );
};

// Escena 10 (frames 2640-3060 = 14 segundos):
// Embarcación en el lago -> cae una persona -> El Tabudo emerge, la toma y se la lleva al fondo ->
// todos en el bote quedan asombrados mirando las ondas en el agua
export const EscenaEmbarcacionTabudo: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - startFrame;

  const splashDrops = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const ang = (i / 28) * Math.PI * 2 + hash2(i, 3.7) * 0.25;
        const spd = 0.035 + hash2(i, 9.2) * 0.05;
        return {
          vx: Math.cos(ang) * spd,
          vy: 0.1 + hash2(i, 14.5) * 0.09,
          vz: Math.sin(ang) * spd,
          s: 0.045 + hash2(i, 21.3) * 0.06,
        };
      }),
    [],
  );

  if (localFrame < -30) return null;

  // 0-90: la lancha navega y se detiene ligeramente tras la caída
  const cruiseT = interpolate(localFrame, [0, 115], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const rawBoatX = interpolate(cruiseT, [0, 1], [BOAT_START_X, BOAT_END_X]);
  const rawBoatZ = interpolate(cruiseT, [0, 1], [BOAT_START_Z, BOAT_END_Z]);
  const safeBoat = keepOutsideIsland(rawBoatX, rawBoatZ, 1.05);
  const boatX = safeBoat.x;
  const boatZ = safeBoat.z;
  const boatRotY = Math.atan2(
    BOAT_END_X - BOAT_START_X,
    BOAT_END_Z - BOAT_START_Z,
  );

  // Sacudida brusca del bote al momento de la caída (localFrame 75-120)
  const rockAmp = interpolate(localFrame, [72, 92, 130], [0.02, 0.22, 0.03], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const boatRoll = Math.sin(localFrame * 0.28) * rockAmp;
  const boatBob = Math.sin(localFrame * 0.1) * 0.03;

  // Reacción de asombro de todos los pasajeros en el bote (localFrame 95 -> 130)
  const shockT = interpolate(localFrame, [95, 128], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.4)),
  });

  // Persona que cae al agua (en coordenadas relativas al bote):
  // 0-85: de pie en el borde derecho (+X = 0.42)
  // 85-125: tropieza y cae al agua (+X: 0.42 -> 1.45, Y: 0.2 -> -0.12)
  // 125-215: chapotea asustada en la superficie
  // 215-295: El Tabudo la toma y la arrastra al fondo del lago (Y: -0.12 -> -2.6)
  const fallT = interpolate(localFrame, [85, 124], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dragDownT = interpolate(localFrame, [215, 295], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });

  const victimLocalX = interpolate(fallT, [0, 1], [0.38, 1.45]);
  const victimLocalZ = interpolate(fallT, [0, 1], [0.35, 0.25]);
  const victimLocalY =
    localFrame < 85
      ? 0.22
      : localFrame < 124
        ? 0.22 + Math.sin(fallT * Math.PI) * 0.55 - fallT * 0.42
        : -0.18 +
          Math.sin(localFrame * 0.35) * 0.06 * (1 - dragDownT) -
          dragDownT * 2.5;
  const victimSpin =
    localFrame < 85
      ? 0
      : localFrame < 124
        ? -fallT * 1.9
        : -0.35 + Math.sin(localFrame * 0.25) * 0.15;
  const victimVisible = dragDownT < 0.96;

  // El Tabudo emerge detrás de la persona (165-215), la sujeta con ambos brazos y la hunde al fondo (215-305)
  const tabudoRiseT = interpolate(localFrame, [165, 215], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const tabudoSinkT = interpolate(localFrame, [218, 305], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const tabudoY =
    interpolate(tabudoRiseT, [0, 1], [-2.1, -0.05]) -
    interpolate(tabudoSinkT, [0, 1], [0, 2.55]);
  const tabudoVisible = localFrame >= 162 && localFrame <= 308;

  // Vórtice oscuro + salpicaduras (al caer: localFrame 122, y al hundirse: localFrame 255)
  const splash1T = localFrame - 122;
  const splash2T = localFrame - 245;
  const vortexScale = interpolate(
    localFrame,
    [155, 215, 295, 360],
    [0.01, 1.35, 1.1, 0.01],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const vortexOp = interpolate(
    localFrame,
    [155, 200, 290, 360],
    [0, 0.68, 0.45, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Ondas persistentes donde desapareció la persona
  const finalRippleCycle = (Math.max(0, localFrame - 255) % 55) / 55;
  const finalRippleOp =
    localFrame > 255
      ? interpolate(finalRippleCycle, [0, 0.2, 1], [0, 0.65, 0])
      : 0;

  return (
    <group
      position={[boatX, WATER_LEVEL + boatBob, boatZ]}
      rotation={[0, boatRotY, 0]}
      scale={0.54}
    >
      {/* Casco de la embarcación turística */}
      <group rotation={[0, 0, boatRoll]}>
        {/* Casco blanco principal */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.32, 2.25]} />
          <meshStandardMaterial color="#F5F7F8" flatShading roughness={0.55} />
        </mesh>
        {/* Franja turquesa lateral */}
        <mesh position={[0, 0.18, 0]}>
          <boxGeometry args={[1.08, 0.08, 2.22]} />
          <meshStandardMaterial color="#20B0A0" flatShading roughness={0.5} />
        </mesh>
        {/* Proa en punta */}
        <mesh position={[0, 0.14, 1.38]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.54, 0.62, 4]} />
          <meshStandardMaterial color="#F5F7F8" flatShading roughness={0.55} />
        </mesh>
        {/* Cubierta interior de madera */}
        <mesh position={[0, 0.26, 0]} receiveShadow>
          <boxGeometry args={[0.88, 0.08, 2.02]} />
          <meshStandardMaterial color="#8A6942" flatShading roughness={0.9} />
        </mesh>
        {/* Bancas de madera */}
        {[-0.45, 0.25].map((bz, idx) => (
          <mesh key={idx} position={[0, 0.35, bz]} castShadow>
            <boxGeometry args={[0.84, 0.06, 0.24]} />
            <meshStandardMaterial color="#6B5032" flatShading />
          </mesh>
        ))}
        {/* Motor fuera de borda atrás */}
        <mesh position={[0, 0.24, -1.22]} castShadow>
          <boxGeometry args={[0.2, 0.36, 0.24]} />
          <meshStandardMaterial color="#2A3036" flatShading />
        </mesh>

        {/* 3 pasajeros que se quedan asombrados mirando hacia el agua */}
        <PasajeroBote
          pos={[-0.24, 0.3, -0.45]}
          shirtColor="#E53935"
          hairColor="#3A2618"
          shockT={shockT}
          seed={1}
          localFrame={localFrame}
        />
        <PasajeroBote
          pos={[0.18, 0.3, -0.45]}
          shirtColor="#F4C430"
          hairColor="#1E1B18"
          shockT={shockT}
          seed={2}
          localFrame={localFrame}
        />
        <PasajeroBote
          pos={[-0.2, 0.3, 0.25]}
          shirtColor="#20B0A0"
          hairColor="#523822"
          shockT={shockT}
          seed={3}
          localFrame={localFrame}
        />
      </group>

      {/* Estela blanca detrás del bote mientras navega */}
      {localFrame < 130 && (
        <mesh position={[0, 0.02, -1.95]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.55, 1.6, 3]} />
          <meshBasicMaterial
            color={PALETTE.foam}
            transparent
            opacity={interpolate(localFrame, [0, 95, 130], [0.55, 0.45, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
          />
        </mesh>
      )}

      {/* Persona que cae del bote y es arrastrada al fondo por El Tabudo */}
      {victimVisible && (
        <group
          position={[victimLocalX, victimLocalY, victimLocalZ]}
          rotation={[0, 0, victimSpin]}
        >
          <mesh position={[0, 0.16, 0]} castShadow>
            <boxGeometry args={[0.19, 0.3, 0.15]} />
            <meshStandardMaterial color="#2D4258" flatShading />
          </mesh>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[0.23, 0.3, 0.15]} />
            <meshStandardMaterial color="#F27D3B" flatShading />
          </mesh>
          <mesh position={[0, 0.7, 0]} castShadow>
            <dodecahedronGeometry args={[0.115, 0]} />
            <meshStandardMaterial color="#D9A37C" flatShading />
          </mesh>
          {/* Brazos agitándose */}
          <mesh
            position={[0.16, 0.52, 0]}
            rotation={[Math.sin(localFrame * 0.5) * 0.6 - 2.1, 0, 0.4]}
          >
            <boxGeometry args={[0.07, 0.26, 0.07]} />
            <meshStandardMaterial color="#D9A37C" flatShading />
          </mesh>
          <mesh
            position={[-0.16, 0.52, 0]}
            rotation={[-Math.sin(localFrame * 0.5) * 0.6 - 2.1, 0, -0.4]}
          >
            <boxGeometry args={[0.07, 0.26, 0.07]} />
            <meshStandardMaterial color="#D9A37C" flatShading />
          </mesh>
        </group>
      )}

      {/* EL TABUDO emergiendo del agua, atrapando a la persona y llevándosela al fondo */}
      {tabudoVisible && (
        <group position={[1.75, tabudoY, 0.22]} rotation={[0, -Math.PI / 2, 0]}>
          {/* Torso oscuro sombrío */}
          <mesh position={[0, 0.45, 0]} castShadow>
            <coneGeometry args={[0.34, 1.1, 6]} />
            <meshStandardMaterial
              color="#07131A"
              emissive="#123E4C"
              emissiveIntensity={0.42}
              flatShading
            />
          </mesh>
          {/* Cabeza con ojos turquesa-blancos brillantes */}
          <group position={[0, 1.08, 0.05]}>
            <mesh castShadow>
              <dodecahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#050F14" emissive="#103642" emissiveIntensity={0.35} flatShading />
            </mesh>
            <mesh position={[-0.07, 0.04, 0.19]}>
              <boxGeometry args={[0.06, 0.035, 0.03]} />
              <meshBasicMaterial color="#A8FFFF" />
            </mesh>
            <mesh position={[0.07, 0.04, 0.19]}>
              <boxGeometry args={[0.06, 0.035, 0.03]} />
              <meshBasicMaterial color="#A8FFFF" />
            </mesh>
          </group>
          {/* Brazos largos rodeando y sujetando a la persona */}
          <mesh position={[-0.26, 0.72, 0.26]} rotation={[0.95, 0.35, -0.25]} castShadow>
            <cylinderGeometry args={[0.055, 0.075, 0.75, 5]} />
            <meshStandardMaterial color="#08161E" emissive="#185262" emissiveIntensity={0.38} flatShading />
          </mesh>
          <mesh position={[0.26, 0.72, 0.26]} rotation={[0.95, -0.35, 0.25]} castShadow>
            <cylinderGeometry args={[0.055, 0.075, 0.75, 5]} />
            <meshStandardMaterial color="#08161E" emissive="#185262" emissiveIntensity={0.38} flatShading />
          </mesh>
        </group>
      )}

      {/* Vórtice sombrío bajo el agua donde emerge El Tabudo */}
      {vortexOp > 0.02 && (
        <mesh
          position={[1.55, 0.025, 0.24]}
          rotation={[-Math.PI / 2, 0, localFrame * 0.08]}
          scale={[vortexScale, vortexScale, 1]}
        >
          <ringGeometry args={[0.15, 0.95, 16]} />
          <meshBasicMaterial
            color="#0B2936"
            transparent
            opacity={vortexOp}
          />
        </mesh>
      )}

      {/* Salpicadura al caer la persona + segunda salpicadura al hundirse */}
      {[splash1T, splash2T].map((st, sIdx) =>
        st >= 0 && st < 45 ? (
          <group key={sIdx} position={[1.48, 0.04, 0.24]}>
            {splashDrops.map((d, idx) => {
              const y = d.vy * st - 0.0052 * st * st;
              if (y < -0.05) return null;
              const op = interpolate(st, [0, 6, 38], [0, 0.9, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <mesh
                  key={idx}
                  position={[d.vx * st, y, d.vz * st]}
                  rotation={[st * 0.15, idx, 0]}
                  scale={d.s}
                >
                  <octahedronGeometry args={[1, 0]} />
                  <meshBasicMaterial color={PALETTE.foam} transparent opacity={op} />
                </mesh>
              );
            })}
          </group>
        ) : null,
      )}

      {/* Ondas silenciosas finales tras desaparecer en el fondo */}
      {finalRippleOp > 0.01 && (
        <mesh
          position={[1.52, 0.03, 0.24]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={0.3 + finalRippleCycle * 1.9}
        >
          <ringGeometry args={[0.32, 0.4, 20]} />
          <meshBasicMaterial color={PALETTE.foam} transparent opacity={finalRippleOp} />
        </mesh>
      )}
    </group>
  );
};
