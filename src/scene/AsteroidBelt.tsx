import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { lcarsAudio } from '../audio/lcarsAudio';

export interface AsteroidTelemetry {
  id: number;
  designation: string;
  spectralClass: 'C-TYPE (CARBONACEOUS)' | 'S-TYPE (SILICACEOUS)' | 'M-TYPE (METALLIC)';
  diameterM: number;
  massTons: string;
  velocityKms: number;
  orbitAu: number;
  minerals: {
    ironNickel: number;
    silicates: number;
    platinumGroup: number;
    waterIce: number;
  };
}

export interface AsteroidBeltProps {
  isPlaying: boolean;
  orbitSpeed: number;
  selectedAsteroidId: number | null;
  onSelectAsteroid: (telemetry: AsteroidTelemetry | null) => void;
  onIntactCountChange?: (intact: number, total: number) => void;
  nudgeSignal: number;
  shatterSignal: number;
  respawnSignal: number;
  isDiving: boolean;
}

interface AsteroidState {
  telemetry: AsteroidTelemetry;
  baseRadius: number;
  radiusOffset: number;
  radialVel: number;
  angle: number;
  angularSpeed: number;
  angularVelOffset: number;
  yBase: number;
  yOffset: number;
  yVel: number;
  scale: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  shattered: boolean;
}

interface DebrisParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface ActiveBeam {
  type: 'tractor' | 'phaser';
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
}

const ASTEROID_COUNT = 220;
const MAX_DEBRIS = 96;

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createRockyGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const rand = seededRandom(47634);
  const offsets = new Map<string, number>();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let factor = offsets.get(key);
    if (factor === undefined) {
      factor = 0.72 + rand() * 0.52;
      offsets.set(key, factor);
    }
    v.multiplyScalar(factor);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const SECTOR_PREFIXES = ['CERES', 'VESTA', 'PALLAS', 'HYGIEA', 'JUNO', 'DAVIDA', 'EUNOMIA', 'PSYCHE'];

function buildInitialAsteroids(): AsteroidState[] {
  const rand = seededRandom(1701);
  const classes: AsteroidTelemetry['spectralClass'][] = [
    'C-TYPE (CARBONACEOUS)',
    'S-TYPE (SILICACEOUS)',
    'M-TYPE (METALLIC)',
  ];

  return Array.from({ length: ASTEROID_COUNT }, (_, i) => {
    const baseRadius = 12.7 + rand() * 3.1;
    const angle = rand() * Math.PI * 2;
    const angularSpeed = (0.032 + rand() * 0.014) * (13.8 / baseRadius);
    const yBase = (rand() - 0.5) * 1.15;
    const baseSize = 0.075 + Math.pow(rand(), 2.2) * 0.19;
    const scale = new THREE.Vector3(
      baseSize * (0.75 + rand() * 0.6),
      baseSize * (0.65 + rand() * 0.55),
      baseSize * (0.75 + rand() * 0.6)
    );

    const spectralClass = classes[Math.floor(rand() * classes.length)];
    const ironNickel =
      spectralClass === 'M-TYPE (METALLIC)'
        ? Math.round(58 + rand() * 28)
        : Math.round(12 + rand() * 26);
    const waterIce =
      spectralClass === 'C-TYPE (CARBONACEOUS)'
        ? Math.round(15 + rand() * 22)
        : Math.round(2 + rand() * 9);
    const platinumGroup = Math.round(3 + rand() * 14);
    const silicates = Math.max(5, 100 - ironNickel - waterIce - platinumGroup);

    const prefix = SECTOR_PREFIXES[i % SECTOR_PREFIXES.length];
    const codeNum = 104 + i * 7;
    const diameterM = Math.round(180 + baseSize * 4200);
    const massExp = (1.1 + rand() * 8.4).toFixed(2);
    const orbitAu = Number((2.15 + ((baseRadius - 12.7) / 3.1) * 1.15).toFixed(2));

    return {
      telemetry: {
        id: i,
        designation: `AST-${codeNum} ${prefix}-${(i % 9) + 1}`,
        spectralClass,
        diameterM,
        massTons: `${massExp} × 10⁹ T`,
        velocityKms: Number((16.4 + rand() * 4.2).toFixed(2)),
        orbitAu,
        minerals: {
          ironNickel,
          silicates,
          platinumGroup,
          waterIce,
        },
      },
      baseRadius,
      radiusOffset: 0,
      radialVel: 0,
      angle,
      angularSpeed,
      angularVelOffset: 0,
      yBase,
      yOffset: 0,
      yVel: 0,
      scale,
      rot: new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI),
      rotSpeed: new THREE.Vector3(
        (rand() - 0.5) * 1.1,
        (rand() - 0.5) * 1.1,
        (rand() - 0.5) * 1.1
      ),
      shattered: false,
    };
  });
}

