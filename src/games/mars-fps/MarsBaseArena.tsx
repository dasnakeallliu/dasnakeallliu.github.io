import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  HittableTargetMesh,
  MarsBaseArenaProps,
  TargetInstance,
  TargetMeshUserData,
} from './types';

function createDistanceSignTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#09111c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = accentHex;
    ctx.fillRect(14, 14, 10, canvas.height - 28);
    ctx.fillRect(canvas.width - 24, 14, 10, canvas.height - 28);

    ctx.font = '700 46px "Orbitron", "Segoe UI", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMarsTerrainGeometry(): THREE.PlaneGeometry {
  // 48x48 segments (4,608 tris vs 14,112) — visually identical Mars dunes at 1/3 vertex cost
  const geo = new THREE.PlaneGeometry(340, 340, 48, 48);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color('#6b2817');
  const cMid = new THREE.Color('#a84423');
  const cHigh = new THREE.Color('#cf6939');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    const insideRangeX = Math.abs(x) < 15;
    const insideRangeZ = z > -63 && z < 11;
    let h =
      Math.sin(x * 0.045) * Math.cos(z * 0.038) * 3.8 +
      Math.sin(x * 0.11 + z * 0.07) * 1.4 +
      Math.cos(x * 0.022 - z * 0.025) * 4.5;

    const distFromCenter = Math.hypot(x, z + 26);
    if (distFromCenter > 42) {
      h += Math.pow((distFromCenter - 42) * 0.04, 1.5) * 4.2;
    }

    if (insideRangeX && insideRangeZ) {
      h = -1.6;
    } else {
      const edgeX = Math.max(0, Math.abs(x) - 14);
      const edgeZ = z < -62 ? -62 - z : z > 10 ? z - 10 : 0;
      const edgeDist = Math.hypot(edgeX, edgeZ);
      const blend = THREE.MathUtils.clamp(edgeDist / 14, 0, 1);
      h = THREE.MathUtils.lerp(-1.2, h - 0.6, blend);
    }

    pos.setY(i, h);

    const t = THREE.MathUtils.clamp((h + 2.5) / 14, 0, 1);
    if (t < 0.5) {
      tmp.copy(cLow).lerp(cMid, t * 2);
    } else {
      tmp.copy(cMid).lerp(cHigh, (t - 0.5) * 2);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uHorizon: { value: new THREE.Color('#c85a32') },
      uMid: { value: new THREE.Color('#7a2b22') },
      uZenith: { value: new THREE.Color('#1c0d18') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizon;
      uniform vec3 uMid;
      uniform vec3 uZenith;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

interface BoxInstanceSpec {
  pos: [number, number, number];
  size: [number, number, number];
}

function createBoxInstancedMesh(
  geo: THREE.BoxGeometry,
  mat: THREE.Material,
  specs: readonly BoxInstanceSpec[]
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, specs.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s.size[0], s.size[1], s.size[2]);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  inst.updateMatrix();
  inst.matrixAutoUpdate = false;
  return inst;
}

const DISTANT_MESAS: ReadonlyArray<{
  pos: [number, number, number];
  scale: [number, number, number];
  rotY: number;
}> = [
  { pos: [-46, 3.5, -75], scale: [18, 9, 14], rotY: 0.4 },
  { pos: [48, 4.5, -88], scale: [22, 12, 16], rotY: -0.3 },
  { pos: [0, 5.5, -118], scale: [34, 15, 18], rotY: 0.1 },
  { pos: [-68, 5, -32], scale: [20, 11, 15], rotY: 0.8 },
  { pos: [65, 4, -24], scale: [18, 10, 14], rotY: -0.6 },
  { pos: [-30, 1.2, -45], scale: [6, 3.2, 5], rotY: 0.2 },
  { pos: [32, 1.5, -52], scale: [7, 3.8, 6], rotY: -0.5 },
];

const RIB_Z_POSITIONS = [2, -6, -15, -24, -33, -42, -51, -57] as const;

const BULKHEAD_BOXES: BoxInstanceSpec[] = [
  // Side lower bulkhead knee-walls
  { pos: [-11.8, 0.75, -26.5], size: [0.7, 1.5, 63] },
  { pos: [11.8, 0.75, -26.5], size: [0.7, 1.5, 63] },
  // Structural rib pillars & overhead gantry trusses (8 ribs x 3)
  ...RIB_Z_POSITIONS.flatMap<BoxInstanceSpec>((z) => [
    { pos: [-11.55, 3.6, z], size: [0.65, 7.2, 0.7] },
    { pos: [11.55, 3.6, z], size: [0.65, 7.2, 0.7] },
    { pos: [0, 7.25, z], size: [23.8, 0.55, 0.75] },
  ]),
  // Armored backstop lower berm
  { pos: [0, 1.75, -57.6], size: [24, 3.5, 0.9] },
  // Rear airlock wall behind player bay
  { pos: [0, 3.6, 4.6], size: [24, 7.2, 0.7] },
  // Shooting bay barricade & side booth dividers
  { pos: [0, 0.52, -2.0], size: [10.4, 1.04, 0.65] },
  { pos: [-5.1, 1.5, -1.1], size: [0.22, 2.9, 2.5] },
  { pos: [5.1, 1.5, -1.1], size: [0.22, 2.9, 2.5] },
];

const TRIM_DARK_BOXES: BoxInstanceSpec[] = [
  // Recessed lane floor guide rails
  { pos: [-6.5, 0.015, -29], size: [0.24, 0.03, 54] },
  { pos: [0, 0.015, -29], size: [0.24, 0.03, 54] },
  { pos: [6.5, 0.015, -29], size: [0.24, 0.03, 54] },
  // Overhead distance signboard frames
  { pos: [0, 6.25, -15], size: [3.4, 1.25, 0.18] },
  { pos: [0, 6.25, -30], size: [3.4, 1.25, 0.18] },
  { pos: [0, 6.25, -50], size: [3.4, 1.25, 0.18] },
  // Longitudinal overhead roof spine beams
  { pos: [-7.5, 7.45, -26.5], size: [0.5, 0.35, 62] },
  { pos: [0, 7.45, -26.5], size: [0.5, 0.35, 62] },
  { pos: [7.5, 7.45, -26.5], size: [0.5, 0.35, 62] },
  // Shooting bench counter ledge
  { pos: [0, 1.07, -2.0], size: [10.8, 0.08, 0.85] },
];

const CYAN_GLOW_BOXES: BoxInstanceSpec[] = [
  // 15M glowing deck stripe
  { pos: [0, 0.02, -15], size: [21.5, 0.025, 0.16] },
  // 8 glowing ceiling LED strips
  ...RIB_Z_POSITIONS.map<BoxInstanceSpec>((z) => ({
    pos: [0, 6.94, z],
    size: [14, 0.06, 0.14],
  })),
  // Bench glowing edge strip
  { pos: [0, 1.06, -1.56], size: [10.4, 0.04, 0.04] },
];

const AMBER_GLOW_BOXES: BoxInstanceSpec[] = [
  // 30M & 50M glowing deck stripes
  { pos: [0, 0.02, -30], size: [21.5, 0.025, 0.16] },
  { pos: [0, 0.02, -50], size: [21.5, 0.025, 0.16] },
  // 16 side amber accent strips along ribs
  ...RIB_Z_POSITIONS.flatMap<BoxInstanceSpec>((z) => [
    { pos: [-11.18, 1.55, z], size: [0.06, 0.12, 0.72] },
    { pos: [11.18, 1.55, z], size: [0.06, 0.12, 0.72] },
  ]),
  // Backstop amber trim strip
  { pos: [0, 3.55, -57.1], size: [22.5, 0.1, 0.12] },
];

const RAIL_BOXES: BoxInstanceSpec[] = [
  { pos: [0, 0.14, -15], size: [18.5, 0.12, 0.24] },
  { pos: [0, 0.14, -30], size: [18.5, 0.12, 0.24] },
  { pos: [0, 0.14, -50], size: [18.5, 0.12, 0.24] },
];

const GLASS_BOXES: BoxInstanceSpec[] = [
  { pos: [-11.8, 4.2, -26.5], size: [0.12, 5.4, 61] },
  { pos: [11.8, 4.2, -26.5], size: [0.12, 5.4, 61] },
  { pos: [0, 5.4, -57.6], size: [22.6, 3.4, 0.14] },
];

interface TargetVisualResources {
  bullseyeOuterGeo: THREE.CylinderGeometry;
  bullseyeRingGeo: THREE.RingGeometry;
  bullseyeCoreGeo: THREE.CylinderGeometry;
  straferPlateGeo: THREE.CylinderGeometry;
  straferTrimGeo: THREE.RingGeometry;
  droneDiscGeo: THREE.CylinderGeometry;
  droneGimbalGeo: THREE.TorusGeometry;
  droneCoreGeo: THREE.SphereGeometry;
  standPostGeo: THREE.BoxGeometry;
  standBaseGeo: THREE.BoxGeometry;
  darkArmorMat: THREE.MeshStandardMaterial;
  bullseyeOuterMat: THREE.MeshStandardMaterial;
  bullseyeRingMat: THREE.MeshBasicMaterial;
  bullseyeCoreMat: THREE.MeshStandardMaterial;
  straferOuterMat: THREE.MeshStandardMaterial;
  straferRingMat: THREE.MeshBasicMaterial;
  straferCoreMat: THREE.MeshStandardMaterial;
  droneOuterMat: THREE.MeshStandardMaterial;
  droneGimbalMat: THREE.MeshStandardMaterial;
  droneCoreMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createTargetVisualResources(): TargetVisualResources {
  const bullseyeOuterGeo = new THREE.CylinderGeometry(1, 1, 0.14, 24);
  bullseyeOuterGeo.rotateX(Math.PI / 2);

  const bullseyeRingGeo = new THREE.RingGeometry(0.62, 0.78, 24);

  const bullseyeCoreGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.18, 20);
  bullseyeCoreGeo.rotateX(Math.PI / 2);

  const straferPlateGeo = new THREE.CylinderGeometry(1, 1, 0.16, 6);
  straferPlateGeo.rotateX(Math.PI / 2);

  const straferTrimGeo = new THREE.RingGeometry(0.6, 0.82, 6);

  const droneDiscGeo = new THREE.CylinderGeometry(1, 1, 0.14, 20);
  droneDiscGeo.rotateX(Math.PI / 2);

  const droneGimbalGeo = new THREE.TorusGeometry(1.14, 0.055, 8, 24);
  const droneCoreGeo = new THREE.SphereGeometry(0.4, 14, 14);

  const standPostGeo = new THREE.BoxGeometry(0.16, 1.4, 0.16);
  const standBaseGeo = new THREE.BoxGeometry(0.75, 0.12, 0.65);

  const darkArmorMat = new THREE.MeshStandardMaterial({
    color: '#1b2434',
    metalness: 0.82,
    roughness: 0.32,
  });

  const bullseyeOuterMat = new THREE.MeshStandardMaterial({
    color: '#17283a',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.75,
    metalness: 0.65,
    roughness: 0.28,
  });

  const bullseyeRingMat = new THREE.MeshBasicMaterial({
    color: '#38f2ff',
    side: THREE.DoubleSide,
  });

  const bullseyeCoreMat = new THREE.MeshStandardMaterial({
    color: '#ff6b2b',
    emissive: '#ff4d1a',
    emissiveIntensity: 2.2,
    metalness: 0.2,
    roughness: 0.2,
  });

  const straferOuterMat = new THREE.MeshStandardMaterial({
    color: '#2a1f16',
    emissive: '#7c2d12',
    emissiveIntensity: 0.75,
    metalness: 0.72,
    roughness: 0.3,
  });

  const straferRingMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    side: THREE.DoubleSide,
  });

  const straferCoreMat = new THREE.MeshStandardMaterial({
    color: '#38f2ff',
    emissive: '#22d3ee',
    emissiveIntensity: 2.3,
    metalness: 0.2,
    roughness: 0.15,
  });

  const droneOuterMat = new THREE.MeshStandardMaterial({
    color: '#221838',
    emissive: '#581c87',
    emissiveIntensity: 0.9,
    metalness: 0.7,
    roughness: 0.22,
  });

  const droneGimbalMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#a855f7',
    emissiveIntensity: 1.8,
    metalness: 0.5,
    roughness: 0.2,
  });

  const droneCoreMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#facc15',
    emissiveIntensity: 2.4,
    metalness: 0.2,
    roughness: 0.15,
  });

  const geos = [
    bullseyeOuterGeo,
    bullseyeRingGeo,
    bullseyeCoreGeo,
    straferPlateGeo,
    straferTrimGeo,
    droneDiscGeo,
    droneGimbalGeo,
    droneCoreGeo,
    standPostGeo,
    standBaseGeo,
  ];
  const mats = [
    darkArmorMat,
    bullseyeOuterMat,
    bullseyeRingMat,
    bullseyeCoreMat,
    straferOuterMat,
    straferRingMat,
    straferCoreMat,
    droneOuterMat,
    droneGimbalMat,
    droneCoreMat,
  ];

  return {
    bullseyeOuterGeo,
    bullseyeRingGeo,
    bullseyeCoreGeo,
    straferPlateGeo,
    straferTrimGeo,
    droneDiscGeo,
    droneGimbalGeo,
    droneCoreGeo,
    standPostGeo,
    standBaseGeo,
    darkArmorMat,
    bullseyeOuterMat,
    bullseyeRingMat,
    bullseyeCoreMat,
    straferOuterMat,
    straferRingMat,
    straferCoreMat,
    droneOuterMat,
    droneGimbalMat,
    droneCoreMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/**
 * Imperative pooled energy beam tracers + impact sparks.
 * Zero React state updates, zero per-shot material/vector allocations.
 */
export interface TracerPoolHandle {
  spawn: (
    startX: number,
    startY: number,
    startZ: number,
    endX: number,
    endY: number,
    endZ: number,
    colorHex: string,
    durationMs: number,
    isHit: boolean,
    isBullseye: boolean,
    nowMs: number
  ) => void;
  clear: () => void;
}

const MAX_POOLED_TRACERS = 16;
const TRACER_UP_Z = new THREE.Vector3(0, 0, 1);

interface PooledTracerSlot {
  active: boolean;
  createdAt: number;
  duration: number;
  isHit: boolean;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  sparkMesh: THREE.Mesh;
  sparkMat: THREE.MeshBasicMaterial;
}

export const BeamTracerPool = React.memo(function BeamTracerPool({
  poolRef,
}: {
  poolRef: React.RefObject<TracerPoolHandle | null>;
}): React.ReactElement {
  const scratchStart = useRef(new THREE.Vector3());
  const scratchEnd = useRef(new THREE.Vector3());
  const scratchDir = useRef(new THREE.Vector3());
  const scratchQuat = useRef(new THREE.Quaternion());
  const activeCountRef = useRef(0);
  const cursorRef = useRef(0);

  const pool = useMemo(() => {
    const group = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    const sparkGeo = new THREE.SphereGeometry(0.14, 8, 8);

    const slots: PooledTracerSlot[] = [];
    for (let i = 0; i < MAX_POOLED_TRACERS; i++) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#38f2ff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.visible = false;
      beamMesh.frustumCulled = false;

      const sparkMat = new THREE.MeshBasicMaterial({
        color: '#38f2ff',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
      sparkMesh.visible = false;
      sparkMesh.frustumCulled = false;

      group.add(beamMesh);
      group.add(sparkMesh);

      slots.push({
        active: false,
        createdAt: 0,
        duration: 90,
        isHit: false,
        beamMesh,
        beamMat,
        sparkMesh,
        sparkMat,
      });
    }

    return {
      group,
      slots,
      dispose: () => {
        beamGeo.dispose();
        sparkGeo.dispose();
        for (let i = 0; i < slots.length; i++) {
          slots[i].beamMat.dispose();
          slots[i].sparkMat.dispose();
        }
      },
    };
  }, []);

  useEffect(() => {
    const handle: TracerPoolHandle = {
      spawn: (
        startX,
        startY,
        startZ,
        endX,
        endY,
        endZ,
        colorHex,
        durationMs,
        isHit,
        isBullseye,
        nowMs
      ) => {
        const idx = cursorRef.current;
        cursorRef.current = (idx + 1) % MAX_POOLED_TRACERS;
        const slot = pool.slots[idx];

        if (!slot.active) {
          activeCountRef.current += 1;
        }
        slot.active = true;
        slot.createdAt = nowMs;
        slot.duration = durationMs;
        slot.isHit = isHit;

        const start = scratchStart.current.set(startX, startY, startZ);
        const end = scratchEnd.current.set(endX, endY, endZ);
        const len = Math.max(0.05, start.distanceTo(end));
        const dir = scratchDir.current.subVectors(end, start).normalize();
        const quat = scratchQuat.current.setFromUnitVectors(TRACER_UP_Z, dir);

        slot.beamMesh.position.set(
          (startX + endX) * 0.5,
          (startY + endY) * 0.5,
          (startZ + endZ) * 0.5
        );
        slot.beamMesh.quaternion.copy(quat);
        slot.beamMesh.scale.set(1, 1, len);
        slot.beamMat.color.set(colorHex);
        slot.beamMat.opacity = 0.85;
        slot.beamMesh.visible = true;

        if (isHit) {
          slot.sparkMesh.position.set(endX, endY, endZ);
          const s = isBullseye ? 1.45 : 1.0;
          slot.sparkMesh.scale.set(s, s, s);
          slot.sparkMat.color.set(isBullseye ? '#ff4d1a' : colorHex);
          slot.sparkMat.opacity = 0.9;
          slot.sparkMesh.visible = true;
        } else {
          slot.sparkMesh.visible = false;
        }
      },
      clear: () => {
        activeCountRef.current = 0;
        for (let i = 0; i < pool.slots.length; i++) {
          const slot = pool.slots[i];
          slot.active = false;
          slot.beamMesh.visible = false;
          slot.sparkMesh.visible = false;
        }
      },
    };

    poolRef.current = handle;
    return () => {
      if (poolRef.current === handle) {
        poolRef.current = null;
      }
      pool.dispose();
    };
  }, [pool, poolRef]);

  useFrame(() => {
    if (activeCountRef.current <= 0) return;
    const nowMs = performance.now();
    const slots = pool.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active) continue;

      const age = nowMs - slot.createdAt;
      if (age >= slot.duration) {
        slot.active = false;
        slot.beamMesh.visible = false;
        slot.sparkMesh.visible = false;
        activeCountRef.current -= 1;
      } else {
        const life = 1 - age / slot.duration;
        slot.beamMat.opacity = 0.85 * life;
        if (slot.isHit) {
          slot.sparkMat.opacity = 0.9 * life;
        }
      }
    }
  });

  return <primitive object={pool.group} />;
});

