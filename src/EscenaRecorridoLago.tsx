import React, { useMemo } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import {
  getCoastRadius,
  getTerrainHeight,
  hash2,
  PALETTE,
  WATER_LEVEL,
} from "./caldera-geometry";
import {
  DIVE_SHOP_ROT_Y,
  DIVE_SHOP_X,
  DIVE_SHOP_Y,
  DIVE_SHOP_Z,
} from "./EscenaTeopanYBuceo";

// Restaurante panorámico sobre el agua (estilo típico del Lago de Coatepeque)
const RestauranteLago: React.FC<{ angle: number; seed: number }> = ({
  angle,
  seed,
}) => {
  const coastR = getCoastRadius(angle);
  const x = Math.cos(angle) * (coastR + 0.08);
  const z = Math.sin(angle) * (coastR + 0.08);
  const rotY = Math.atan2(-x, -z);
  const umbrellaColors = ["#E53935", "#20B0A0", "#F4C430"];

  return (
    <group position={[x, WATER_LEVEL, z]} rotation={[0, rotY, 0]} scale={0.44}>
      {/* Gran deck de madera sobre pilotes sobre el agua */}
      <mesh position={[0, 0.18, 0.55]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.1, 1.85]} />
        <meshStandardMaterial color="#7D603D" flatShading roughness={0.92} />
      </mesh>
      {/* Pilotes sumergidos */}
      {([-0.92, 0, 0.92] as const).map((px) =>
        ([-0.2, 0.6, 1.35] as const).map((pz) => (
          <mesh key={`${px}-${pz}`} position={[px, -0.15, pz]}>
            <cylinderGeometry args={[0.045, 0.05, 0.65, 5]} />
            <meshStandardMaterial color="#524028" flatShading />
          </mesh>
        )),
      )}

      {/* Estructura principal del restaurante con techo a dos aguas */}
      <mesh position={[0, 0.58, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.7, 0.85]} />
        <meshStandardMaterial color="#EFE8DA" flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.15, -0.02]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.38, 0.55, 4]} />
        <meshStandardMaterial
          color={seed % 2 === 0 ? PALETTE.roofWarm : "#8A6C44"}
          flatShading
          roughness={0.92}
        />
      </mesh>

      {/* Barandilla frontal del deck */}
      <mesh position={[0, 0.36, 1.44]}>
        <boxGeometry args={[2.08, 0.05, 0.05]} />
        <meshStandardMaterial color="#5E472B" flatShading />
      </mesh>

      {/* Mesas con sombrillas coloridas frente al lago */}
      {([-0.62, 0.0, 0.62] as const).map((mx, idx) => (
        <group key={idx} position={[mx, 0.23, 0.88]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.04, 6]} />
            <meshStandardMaterial color="#F2EDE4" flatShading />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.58, 5]} />
            <meshStandardMaterial color="#5B4C30" flatShading />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <coneGeometry args={[0.32, 0.14, 6]} />
            <meshStandardMaterial
              color={umbrellaColors[(idx + seed) % umbrellaColors.length]}
              flatShading
              roughness={0.75}
            />
          </mesh>
        </group>
      ))}

      {/* Muelle adjunto + lancha amarrada */}
      <mesh position={[0.72, 0.1, 1.95]} castShadow receiveShadow>
        <boxGeometry args={[0.45, 0.06, 1.05]} />
        <meshStandardMaterial color="#745B3B" flatShading />
      </mesh>
      <mesh position={[0.25, 0.05, 2.1]} rotation={[0, 0.15, 0]} castShadow>
        <boxGeometry args={[0.22, 0.09, 0.65]} />
        <meshStandardMaterial color="#FFFFFF" flatShading roughness={0.5} />
      </mesh>
    </group>
  );
};

// Puerto / muelle largo de madera con postes de amarre y botes
const PuertoMadera: React.FC<{ angle: number; seed: number }> = ({
  angle,
  seed,
}) => {
  const coastR = getCoastRadius(angle);
  const x = Math.cos(angle) * (coastR - 0.02);
  const z = Math.sin(angle) * (coastR - 0.02);
  const rotY = Math.atan2(-x, -z);
  const boatColors = ["#FFFFFF", "#F27D3B", "#20B0A0", "#E53935"];

  return (
    <group position={[x, WATER_LEVEL, z]} rotation={[0, rotY, 0]} scale={0.42}>
      {/* Pasarela larga de madera hacia el agua */}
      <mesh position={[0, 0.1, 0.95]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.07, 1.95]} />
        <meshStandardMaterial color="#7B603F" flatShading roughness={0.92} />
      </mesh>
      {/* Plataforma en T al final del puerto */}
      <mesh position={[0, 0.1, 1.95]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.07, 0.48]} />
        <meshStandardMaterial color="#745B3B" flatShading roughness={0.92} />
      </mesh>
      {/* Postes de amarre sobresaliendo */}
      {([-0.6, 0.6] as const).map((px) => (
        <mesh key={px} position={[px, 0.22, 2.15]} castShadow>
          <cylinderGeometry args={[0.045, 0.05, 0.55, 5]} />
          <meshStandardMaterial color="#524028" flatShading />
        </mesh>
      ))}
      {/* Dos botes / lanchas amarrados */}
      <mesh position={[-0.45, 0.06, 1.35]} rotation={[0, 0.08, 0]} castShadow>
        <boxGeometry args={[0.24, 0.1, 0.68]} />
        <meshStandardMaterial
          color={boatColors[seed % boatColors.length]}
          flatShading
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0.48, 0.06, 1.48]} rotation={[0, -0.1, 0]} castShadow>
        <boxGeometry args={[0.2, 0.08, 0.58]} />
        <meshStandardMaterial
          color={boatColors[(seed + 1) % boatColors.length]}
          flatShading
          roughness={0.5}
        />
      </mesh>
    </group>
  );
};

