import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";

// Máscara de buceo low-poly para los estantes de la pared izquierda
const MascaraBuceo: React.FC<{ pos: readonly [number, number, number]; rotY?: number }> = ({
  pos,
  rotY = 0.25,
}) => (
  <group position={[pos[0], pos[1], pos[2]]} rotation={[0, rotY, 0]}>
    <mesh castShadow>
      <boxGeometry args={[0.36, 0.2, 0.14]} />
      <meshStandardMaterial color="#1D2228" flatShading roughness={0.75} />
    </mesh>
    <mesh position={[-0.08, 0, 0.068]}>
      <boxGeometry args={[0.13, 0.12, 0.02]} />
      <meshStandardMaterial color="#6BC8D8" emissive="#256E80" emissiveIntensity={0.25} flatShading roughness={0.2} />
    </mesh>
    <mesh position={[0.08, 0, 0.068]}>
      <boxGeometry args={[0.13, 0.12, 0.02]} />
      <meshStandardMaterial color="#6BC8D8" emissive="#256E80" emissiveIntensity={0.25} flatShading roughness={0.2} />
    </mesh>
  </group>
);

// Aleta de buceo azul low-poly
const AletaBuceo: React.FC<{
  pos: readonly [number, number, number];
  rot: readonly [number, number, number];
}> = ({ pos, rot }) => (
  <group position={[pos[0], pos[1], pos[2]]} rotation={[rot[0], rot[1], rot[2]]}>
    <mesh position={[0, 0.04, -0.18]} castShadow>
      <boxGeometry args={[0.18, 0.1, 0.24]} />
      <meshStandardMaterial color="#1B2026" flatShading roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.02, 0.16]} castShadow>
      <boxGeometry args={[0.24, 0.03, 0.52]} />
      <meshStandardMaterial color="#3A6FA5" flatShading roughness={0.65} />
    </mesh>
  </group>
);