interface TargetMeshItemProps {
  target: TargetInstance;
  index: number;
  resources: TargetVisualResources;
  rootRefs: React.RefObject<Array<THREE.Group | null>>;
  gimbalRefs: React.RefObject<Array<THREE.Mesh | null>>;
}

const TargetMeshItem = React.memo(function TargetMeshItem({
  target,
  index,
  resources,
  rootRefs,
  gimbalRefs,
}: TargetMeshItemProps) {
  const outerUserData = useMemo<TargetMeshUserData>(
    () => ({
      targetId: target.id,
      isBullseye: false,
      targetKind: target.kind,
    }),
    [target.id, target.kind]
  );

  const bullseyeUserData = useMemo<TargetMeshUserData>(
    () => ({
      targetId: target.id,
      isBullseye: true,
      targetKind: target.kind,
    }),
    [target.id, target.kind]
  );

  const setRootRef = (el: THREE.Group | null) => {
    if (rootRefs.current) {
      rootRefs.current[index] = el;
    }
  };

  const setGimbalRef = (el: THREE.Mesh | null) => {
    if (gimbalRefs.current) {
      gimbalRefs.current[index] = el;
    }
  };

  if (target.kind === 'bullseye') {
    return (
      <group
        ref={setRootRef}
        position={target.position}
        scale={[target.radius, target.radius, target.radius]}
      >
        <mesh
          geometry={resources.bullseyeOuterGeo}
          material={resources.bullseyeOuterMat}
          userData={outerUserData}
        />
        <mesh
          geometry={resources.bullseyeRingGeo}
          material={resources.bullseyeRingMat}
          position={[0, 0, 0.082]}
          userData={outerUserData}
        />
        <mesh
          geometry={resources.bullseyeCoreGeo}
          material={resources.bullseyeCoreMat}
          position={[0, 0, 0.02]}
          userData={bullseyeUserData}
        />
        <mesh
          geometry={resources.standPostGeo}
          material={resources.darkArmorMat}
          position={[0, -1.55, -0.05]}
        />
        <mesh
          geometry={resources.standBaseGeo}
          material={resources.darkArmorMat}
          position={[0, -2.2, -0.05]}
        />
      </group>
    );
  }

  if (target.kind === 'strafer') {
    return (
      <group
        ref={setRootRef}
        position={target.position}
        scale={[target.radius, target.radius, target.radius]}
      >
        <mesh
          geometry={resources.straferPlateGeo}
          material={resources.straferOuterMat}
          userData={outerUserData}
        />
        <mesh
          geometry={resources.straferTrimGeo}
          material={resources.straferRingMat}
          position={[0, 0, 0.09]}
          userData={outerUserData}
        />
        <mesh
          geometry={resources.bullseyeCoreGeo}
          material={resources.straferCoreMat}
          position={[0, 0, 0.025]}
          userData={bullseyeUserData}
        />
        <mesh
          geometry={resources.standPostGeo}
          material={resources.darkArmorMat}
          position={[0, -1.35, -0.06]}
        />
      </group>
    );
  }

  // Hovering precision target disc ('drone') — strictly a target disc, NO NPC
  return (
    <group
      ref={setRootRef}
      position={target.position}
      scale={[target.radius, target.radius, target.radius]}
    >
      <mesh
        geometry={resources.droneDiscGeo}
        material={resources.droneOuterMat}
        userData={outerUserData}
      />
      <mesh
        ref={setGimbalRef}
        geometry={resources.droneGimbalGeo}
        material={resources.droneGimbalMat}
        userData={outerUserData}
      />
      <mesh
        geometry={resources.droneCoreGeo}
        material={resources.droneCoreMat}
        position={[0, 0, 0.04]}
        userData={bullseyeUserData}
      />
    </group>
  );
});

