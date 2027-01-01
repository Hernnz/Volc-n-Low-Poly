import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AbsoluteFill,
  Easing,
  getRemotionEnvironment,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFExporter } from "three-stdlib";
import { MapaAmerica } from "./MapaAmerica";
import { EscenaVolcan } from "./EscenaVolcan";
import { EscenaLluvia } from "./EscenaLluvia";
import { EscenaSubmarina } from "./EscenaSubmarina";
import {
  DIVE_SHOP_ROT_Y,
  DIVE_SHOP_X,
  DIVE_SHOP_Y,
  DIVE_SHOP_Z,
  EscenaTeopanYBuceo,
} from "./EscenaTeopanYBuceo";
import { EscenaInteriorCabana } from "./EscenaInteriorCabana";
import { EscenaPensamientoTabudo } from "./EscenaPensamientoTabudo";
import { EscenaRecorridoLago } from "./EscenaRecorridoLago";
import {
  BOAT_END_X,
  BOAT_END_Z,
  EscenaEmbarcacionTabudo,
} from "./EscenaEmbarcacionTabudo";
import { EscenaVidaEnElLago } from "./EscenaVidaEnElLago";
import {
  createTerrainTextureBlend,
  createWaterTextureBlend,
} from "./procedural-textures";
import {
  createCalderaGeometry,
  createCoastalRoadGeometry,
  createCreekGeometry,
  createIslandGeometry,
  createMapPinGeometry,
  createShoreFoamGeometry,
  createVolcanoGeometry,
  createWaterGeometry,
  getCoastRadius,
  getTerrainHeight,
  hash2,
  ISLAND_POS,
  keepOutsideIsland,
  PALETTE,
  PIN_POS,
  WATER_LEVEL,
} from "./caldera-geometry";

