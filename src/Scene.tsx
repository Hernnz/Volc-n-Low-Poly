import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";

const ArbolLowPoly: React.FC<{
  position: [number, number, number];
  scale?: number;
}> = ({ position, scale = 1 }) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.25, 0]} castShadow>
      <cylinderGeometry args={[0.08, 0.12, 0.5, 5]} />
      <meshStandardMaterial color="#5c4033" flatShading />
    </mesh>
    <mesh position={[0, 0.7, 0]} castShadow>
      <coneGeometry args={[0.45, 0.8, 6]} />
      <meshStandardMaterial color="#35551d" flatShading />
    </mesh>
    <mesh position={[0, 1.15, 0]} castShadow>
      <coneGeometry args={[0.32, 0.65, 6]} />
      <meshStandardMaterial color="#4b7a25" flatShading />
    </mesh>
  </group>
);

const RocaLowPoly: React.FC<{
  position: [number, number, number];
  scale?: number;
}> = ({ position, scale = 1 }) => (
  <mesh position={position} scale={scale} rotation={[0.4, 0.8, 0.2]}>
    <dodecahedronGeometry args={[0.35, 0]} />
    <meshStandardMaterial color="#6b6e68" flatShading />
  </mesh>
);

const NubeLowPoly: React.FC<{
  position: [number, number, number];
  scale?: number;
}> = ({ position, scale = 1 }) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0, 0]}>
      <dodecahedronGeometry args={[0.55, 0]} />
      <meshStandardMaterial color="#ffffff" flatShading />
    </mesh>
    <mesh position={[0.45, -0.08, 0.1]}>
      <dodecahedronGeometry args={[0.4, 0]} />
      <meshStandardMaterial color="#f5f5f5" flatShading />
    </mesh>
    <mesh position={[-0.45, -0.1, -0.05]}>
      <dodecahedronGeometry args={[0.38, 0]} />
      <meshStandardMaterial color="#f5f5f5" flatShading />
    </mesh>
  </group>
);

const VolcanEscena: React.FC = () => {
  const frame = useCurrentFrame();
  const rotacionY = frame * 0.012;
  const flotarNube = Math.sin(frame * 0.05) * 0.15;

  return (
    <group rotation={[0, rotacionY, 0]} position={[0, -1.4, 0]}>
      {/* Base / Terreno */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <cylinderGeometry args={[4.8, 5.4, 0.5, 9]} />
        <meshStandardMaterial color="#35551d" flatShading />
      </mesh>

      {/* Cuerpo del volcán */}
      <mesh position={[0, 1.3, 0]} castShadow>
        <cylinderGeometry args={[0.75, 3.2, 2.8, 7]} />
        <meshStandardMaterial color="#5c4033" flatShading />
      </mesh>

      {/* Laguna / Cráter */}
      <mesh position={[0, 2.71, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.65, 7]} />
        <meshStandardMaterial
          color="#6e9ac1"
          emissive="#1e4d6b"
          emissiveIntensity={0.4}
          flatShading
        />
      </mesh>

      {/* Árboles */}
      <ArbolLowPoly position={[2.8, 0.05, 1.8]} scale={1.1} />
      <ArbolLowPoly position={[-2.9, 0.05, 1.5]} scale={0.9} />
      <ArbolLowPoly position={[1.9, 0.05, -2.8]} scale={1.0} />
      <ArbolLowPoly position={[-2.1, 0.05, -2.5]} scale={1.2} />
      <ArbolLowPoly position={[3.5, 0.05, -0.5]} scale={0.85} />
      <ArbolLowPoly position={[-3.4, 0.05, -0.4]} scale={1.0} />
      <ArbolLowPoly position={[0.4, 0.05, 3.6]} scale={0.95} />

      {/* Rocas en la base */}
      <RocaLowPoly position={[1.8, 0.15, 2.6]} scale={1.2} />
      <RocaLowPoly position={[-1.6, 0.15, 2.9]} scale={0.8} />
      <RocaLowPoly position={[2.9, 0.15, -1.7]} scale={1.0} />
      <RocaLowPoly position={[-2.8, 0.15, -1.5]} scale={1.3} />

      {/* Nubes */}
      <NubeLowPoly position={[-2.2, 3.6 + flotarNube, 1.5]} scale={1.1} />
      <NubeLowPoly position={[2.4, 4.1 - flotarNube, -1.2]} scale={0.9} />
      <NubeLowPoly position={[0.5, 4.8 + flotarNube * 0.7, 2.2]} scale={0.8} />
    </group>
  );
};

export const Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  // Animación de entrada para el texto
  const entradaTitulo = spring({
    frame,
    fps,
    config: { damping: 14 },
  });

  const opacidadTexto = interpolate(frame, [0, 20], [0, 1], {
    extrapolateRight: "clamp",
  });

  const desplazamientoY = interpolate(entradaTitulo, [0, 1], [60, 0]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#e9edd5" }}>
      {/* Capa 1: Escena 3D */}
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 4.2, 12.5], fov: 50 }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[6, 12, 8]} intensity={1.6} />

        {/* Sol Low-Poly fijo en el cielo */}
        <mesh position={[3.8, 7.2, -6]}>
          <icosahedronGeometry args={[1.1, 0]} />
          <meshStandardMaterial
            color="#f4b942"
            emissive="#e08e26"
            emissiveIntensity={0.6}
            flatShading
          />
        </mesh>

        <VolcanEscena />
      </ThreeCanvas>

      {/* Capa 2: Texto animado encima del 3D */}
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          alignItems: "center",
          paddingTop: 180,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            opacity: opacidadTexto,
            transform: `translateY(${desplazamientoY}px)`,
            textAlign: "center",
            padding: "0 60px",
          }}
        >
          <div
            style={{
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: "#cb4625",
              fontFamily: "sans-serif",
              marginBottom: 16,
            }}
          >
            EL SALVADOR
          </div>
          <div
            style={{
              fontSize: 82,
              fontWeight: 900,
              lineHeight: 1.05,
              color: "#202418",
              fontFamily: "Georgia, serif",
              textShadow: "0 4px 16px rgba(255,255,255,0.6)",
            }}
          >
            Lago de Coatepeque
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};