export const MarsBaseArena = React.memo(function MarsBaseArena({
  targets,
  targetsRef,
  targetGroupRef,
  hittableMeshesRef,
  onTargetGroupReady,
}: MarsBaseArenaProps): React.ReactElement {
  const staticArenaRef = useRef<THREE.Group | null>(null);
  const internalGroupRef = useRef<THREE.Group | null>(null);
  const targetRootRefs = useRef<Array<THREE.Group | null>>([]);
  const droneGimbalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const targetScalesRef = useRef<Float32Array>(new Float32Array(targets.length).fill(1));

  const arenaAssets = useMemo(() => {
    const terrainGeo = createMarsTerrainGeometry();
    const skyGeo = new THREE.SphereGeometry(220, 24, 16);
    const skyMat = createSkyDomeMaterial();
    const sunCoreGeo = new THREE.SphereGeometry(4.6, 16, 16);
    const sunHaloGeo = new THREE.SphereGeometry(8.5, 16, 16);
    const phobosGeo = new THREE.DodecahedronGeometry(1, 2);
    const deckGeo = new THREE.BoxGeometry(23.6, 0.3, 63);
    const signPlaneGeo = new THREE.PlaneGeometry(3.1, 1.05);
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const mesaGeo = new THREE.DodecahedronGeometry(1, 1);

    const sunCoreMat = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
    const sunHaloMat = new THREE.MeshBasicMaterial({
      color: '#ff9955',
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.05,
    });
    const mesaMat = new THREE.MeshStandardMaterial({
      color: '#7c2f1b',
      roughness: 0.92,
      metalness: 0.08,
    });
    const phobosMat = new THREE.MeshStandardMaterial({
      color: '#8f7d74',
      roughness: 0.95,
      metalness: 0.05,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#181e28',
      metalness: 0.72,
      roughness: 0.44,
    });
    const bulkheadMat = new THREE.MeshStandardMaterial({
      color: '#242d3d',
      metalness: 0.78,
      roughness: 0.36,
    });
    const trimDarkMat = new THREE.MeshStandardMaterial({
      color: '#111620',
      metalness: 0.82,
      roughness: 0.3,
    });
    // Lightweight transparent MeshBasicMaterial instead of heavy MeshPhysicalMaterial uber-shader
    const glassMat = new THREE.MeshBasicMaterial({
      color: '#88d8f5',
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: '#38f2ff' });
    const amberGlowMat = new THREE.MeshBasicMaterial({ color: '#ff9d2e' });
    const railMat = new THREE.MeshStandardMaterial({
      color: '#3c485c',
      metalness: 0.88,
      roughness: 0.25,
    });

    const sign15Tex = createDistanceSignTexture('15M', '#38f2ff');
    const sign30Tex = createDistanceSignTexture('30M', '#fbbf24');
    const sign50Tex = createDistanceSignTexture('50M', '#ff6b2b');

    const sign15Mat = new THREE.MeshBasicMaterial({ map: sign15Tex });
    const sign30Mat = new THREE.MeshBasicMaterial({ map: sign30Tex });
    const sign50Mat = new THREE.MeshBasicMaterial({ map: sign50Tex });

    // InstancedMeshes collapse ~80 static arena meshes into 7 draw calls
    const mesasInstanced = new THREE.InstancedMesh(mesaGeo, mesaMat, DISTANT_MESAS.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < DISTANT_MESAS.length; i++) {
      const m = DISTANT_MESAS[i];
      dummy.position.set(m.pos[0], m.pos[1], m.pos[2]);
      dummy.rotation.set(0, m.rotY, 0);
      dummy.scale.set(m.scale[0], m.scale[1], m.scale[2]);
      dummy.updateMatrix();
      mesasInstanced.setMatrixAt(i, dummy.matrix);
    }
    mesasInstanced.instanceMatrix.needsUpdate = true;
    mesasInstanced.computeBoundingSphere();
    mesasInstanced.updateMatrix();
    mesasInstanced.matrixAutoUpdate = false;

    const bulkheadInstanced = createBoxInstancedMesh(unitBoxGeo, bulkheadMat, BULKHEAD_BOXES);
    const trimDarkInstanced = createBoxInstancedMesh(unitBoxGeo, trimDarkMat, TRIM_DARK_BOXES);
    const cyanGlowInstanced = createBoxInstancedMesh(unitBoxGeo, cyanGlowMat, CYAN_GLOW_BOXES);
    const amberGlowInstanced = createBoxInstancedMesh(unitBoxGeo, amberGlowMat, AMBER_GLOW_BOXES);
    const railInstanced = createBoxInstancedMesh(unitBoxGeo, railMat, RAIL_BOXES);
    const glassInstanced = createBoxInstancedMesh(unitBoxGeo, glassMat, GLASS_BOXES);

    return {
      terrainGeo,
      skyGeo,
      skyMat,
      sunCoreGeo,
      sunHaloGeo,
      sunCoreMat,
      sunHaloMat,
      phobosGeo,
      deckGeo,
      signPlaneGeo,
      terrainMat,
      phobosMat,
      deckMat,
      sign15Mat,
      sign30Mat,
      sign50Mat,
      mesasInstanced,
      bulkheadInstanced,
      trimDarkInstanced,
      cyanGlowInstanced,
      amberGlowInstanced,
      railInstanced,
      glassInstanced,
      dispose: () => {
        mesasInstanced.dispose();
        bulkheadInstanced.dispose();
        trimDarkInstanced.dispose();
        cyanGlowInstanced.dispose();
        amberGlowInstanced.dispose();
        railInstanced.dispose();
        glassInstanced.dispose();
        terrainGeo.dispose();
        skyGeo.dispose();
        sunCoreGeo.dispose();
        sunHaloGeo.dispose();
        phobosGeo.dispose();
        deckGeo.dispose();
        signPlaneGeo.dispose();
        unitBoxGeo.dispose();
        mesaGeo.dispose();
        skyMat.dispose();
        sunCoreMat.dispose();
        sunHaloMat.dispose();
        terrainMat.dispose();
        mesaMat.dispose();
        phobosMat.dispose();
        deckMat.dispose();
        bulkheadMat.dispose();
        trimDarkMat.dispose();
        glassMat.dispose();
        cyanGlowMat.dispose();
        amberGlowMat.dispose();
        railMat.dispose();
        sign15Tex.dispose();
        sign30Tex.dispose();
        sign50Tex.dispose();
        sign15Mat.dispose();
        sign30Mat.dispose();
        sign50Mat.dispose();
      },
    };
  }, []);

  const targetResources = useMemo(() => createTargetVisualResources(), []);

  useEffect(() => {
    return () => {
      arenaAssets.dispose();
      targetResources.dispose();
    };
  }, [arenaAssets, targetResources]);

  // Freeze all static arena transforms once on mount so Three.js skips updateMatrixWorld on static geometry
  useEffect(() => {
    const staticRoot = staticArenaRef.current;
    if (!staticRoot) return;
    staticRoot.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    staticRoot.updateMatrixWorld(true);
  }, []);

  // Build cached flat list of ONLY hittable target meshes (excluding stands) & freeze static target children
  useEffect(() => {
    const grp = internalGroupRef.current;
    if (targetGroupRef) {
      targetGroupRef.current = grp;
    }
    onTargetGroupReady?.(grp);

    const hittables: HittableTargetMesh[] = [];
    const roots = targetRootRefs.current;
    const gimbals = droneGimbalRefs.current;

    for (let i = 0; i < roots.length; i++) {
      const root = roots[i];
      if (!root) continue;
      const gimbal = gimbals[i];
      for (let c = 0; c < root.children.length; c++) {
        const child = root.children[c];
        if (child !== gimbal) {
          child.updateMatrix();
          child.matrixAutoUpdate = false;
        }
        if (
          child instanceof THREE.Mesh &&
          typeof (child.userData as Partial<TargetMeshUserData>)?.targetId === 'string'
        ) {
          hittables.push({ targetIndex: i, mesh: child });
        }
      }
    }

    if (hittableMeshesRef) {
      hittableMeshesRef.current = hittables;
    }

    return () => {
      if (targetGroupRef && targetGroupRef.current === grp) {
        targetGroupRef.current = null;
      }
      if (hittableMeshesRef) {
        hittableMeshesRef.current = [];
      }
      onTargetGroupReady?.(null);
    };
  }, [targetGroupRef, hittableMeshesRef, onTargetGroupReady, targets]);

  // Single consolidated useFrame for all 12 targets (1 performance.now(), O(1) index access)
  useFrame((state, rawDelta) => {
    const liveTargets = targetsRef?.current ?? targets;
    const roots = targetRootRefs.current;
    const gimbals = droneGimbalRefs.current;
    const scales = targetScalesRef.current;

    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const rate = 1 - Math.exp(-18 * dt);
    const nowMs = performance.now();
    const elapsed = state.clock.elapsedTime;

    for (let i = 0; i < liveTargets.length; i++) {
      const root = roots[i];
      if (!root) continue;
      const live = liveTargets[i];

      if (!live.active) {
        scales[i] = 0.001;
        if (root.visible) {
          root.visible = false;
        }
        continue;
      }

      root.visible = true;
      root.position.set(live.position[0], live.position[1], live.position[2]);

      const nextScale = scales[i] + (1 - scales[i]) * rate;
      scales[i] = nextScale;

      const ageMs = live.lastHitAt ? nowMs - live.lastHitAt : Infinity;
      const hitPulse = ageMs >= 0 && ageMs < 100 ? 1.09 : 1.0;
      const s = live.radius * nextScale * hitPulse;
      root.scale.set(s, s, s);

      const gimbal = gimbals[i];
      if (gimbal && live.kind === 'drone') {
        gimbal.rotation.z = elapsed * 1.9 + live.phase;
      }
    }
  });

  return (
    <group>
      {/* Subtle Martian red-dust atmospheric fog */}
      <fog attach="fog" args={['#723020', 42, 175]} />

      {/* Lean Mars Lighting (1 overhead pointLight + boosted ambient/hemisphere saves 80% per-fragment light cost) */}
      <ambientLight intensity={0.58} color="#f5bfa8" />
      <hemisphereLight args={['#e58f65', '#2a1814', 0.85]} />
      <directionalLight position={[38, 28, -55]} intensity={2.2} color="#ffd4b0" />
      <pointLight
        position={[0, 7.2, -24]}
        intensity={2.4}
        distance={60}
        decay={1.2}
        color="#d6f6ff"
      />

      {/* ================= FROZEN STATIC MARS BASE ARENA (~16 DRAW CALLS) ================= */}
      <group ref={staticArenaRef}>
        {/* Dusty Martian Sky Dome */}
        <mesh geometry={arenaAssets.skyGeo} material={arenaAssets.skyMat} />

        {/* Mars Sun + Soft Halo */}
        <group position={[48, 26, -155]}>
          <mesh geometry={arenaAssets.sunCoreGeo} material={arenaAssets.sunCoreMat} />
          <mesh geometry={arenaAssets.sunHaloGeo} material={arenaAssets.sunHaloMat} />
        </group>

        {/* Phobos Moon in Upper Martian Sky */}
        <mesh
          geometry={arenaAssets.phobosGeo}
          material={arenaAssets.phobosMat}
          position={[-52, 54, -140]}
          scale={[5.2, 4.1, 4.6]}
          rotation={[0.3, 0.7, 0.2]}
        />

        {/* Rusty Martian Terrain & Dunes Outside Outpost */}
        <mesh
          geometry={arenaAssets.terrainGeo}
          material={arenaAssets.terrainMat}
          position={[0, 0, -25]}
        />

        {/* Metallic Range Deck */}
        <mesh
          geometry={arenaAssets.deckGeo}
          material={arenaAssets.deckMat}
          position={[0, -0.15, -26.5]}
        />

        {/* Overhead Illuminated Distance Signboards (15M / 30M / 50M) */}
        <mesh
          geometry={arenaAssets.signPlaneGeo}
          material={arenaAssets.sign15Mat}
          position={[0, 6.25, -14.9]}
        />
        <mesh
          geometry={arenaAssets.signPlaneGeo}
          material={arenaAssets.sign30Mat}
          position={[0, 6.25, -29.9]}
        />
        <mesh
          geometry={arenaAssets.signPlaneGeo}
          material={arenaAssets.sign50Mat}
          position={[0, 6.25, -49.9]}
        />

        {/* Instanced Mesas, Bulkheads, Trim, Glow Strips, Rails & Panoramic Glass */}
        <primitive object={arenaAssets.mesasInstanced} />
        <primitive object={arenaAssets.bulkheadInstanced} />
        <primitive object={arenaAssets.trimDarkInstanced} />
        <primitive object={arenaAssets.cyanGlowInstanced} />
        <primitive object={arenaAssets.amberGlowInstanced} />
        <primitive object={arenaAssets.railInstanced} />
        <primitive object={arenaAssets.glassInstanced} />
      </group>

      {/* ================= RAYCASTABLE TARGETS GROUP (NO NPCs) ================= */}
      <group ref={internalGroupRef} name="mars-fps-targets">
        {targets.map((target, index) => (
          <TargetMeshItem
            key={target.id}
            target={target}
            index={index}
            resources={targetResources}
            rootRefs={targetRootRefs}
            gimbalRefs={droneGimbalRefs}
          />
        ))}
      </group>
    </group>
  );
});