// Domo de cielo con dispersión física de Rayleigh (lambda^-4) + halo solar de Mie + transición volcán/tormenta
const SkyDome: React.FC = () => {
  const frame = useCurrentFrame();
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.42, 0.52, -0.74).normalize() },
        uVolcMood: { value: 0 },
        uStormMood: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uVolcMood;
        uniform float uStormMood;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Masa óptica atmosférica y coeficientes de dispersión de Rayleigh (proporcionales a lambda^-4)
          float airMass = 1.0 / (h + 0.12);
          vec3 betaR = vec3(0.058, 0.135, 0.331) * 3.6;

          // Función de fase de Rayleigh: P_R(theta) = 3/4 * (1 + cos^2(theta))
          float cosTheta = dot(dir, normalize(uSunDir));
          float phaseR = 0.75 * (1.0 + cosTheta * cosTheta);

          // Transmitancia Beer-Lambert + dispersión atmosférica azul hacia el cenit y cálida en el horizonte
          vec3 transmittance = exp(-betaR * airMass * 0.42);
          vec3 rayleighScatter = (1.0 - transmittance) * vec3(0.36, 0.68, 1.0) * phaseR;

          // Horizonte aéreo con dispersión múltiple + halo solar de Mie hacia adelante
          float horizonBand = pow(1.0 - h, 3.2);
          float mieHalo = pow(max(cosTheta, 0.0), 6.0) * 0.28 + pow(max(cosTheta, 0.0), 32.0) * 0.35;

          vec3 zenithTint = vec3(0.16, 0.44, 0.78);
          vec3 horizonGlow = vec3(0.76, 0.89, 0.96);
          vec3 sunWarm = vec3(1.0, 0.93, 0.8);

          vec3 sky = mix(zenithTint, horizonGlow, horizonBand);
          sky = mix(sky, rayleighScatter * 1.15 + zenithTint * 0.35, 0.48);
          sky += sunWarm * mieHalo * (1.0 - uStormMood * 0.85);

          // Ajuste sutil durante la erupción (polvo volcánico Mie en el horizonte) y tormenta (cielo nublado)
          vec3 volcHorizon = vec3(0.95, 0.76, 0.6);
          sky = mix(sky, mix(sky, volcHorizon, horizonBand * 0.65), uVolcMood);

          vec3 stormSky = mix(vec3(0.56, 0.64, 0.72), vec3(0.24, 0.32, 0.4), pow(h, 0.65));
          sky = mix(sky, stormSky, uStormMood);

          gl_FragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
        }
      `,
    });
  }, []);

  useLayoutEffect(() => {
    const volcMood = interpolate(
      frame,
      [325, 405, 495, 555],
      [0, 0.38, 0.26, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    const stormMood = interpolate(
      frame,
      [530, 585, 675, 725],
      [0, 1, 1, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );

    skyMaterial.uniforms.uVolcMood.value = volcMood;
    skyMaterial.uniforms.uStormMood.value = stormMood;
  }, [frame, skyMaterial]);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  return (
    <mesh material={skyMaterial}>
      <sphereGeometry args={[82, 32, 20]} />
    </mesh>
  );
};

// Terreno principal de la caldera + carretera (oculta durante era volcánica) + arroyo + cadena volcánica
const TerrenoCaldera: React.FC = () => {
  const frame = useCurrentFrame();
  const isModernEra = frame < 305 || frame > 685;

  const {
    terrainGeo,
    roadGeo,
    creekGeo,
    santaAnaGeo,
    cerroCentroGeo,
    izalcoGeo,
    terrainTex,
    volcanoTex,
  } = useMemo(() => {
    return {
      terrainGeo: createCalderaGeometry(),
      roadGeo: createCoastalRoadGeometry(),
      creekGeo: createCreekGeometry(),
      santaAnaGeo: createVolcanoGeometry(9.2, 6.2, 1.3, 1.2, false),
      cerroCentroGeo: createVolcanoGeometry(7.6, 4.4, 0.9, 4.7, true),
      izalcoGeo: createVolcanoGeometry(6.6, 4.8, 0.8, 8.3, false),
      terrainTex: createTerrainTextureBlend(18),
      volcanoTex: createTerrainTextureBlend(7),
    };
  }, []);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      roadGeo.dispose();
      creekGeo.dispose();
      santaAnaGeo.dispose();
      cerroCentroGeo.dispose();
      izalcoGeo.dispose();
      terrainTex.dispose();
      volcanoTex.dispose();
    };
  }, [
    terrainGeo,
    roadGeo,
    creekGeo,
    santaAnaGeo,
    cerroCentroGeo,
    izalcoGeo,
    terrainTex,
    volcanoTex,
  ]);

  return (
    <group>
      <mesh geometry={terrainGeo} receiveShadow castShadow>
        <meshStandardMaterial
          vertexColors
          map={terrainTex.map}
          bumpMap={terrainTex.bumpMap}
          bumpScale={0.1}
          roughnessMap={terrainTex.roughnessMap}
          flatShading
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {isModernEra && (
        <mesh geometry={roadGeo} receiveShadow>
          <meshStandardMaterial
            color={PALETTE.road}
            flatShading
            roughness={0.95}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      <mesh geometry={creekGeo}>
        <meshStandardMaterial
          color={PALETTE.waterShallow}
          emissive={PALETTE.waterDeep}
          emissiveIntensity={0.18}
          flatShading
          roughness={0.25}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      <mesh geometry={santaAnaGeo} position={[-7.2, 0.2, -39.0]} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={volcanoTex.map}
          bumpMap={volcanoTex.bumpMap}
          bumpScale={0.08}
          roughnessMap={volcanoTex.roughnessMap}
          flatShading
          roughness={0.96}
        />
      </mesh>

      <mesh
        geometry={cerroCentroGeo}
        position={[2.4, 0.3, -34.5]}
        receiveShadow
      >
        <meshStandardMaterial
          vertexColors
          map={volcanoTex.map}
          bumpMap={volcanoTex.bumpMap}
          bumpScale={0.08}
          roughnessMap={volcanoTex.roughnessMap}
          flatShading
          roughness={0.95}
        />
      </mesh>

      <mesh geometry={izalcoGeo} position={[10.8, 0.1, -41.0]} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={volcanoTex.map}
          bumpMap={volcanoTex.bumpMap}
          bumpScale={0.08}
          roughnessMap={volcanoTex.roughnessMap}
          flatShading
          roughness={0.96}
        />
      </mesh>
    </group>
  );
};

// Superficie facetada del lago + espuma orgánica en la orilla + reflejos
const LagoCoatepeque: React.FC = () => {
  const frame = useCurrentFrame();
  const { waterGeo, foamGeo, waterTex } = useMemo(
    () => ({
      waterGeo: createWaterGeometry(),
      foamGeo: createShoreFoamGeometry(),
      waterTex: createWaterTextureBlend(11),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      waterGeo.dispose();
      foamGeo.dispose();
      waterTex.dispose();
    };
  }, [waterGeo, foamGeo, waterTex]);

  // El lago se retira en Escena 3 (305-350) y vuelve a llenarse con la lluvia en Escena 4 (585-685)
  const drainY = interpolate(frame, [305, 350], [0, -1.9], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const refillY = interpolate(frame, [585, 685], [-1.9, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const waterOffsetY = frame < 580 ? drainY : refillY;
  const waveY = WATER_LEVEL + Math.sin(frame * 0.05) * 0.015 + waterOffsetY;

  // El agua se vuelve ligeramente translúcida y de doble cara al sumergirse para ver la superficie desde abajo
  const submergeT = interpolate(
    frame,
    [840, 862, 1025, 1050],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const waterOpacity = interpolate(submergeT, [0, 1], [1, 0.56]);

  if (frame > 352 && frame < 584) return null;

  return (
    <group>
      <mesh geometry={waterGeo} position={[0, waveY, 0]} receiveShadow>
        <meshPhysicalMaterial
          vertexColors
          map={waterTex.map}
          bumpMap={waterTex.bumpMap}
          bumpScale={0.045}
          roughnessMap={waterTex.roughnessMap}
          flatShading
          roughness={0.22}
          metalness={0.1}
          clearcoat={0.62}
          clearcoatRoughness={0.18}
          transparent={submergeT > 0.01}
          opacity={waterOpacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={foamGeo} position={[0, waveY - WATER_LEVEL, 0]}>
        <meshBasicMaterial color={PALETTE.foam} transparent opacity={0.48} />
      </mesh>

      <mesh
        position={[ISLAND_POS[0], waveY + 0.016, ISLAND_POS[1] + 0.55]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1.15, 1.45, 1]}
      >
        <circleGeometry args={[1.05, 14]} />
        <meshBasicMaterial color="#1C4654" transparent opacity={0.22} />
      </mesh>
    </group>
  );
};

// Vegetación propia de Isla Teopán (se retrae y reaparece junto con la isla)
const VegetacionIsla: React.FC = () => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);

  const { trees, bushes } = useMemo(() => {
    const foliagePalette = [
      PALETTE.oliveMid,
      PALETTE.oliveDark,
      PALETTE.oliveLight,
      PALETTE.foliageDeep,
      "#4F6D32",
      "#69823C",
    ];
    const tList: Array<{ x: number; y: number; z: number; s: number; rot: number; color: string }> = [];
    const bList: Array<{ x: number; y: number; z: number; s: number; rot: number; color: string }> = [];

    for (let i = 0; i < 85; i++) {
      const a = (i / 85) * Math.PI * 2 + hash2(i, 99.1) * 0.24;
      const rad = 0.56 + hash2(i * 1.9, 44.2) * 0.58;
      const lx = Math.cos(a) * rad * 1.14;
      const lz = Math.sin(a) * rad * 0.94;
      const normR = Math.min(0.96, rad / 1.2);
      const ly = Math.sqrt(Math.max(0.02, 1 - normR * normR)) * 0.74;
      const s = 0.1 + hash2(i * 2.7, 15.3) * 0.085;
      const colorIdx = Math.floor(hash2(i * 7.1, 3.2) * foliagePalette.length);

      tList.push({ x: lx, y: ly, z: lz, s, rot: a, color: foliagePalette[colorIdx] });
      if (i % 2 === 0) {
        bList.push({
          x: lx * 1.04,
          y: ly * 0.92,
          z: lz * 1.04,
          s: s * 0.85,
          rot: a * 1.5,
          color: foliagePalette[(colorIdx + 2) % foliagePalette.length],
        });
      }
    }
    return { trees: tList, bushes: bList };
  }, []);

  useLayoutEffect(() => {
    const trunk = trunkRef.current;
    const canopy = canopyRef.current;
    const bush = bushRef.current;
    if (!trunk || !canopy || !bush) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    trees.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + t.s * 0.45, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      trunk.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y + t.s * 1.22, t.z);
      dummy.rotation.set(t.rot * 0.3, t.rot, t.rot * 0.2);
      dummy.scale.set(t.s * 1.32, t.s * 1.08, t.s * 1.32);
      dummy.updateMatrix();
      canopy.setMatrixAt(idx, dummy.matrix);

      color.set(t.color);
      canopy.setColorAt(idx, color);
    });

    bushes.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.s * 0.35, b.z);
      dummy.rotation.set(b.rot * 0.2, b.rot, 0);
      dummy.scale.set(b.s * 1.35, b.s * 0.72, b.s * 1.25);
      dummy.updateMatrix();
      bush.setMatrixAt(idx, dummy.matrix);

      color.set(b.color);
      bush.setColorAt(idx, color);
    });

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    bush.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    if (bush.instanceColor) bush.instanceColor.needsUpdate = true;
  }, [trees, bushes]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.2, 0.9, 5]} />
        <meshStandardMaterial color={PALETTE.trunk} flatShading roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={canopyRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.76, 0]} />
        <meshStandardMaterial flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={bushRef} args={[undefined, undefined, bushes.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[0.68, 0]} />
        <meshStandardMaterial flatShading roughness={0.92} />
      </instancedMesh>
    </group>
  );
};

// Isla Teopán (inferior izquierda del lago) + Pin rojo 3D flotando en el centro del lago con sombra en el agua
const IslaYPin: React.FC = () => {
  const frame = useCurrentFrame();
  const { islandGeo, pinGeo } = useMemo(
    () => ({
      islandGeo: createIslandGeometry(),
      pinGeo: createMapPinGeometry(),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      islandGeo.dispose();
      pinGeo.dispose();
    };
  }, [islandGeo, pinGeo]);

  const flotar = Math.sin(frame * 0.08) * 0.07;
  const giro = interpolate(frame, [95, 749], [-0.2, Math.PI * 2 + 0.12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Se retrae al iniciar el volcán (300-335) y renace cuando la lluvia llena el lago (668-712)
  const retractScale = interpolate(frame, [300, 335], [1, 0.001], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const rebirthScale = interpolate(frame, [668, 712], [0.001, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const activeScale = frame < 500 ? retractScale : rebirthScale;

  // El pin rojo se oculta suavemente cuando la cámara baja a la orilla en Escena 5 (frames 770-810)
  const pinHideScale = interpolate(frame, [770, 810], [1, 0.001], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });

  if (frame > 336 && frame < 668) return null;

  return (
    <group scale={activeScale}>
      {/* Isla Teopán + su vegetación */}
      <group position={[ISLAND_POS[0], WATER_LEVEL, ISLAND_POS[1]]}>
        <mesh geometry={islandGeo} castShadow receiveShadow>
          <meshStandardMaterial vertexColors flatShading roughness={0.92} />
        </mesh>
        <VegetacionIsla />

        <mesh
          position={[0, 0.018, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.15, 0.95, 1]}
        >
          <ringGeometry args={[1.12, 1.24, 18]} />
          <meshBasicMaterial color={PALETTE.foam} transparent opacity={0.55} />
        </mesh>
      </group>

      {/* Pin rojo 3D flotando sobre el centro del lago + sombra suave en el agua */}
      {pinHideScale > 0.02 && (
        <group position={[PIN_POS[0], WATER_LEVEL, PIN_POS[1]]} scale={pinHideScale}>
        <mesh
          position={[0.35, 0.025, 0.25]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.35, 0.65, 1]}
        >
          <circleGeometry args={[0.58, 16]} />
          <meshBasicMaterial color="#103644" transparent opacity={0.32} />
        </mesh>

        <mesh
          geometry={pinGeo}
          position={[0, 1.15 + flotar, 0]}
          rotation={[0, giro, 0]}
          scale={1.08}
          castShadow
        >
          <meshStandardMaterial
            color={PALETTE.pinRed}
            emissive={PALETTE.pinDark}
            emissiveIntensity={0.2}
            flatShading
            roughness={0.28}
            metalness={0.06}
          />
        </mesh>
      </group>
      )}
    </group>
  );
};

// Geometría de roca low-poly con musgo verde en la parte superior y tierra en la base
function createMossyBoulderGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.75, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.84 + hash2(x * 3.1 + seed, z * 3.1 - y * 2.3) * 0.34;
    pos.setXYZ(i, x * n, y * n * (y < 0 ? 0.65 : 0.92), z * n);
  }
  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position;
  const fNorm = faceted.attributes.normal;
  const colors = new Float32Array(fPos.count * 3);
  const cRock = new THREE.Color("#8B877A");
  const cDarkRock = new THREE.Color("#5E5C54");
  const cMoss = new THREE.Color("#68803B");
  const cDirt = new THREE.Color("#735E42");
  const tmp = new THREE.Color();

  for (let i = 0; i < fPos.count; i += 3) {
    const avgY = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
    const ny = fNorm.getY(i);
    if (ny > 0.62 && avgY > 0.05) {
      tmp.copy(cMoss).lerp(cRock, 0.28);
    } else if (avgY < -0.1) {
      tmp.copy(cDirt).lerp(cDarkRock, 0.45);
    } else {
      tmp.copy(cRock).lerp(cDarkRock, THREE.MathUtils.clamp((0.6 - ny) * 0.55, 0, 0.45));
    }
    const shift = (hash2(i * 0.7 + seed, avgY * 4.1) - 0.5) * 0.06;
    tmp.offsetHSL(0, 0, shift);
    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = tmp.r;
      colors[(i + v) * 3 + 1] = tmp.g;
      colors[(i + v) * 3 + 2] = tmp.b;
    }
  }
  faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return faceted;
}

// Árbol heroico compuesto de primer plano (tronco ramificado + 4 cúmulos de copa + sombra de contacto)
const ArbolHeroico: React.FC<{
  x: number;
  z: number;
  scale: number;
  rot: number;
}> = ({ x, z, scale, rot }) => {
  const y = getTerrainHeight(x, z) - 0.04;
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]} scale={scale}>
      {/* Sombra de contacto AO suave en el suelo */}
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.95, 10]} />
        <meshBasicMaterial color="#1E2B14" transparent opacity={0.34} />
      </mesh>
      {/* Tronco principal y rama secundaria */}
      <mesh position={[0, 0.48, 0]} rotation={[0.06, 0, -0.05]} castShadow receiveShadow>
        <cylinderGeometry args={[0.1, 0.17, 1.0, 6]} />
        <meshStandardMaterial color={PALETTE.trunk} flatShading roughness={0.95} />
      </mesh>
      <mesh position={[0.18, 0.78, 0.06]} rotation={[0.12, 0, -0.45]} castShadow>
        <cylinderGeometry args={[0.05, 0.09, 0.55, 5]} />
        <meshStandardMaterial color={PALETTE.trunk} flatShading roughness={0.95} />
      </mesh>
      {/* Copa compuesta por 4 cúmulos low-poly en distintos tonos de verde */}
      <mesh position={[0, 1.28, 0]} scale={[1.15, 0.85, 1.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.68, 0]} />
        <meshStandardMaterial color="#6D883D" flatShading roughness={0.88} />
      </mesh>
      <mesh position={[0.42, 1.05, 0.18]} scale={[0.85, 0.72, 0.85]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.56, 0]} />
        <meshStandardMaterial color={PALETTE.oliveMid} flatShading roughness={0.9} />
      </mesh>
      <mesh position={[-0.4, 1.02, -0.14]} scale={[0.88, 0.74, 0.82]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.58, 0]} />
        <meshStandardMaterial color={PALETTE.oliveDark} flatShading roughness={0.92} />
      </mesh>
      <mesh position={[0.05, 1.52, -0.15]} scale={[0.72, 0.62, 0.72]} castShadow>
        <dodecahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial color="#839E48" flatShading roughness={0.86} />
      </mesh>
    </group>
  );
};

// Rocas con musgo, árboles heroicos en el mirador en primer plano y lancha con estela blanca
const DetallesVideoReferencia: React.FC = () => {
  const frame = useCurrentFrame();

  const { boulderGeos, boulders, heroTrees } = useMemo(() => {
    const geos = [
      createMossyBoulderGeometry(1.1),
      createMossyBoulderGeometry(4.7),
      createMossyBoulderGeometry(9.3),
    ];
    const bList = [
      { pos: [0.55, 14.4] as const, s: [0.85, 0.58, 0.72] as const, rot: 0.4, g: 0 },
      { pos: [-0.25, 14.9] as const, s: [0.68, 0.48, 0.62] as const, rot: 1.5, g: 1 },
      { pos: [2.85, 13.6] as const, s: [0.75, 0.52, 0.65] as const, rot: 2.2, g: 2 },
      { pos: [2.35, 12.2] as const, s: [0.58, 0.42, 0.52] as const, rot: 0.9, g: 0 },
      { pos: [1.02, 15.6] as const, s: [0.92, 0.62, 0.78] as const, rot: 1.9, g: 1 },
      { pos: [3.05, 15.2] as const, s: [0.78, 0.54, 0.68] as const, rot: 0.3, g: 2 },
      { pos: [-0.9, 15.8] as const, s: [0.72, 0.46, 0.6] as const, rot: 2.7, g: 0 },
    ];
    const tList = [
      { x: -1.15, z: 15.3, s: 0.82, rot: 0.5 },
      { x: -0.35, z: 16.1, s: 0.95, rot: 1.8 },
      { x: -1.9, z: 14.4, s: 0.78, rot: 2.6 },
      { x: 3.35, z: 14.5, s: 0.88, rot: 0.9 },
      { x: 3.85, z: 15.8, s: 0.96, rot: 2.1 },
      { x: 2.75, z: 16.4, s: 0.76, rot: 3.4 },
      { x: 1.25, z: 16.7, s: 0.84, rot: 1.2 },
      { x: -0.65, z: 13.6, s: 0.68, rot: 2.9 },
      { x: 3.15, z: 12.7, s: 0.65, rot: 0.4 },
      { x: 0.65, z: 13.2, s: 0.58, rot: 1.7 },
    ];
    return { boulderGeos: geos, boulders: bList, heroTrees: tList };
  }, []);

  useEffect(() => {
    return () => {
      boulderGeos.forEach((g) => g.dispose());
    };
  }, [boulderGeos]);

  // Lancha blanca avanzando suavemente con estela blanca en V a la derecha de Isla Teopán
  const boatProgress = interpolate(frame, [95, 299], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const safeLittleBoat = keepOutsideIsland(
    interpolate(boatProgress, [0, 1], [1.9, 0.85]),
    interpolate(boatProgress, [0, 1], [1.85, 0.75]),
    0.55,
  );
  const boatX = safeLittleBoat.x;
  const boatZ = safeLittleBoat.z;

  return (
    <group>
      {/* Rocas facetadas con musgo junto al sendero del mirador */}
      {boulders.map((b, idx) => (
        <mesh
          key={idx}
          geometry={boulderGeos[b.g]}
          position={[b.pos[0], getTerrainHeight(b.pos[0], b.pos[1]) + 0.06, b.pos[1]]}
          rotation={[0.12, b.rot, 0.08]}
          scale={b.s}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial vertexColors flatShading roughness={0.94} />
        </mesh>
      ))}

      {/* Árboles heroicos detallados en primer plano */}
      {heroTrees.map((t, idx) => (
        <ArbolHeroico key={idx} x={t.x} z={t.z} scale={t.s} rot={t.rot} />
      ))}

      {/* Lancha blanca dejando estela en V (visible mientras el lago está lleno) */}
      {(frame < 330 || frame > 685) && (
        <group position={[boatX, WATER_LEVEL + 0.05, boatZ]} rotation={[0, -0.78, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.11, 0.06, 0.28]} />
            <meshStandardMaterial color="#FFFFFF" flatShading roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.025, -0.45]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.14, 0.75, 3]} />
            <meshBasicMaterial color={PALETTE.foam} transparent opacity={0.62} />
          </mesh>
        </group>
      )}
    </group>
  );
};

// Túnel denso de 18 nubes 3D low-poly sincronizado exactamente entre frames 55 y 135
const TunelDeNubes3D: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  const ringClouds = useMemo(
    () => [
      // Anillo frontal (frames 62-96)
      { angle: 0.2, radius: 2.3, zBase: -7.5, s: 1.55, centerWipe: false },
      { angle: 1.05, radius: 2.5, zBase: -9.0, s: 1.65, centerWipe: false },
      { angle: 1.9, radius: 2.2, zBase: -6.8, s: 1.5, centerWipe: false },
      { angle: 2.8, radius: 2.4, zBase: -8.2, s: 1.6, centerWipe: false },
      { angle: 3.7, radius: 2.2, zBase: -7.2, s: 1.55, centerWipe: false },
      { angle: 4.55, radius: 2.5, zBase: -9.4, s: 1.65, centerWipe: false },
      { angle: 5.4, radius: 2.3, zBase: -8.0, s: 1.5, centerWipe: false },
      // Banco central de nubes que la cámara atraviesa físicamente en el cruce (frames 84-104)
      { angle: 0.4, radius: 0.55, zBase: -10.4, s: 2.1, centerWipe: true },
      { angle: 2.0, radius: 0.6, zBase: -10.8, s: 2.15, centerWipe: true },
      { angle: 3.6, radius: 0.55, zBase: -11.2, s: 2.1, centerWipe: true },
      { angle: 5.2, radius: 0.6, zBase: -10.6, s: 2.05, centerWipe: true },
      // Anillo central (frames 85-120 — rodea la pantalla al emerger sobre el lago)
      { angle: 0.55, radius: 2.1, zBase: -12.5, s: 1.8, centerWipe: false },
      { angle: 1.45, radius: 2.4, zBase: -13.8, s: 1.75, centerWipe: false },
      { angle: 2.35, radius: 2.2, zBase: -11.8, s: 1.85, centerWipe: false },
      { angle: 3.25, radius: 2.3, zBase: -13.2, s: 1.8, centerWipe: false },
      { angle: 4.15, radius: 2.1, zBase: -12.2, s: 1.75, centerWipe: false },
      { angle: 5.05, radius: 2.4, zBase: -14.0, s: 1.85, centerWipe: false },
      // Anillo de salida (frames 105-135 — se abren revelando el mirador y Coatepeque)
      { angle: 0.85, radius: 2.4, zBase: -16.8, s: 1.65, centerWipe: false },
      { angle: 2.05, radius: 2.3, zBase: -17.5, s: 1.7, centerWipe: false },
      { angle: 3.45, radius: 2.5, zBase: -16.5, s: 1.65, centerWipe: false },
      { angle: 4.75, radius: 2.3, zBase: -17.8, s: 1.7, centerWipe: false },
      { angle: 5.95, radius: 2.4, zBase: -17.0, s: 1.6, centerWipe: false },
    ],
    [],
  );

  // Activo en la entrada por nubes (52-140) y en el ascenso final de regreso al mapa (3465-3555)
  const inEntry = frame >= 52 && frame <= 140;
  const inExit = frame >= 3465 && frame <= 3555;
  const active = inEntry || inExit;

  const progress = inEntry
    ? interpolate(frame, [52, 140], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : interpolate(frame, [3465, 3555], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const tunnelScale = inEntry
    ? interpolate(frame, [52, 68, 122, 140], [0.01, 1, 1, 0.01], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : interpolate(frame, [3465, 3482, 3538, 3555], [0.01, 1, 1, 0.01], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  useLayoutEffect(() => {
    const g = groupRef.current;
    if (!g || !active) return;
    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);
  }, [camera, frame, active]);

  if (!active) return null;

  const matProps = {
    color: "#FFFFFF",
    emissive: PALETTE.cloudShade,
    emissiveIntensity: 0.28,
    flatShading: true,
    roughness: 0.95,
  } as const;

  return (
    <group ref={groupRef}>
      {ringClouds.map((c, idx) => {
        const zLocal = c.zBase + progress * 22.0;
        const spread = c.centerWipe
          ? 1 + Math.max(0, (zLocal + 3.5) * 0.45)
          : 1 + Math.max(0, (zLocal + 5.5) * 0.16);
        const xLocal = Math.cos(c.angle) * c.radius * spread;
        const yLocal = Math.sin(c.angle) * c.radius * 1.18 * spread;

        return (
          <group
            key={idx}
            position={[xLocal, yLocal, zLocal]}
            scale={c.s * tunnelScale}
          >
            <mesh position={[0, 0.15, 0]} scale={[1.12, 0.85, 0.95]}>
              <icosahedronGeometry args={[0.92, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
            <mesh position={[0.74, -0.1, 0.1]} scale={[0.85, 0.65, 0.8]}>
              <icosahedronGeometry args={[0.82, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
            <mesh position={[-0.72, -0.12, -0.05]} scale={[0.82, 0.62, 0.78]}>
              <icosahedronGeometry args={[0.82, 1]} />
              <meshStandardMaterial {...matProps} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// Vegetación ultra densa instanciada
const BosqueInstanciado: React.FC = () => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);

  const { trees, bushes } = useMemo(() => {
    const treeList: Array<{
      x: number;
      y: number;
      z: number;
      s: number;
      rot: number;
      color: string;
    }> = [];
    const bushList: Array<{
      x: number;
      y: number;
      z: number;
      s: number;
      rot: number;
      color: string;
    }> = [];

    const foliagePalette = [
      PALETTE.oliveMid,
      PALETTE.oliveDark,
      PALETTE.oliveLight,
      PALETTE.foliageDeep,
      "#4F6D32",
      "#69823C",
    ];

    const totalAttempts = 1550;
    for (let i = 0; i < totalAttempts; i++) {
      const u = hash2(i * 1.13, 7.1);
      const v = hash2(i * 2.17, 19.3);
      const angle = u * Math.PI * 2;
      const coastR = getCoastRadius(angle);

      const offsetR = 0.14 + Math.pow(v, 1.32) * 7.2;
      const r = coastR + offsetR;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const roadR = coastR + 0.72 + Math.sin(angle * 4) * 0.16;
      if (Math.abs(r - roadR) < 0.24) continue;

      const y = getTerrainHeight(x, z);
      if (y < 0.05 || y > 2.35) continue;

      const nearShore = offsetR < 1.6;
      const cluster = hash2(Math.floor(x * 0.8), Math.floor(z * 0.8));
      if (!nearShore && cluster < 0.34) continue;

      const s = 0.08 + hash2(i * 3.7, 2.9) * 0.11;
      const colorIdx = Math.floor(
        hash2(i * 5.3, 11.1) * foliagePalette.length,
      );

      treeList.push({
        x,
        y: y - 0.02,
        z,
        s,
        rot: hash2(i, 31.4) * Math.PI * 2,
        color: foliagePalette[colorIdx],
      });

      if (hash2(i * 4.1, 77.3) > 0.55) {
        const bx = x + (hash2(i, 13.7) - 0.5) * 0.28;
        const bz = z + (hash2(i, 29.1) - 0.5) * 0.28;
        bushList.push({
          x: bx,
          y: getTerrainHeight(bx, bz) + 0.02,
          z: bz,
          s: s * (0.75 + hash2(i, 51.2) * 0.5),
          rot: hash2(i, 83.4) * Math.PI,
          color: foliagePalette[(colorIdx + 1) % foliagePalette.length],
        });
      }
    }

    return { trees: treeList, bushes: bushList };
  }, []);

  useLayoutEffect(() => {
    const trunk = trunkRef.current;
    const canopy = canopyRef.current;
    const bush = bushRef.current;
    if (!trunk || !canopy || !bush) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    trees.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + t.s * 0.45, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      trunk.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y + t.s * 1.22, t.z);
      dummy.rotation.set(t.rot * 0.3, t.rot, t.rot * 0.2);
      dummy.scale.set(t.s * 1.32, t.s * 1.08, t.s * 1.32);
      dummy.updateMatrix();
      canopy.setMatrixAt(idx, dummy.matrix);

      color.set(t.color);
      canopy.setColorAt(idx, color);
    });

    bushes.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.s * 0.35, b.z);
      dummy.rotation.set(b.rot * 0.2, b.rot, 0);
      dummy.scale.set(b.s * 1.35, b.s * 0.72, b.s * 1.25);
      dummy.updateMatrix();
      bush.setMatrixAt(idx, dummy.matrix);

      color.set(b.color);
      bush.setColorAt(idx, color);
    });

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    bush.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    if (bush.instanceColor) bush.instanceColor.needsUpdate = true;
  }, [trees, bushes]);

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.14, 0.2, 0.9, 5]} />
        <meshStandardMaterial color={PALETTE.trunk} flatShading roughness={0.95} />
      </instancedMesh>

      <instancedMesh
        ref={canopyRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[0.76, 0]} />
        <meshStandardMaterial flatShading roughness={0.9} />
      </instancedMesh>

      <instancedMesh
        ref={bushRef}
        args={[undefined, undefined, bushes.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[0.68, 0]} />
        <meshStandardMaterial flatShading roughness={0.92} />
      </instancedMesh>
    </group>
  );
};

// Pueblo costero, muelles de madera y lanchitas (oculto durante la erupción volcánica y tormenta)
const PuebloYMuelles: React.FC = () => {
  const frame = useCurrentFrame();
  const isModernEra = frame < 305 || frame > 685;
  const wallsRef = useRef<THREE.InstancedMesh>(null);
  const roofsRef = useRef<THREE.InstancedMesh>(null);
  const docksRef = useRef<THREE.InstancedMesh>(null);
  const boatsRef = useRef<THREE.InstancedMesh>(null);

  const { houses, docks, boats } = useMemo(() => {
    const houseList: Array<{
      x: number;
      y: number;
      z: number;
      rot: number;
      scale: number;
      aspect: number;
      roofColor: string;
    }> = [];

    const roofColors = [PALETTE.roofWarm, PALETTE.roofWood, PALETTE.roofSlate];

    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      const angle =
        0.04 * Math.PI + t * 0.94 * Math.PI + (hash2(i, 4.1) - 0.5) * 0.08;
      const coastR = getCoastRadius(angle);
      const band = i % 3 === 0 ? 0.34 : i % 3 === 1 ? 1.12 : 1.75;
      const r = coastR + band + (hash2(i, 8.3) - 0.5) * 0.25;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = getTerrainHeight(x, z);
      if (y < 0.06 || y > 1.35) continue;

      houseList.push({
        x,
        y,
        z,
        rot: -angle + Math.PI / 2 + (hash2(i, 12.7) - 0.5) * 0.35,
        scale: 0.12 + hash2(i, 21.5) * 0.075,
        aspect: 1.15 + hash2(i, 43.2) * 0.55,
        roofColor: roofColors[i % roofColors.length],
      });
    }

    const dockList: Array<{ x: number; z: number; rot: number; len: number }> = [];
    const boatList: Array<{ x: number; z: number; rot: number }> = [];

    for (let i = 0; i < 14; i++) {
      const angle = 0.1 * Math.PI + (i / 13) * 0.82 * Math.PI;
      const coastR = getCoastRadius(angle) - 0.1;
      const dx = Math.cos(angle) * coastR;
      const dz = Math.sin(angle) * coastR;
      dockList.push({
        x: dx,
        z: dz,
        rot: -angle,
        len: 0.38 + hash2(i, 61.2) * 0.26,
      });

      if (i % 2 === 0) {
        const br = coastR - 0.32;
        boatList.push({
          x: Math.cos(angle + 0.04) * br,
          z: Math.sin(angle + 0.04) * br,
          rot: -angle + 0.6,
        });
      }
    }

    return { houses: houseList, docks: dockList, boats: boatList };
  }, []);

  useLayoutEffect(() => {
    const walls = wallsRef.current;
    const roofs = roofsRef.current;
    const dockMesh = docksRef.current;
    const boatMesh = boatsRef.current;
    if (!walls || !roofs || !dockMesh || !boatMesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    houses.forEach((h, idx) => {
      dummy.position.set(h.x, h.y + h.scale * 0.42, h.z);
      dummy.rotation.set(0, h.rot, 0);
      dummy.scale.set(h.scale * h.aspect, h.scale * 0.88, h.scale);
      dummy.updateMatrix();
      walls.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(h.x, h.y + h.scale * 1.1, h.z);
      dummy.rotation.set(0, h.rot + Math.PI / 4, 0);
      dummy.scale.set(h.scale * h.aspect * 0.92, h.scale * 0.62, h.scale * 1.2);
      dummy.updateMatrix();
      roofs.setMatrixAt(idx, dummy.matrix);

      color.set(h.roofColor);
      roofs.setColorAt(idx, color);
    });

    docks.forEach((d, idx) => {
      dummy.position.set(d.x, WATER_LEVEL + 0.055, d.z);
      dummy.rotation.set(0, d.rot, 0);
      dummy.scale.set(d.len, 0.04, 0.1);
      dummy.updateMatrix();
      dockMesh.setMatrixAt(idx, dummy.matrix);
    });

    boats.forEach((b, idx) => {
      dummy.position.set(b.x, WATER_LEVEL + 0.05, b.z);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(0.24, 0.07, 0.1);
      dummy.updateMatrix();
      boatMesh.setMatrixAt(idx, dummy.matrix);
    });

    walls.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    dockMesh.instanceMatrix.needsUpdate = true;
    boatMesh.instanceMatrix.needsUpdate = true;
  }, [houses, docks, boats]);

  return (
    <group visible={isModernEra}>
      <instancedMesh
        ref={wallsRef}
        args={[undefined, undefined, houses.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={PALETTE.houseWall} flatShading roughness={0.9} />
      </instancedMesh>

      <instancedMesh
        ref={roofsRef}
        args={[undefined, undefined, houses.length]}
        castShadow
        receiveShadow
      >
        <coneGeometry args={[0.92, 0.9, 4]} />
        <meshStandardMaterial flatShading roughness={0.85} />
      </instancedMesh>

      <instancedMesh
        ref={docksRef}
        args={[undefined, undefined, docks.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={PALETTE.woodDock} flatShading roughness={0.92} />
      </instancedMesh>

      <instancedMesh
        ref={boatsRef}
        args={[undefined, undefined, boats.length]}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={PALETTE.cloud} flatShading roughness={0.8} />
      </instancedMesh>
    </group>
  );
};

// Nube low-poly esculpida con contraste blanco/sombra azulada
const Nube: React.FC<{
  basePos: [number, number, number];
  scale: number;
  speed: number;
}> = ({ basePos, scale, speed }) => {
  const frame = useCurrentFrame();
  const driftX = basePos[0] + frame * speed;

  const cloudMatProps = {
    color: "#FFFFFF",
    emissive: PALETTE.cloudShade,
    emissiveIntensity: 0.24,
    flatShading: true,
    roughness: 0.95,
  } as const;

  return (
    <group position={[driftX, basePos[1], basePos[2]]} scale={scale}>
      <mesh position={[0, 0.24, 0]} scale={[1.1, 0.95, 0.95]}>
        <icosahedronGeometry args={[1.05, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[0.95, -0.06, 0.08]} scale={[0.95, 0.72, 0.85]}>
        <icosahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[-0.96, -0.1, -0.05]} scale={[0.92, 0.68, 0.82]}>
        <icosahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[1.55, -0.25, 0.0]} scale={[0.68, 0.48, 0.65]}>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[-1.52, -0.26, 0.05]} scale={[0.65, 0.46, 0.62]}>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[0.42, -0.22, 0.42]} scale={[0.76, 0.54, 0.72]}>
        <icosahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[-0.44, -0.22, 0.36]} scale={[0.72, 0.52, 0.68]}>
        <icosahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
      <mesh position={[0.0, -0.28, -0.35]} scale={[1.05, 0.5, 0.75]}>
        <icosahedronGeometry args={[0.88, 1]} />
        <meshStandardMaterial {...cloudMatProps} />
      </mesh>
    </group>
  );
};

// Bandada de aves low-poly cruzando la caldera (oculta durante la erupción y tormenta)
const Aves: React.FC = () => {
  const frame = useCurrentFrame();
  const birds = useMemo(
    () => [
      { offset: [0, 0, 0], phase: 0, sc: 0.14 },
      { offset: [-0.6, 0.22, -0.4], phase: 1.3, sc: 0.11 },
      { offset: [0.5, -0.1, -0.55], phase: 2.5, sc: 0.12 },
      { offset: [-1.15, 0.08, -0.9], phase: 3.7, sc: 0.1 },
    ],
    [],
  );

  if (frame >= 305 && frame <= 685) return null;

  const progress = interpolate(frame, [0, 299], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const flockX = interpolate(progress, [0, 1], [-6.8, 6.8]);
  const flockY = 4.6 + Math.sin(frame * 0.035) * 0.35;
  const flockZ = interpolate(progress, [0, 1], [-3.2, 1.4]);

  return (
    <group position={[flockX, flockY, flockZ]} rotation={[0, -0.32, 0]}>
      {birds.map((bird, idx) => {
        const flap = Math.sin(frame * 0.32 + bird.phase) * 0.55;
        return (
          <group
            key={idx}
            position={bird.offset as [number, number, number]}
            scale={bird.sc}
          >
            <mesh position={[0.45, 0, 0]} rotation={[0, 0, flap]}>
              <boxGeometry args={[0.9, 0.07, 0.3]} />
              <meshStandardMaterial color={PALETTE.foliageDeep} flatShading />
            </mesh>
            <mesh position={[-0.45, 0, 0]} rotation={[0, 0, -flap]}>
              <boxGeometry args={[0.9, 0.07, 0.3]} />
              <meshStandardMaterial color={PALETTE.foliageDeep} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// Coreografía de 10 segundos (300 frames @ 30fps) igualando el ritmo del video de referencia:
// 0-42: Vista orbital de América con horizonte espacial
// 42-96: Descenso acelerado hacia El Salvador atravesando el túnel de nubes 3D
// 96-156: Salida de nubes revelando el mirador rocoso, lago turquesa, Isla Teopán, pin y volcanes
// 156-299: Avance cinematográfico lento y majestuoso sobre el mirador hacia el lago y el pin
const CamaraAnimada: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();

  useLayoutEffect(() => {
    if (frame < 95) {
      const introT = interpolate(frame, [0, 42], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      const zoomT = interpolate(frame, [38, 95], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.cubic),
      });

      const y = interpolate(zoomT, [0, 1], [31 - introT * 2.5, 2.0]);
      const z = interpolate(zoomT, [0, 1], [15.5 - introT * 1.2, 1.4]);
      const x = interpolate(zoomT, [0, 1], [-0.4, 0]);

      camera.position.set(x, y, z);
      camera.lookAt(0, 0, -0.8 * (1 - zoomT));
    } else if (frame < 156) {
      const entryT = interpolate(frame, [95, 156], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });

      const x = interpolate(entryT, [0, 1], [0.4, 1.1]);
      const y = interpolate(entryT, [0, 1], [17.5, 13.4]);
      const z = interpolate(entryT, [0, 1], [29.0, 24.5]);

      camera.position.set(x, y, z);
      camera.lookAt(0.0, 2.4, -1.8);
    } else if (frame < 300) {
      const glideT = interpolate(frame, [156, 299], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(glideT, [0, 1], [1.1, 1.65]);
      const y = interpolate(glideT, [0, 1], [13.4, 10.4]);
      const z = interpolate(glideT, [0, 1], [24.5, 19.6]);

      const targetX = interpolate(glideT, [0, 1], [0.0, PIN_POS[0]]);
      const targetY = interpolate(glideT, [0, 1], [2.4, 1.85]);
      const targetZ = interpolate(glideT, [0, 1], [-1.8, -0.6]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 465) {
      // Escena 3 (10s - 15.5s): Pullback amplio para encuadrar el volcán gigante sobre el lago ampliado
      const pullT = interpolate(frame, [300, 390], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });
      const quakeAmp = interpolate(
        frame,
        [394, 408, 430, 455],
        [0, 0.34, 0.14, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
      );
      const shakeX = Math.sin(frame * 2.7) * quakeAmp;
      const shakeY = Math.cos(frame * 3.3) * quakeAmp * 0.8;

      const x = interpolate(pullT, [0, 1], [1.65, 0.2]) + shakeX;
      const y = interpolate(pullT, [0, 1], [10.4, 17.6]) + shakeY;
      const z = interpolate(pullT, [0, 1], [19.6, 36.2]);

      const targetX = interpolate(pullT, [0, 1], [PIN_POS[0], 0]);
      const targetY = interpolate(pullT, [0, 1], [1.85, 5.2]);
      const targetZ = interpolate(pullT, [0, 1], [-0.6, -1.0]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 540) {
      // Escena 3 final (15.5s - 18s): Acercamiento suave al cráter humeante ampliado
      const revealT = interpolate(frame, [465, 539], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(revealT, [0, 1], [0.2, -0.8]);
      const y = interpolate(revealT, [0, 1], [17.6, 14.8]);
      const z = interpolate(revealT, [0, 1], [36.2, 26.8]);

      const targetY = interpolate(revealT, [0, 1], [5.2, 1.4]);
      const targetZ = interpolate(revealT, [0, 1], [-1.0, 0.0]);

      camera.position.set(x, y, z);
      camera.lookAt(0, targetY, targetZ);
    } else if (frame < 665) {
      // Escena 4a (18s - 22.2s): Elevación suave para ver las nubes de lluvia llenando el cráter ampliado
      const rainT = interpolate(frame, [540, 664], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(rainT, [0, 1], [-0.8, 0.4]);
      const y = interpolate(rainT, [0, 1], [14.8, 16.8]);
      const z = interpolate(rainT, [0, 1], [26.8, 29.8]);

      const targetY = interpolate(rainT, [0, 1], [1.4, 2.8]);
      const targetZ = interpolate(rainT, [0, 1], [0.0, -1.2]);

      camera.position.set(x, y, z);
      camera.lookAt(0, targetY, targetZ);
    } else if (frame < 750) {
      // Escena 4b (22.2s - 25s): Cierre descendiendo al Lago de Coatepeque restaurado
      const finaleT = interpolate(frame, [665, 749], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      const x = interpolate(finaleT, [0, 1], [0.4, 1.1]);
      const y = interpolate(finaleT, [0, 1], [16.8, 13.4]);
      const z = interpolate(finaleT, [0, 1], [29.8, 24.5]);

      const targetY = interpolate(finaleT, [0, 1], [2.8, 2.4]);
      const targetZ = interpolate(finaleT, [0, 1], [-1.2, -1.8]);

      camera.position.set(x, y, z);
      camera.lookAt(0, targetY, targetZ);
    } else if (frame < 835) {
      // Escena 5a (25s - 27.8s): Zoom continuo entrando dentro del volcán hasta quedar sobre la orilla
      const shoreT = interpolate(frame, [750, 834], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      const x = interpolate(shoreT, [0, 1], [1.1, 2.4]);
      const y = interpolate(shoreT, [0, 1], [13.4, 1.45]);
      const z = interpolate(shoreT, [0, 1], [24.5, 4.4]);

      const targetX = interpolate(shoreT, [0, 1], [0, -0.5]);
      const targetY = interpolate(shoreT, [0, 1], [2.1, 0.35]);
      const targetZ = interpolate(shoreT, [0, 1], [-1.6, -1.8]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 885) {
      // Escena 5b (27.8s - 29.5s): Inmersión suave bajo la superficie del agua mirando hacia el centro profundo
      const diveT = interpolate(frame, [835, 884], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(diveT, [0, 1], [2.2, 0.35]);
      const y = interpolate(diveT, [0, 1], [1.35, -1.35]);
      const z = interpolate(diveT, [0, 1], [3.6, 2.35]);

      const targetX = interpolate(diveT, [0, 1], [-0.5, -0.1]);
      const targetY = interpolate(diveT, [0, 1], [0.35, -1.65]);
      const targetZ = interpolate(diveT, [0, 1], [-1.8, -1.4]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 1015) {
      // Escena 5c (29.5s - 33.8s): Dolly submarino lento revelando monolitos, pirámide y artefactos
      const exploreT = interpolate(frame, [885, 1014], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(exploreT, [0, 1], [0.35, 0.05]);
      const y =
        interpolate(exploreT, [0, 1], [-1.35, -1.52]) +
        Math.sin(frame * 0.05) * 0.05;
      const z = interpolate(exploreT, [0, 1], [2.35, 1.05]);

      const targetX = interpolate(exploreT, [0, 1], [-0.1, -0.15]);
      const targetY = interpolate(exploreT, [0, 1], [-1.65, -1.55]);
      const targetZ = interpolate(exploreT, [0, 1], [-1.4, -1.65]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 1080) {
      // Escena 5d (33.8s - 36s): Ruptura de superficie (surface breach) saliendo al aire sobre el lago
      const breachT = interpolate(frame, [1015, 1079], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      const x = interpolate(breachT, [0, 1], [0.05, 0.1]);
      const y = interpolate(breachT, [0, 1], [-1.52, 1.85]);
      const z = interpolate(breachT, [0, 1], [1.05, 1.25]);

      const targetX = interpolate(breachT, [0, 1], [-0.15, -0.2]);
      const targetY = interpolate(breachT, [0, 1], [-1.55, 1.35]);
      const targetZ = interpolate(breachT, [0, 1], [-1.65, -4.5]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 1175) {
      // Escena 6a (36s - 39.2s): Giro suave y acercamiento hacia el santuario antiguo en Isla Teopán
      const approachT = interpolate(frame, [1080, 1174], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      const x = interpolate(approachT, [0, 1], [0.1, 0.18]);
      const y = interpolate(approachT, [0, 1], [1.85, 2.05]);
      const z = interpolate(approachT, [0, 1], [1.25, 2.75]);

      const targetX = interpolate(approachT, [0, 1], [-0.2, ISLAND_POS[0]]);
      const targetY = interpolate(approachT, [0, 1], [1.35, 0.92]);
      const targetZ = interpolate(approachT, [0, 1], [-4.5, ISLAND_POS[1]]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 1275) {
      // Escena 6b (39.2s - 42.5s): Órbita íntima enfocando los monolitos y el altar de sacrificio en Isla Teopán
      const orbitT = interpolate(frame, [1175, 1274], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(orbitT, [0, 1], [0.18, -0.55]);
      const y = interpolate(orbitT, [0, 1], [2.05, 1.85]);
      const z = interpolate(orbitT, [0, 1], [2.75, 3.1]);

      camera.position.set(x, y, z);
      camera.lookAt(ISLAND_POS[0], 0.92, ISLAND_POS[1]);
    } else if (frame < 1440) {
      // Escena 6c (42.5s - 48s): Pullback continuo bordeando la bahía hasta la Tienda de Buceo en la orilla
      const shopT = interpolate(frame, [1275, 1439], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      // Posición frente al porche abierto de la tienda de buceo mostrando cabaña, muelle y kayak
      const frontDist = 1.95;
      const endCamX = DIVE_SHOP_X + Math.sin(DIVE_SHOP_ROT_Y) * frontDist;
      const endCamZ = DIVE_SHOP_Z + Math.cos(DIVE_SHOP_ROT_Y) * frontDist;
      const endCamY = DIVE_SHOP_Y + 0.65;

      // Arco suave pasando ligeramente más alto en el medio del pullback
      const midArcY = Math.sin(shopT * Math.PI) * 1.45;
      const x = interpolate(shopT, [0, 1], [-0.55, endCamX]);
      const y = interpolate(shopT, [0, 1], [1.85, endCamY]) + midArcY;
      const z = interpolate(shopT, [0, 1], [3.1, endCamZ]);

      const targetX = interpolate(shopT, [0, 1], [ISLAND_POS[0], DIVE_SHOP_X]);
      const targetY = interpolate(shopT, [0, 1], [0.92, DIVE_SHOP_Y + 0.3]);
      const targetZ = interpolate(shopT, [0, 1], [ISLAND_POS[1], DIVE_SHOP_Z]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, targetZ);
    } else if (frame < 1485) {
      // Escena 7a (48s - 49.5s): Push-in entrando por la puerta abierta de la Tienda de Buceo
      const enterT = interpolate(frame, [1440, 1484], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.cubic),
      });

      const startDist = 1.95;
      const dist = interpolate(enterT, [0, 1], [startDist, 0.22]);
      const x = DIVE_SHOP_X + Math.sin(DIVE_SHOP_ROT_Y) * dist;
      const z = DIVE_SHOP_Z + Math.cos(DIVE_SHOP_ROT_Y) * dist;
      const y = interpolate(enterT, [0, 1], [DIVE_SHOP_Y + 0.65, DIVE_SHOP_Y + 0.34]);

      camera.position.set(x, y, z);
      camera.lookAt(DIVE_SHOP_X, DIVE_SHOP_Y + 0.3, DIVE_SHOP_Z);
    } else if (frame < 1695) {
      // Escena 7b (49.5s - 56.5s): Interior de la cabaña — encuadre completo con estantes, buzo, pescador y pensamiento
      const talkT = interpolate(frame, [1485, 1694], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(talkT, [0, 1], [-0.12, 0.06]);
      const y = interpolate(talkT, [0, 1], [1.85, 2.08]);
      const z = interpolate(talkT, [0, 1], [6.45, 5.65]);

      const targetY = interpolate(talkT, [0, 1], [1.75, 2.18]);

      camera.position.set(x, y, z);
      camera.lookAt(0, targetY, 0.15);
    } else if (frame < 1800) {
      // Escena 7c (56.5s - 60s): La cámara se eleva y entra directamente al pensamiento del pescador
      const thoughtT = interpolate(frame, [1695, 1799], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.cubic),
      });

      const x = interpolate(thoughtT, [0, 1], [0.06, 0.0]);
      const y = interpolate(thoughtT, [0, 1], [2.08, 3.05]);
      const z = interpolate(thoughtT, [0, 1], [5.65, 0.42]);

      const targetY = interpolate(thoughtT, [0, 1], [2.18, 3.05]);

      camera.position.set(x, y, z);
      camera.lookAt(0, targetY, 0.1);
    } else if (frame < 2000) {
      // Escena 8a (60s - 66.7s): Bajo el lago nocturno dentro del pensamiento —
      // El Tabudo convierte primero a un hombre en peces de colores y luego a una mujer en sirena
      const legendT = interpolate(frame, [1800, 1999], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(legendT, [0, 0.5, 1], [-0.15, 0.05, 0.35]);
      const y = interpolate(legendT, [0, 0.5, 1], [0.1, 0.16, 0.36]);
      const z = interpolate(legendT, [0, 0.5, 1], [6.5, 6.2, 5.85]);

      const targetX = interpolate(legendT, [0, 0.5, 1], [0.0, 0.12, 0.35]);
      const targetY = interpolate(legendT, [0, 0.5, 1], [0.05, 0.12, 0.32]);

      camera.position.set(x, y, z);
      camera.lookAt(targetX, targetY, -0.2);
    } else if (frame < 2160) {
      // Escena 8b (66.7s - 72s): La cámara sale del pensamiento y muestra a las dos personas platicando
      const exitT = interpolate(frame, [2000, 2110], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });

      const x = interpolate(exitT, [0, 1], [0.0, 0.02]);
      const y = interpolate(exitT, [0, 1], [3.05, 1.88]);
      const z = interpolate(exitT, [0, 1], [0.55, 6.25]);

      const targetY = interpolate(exitT, [0, 1], [3.05, 1.62]);

      camera.position.set(x, y, z);
      camera.lookAt(0, targetY, 0.15);
    } else if (frame < 2200) {
      // Escena 9a (72s - 73.3s): Salida desde la cabaña atravesando la puerta abierta hacia el muelle
      const leaveT = interpolate(frame, [2160, 2199], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.cubic),
      });

      const z = interpolate(leaveT, [0, 1], [6.25, -1.35]);
      const y = interpolate(leaveT, [0, 1], [1.88, 1.45]);
      camera.position.set(0.05, y, z);
      camera.lookAt(0.1, 1.25, -4.5);
    } else if (frame < 2320) {
      // Escena 9b (73.3s - 77.3s): Seguimiento al buzo caminando por el muelle y lanzándose al agua
      const followT = interpolate(frame, [2200, 2319], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const fx = Math.sin(DIVE_SHOP_ROT_Y);
      const fz = Math.cos(DIVE_SHOP_ROT_Y);
      const sideX = Math.cos(DIVE_SHOP_ROT_Y);
      const sideZ = -Math.sin(DIVE_SHOP_ROT_Y);

      const camAlong = interpolate(followT, [0, 1], [0.22, 0.95]);
      const camSide = interpolate(followT, [0, 1], [0.65, 1.35]);
      const camY = interpolate(followT, [0, 1], [DIVE_SHOP_Y + 0.72, 1.65]);

      const x = DIVE_SHOP_X + fx * camAlong + sideX * camSide;
      const z = DIVE_SHOP_Z + fz * camAlong + sideZ * camSide;

      const diverAlong = interpolate(followT, [0, 0.65, 1], [0.58, 1.42, 2.35]);
      const tx = DIVE_SHOP_X + fx * diverAlong;
      const tz = DIVE_SHOP_Z + fz * diverAlong;
      const ty = interpolate(followT, [0, 0.65, 1], [DIVE_SHOP_Y + 0.28, 0.12, 0.0]);

      camera.position.set(x, camY, z);
      camera.lookAt(tx, ty, tz);
    } else if (frame < 2640) {
      // Escena 9c (77.3s - 88s): Recorrido panorámico alrededor de todo el lago mostrando puertos, restaurantes y casas
      const tourT = interpolate(frame, [2320, 2639], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const orbitAngle = interpolate(tourT, [0, 1], [1.28, 1.28 + Math.PI * 1.78]);
      const camRadius = interpolate(tourT, [0, 0.82, 1], [3.6, 4.1, 7.8]);
      const camY = interpolate(tourT, [0, 0.82, 1], [2.65, 3.75, 10.2]);

      const x = Math.cos(orbitAngle) * camRadius;
      const z = Math.sin(orbitAngle) * camRadius;

      const lookAngle = orbitAngle + 0.28;
      const shoreR = getCoastRadius(lookAngle);
      const lookShoreX = Math.cos(lookAngle) * shoreR;
      const lookShoreZ = Math.sin(lookAngle) * shoreR;

      const finalBlend = interpolate(tourT, [0.82, 1], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      const tx = interpolate(finalBlend, [0, 1], [lookShoreX, 0]);
      const ty = interpolate(finalBlend, [0, 1], [0.65, 1.4]);
      const tz = interpolate(finalBlend, [0, 1], [lookShoreZ, 0]);

      camera.position.set(x, camY, z);
      camera.lookAt(tx, ty, tz);
    } else if (frame < 2735) {
      // Escena 10a (88s - 91.2s): La cámara baja y enfoca la embarcación y el agua a su derecha
      const focusT = interpolate(frame, [2640, 2734], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      const endTourAngle = 1.28 + Math.PI * 1.78;
      const startX = Math.cos(endTourAngle) * 7.8;
      const startZ = Math.sin(endTourAngle) * 7.8;

      const x = interpolate(focusT, [0, 1], [startX, BOAT_END_X + 2.15]);
      const y = interpolate(focusT, [0, 1], [10.2, 1.85]);
      const z = interpolate(focusT, [0, 1], [startZ, BOAT_END_Z + 1.75]);

      const tx = interpolate(focusT, [0, 1], [0, BOAT_END_X + 0.48]);
      const ty = interpolate(focusT, [0, 1], [1.4, 0.26]);
      const tz = interpolate(focusT, [0, 1], [0, BOAT_END_Z - 0.24]);

      camera.position.set(x, y, z);
      camera.lookAt(tx, ty, tz);
    } else if (frame < 2960) {
      // Escena 10b (91.2s - 98.7s): Encuadre tenso mostrando el bote asombrado y a El Tabudo arrastrando a la persona
      const dramaT = interpolate(frame, [2735, 2959], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const shockShake = interpolate(
        frame,
        [2805, 2835, 2875],
        [0, 0.055, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
      );

      const x =
        interpolate(dramaT, [0, 1], [BOAT_END_X + 2.15, BOAT_END_X + 1.85]) +
        Math.sin(frame * 3.1) * shockShake;
      const y =
        interpolate(dramaT, [0, 1], [1.85, 1.52]) +
        Math.cos(frame * 3.7) * shockShake;
      const z = interpolate(
        dramaT,
        [0, 1],
        [BOAT_END_Z + 1.75, BOAT_END_Z + 1.5],
      );

      camera.position.set(x, y, z);
      camera.lookAt(BOAT_END_X + 0.5, 0.24, BOAT_END_Z - 0.24);
    } else if (frame < 3060) {
      // Escena 10c (98.7s - 102s): Pullback lento dejando a las personas del bote asombradas mirando las ondas
      const endT = interpolate(frame, [2960, 3059], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(
        endT,
        [0, 1],
        [BOAT_END_X + 1.85, BOAT_END_X + 3.2],
      );
      const y = interpolate(endT, [0, 1], [1.52, 3.1]);
      const z = interpolate(
        endT,
        [0, 1],
        [BOAT_END_Z + 1.5, BOAT_END_Z + 2.9],
      );

      camera.position.set(x, y, z);
      camera.lookAt(BOAT_END_X + 0.42, 0.24, BOAT_END_Z - 0.2);
    } else if (frame < 3420) {
      // Escena 11 (102s - 114s): La cámara se aleja sin perder de vista el bote, revelando jet skis y nadadores
      const wideT = interpolate(frame, [3060, 3419], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.sin),
      });

      const x = interpolate(
        wideT,
        [0, 1],
        [BOAT_END_X + 3.2, BOAT_END_X + 2.6],
      );
      const y = interpolate(wideT, [0, 1], [3.1, 14.2]);
      const z = interpolate(
        wideT,
        [0, 1],
        [BOAT_END_Z + 2.9, BOAT_END_Z + 17.5],
      );

      const tx = interpolate(wideT, [0, 1], [BOAT_END_X + 0.42, BOAT_END_X + 0.5]);
      const ty = interpolate(wideT, [0, 1], [0.24, 0.45]);
      const tz = interpolate(wideT, [0, 1], [BOAT_END_Z - 0.2, BOAT_END_Z + 1.2]);

      camera.position.set(x, y, z);
      camera.lookAt(tx, ty, tz);
    } else if (frame < 3508) {
      // Escena 12a (114s - 116.9s): Ascenso acelerado atravesando las nubes hacia el cielo
      const ascendT = interpolate(frame, [3420, 3507], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.in(Easing.cubic),
      });

      const x = interpolate(ascendT, [0, 1], [BOAT_END_X + 2.6, 0]);
      const y = interpolate(ascendT, [0, 1], [14.2, 30.0]);
      const z = interpolate(ascendT, [0, 1], [BOAT_END_Z + 17.5, 26.0]);

      const tx = interpolate(ascendT, [0, 1], [BOAT_END_X + 0.1, 0]);
      const ty = interpolate(ascendT, [0, 1], [0.45, 0]);
      const tz = interpolate(ascendT, [0, 1], [BOAT_END_Z + 1.2, 0]);

      camera.position.set(x, y, z);
      camera.lookAt(tx, ty, tz);
    } else {
      // Escena 12b (116.9s - 122s): Pullback orbital mostrando el mapa de América desde arriba y el pin rojo girando sobre El Salvador
      const mapOutT = interpolate(frame, [3508, 3625], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });

      const y = interpolate(mapOutT, [0, 1], [2.4, 33.0]);
      const z = interpolate(mapOutT, [0, 1], [1.6, 12.5]);

      camera.position.set(0, y, z);
      camera.lookAt(0, 0, -0.4);
    }
  }, [camera, frame]);

  return null;
};
type WindowWithGLBExporter = Window & {
  exportarEscenaGLB?: () => void;
};

const ExportadorGLB: React.FC = () => {
  const { scene } = useThree();

  useEffect(() => {
    const win = window as WindowWithGLBExporter;
    win.exportarEscenaGLB = () => {
      const exporter = new GLTFExporter();
      exporter.parse(
        scene,
        (result) => {
          const blob = new Blob([result as ArrayBuffer], {
            type: "application/octet-stream",
          });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "coatepeque.glb";
          link.click();
          URL.revokeObjectURL(url);
        },
        (error) => {
          console.error("Error al exportar GLB:", error);
        },
        { binary: true },
      );
    };

    return () => {
      delete win.exportarEscenaGLB;
    };
  }, [scene]);

  return null;
};
export const Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const mostrarMapa = frame < 95 || frame >= 3508;
  const mostrarPensamiento = frame >= 1800 && frame < 2000;
  const mostrarInteriorCabana =
    (frame >= 1485 && frame < 1800) || (frame >= 2000 && frame < 2200);

  // Transición cálida al entrar (1474-1498) y salir (2188-2214) por la puerta de la tienda de buceo
  const doorwayEnter = interpolate(frame, [1474, 1485, 1498], [0, 0.96, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const doorwayExit = interpolate(frame, [2188, 2200, 2214], [0, 0.95, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const doorwayFade = Math.max(doorwayEnter, doorwayExit);

  // Velo turquesa nocturno al entrar (1775-1822) y salir (1980-2022) del pensamiento del pescador
  const thoughtEnterFade = interpolate(
    frame,
    [1775, 1798, 1804, 1824],
    [0, 0.96, 0.96, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const thoughtExitFade = interpolate(
    frame,
    [1978, 1998, 2004, 2024],
    [0, 0.96, 0.96, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const thoughtDiveFade = Math.max(thoughtEnterFade, thoughtExitFade);

  // Velo suave de nube en el cruce de entrada (74-120) y en el ascenso final al mapa (3486-3534)
  const brumaIn = interpolate(frame, [74, 92], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const brumaOut = interpolate(frame, [98, 120], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const brumaEntrada = frame < 95 ? brumaIn * 0.98 : brumaOut * 0.98;

  const brumaFinalIn = interpolate(frame, [3486, 3505], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const brumaFinalOut = interpolate(frame, [3511, 3534], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const brumaSalida =
    frame < 3485
      ? 0
      : frame < 3508
        ? brumaFinalIn * 0.98
        : brumaFinalOut * 0.98;

  const opacidadBruma = Math.max(brumaEntrada, brumaSalida);

  // Tinte y bruma subacuática cuando la cámara está sumergida (frames 848-1046)
  const underwaterFactor = interpolate(
    frame,
    [844, 862, 1032, 1052],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  // Destello suave de espuma/agua al cruzar la superficie al entrar y al salir
  const diveSplash = interpolate(frame, [845, 855, 868], [0, 0.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const breachSplash = interpolate(frame, [1036, 1044, 1060], [0, 0.55, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const surfaceMist = Math.max(diveSplash, breachSplash);

  return (
    <AbsoluteFill style={{ backgroundColor: mostrarMapa ? "#07111C" : PALETTE.skyMid }}>
      <ThreeCanvas
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        width={width}
        height={height}
        camera={{
          position: [-0.4, 31, 15.5],
          fov: 48,
          near: 0.2,
          far: 180,
        }}
      >
        <CamaraAnimada />
        <ExportadorGLB />
        <color
          attach="background"
          args={[
            mostrarMapa
              ? "#07111C"
              : mostrarPensamiento
                ? "#081D29"
                : underwaterFactor > 0.5
                  ? "#265360"
                  : PALETTE.skyMid,
          ]}
        />
        {!mostrarMapa && !mostrarInteriorCabana && !mostrarPensamiento && (
          <SkyDome />
        )}
        <TunelDeNubes3D />

        {/* Iluminación diurna luminosa fiel a la referencia (sombras suaves y aireadas) */}
        <hemisphereLight args={[PALETTE.skyMid, "#8FA87C", 1.24]} />
        <directionalLight
          position={[14, 24, 10]}
          intensity={1.92}
          color={PALETTE.sunWarm}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-28}
          shadow-camera-right={28}
          shadow-camera-top={28}
          shadow-camera-bottom={-28}
          shadow-camera-near={2}
          shadow-camera-far={80}
          shadow-bias={-0.0004}
        />
        <directionalLight
          position={[-14, 10, -10]}
          intensity={0.62}
          color={PALETTE.fillCool}
        />

        {mostrarMapa ? (
          <MapaAmerica />
        ) : mostrarPensamiento ? (
          <EscenaPensamientoTabudo startFrame={1800} />
        ) : mostrarInteriorCabana ? (
          <EscenaInteriorCabana startFrame={1485} returnFrame={2000} />
        ) : (
          <>
            {underwaterFactor > 0.5 ? (
              <>
                <color attach="background" args={["#265360"]} />
                <fog attach="fog" args={["#2B5B68", 2.8, 12.5]} />
              </>
            ) : (
              // Perspectiva aérea de Rayleigh: la distancia dispersa el horizonte hacia un azul celeste luminoso
              <fog
                attach="fog"
                args={[
                  frame > 545 && frame < 695
                    ? "#8FA2B2"
                    : frame > 350 && frame < 530
                      ? "#C8D5DC"
                      : "#B8DBEE",
                  26,
                  72,
                ]}
              />
            )}

            {/* Entorno principal */}
            <TerrenoCaldera />
            <LagoCoatepeque />
            <IslaYPin />
            <BosqueInstanciado />
            <PuebloYMuelles />
            <DetallesVideoReferencia />
            <Aves />
            <EscenaVolcan startFrame={300} />
            <EscenaLluvia startFrame={540} />
            <EscenaSubmarina startFrame={750} />
            <EscenaTeopanYBuceo />
            <EscenaRecorridoLago startFrame={2200} />
            <EscenaEmbarcacionTabudo startFrame={2640} />
            <EscenaVidaEnElLago startFrame={3060} />

            {/* Nubes angulares planas en el cielo superior (izquierda y derecha como el video) */}
            <Nube basePos={[-5.2, 13.4, -7.5]} scale={1.5} speed={0.006} />
            <Nube basePos={[5.4, 12.8, -8.2]} scale={1.55} speed={-0.005} />
            <Nube basePos={[-1.4, 11.4, -12.0]} scale={1.0} speed={0.004} />
            <Nube basePos={[6.8, 10.6, -13.0]} scale={1.05} speed={-0.004} />

            {/* Nubes abrazando los costados lejanos */}
            <Nube basePos={[-10.5, 8.2, -6.5]} scale={1.55} speed={0.005} />
            <Nube basePos={[10.8, 8.0, -7.2]} scale={1.5} speed={-0.005} />
          </>
        )}
      </ThreeCanvas>

      {/* Viñeta cinematográfica sutil para dar profundidad */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 85% 85% at 50% 50%, rgba(0,0,0,0) 62%, rgba(8,20,30,0.22) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Tinte turquesa sutil bajo el agua + bruma de superficie al sumergirse/salir */}
      {underwaterFactor > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse 90% 90% at 50% 45%, rgba(64,192,192,0.08) 0%, rgba(28,74,88,0.42) 100%)",
            opacity: underwaterFactor,
            pointerEvents: "none",
          }}
        />
      )}
      {surfaceMist > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle, rgba(215,245,248,0.82) 0%, rgba(96,192,192,0.68) 100%)",
            opacity: surfaceMist,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Transición cálida al cruzar el marco de la puerta de la tienda de buceo */}
      {doorwayFade > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle, rgba(255,214,150,0.85) 0%, rgba(56,38,20,0.96) 100%)",
            opacity: doorwayFade,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Inmersión en el pensamiento nocturno del pescador al cierre */}
      {thoughtDiveFade > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle, rgba(32,176,160,0.35) 0%, rgba(12,42,56,0.95) 100%)",
            opacity: thoughtDiveFade,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Velo suave de nube al atravesar el banco 3D para ocultar completamente el cambio de escena */}
      {opacidadBruma > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(232,243,250,0.96) 65%, rgba(214,232,244,0.94) 100%)",
            opacity: opacidadBruma,
            pointerEvents: "none",
          }}
        />
      )}
      {getRemotionEnvironment().isStudio && (
        <button
          type="button"
          onClick={() => (window as WindowWithGLBExporter).exportarEscenaGLB?.()}
          style={{
            position: "absolute",
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: "12px 18px",
            backgroundColor: "#16a34a",
            color: "#ffffff",
            border: "none",
            borderRadius: 8,
            fontSize: 16,
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          Exportar .GLB para Blender
        </button>
      )}
    </AbsoluteFill>
  );
};