// Casa vacacional de dos niveles con balcón mirando al lago
const CasaVacacional: React.FC<{ angle: number; seed: number }> = ({
  angle,
  seed,
}) => {
  const coastR = getCoastRadius(angle) + 0.45;
  const x = Math.cos(angle) * coastR;
  const z = Math.sin(angle) * coastR;
  const y = Math.max(0.08, getTerrainHeight(x, z));
  const rotY = Math.atan2(-x, -z);
  const roofPalette = [PALETTE.roofWarm, PALETTE.roofSlate, PALETTE.roofWood];

  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={0.44}>
      {/* Planta baja */}
      <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.05, 0.52, 0.78]} />
        <meshStandardMaterial color="#F2EDE4" flatShading roughness={0.88} />
      </mesh>
      {/* Segundo piso ligeramente desplazado */}
      <mesh position={[0, 0.68, -0.06]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.4, 0.62]} />
        <meshStandardMaterial color="#EAE3D5" flatShading roughness={0.88} />
      </mesh>
      {/* Balcón / terraza panorámica */}
      <mesh position={[0, 0.5, 0.36]} castShadow>
        <boxGeometry args={[0.92, 0.06, 0.34]} />
        <meshStandardMaterial color="#745B3B" flatShading />
      </mesh>
      {/* Ventanales cálidos */}
      <mesh position={[0, 0.68, 0.26]}>
        <boxGeometry args={[0.52, 0.2, 0.02]} />
        <meshStandardMaterial
          color="#5D8DA0"
          emissive="#FFD48A"
          emissiveIntensity={0.28}
          flatShading
        />
      </mesh>
      {/* Techo inclinado */}
      <mesh position={[0, 1.06, -0.06]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.76, 0.38, 4]} />
        <meshStandardMaterial
          color={roofPalette[seed % roofPalette.length]}
          flatShading
          roughness={0.9}
        />
      </mesh>
    </group>
  );
};