export function AsteroidBelt({
  isPlaying,
  orbitSpeed,
  selectedAsteroidId,
  onSelectAsteroid,
  onIntactCountChange,
  nudgeSignal,
  shatterSignal,
  respawnSignal,
  isDiving,
}: AsteroidBeltProps) {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const debrisMeshRef = useRef<THREE.InstancedMesh>(null);
  const reticleRef = useRef<THREE.Group>(null);
  const hoverReticleRef = useRef<THREE.Group>(null);
  const beamMeshRef = useRef<THREE.Mesh>(null);

  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const rockGeo = useMemo(() => createRockyGeometry(), []);
  const asteroidsRef = useRef<AsteroidState[]>(buildInitialAsteroids());
  const debrisRef = useRef<DebrisParticle[]>(
    Array.from({ length: MAX_DEBRIS }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotSpeed: new THREE.Vector3(),
      scale: 0,
      life: 0,
      maxLife: 1,
    }))
  );
  const activeBeamRef = useRef<ActiveBeam | null>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  const tmpMid = useMemo(() => new THREE.Vector3(), []);
  const upAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const beamQuat = useMemo(() => new THREE.Quaternion(), []);

  const prevNudgeRef = useRef(nudgeSignal);
  const prevShatterRef = useRef(shatterSignal);
  const prevRespawnRef = useRef(respawnSignal);

  // Initialize instance colors once
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const c = new THREE.Color();
    asteroidsRef.current.forEach((a, i) => {
      if (a.telemetry.spectralClass.startsWith('M-TYPE')) {
        c.set('#9ca3af');
      } else if (a.telemetry.spectralClass.startsWith('S-TYPE')) {
        c.set('#b49b82');
      } else {
        c.set('#7c7672');
      }
      mesh.setColorAt(i, c);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    onIntactCountChange?.(ASTEROID_COUNT, ASTEROID_COUNT);
  }, [onIntactCountChange]);

  useEffect(() => {
    document.body.style.cursor = hoveredId !== null ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredId]);

  const getAsteroidWorldPos = (a: AsteroidState, out: THREE.Vector3) => {
    const r = a.baseRadius + a.radiusOffset;
    out.set(Math.cos(a.angle) * r, a.yBase + a.yOffset, -Math.sin(a.angle) * r);
    return out;
  };

  // Handle Tractor Beam Nudge
  useEffect(() => {
    if (nudgeSignal === prevNudgeRef.current) return;
    prevNudgeRef.current = nudgeSignal;
    if (selectedAsteroidId === null) return;
    const a = asteroidsRef.current[selectedAsteroidId];
    if (!a || a.shattered) return;

    const targetPos = getAsteroidWorldPos(a, new THREE.Vector3());
    // Apply outward & tangential tractor impulse + energetic tumble
    a.radialVel += (Math.random() > 0.35 ? 1 : -1) * (3.2 + Math.random() * 2.2);
    a.yVel += (Math.random() - 0.5) * 3.0;
    a.angularVelOffset += (Math.random() > 0.5 ? 1 : -1) * 0.48;
    a.rotSpeed.set(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6
    );

    const shipOrigin = camera.position
      .clone()
      .add(new THREE.Vector3(0, -1.6, 0).applyQuaternion(camera.quaternion));

    activeBeamRef.current = {
      type: 'tractor',
      start: shipOrigin,
      end: targetPos,
      life: 0.65,
      maxLife: 0.65,
    };
    lcarsAudio.playTractorBeam();
  }, [nudgeSignal, selectedAsteroidId, camera]);

  // Handle Phaser Burst Shatter
  useEffect(() => {
    if (shatterSignal === prevShatterRef.current) return;
    prevShatterRef.current = shatterSignal;
    if (selectedAsteroidId === null) return;
    const a = asteroidsRef.current[selectedAsteroidId];
    if (!a || a.shattered) return;

    const targetPos = getAsteroidWorldPos(a, new THREE.Vector3());
    a.shattered = true;

    // Spawn 16 tumbling debris fragments
    let spawned = 0;
    for (let i = 0; i < MAX_DEBRIS && spawned < 16; i++) {
      const p = debrisRef.current[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(targetPos);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 1.6 + Math.random() * 3.4;
        p.vel.set(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed
        );
        p.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        p.rotSpeed.set(
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 8
        );
        p.scale = Math.max(0.035, a.scale.x * (0.28 + Math.random() * 0.32));
        p.maxLife = 1.5 + Math.random() * 1.1;
        p.life = p.maxLife;
        spawned++;
      }
    }

    const shipOrigin = camera.position
      .clone()
      .add(new THREE.Vector3(0, -1.6, 0).applyQuaternion(camera.quaternion));

    activeBeamRef.current = {
      type: 'phaser',
      start: shipOrigin,
      end: targetPos,
      life: 0.42,
      maxLife: 0.42,
    };

    lcarsAudio.playPhaserBurst();
    const intact = asteroidsRef.current.filter((item) => !item.shattered).length;
    onIntactCountChange?.(intact, ASTEROID_COUNT);
    onSelectAsteroid(null);
  }, [shatterSignal, selectedAsteroidId, camera, onIntactCountChange, onSelectAsteroid]);

  // Handle Respawn Belt
  useEffect(() => {
    if (respawnSignal === prevRespawnRef.current) return;
    prevRespawnRef.current = respawnSignal;
    asteroidsRef.current.forEach((a) => {
      a.shattered = false;
      a.radiusOffset = 0;
      a.radialVel = 0;
      a.yOffset = 0;
      a.yVel = 0;
      a.angularVelOffset = 0;
    });
    onIntactCountChange?.(ASTEROID_COUNT, ASTEROID_COUNT);
    lcarsAudio.playChirp();
  }, [respawnSignal, onIntactCountChange]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const mesh = meshRef.current;
    const speedFactor = isPlaying ? orbitSpeed : 0;

    if (mesh) {
      const list = asteroidsRef.current;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.shattered) {
          dummy.position.set(0, -9999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        // Advance orbit & spring-damped impulse recovery
        a.angle += (a.angularSpeed * speedFactor + a.angularVelOffset) * dt;
        a.angularVelOffset *= Math.exp(-dt * 1.1);

        a.radiusOffset += a.radialVel * dt;
        a.radialVel += -a.radiusOffset * 1.2 * dt;
        a.radialVel *= Math.exp(-dt * 1.35);

        a.yOffset += a.yVel * dt;
        a.yVel += -a.yOffset * 1.4 * dt;
        a.yVel *= Math.exp(-dt * 1.4);

        a.rot.x += a.rotSpeed.x * dt;
        a.rot.y += a.rotSpeed.y * dt;
        a.rot.z += a.rotSpeed.z * dt;

        // Dampen extra spin back toward gentle ambient tumble
        if (a.rotSpeed.lengthSq() > 1.8) {
          a.rotSpeed.multiplyScalar(Math.exp(-dt * 0.9));
        }

        const r = a.baseRadius + a.radiusOffset;
        dummy.position.set(Math.cos(a.angle) * r, a.yBase + a.yOffset, -Math.sin(a.angle) * r);
        dummy.rotation.copy(a.rot);
        dummy.scale.copy(a.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Update debris fragments
    const debrisMesh = debrisMeshRef.current;
    if (debrisMesh) {
      const debris = debrisRef.current;
      for (let i = 0; i < MAX_DEBRIS; i++) {
        const p = debris[i];
        if (!p.active) {
          dummy.position.set(0, -9999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          debrisMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          debrisMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(Math.exp(-dt * 0.4));
        p.rot.x += p.rotSpeed.x * dt;
        p.rot.y += p.rotSpeed.y * dt;
        p.rot.z += p.rotSpeed.z * dt;

        const lifeFrac = THREE.MathUtils.clamp(p.life / p.maxLife, 0, 1);
        const s = p.scale * lifeFrac;
        dummy.position.copy(p.pos);
        dummy.rotation.copy(p.rot);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        debrisMesh.setMatrixAt(i, dummy.matrix);
      }
      debrisMesh.instanceMatrix.needsUpdate = true;
    }

    // Update selected reticle
    if (reticleRef.current) {
      const sel =
        selectedAsteroidId !== null ? asteroidsRef.current[selectedAsteroidId] : null;
      if (sel && !sel.shattered && !isDiving) {
        reticleRef.current.visible = true;
        getAsteroidWorldPos(sel, reticleRef.current.position);
        reticleRef.current.lookAt(state.camera.position);
        reticleRef.current.rotation.z = state.clock.elapsedTime * 1.4;
        const ringScale = Math.max(0.28, sel.scale.x * 2.5);
        reticleRef.current.scale.setScalar(ringScale);
      } else {
        reticleRef.current.visible = false;
      }
    }

    // Update hover reticle
    if (hoverReticleRef.current) {
      const hov =
        hoveredId !== null && hoveredId !== selectedAsteroidId
          ? asteroidsRef.current[hoveredId]
          : null;
      if (hov && !hov.shattered && !isDiving) {
        hoverReticleRef.current.visible = true;
        getAsteroidWorldPos(hov, hoverReticleRef.current.position);
        hoverReticleRef.current.lookAt(state.camera.position);
        const ringScale = Math.max(0.24, hov.scale.x * 2.2);
        hoverReticleRef.current.scale.setScalar(ringScale);
      } else {
        hoverReticleRef.current.visible = false;
      }
    }

    // Update tractor / phaser beam mesh
    if (beamMeshRef.current) {
      const beam = activeBeamRef.current;
      if (beam && beam.life > 0) {
        beam.life -= dt;
        const frac = THREE.MathUtils.clamp(beam.life / beam.maxLife, 0, 1);
        tmpDir.subVectors(beam.end, beam.start);
        const dist = tmpDir.length();
        tmpMid.addVectors(beam.start, beam.end).multiplyScalar(0.5);

        beamMeshRef.current.visible = true;
        beamMeshRef.current.position.copy(tmpMid);
        beamQuat.setFromUnitVectors(upAxis, tmpDir.normalize());
        beamMeshRef.current.quaternion.copy(beamQuat);

        const thickness = beam.type === 'phaser' ? 0.055 * (0.4 + frac) : 0.095 * (0.5 + frac * 0.5);
        beamMeshRef.current.scale.set(thickness, dist, thickness);

        const mat = beamMeshRef.current.material as THREE.MeshBasicMaterial;
        mat.color.set(beam.type === 'phaser' ? '#ff6b35' : '#38bdf8');
        mat.opacity = frac * 0.92;
      } else {
        beamMeshRef.current.visible = false;
        activeBeamRef.current = null;
      }
    }

    // Keep tmpVec referenced cleanly
    void tmpVec;
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (isDiving || e.instanceId === undefined) return;
    e.stopPropagation();
    const a = asteroidsRef.current[e.instanceId];
    if (a && !a.shattered) {
      setHoveredId(e.instanceId);
      lcarsAudio.playHoverTick();
    }
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredId(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isDiving || e.instanceId === undefined) return;
    e.stopPropagation();
    const a = asteroidsRef.current[e.instanceId];
    if (a && !a.shattered) {
      lcarsAudio.playScanLock();
      onSelectAsteroid(a.telemetry);
    }
  };

  return (
    <group>
      {/* Main interactable asteroid belt */}
      <instancedMesh
        ref={meshRef}
        args={[rockGeo, undefined, ASTEROID_COUNT]}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
        frustumCulled={false}
      >
        <meshStandardMaterial
          roughness={0.88}
          metalness={0.22}
          flatShading
        />
      </instancedMesh>

      {/* Shattered debris pool */}
      <instancedMesh
        ref={debrisMeshRef}
        args={[rockGeo, undefined, MAX_DEBRIS]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#fb923c"
          emissive="#c2410c"
          emissiveIntensity={0.45}
          roughness={0.7}
          flatShading
        />
      </instancedMesh>

      {/* Selected asteroid 3D Starfleet lock reticle */}
      <group ref={reticleRef} visible={false}>
        <mesh>
          <ringGeometry args={[0.92, 1.06, 32]} />
          <meshBasicMaterial
            color="#ff9f1c"
            side={THREE.DoubleSide}
            transparent
            opacity={0.92}
            depthTest={false}
          />
        </mesh>
        <mesh>
          <ringGeometry args={[1.25, 1.32, 4]} />
          <meshBasicMaterial
            color="#38bdf8"
            side={THREE.DoubleSide}
            transparent
            opacity={0.85}
            depthTest={false}
          />
        </mesh>
      </group>

      {/* Hovered asteroid reticle */}
      <group ref={hoverReticleRef} visible={false}>
        <mesh>
          <ringGeometry args={[0.95, 1.06, 24]} />
          <meshBasicMaterial
            color="#38bdf8"
            side={THREE.DoubleSide}
            transparent
            opacity={0.75}
            depthTest={false}
          />
        </mesh>
      </group>

      {/* Active Tractor / Phaser Beam */}
      <mesh ref={beamMeshRef} visible={false} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10, 1, true]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