// Personaje 1 (izquierda): Buzo joven sentado en el banco ajustando su arnés
const BuzoSentado: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const breathe = Math.sin(localFrame * 0.08) * 0.015;
  const headTurn = Math.sin(localFrame * 0.045) * 0.06;
  const armAdjust = Math.sin(localFrame * 0.1) * 0.08;

  return (
    <group position={[-1.02, 0, 0.28]} rotation={[0, 0.55, 0]}>
      {/* Torso con traje de neopreno azul oscuro + detalles celestes */}
      <mesh position={[0, 1.12 + breathe, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.68, 0.32]} />
        <meshStandardMaterial color="#1F344D" flatShading roughness={0.8} />
      </mesh>
      {/* Chaleco BCD / correas negras */}
      <mesh position={[-0.14, 1.14 + breathe, 0.165]}>
        <boxGeometry args={[0.09, 0.62, 0.04]} />
        <meshStandardMaterial color="#14181C" flatShading roughness={0.85} />
      </mesh>
      <mesh position={[0.14, 1.14 + breathe, 0.165]}>
        <boxGeometry args={[0.09, 0.62, 0.04]} />
        <meshStandardMaterial color="#14181C" flatShading roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.88 + breathe, 0.165]}>
        <boxGeometry args={[0.48, 0.12, 0.05]} />
        <meshStandardMaterial color="#14181C" flatShading roughness={0.85} />
      </mesh>

      {/* Cabeza y cabello castaño */}
      <group position={[0, 1.66 + breathe, 0.02]} rotation={[0.04, 0.28 + headTurn, 0]}>
        <mesh castShadow>
          <dodecahedronGeometry args={[0.21, 0]} />
          <meshStandardMaterial color="#E0AC84" flatShading roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.11, -0.03]} scale={[1.08, 0.68, 1.08]} castShadow>
          <dodecahedronGeometry args={[0.21, 0]} />
          <meshStandardMaterial color="#4B3220" flatShading roughness={0.9} />
        </mesh>
      </group>

      {/* Brazos sujetando las correas del arnés */}
      <group position={[-0.32, 1.32 + breathe, 0.04]} rotation={[-0.65 + armAdjust, 0.15, 0.35]}>
        <mesh position={[0, -0.2, 0.12]} castShadow>
          <boxGeometry args={[0.15, 0.44, 0.15]} />
          <meshStandardMaterial color="#274E78" flatShading roughness={0.8} />
        </mesh>
        <mesh position={[0.08, -0.34, 0.26]}>
          <dodecahedronGeometry args={[0.075, 0]} />
          <meshStandardMaterial color="#E0AC84" flatShading />
        </mesh>
      </group>
      <group position={[0.32, 1.32 + breathe, 0.04]} rotation={[-0.65 - armAdjust, -0.15, -0.35]}>
        <mesh position={[0, -0.2, 0.12]} castShadow>
          <boxGeometry args={[0.15, 0.44, 0.15]} />
          <meshStandardMaterial color="#274E78" flatShading roughness={0.8} />
        </mesh>
        <mesh position={[-0.08, -0.34, 0.26]}>
          <dodecahedronGeometry args={[0.075, 0]} />
          <meshStandardMaterial color="#E0AC84" flatShading />
        </mesh>
      </group>

      {/* Piernas sentadas en el banco */}
      {([-0.15, 0.15] as const).map((lx, idx) => (
        <group key={idx} position={[lx, 0.72, 0.1]}>
          {/* Muslo */}
          <mesh position={[0, 0, 0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <boxGeometry args={[0.19, 0.52, 0.19]} />
            <meshStandardMaterial color="#1B2838" flatShading roughness={0.82} />
          </mesh>
          {/* Pantorrilla */}
          <mesh position={[0, -0.34, 0.46]} castShadow>
            <boxGeometry args={[0.16, 0.56, 0.16]} />
            <meshStandardMaterial color="#1B2838" flatShading roughness={0.82} />
          </mesh>
          {/* Pie / escarpín */}
          <mesh position={[0, -0.64, 0.56]}>
            <boxGeometry args={[0.16, 0.1, 0.26]} />
            <meshStandardMaterial color="#14181C" flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// Personaje 2 (derecha): Pescador anciano con sombrero de paja gesticulando al contar la leyenda
const PescadorNarrando: React.FC<{ localFrame: number }> = ({ localFrame }) => {
  const gestureL = Math.sin(localFrame * 0.14) * 0.24;
  const gestureR = Math.cos(localFrame * 0.12) * 0.22;
  const headNod = Math.sin(localFrame * 0.11) * 0.08;

  return (
    <group position={[0.98, 0, 0.26]} rotation={[0, -0.62, 0]}>
      {/* Torso con camisa clara de botones */}
      <mesh position={[0, 1.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.62, 0.3]} />
        <meshStandardMaterial color="#E6DCC4" flatShading roughness={0.9} />
      </mesh>

      {/* Cabeza con cabello blanco y sombrero de paja */}
      <group position={[0, 1.56, 0.02]} rotation={[headNod, -0.22, 0]}>
        <mesh castShadow>
          <dodecahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#C88D62" flatShading roughness={0.82} />
        </mesh>
        {/* Cabello blanco lateral */}
        <mesh position={[0, 0.04, -0.05]} scale={[1.05, 0.62, 0.95]}>
          <dodecahedronGeometry args={[0.19, 0]} />
          <meshStandardMaterial color="#E2E4E6" flatShading />
        </mesh>
        {/* Sombrero de paja de ala ancha */}
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.42, 0.04, 8]} />
          <meshStandardMaterial color="#D4B882" flatShading roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.26, 0]} castShadow>
          <cylinderGeometry args={[0.19, 0.24, 0.18, 8]} />
          <meshStandardMaterial color="#C7A86E" flatShading roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.19, 0]}>
          <cylinderGeometry args={[0.245, 0.245, 0.04, 8]} />
          <meshStandardMaterial color="#5B4632" flatShading />
        </mesh>
      </group>

      {/* Brazos gesticulando mientras narra la leyenda de El Tabudo */}
      <group position={[-0.29, 1.22, 0.05]} rotation={[-0.75 + gestureL, 0.25, 0.28]}>
        <mesh position={[0, -0.18, 0.12]} castShadow>
          <boxGeometry args={[0.13, 0.42, 0.13]} />
          <meshStandardMaterial color="#C88D62" flatShading />
        </mesh>
        <mesh position={[0, -0.34, 0.24]}>
          <dodecahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#C88D62" flatShading />
        </mesh>
      </group>
      <group position={[0.29, 1.22, 0.05]} rotation={[-0.68 + gestureR, -0.25, -0.28]}>
        <mesh position={[0, -0.18, 0.12]} castShadow>
          <boxGeometry args={[0.13, 0.42, 0.13]} />
          <meshStandardMaterial color="#C88D62" flatShading />
        </mesh>
        <mesh position={[0, -0.34, 0.24]}>
          <dodecahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#C88D62" flatShading />
        </mesh>
      </group>

      {/* Pantalones oliva-marrón sentados en el taburete */}
      {([-0.14, 0.14] as const).map((lx, idx) => (
        <group key={idx} position={[lx, 0.66, 0.08]}>
          <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <boxGeometry args={[0.18, 0.48, 0.18]} />
            <meshStandardMaterial color="#6E6044" flatShading roughness={0.92} />
          </mesh>
          <mesh position={[0, -0.3, 0.42]} castShadow>
            <boxGeometry args={[0.15, 0.5, 0.15]} />
            <meshStandardMaterial color="#6E6044" flatShading roughness={0.92} />
          </mesh>
          {/* Sandalias */}
          <mesh position={[0, -0.58, 0.5]}>
            <boxGeometry args={[0.15, 0.07, 0.24]} />
            <meshStandardMaterial color="#5C442B" flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// Burbuja de pensamiento low-poly flotando sobre ambos personajes con la leyenda nocturna de El Tabudo
const PensamientoTabudo: React.FC<{
  localFrame: number;
  closingFrame: number;
}> = ({ localFrame, closingFrame }) => {
  // Las burbujitas pequeñas aparecen primero (localFrame 30-55), luego florece la gran nube (50-90)
  // Al regresar del pensamiento (closingFrame >= 0), la burbuja se disuelve suavemente dejando a ambos platicando
  const exitFade =
    closingFrame >= 0
      ? interpolate(closingFrame, [15, 65], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.cubic),
        })
      : 1;

  const dot1Scale =
    interpolate(localFrame, [28, 46], [0.001, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.5)),
    }) * exitFade;
  const dot2Scale =
    interpolate(localFrame, [40, 58], [0.001, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.5)),
    }) * exitFade;
  const bubbleScale =
    interpolate(localFrame, [48, 88], [0.001, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.2)),
    }) * exitFade;

  const floatY = Math.sin(localFrame * 0.06) * 0.05;
  const reachX = Math.sin(localFrame * 0.07) * 0.09;
  const diverBob = Math.cos(localFrame * 0.08) * 0.05;

  // Anillo facetado cristalino que enmarca el pensamiento (como en la foto de referencia)
  const frameNodes = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return {
          x: Math.cos(a) * 1.24,
          y: Math.sin(a) * 0.88,
          s: 0.28 + (i % 2) * 0.08,
        };
      }),
    [],
  );

  return (
    <group>
      {/* Dos polígonos de pensamiento subiendo desde la cabeza del pescador */}
      <mesh
        position={[0.68, 2.02 + floatY * 0.5, 0.25]}
        rotation={[localFrame * 0.02, localFrame * 0.03, 0]}
        scale={0.09 * dot1Scale}
      >
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#D5E6EE" emissive="#88B6C8" emissiveIntensity={0.25} flatShading />
      </mesh>
      <mesh
        position={[0.46, 2.26 + floatY * 0.7, 0.22]}
        rotation={[localFrame * 0.02, -localFrame * 0.025, 0]}
        scale={0.14 * dot2Scale}
      >
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#DFEEF5" emissive="#9BC4D4" emissiveIntensity={0.25} flatShading />
      </mesh>

      {/* Gran burbuja de pensamiento con diorama nocturno de El Tabudo */}
      {bubbleScale > 0.01 && (
        <group position={[0, 3.05 + floatY, 0.15]} scale={bubbleScale * 0.84}>
          {/* Marco facetado blanco-celeste alrededor del pensamiento */}
          {frameNodes.map((n, idx) => (
            <mesh key={idx} position={[n.x, n.y, -0.02]} scale={[n.s, n.s * 0.9, 0.16]}>
              <icosahedronGeometry args={[1, 0]} />
              <meshStandardMaterial
                color="#D9EAF2"
                emissive="#8EB9CC"
                emissiveIntensity={0.28}
                flatShading
                roughness={0.8}
              />
            </mesh>
          ))}

          {/* Fondo nocturno ovalado del cielo y profundidad submarina (sin sobresalir del marco) */}
          <mesh position={[0, 0, -0.06]} scale={[1.22, 0.86, 1]}>
            <circleGeometry args={[1.0, 20]} />
            <meshBasicMaterial color="#123146" />
          </mesh>
          <mesh position={[0, -0.1, -0.05]} scale={[1.18, 0.72, 1]}>
            <circleGeometry args={[0.92, 20, Math.PI, Math.PI]} />
            <meshBasicMaterial color="#0C2D3A" />
          </mesh>

          {/* Luna llena brillante + silueta de la caldera nocturna */}
          <mesh position={[0.28, 0.56, -0.02]}>
            <circleGeometry args={[0.15, 14]} />
            <meshBasicMaterial color="#F4F9FC" />
          </mesh>
          <mesh position={[0, 0.16, -0.01]}>
            <planeGeometry args={[2.25, 0.12]} />
            <meshBasicMaterial color="#368899" />
          </mesh>
          {/* Silueta de cerros nocturnos e Isla Teopán */}
          <mesh position={[-0.75, 0.28, -0.02]}>
            <coneGeometry args={[0.42, 0.24, 4]} />
            <meshBasicMaterial color="#274746" />
          </mesh>
          <mesh position={[0.78, 0.28, -0.02]}>
            <coneGeometry args={[0.45, 0.26, 4]} />
            <meshBasicMaterial color="#234242" />
          </mesh>
          <mesh position={[0.32, 0.22, -0.015]}>
            <coneGeometry args={[0.2, 0.12, 4]} />
            <meshBasicMaterial color="#1D3D38" />
          </mesh>

          {/* EL TABUDO: criatura oscura legendaria con ojos luminosos alcanzando al buzo */}
          <group position={[-0.36 + reachX, -0.26, 0.08]}>
            {/* Torso y cola sombría */}
            <mesh position={[0, 0, 0]} rotation={[0, 0, -0.22]}>
              <coneGeometry args={[0.22, 0.62, 5]} />
              <meshStandardMaterial color="#0D1E26" emissive="#123A46" emissiveIntensity={0.4} flatShading />
            </mesh>
            {/* Cabeza con ojos turquesa brillantes */}
            <mesh position={[0.08, 0.28, 0.04]}>
              <dodecahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color="#0A181F" flatShading />
            </mesh>
            <mesh position={[0.14, 0.31, 0.15]}>
              <boxGeometry args={[0.045, 0.025, 0.02]} />
              <meshBasicMaterial color="#9BF8F8" />
            </mesh>
            <mesh position={[0.04, 0.31, 0.15]}>
              <boxGeometry args={[0.045, 0.025, 0.02]} />
              <meshBasicMaterial color="#9BF8F8" />
            </mesh>
            {/* Brazos extendidos hacia el buzo */}
            <mesh position={[0.34, 0.2, 0.04]} rotation={[0, 0, -0.15]}>
              <boxGeometry args={[0.48, 0.07, 0.07]} />
              <meshStandardMaterial color="#0F242E" flatShading />
            </mesh>
            <mesh position={[0.3, 0.02, 0.04]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.42, 0.065, 0.065]} />
              <meshStandardMaterial color="#0F242E" flatShading />
            </mesh>
          </group>

          {/* Buzo miniatura dentro del pensamiento huyendo con burbujas */}
          <group position={[0.45, -0.34 + diverBob, 0.09]} rotation={[0, 0, -0.45]}>
            <mesh>
              <boxGeometry args={[0.15, 0.3, 0.1]} />
              <meshStandardMaterial color="#204A70" flatShading />
            </mesh>
            <mesh position={[0, 0.21, 0]}>
              <dodecahedronGeometry args={[0.08, 0]} />
              <meshStandardMaterial color="#1A2633" flatShading />
            </mesh>
            {/* Aletas miniatura */}
            <mesh position={[-0.06, -0.24, 0]}>
              <boxGeometry args={[0.06, 0.16, 0.03]} />
              <meshStandardMaterial color="#3B79B8" flatShading />
            </mesh>
            <mesh position={[0.06, -0.24, 0]}>
              <boxGeometry args={[0.06, 0.16, 0.03]} />
              <meshStandardMaterial color="#3B79B8" flatShading />
            </mesh>
          </group>

          {/* Burbujas subiendo dentro del pensamiento */}
          {[0, 1, 2, 3].map((b) => {
            const by = -0.2 + ((localFrame * 0.015 + b * 0.25) % 0.65);
            return (
              <mesh key={b} position={[0.4 + Math.sin(b * 2.1) * 0.08, by, 0.12]} scale={0.025 + (b % 2) * 0.01}>
                <icosahedronGeometry args={[1, 0]} />
                <meshBasicMaterial color="#BCEFF2" transparent opacity={0.75} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};

// Escena 7 y cierre final: Interior acogedor de la Tienda de Buceo con vista al Lago de Coatepeque al fondo
export const EscenaInteriorCabana: React.FC<{
  startFrame: number;
  returnFrame?: number;
}> = ({ startFrame, returnFrame = 2000 }) => {
  const frame = useCurrentFrame();
  const localFrame = Math.max(0, frame - startFrame);
  const closingFrame = frame >= returnFrame ? frame - returnFrame : -1;

  return (
    <group>
      {/* Iluminación interior cálida + luz diurna entrando por la puerta abierta al lago */}
      <ambientLight intensity={0.45} color="#FFEBD0" />
      <pointLight position={[0, 3.8, 1.4]} color="#FFC87A" intensity={5.5} distance={12} decay={1.4} />
      <directionalLight position={[2, 4, -6]} intensity={1.8} color="#DCEFF8" />

      {/* Piso de tablones de madera */}
      <mesh position={[0, 0, 1.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.4, 7.6]} />
        <meshStandardMaterial color="#876A45" flatShading roughness={0.92} />
      </mesh>

      {/* Paredes de madera (izquierda, derecha y trasera con gran puerta abierta al lago) */}
      <mesh position={[-2.4, 2.4, 1.2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[7.6, 4.8]} />
        <meshStandardMaterial color="#745B3B" flatShading roughness={0.94} />
      </mesh>
      <mesh position={[2.4, 2.4, 1.2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[7.6, 4.8]} />
        <meshStandardMaterial color="#6A5234" flatShading roughness={0.94} />
      </mesh>

      {/* Pared trasera alrededor de la puerta abierta */}
      <mesh position={[-1.65, 2.4, -1.6]} receiveShadow>
        <boxGeometry args={[1.5, 4.8, 0.16]} />
        <meshStandardMaterial color="#6D5436" flatShading roughness={0.94} />
      </mesh>
      <mesh position={[1.75, 2.4, -1.6]} receiveShadow>
        <boxGeometry args={[1.3, 4.8, 0.16]} />
        <meshStandardMaterial color="#6D5436" flatShading roughness={0.94} />
      </mesh>
      <mesh position={[0.1, 4.05, -1.6]}>
        <boxGeometry args={[2.1, 1.5, 0.18]} />
        <meshStandardMaterial color="#5E472D" flatShading roughness={0.94} />
      </mesh>

      {/* Techo a dos aguas y vigas de madera visibles arriba */}
      <mesh position={[-1.4, 4.55, 1.2]} rotation={[0, 0, 0.42]}>
        <boxGeometry args={[3.4, 0.14, 7.6]} />
        <meshStandardMaterial color="#594329" flatShading roughness={0.95} />
      </mesh>
      <mesh position={[1.4, 4.55, 1.2]} rotation={[0, 0, -0.42]}>
        <boxGeometry args={[3.4, 0.14, 7.6]} />
        <meshStandardMaterial color="#523E26" flatShading roughness={0.95} />
      </mesh>
      {([-0.8, 0.8, 2.4] as const).map((bz, idx) => (
        <mesh key={idx} position={[0, 3.95, bz]}>
          <boxGeometry args={[4.8, 0.16, 0.16]} />
          <meshStandardMaterial color="#4B3822" flatShading />
        </mesh>
      ))}

      {/* Vista luminosa del Lago de Coatepeque, Isla Teopán y volcán a través de la puerta trasera */}
      <group position={[0.1, 0, -2.0]}>
        {/* Barandilla del muelle exterior */}
        <mesh position={[-0.75, 0.85, -0.2]}>
          <boxGeometry args={[0.12, 1.7, 0.12]} />
          <meshStandardMaterial color="#7B603F" flatShading />
        </mesh>
        {/* Agua turquesa exterior */}
        <mesh position={[0, 0.05, -4.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[14, 9]} />
          <meshBasicMaterial color="#56B4C4" />
        </mesh>
        {/* Isla Teopán a lo lejos */}
        <mesh position={[0.15, 0.25, -4.8]} scale={[1.4, 0.55, 0.9]}>
          <dodecahedronGeometry args={[0.45, 0]} />
          <meshBasicMaterial color="#4B6E36" />
        </mesh>
        {/* Paredes verdes de la caldera y volcán al fondo */}
        <mesh position={[-2.2, 1.2, -8.5]}>
          <coneGeometry args={[3.4, 2.6, 5]} />
          <meshBasicMaterial color="#6A854C" />
        </mesh>
        <mesh position={[2.0, 1.1, -8.8]}>
          <coneGeometry args={[3.2, 2.4, 5]} />
          <meshBasicMaterial color="#5E7A45" />
        </mesh>
        <mesh position={[-0.3, 2.1, -11.5]}>
          <coneGeometry args={[3.6, 3.8, 5]} />
          <meshBasicMaterial color="#7E969C" />
        </mesh>
        {/* Nubes blancas low-poly en el cielo exterior */}
        <mesh position={[1.1, 2.5, -8.0]} scale={[1.2, 0.45, 0.5]}>
          <icosahedronGeometry args={[0.6, 0]} />
          <meshBasicMaterial color="#F2F8FA" />
        </mesh>
      </group>

      {/* Estantes de madera en la pared izquierda con 3 máscaras de buceo */}
      {[1.15, 1.75, 2.35].map((sy, idx) => (
        <group key={idx}>
          <mesh position={[-2.14, sy, 0.4]} castShadow>
            <boxGeometry args={[0.45, 0.06, 1.1]} />
            <meshStandardMaterial color="#61482B" flatShading />
          </mesh>
          <MascaraBuceo pos={[-2.1, sy + 0.13, 0.45]} rotY={1.35} />
        </group>
      ))}

      {/* Banco de madera del buzo + tanque plateado + aletas azules */}
      <mesh position={[-1.12, 0.62, 0.28]} castShadow receiveShadow>
        <boxGeometry args={[1.25, 0.09, 0.56]} />
        <meshStandardMaterial color="#6B5133" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[-1.62, 0.31, 0.28]}>
        <boxGeometry args={[0.1, 0.62, 0.48]} />
        <meshStandardMaterial color="#594228" flatShading />
      </mesh>
      <mesh position={[-0.62, 0.31, 0.28]}>
        <boxGeometry args={[0.1, 0.62, 0.48]} />
        <meshStandardMaterial color="#594228" flatShading />
      </mesh>

      {/* Tanque de buceo plateado apoyado junto al buzo */}
      <group position={[-1.52, 0.68, 0.02]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.84, 8]} />
          <meshStandardMaterial color="#AEB6BC" flatShading roughness={0.35} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.88, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 0.1, 6]} />
          <meshStandardMaterial color="#252A2E" flatShading />
        </mesh>
      </group>

      {/* Aletas azules en el banco y el piso */}
      <AletaBuceo pos={[-1.45, 0.67, 0.52]} rot={[0, 0.85, 0]} />
      <AletaBuceo pos={[-1.15, 0.02, 1.15]} rot={[0, 0.45, 0]} />
      <AletaBuceo pos={[-0.52, 0.02, 1.25]} rot={[0, -0.35, 0]} />

      {/* Taburete de madera del pescador */}
      <mesh position={[0.98, 0.56, 0.26]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.08, 0.54]} />
        <meshStandardMaterial color="#6B5133" flatShading />
      </mesh>
      <mesh position={[0.74, 0.28, 0.26]}>
        <boxGeometry args={[0.08, 0.56, 0.44]} />
        <meshStandardMaterial color="#594228" flatShading />
      </mesh>
      <mesh position={[1.22, 0.28, 0.26]}>
        <boxGeometry args={[0.08, 0.56, 0.44]} />
        <meshStandardMaterial color="#594228" flatShading />
      </mesh>

      {/* Los dos personajes + la burbuja de pensamiento flotando arriba */}
      <BuzoSentado localFrame={localFrame} />
      <PescadorNarrando localFrame={localFrame} />
      <PensamientoTabudo localFrame={localFrame} closingFrame={closingFrame} />
    </group>
  );
};