// Buzo saliendo del muelle de la Tienda de Buceo, saltando en arco al agua y nadando con salpicadura
const BuzoSaltoAlAgua: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const splashDrops = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const ang = (i / 24) * Math.PI * 2 + hash2(i, 5.1) * 0.25;
        const spd = 0.035 + hash2(i, 11.4) * 0.045;
        return {
          vx: Math.cos(ang) * spd,
          vy: 0.09 + hash2(i, 17.2) * 0.08,
          vz: Math.sin(ang) * spd,
          s: 0.045 + hash2(i, 23.1) * 0.055,
        };
      }),
    [],
  );

  if (localFrame < 0 || localFrame > 190) return null;

  // Coordenadas locales relativas a TiendaDeBuceo (eje +Z sale recto por el muelle hacia el lago)
  // 0-42: camina por el muelle (z: 0.8 -> 1.92)
  // 42-76: salta en arco parabólico al agua (z: 1.92 -> 3.05, y sube y cae al agua)
  // 76-190: nada mar adentro alejándose suavemente (z: 3.05 -> 5.4)
  const walkT = interpolate(localFrame, [0, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const jumpT = interpolate(localFrame, [42, 76], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const swimT = interpolate(localFrame, [76, 185], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const localZ =
    localFrame < 42
      ? interpolate(walkT, [0, 1], [0.85, 1.92])
      : localFrame < 76
        ? interpolate(jumpT, [0, 1], [1.92, 3.05])
        : interpolate(swimT, [0, 1], [3.05, 5.45]);

  const localY =
    localFrame < 42
      ? 0.14 + Math.abs(Math.sin(localFrame * 0.35)) * 0.04
      : localFrame < 76
        ? 0.14 + Math.sin(jumpT * Math.PI) * 0.68 - jumpT * 0.32
        : -0.14 + Math.sin(localFrame * 0.12) * 0.03;

  const pitchX =
    localFrame < 42
      ? 0
      : localFrame < 76
        ? interpolate(jumpT, [0, 0.5, 1], [0.25, 1.25, 1.85])
        : Math.PI / 2;

  const kick = Math.sin(localFrame * 0.42) * 0.35;
  const splashT = localFrame - 72;
  const rippleScale = interpolate(splashT, [0, 48], [0.2, 2.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rippleOp = interpolate(splashT, [0, 10, 48], [0, 0.72, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <group
      position={[DIVE_SHOP_X, DIVE_SHOP_Y, DIVE_SHOP_Z]}
      rotation={[0, DIVE_SHOP_ROT_Y, 0]}
      scale={0.46}
    >
      {/* Personaje buzo */}
      <group position={[0, localY, localZ]} rotation={[pitchX, 0, 0]} scale={0.44}>
        {/* Torso */}
        <mesh position={[0, 0.85, 0]} castShadow>
          <boxGeometry args={[0.42, 0.6, 0.26]} />
          <meshStandardMaterial color="#1F3E5E" flatShading roughness={0.75} />
        </mesh>
        {/* Tanque plateado */}
        <mesh position={[0, 0.88, -0.2]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.5, 7]} />
          <meshStandardMaterial color="#B8C2C8" flatShading roughness={0.35} />
        </mesh>
        {/* Cabeza */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <dodecahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color="#1A2633" flatShading />
        </mesh>
        {/* Brazos */}
        <mesh position={[-0.28, 0.92, 0.12]} rotation={[-0.5, 0, 0.15]}>
          <boxGeometry args={[0.12, 0.44, 0.12]} />
          <meshStandardMaterial color="#274E78" flatShading />
        </mesh>
        <mesh position={[0.28, 0.92, 0.12]} rotation={[-0.5, 0, -0.15]}>
          <boxGeometry args={[0.12, 0.44, 0.12]} />
          <meshStandardMaterial color="#274E78" flatShading />
        </mesh>
        {/* Piernas y aletas azules */}
        <mesh position={[-0.12, 0.32, 0]} rotation={[kick, 0, 0]}>
          <boxGeometry args={[0.14, 0.52, 0.14]} />
          <meshStandardMaterial color="#172A3E" flatShading />
        </mesh>
        <mesh position={[0.12, 0.32, 0]} rotation={[-kick, 0, 0]}>
          <boxGeometry args={[0.14, 0.52, 0.14]} />
          <meshStandardMaterial color="#172A3E" flatShading />
        </mesh>
        <mesh position={[-0.12, 0.02, 0.12]} rotation={[kick, 0, 0]}>
          <boxGeometry args={[0.16, 0.05, 0.36]} />
          <meshStandardMaterial color="#3B79B8" flatShading />
        </mesh>
        <mesh position={[0.12, 0.02, 0.12]} rotation={[-kick, 0, 0]}>
          <boxGeometry args={[0.16, 0.05, 0.36]} />
          <meshStandardMaterial color="#3B79B8" flatShading />
        </mesh>
      </group>

      {/* Salpicadura y ondas concéntricas al zambullirse */}
      {splashT >= 0 && splashT < 50 && (
        <group position={[0, WATER_LEVEL - DIVE_SHOP_Y + 0.04, 3.05]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[rippleScale, rippleScale, 1]}>
            <ringGeometry args={[0.22, 0.32, 18]} />
            <meshBasicMaterial color={PALETTE.foam} transparent opacity={rippleOp} />
          </mesh>
          {splashDrops.map((d, idx) => {
            const y = d.vy * splashT - 0.005 * splashT * splashT;
            if (y < -0.05) return null;
            const op = interpolate(splashT, [0, 6, 36], [0, 0.9, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <mesh
                key={idx}
                position={[d.vx * splashT, y, d.vz * splashT]}
                rotation={[splashT * 0.15, idx, 0]}
                scale={d.s}
              >
                <octahedronGeometry args={[1, 0]} />
                <meshBasicMaterial color={PALETTE.foam} transparent opacity={op} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};

// Escena 9: Salto del buzo al agua + puertos de madera, restaurantes sobre el lago y casas vacacionales
export const EscenaRecorridoLago: React.FC<{ startFrame: number }> = ({
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - startFrame;

  // Ocultar durante la erupción volcánica para no interferir con el cráter
  const showShoreBuildings = frame < 305 || frame > 685;

  return (
    <group>
      {showShoreBuildings && (
        <group>
          {/* 3 Restaurantes panorámicos sobre pilotes alrededor del lago */}
          <RestauranteLago angle={2.25} seed={1} />
          <RestauranteLago angle={-2.35} seed={2} />
          <RestauranteLago angle={-0.65} seed={3} />

          {/* 5 Puertos largos de madera con lanchas amarradas */}
          <PuertoMadera angle={1.65} seed={1} />
          <PuertoMadera angle={2.85} seed={2} />
          <PuertoMadera angle={-1.65} seed={3} />
          <PuertoMadera angle={-0.1} seed={4} />
          <PuertoMadera angle={0.52} seed={5} />

          {/* 6 Casas vacacionales de dos pisos con balcón al lago */}
          <CasaVacacional angle={1.92} seed={1} />
          <CasaVacacional angle={2.58} seed={2} />
          <CasaVacacional angle={-2.75} seed={3} />
          <CasaVacacional angle={-1.95} seed={4} />
          <CasaVacacional angle={-1.15} seed={5} />
          <CasaVacacional angle={0.22} seed={6} />
        </group>
      )}

      {/* Salto del buzo al agua desde el muelle de la Tienda de Buceo */}
      {localFrame >= 0 && <BuzoSaltoAlAgua localFrame={localFrame} />}
    </group>
  );
};
