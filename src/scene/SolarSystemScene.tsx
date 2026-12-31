import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { PLANETS, PLANET_BY_ID, type PlanetConfig, type PlanetId } from '../data/planets';
import { SpaceEnvironment } from './SpaceEnvironment';
import { AsteroidBelt, type AsteroidTelemetry } from './AsteroidBelt';
import { lcarsAudio } from '../audio/lcarsAudio';

export interface SolarSystemSceneProps {
  isPlaying: boolean;
  orbitSpeed: number;
  showGrid: boolean;
  resetSignal: number;
  divingPlanetId: PlanetId | null;
  onTriggerDive: (planet: PlanetConfig) => void;
  onDiveComplete: (planet: PlanetConfig) => void;
  onHoverPlanetChange: (planet: PlanetConfig | null) => void;
  selectedAsteroidId: number | null;
  onSelectAsteroid: (telemetry: AsteroidTelemetry | null) => void;
  onIntactCountChange: (intact: number, total: number) => void;
  nudgeSignal: number;
  shatterSignal: number;
  respawnSignal: number;
}

function createRadialRingGeometry(innerR: number, outerR: number, segments = 96) {
  const geo = new THREE.RingGeometry(innerR, outerR, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const r = v3.length();
    const u = (r - innerR) / (outerR - innerR);
    uv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function createUranusRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 8;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(103, 232, 249, 0)');
  grad.addColorStop(0.25, 'rgba(165, 243, 252, 0.35)');
  grad.addColorStop(0.55, 'rgba(103, 232, 249, 0.14)');
  grad.addColorStop(0.82, 'rgba(186, 230, 253, 0.32)');
  grad.addColorStop(1, 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function OrbitTrail({
  radius,
  color,
  highlighted,
}: {
  radius: number;
  color: string;
  highlighted: boolean;
}) {
  const lineObj = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const segments = 160;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: highlighted ? color : '#3b5270',
      transparent: true,
      opacity: highlighted ? 0.72 : 0.24,
    });
    return new THREE.Line(geo, mat);
  }, [radius, color, highlighted]);

  return <primitive object={lineObj} />;
}

function AstrometricsGrid({ visible }: { visible: boolean }) {
  const lines = useMemo(() => {
    const group = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.08,
    });

    // Radial bearing lines every 30 degrees
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      const pts = [
        new THREE.Vector3(Math.cos(rad) * 3.4, -0.05, -Math.sin(rad) * 3.4),
        new THREE.Vector3(Math.cos(rad) * 33, -0.05, -Math.sin(rad) * 33),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      group.add(new THREE.Line(geo, mat));
    }

    // Outer astrometrics perimeter ring
    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * 33, -0.05, -Math.sin(a) * 33));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({
      color: '#ff9f1c',
      transparent: true,
      opacity: 0.16,
    });
    group.add(new THREE.Line(ringGeo, ringMat));

    return group;
  }, []);

  if (!visible) return null;
  return <primitive object={lines} />;
}

function SolarSystemContent(props: SolarSystemSceneProps) {
  const {
    isPlaying,
    orbitSpeed,
    showGrid,
    resetSignal,
    divingPlanetId,
    onTriggerDive,
    onDiveComplete,
    onHoverPlanetChange,
    selectedAsteroidId,
    onSelectAsteroid,
    onIntactCountChange,
    nudgeSignal,
    shatterSignal,
    respawnSignal,
  } = props;

  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const [hoveredId, setHoveredId] = useState<PlanetId | null>(null);

  const aspect = Math.max(0.45, size.width / Math.max(1, size.height));
  const responsiveScale = aspect < 1.25 ? Math.min(1.85, 1.25 / aspect) : 1;

  const base = import.meta.env.BASE_URL;
  const [
    sunTex,
    mercuryTex,
    venusTex,
    earthTex,
    earthCloudsTex,
    moonTex,
    marsTex,
    jupiterTex,
    saturnTex,
    saturnRingTex,
    uranusTex,
    neptuneTex,
  ] = useLoader(THREE.TextureLoader, [
    `${base}textures/2k_sun.jpg`,
    `${base}textures/2k_mercury.jpg`,
    `${base}textures/2k_venus_atmosphere.jpg`,
    `${base}textures/2k_earth_daymap.jpg`,
    `${base}textures/2k_earth_clouds.jpg`,
    `${base}textures/2k_moon.jpg`,
    `${base}textures/2k_mars.jpg`,
    `${base}textures/2k_jupiter.jpg`,
    `${base}textures/2k_saturn.jpg`,
    `${base}textures/2k_saturn_ring_alpha.png`,
    `${base}textures/2k_uranus.jpg`,
    `${base}textures/2k_neptune.jpg`,
  ]);

  useMemo(() => {
    [
      sunTex,
      mercuryTex,
      venusTex,
      earthTex,
      earthCloudsTex,
      moonTex,
      marsTex,
      jupiterTex,
      saturnTex,
      saturnRingTex,
      uranusTex,
      neptuneTex,
    ].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
    });
  }, [
    sunTex,
    mercuryTex,
    venusTex,
    earthTex,
    earthCloudsTex,
    moonTex,
    marsTex,
    jupiterTex,
    saturnTex,
    saturnRingTex,
    uranusTex,
    neptuneTex,
  ]);

  const uranusRingTex = useMemo(() => createUranusRingTexture(), []);
  const saturnRingGeo = useMemo(
    () => createRadialRingGeometry(1.2 * 1.28, 1.2 * 2.38, 96),
    []
  );
  const uranusRingGeo = useMemo(
    () => createRadialRingGeometry(0.86 * 1.32, 0.86 * 1.85, 72),
    []
  );

  const textureByPlanet = useMemo<Record<PlanetId, THREE.Texture>>(
    () => ({
      sun: sunTex,
      mercury: mercuryTex,
      venus: venusTex,
      earth: earthTex,
      mars: marsTex,
      jupiter: jupiterTex,
      saturn: saturnTex,
      uranus: uranusTex,
      neptune: neptuneTex,
    }),
    [sunTex, mercuryTex, venusTex, earthTex, marsTex, jupiterTex, saturnTex, uranusTex, neptuneTex]
  );

  // Live orbital angles & group refs
  const anglesRef = useRef<Record<PlanetId, number>>(
    PLANETS.reduce((acc, p) => {
      acc[p.id] = p.initialAngle;
      return acc;
    }, {} as Record<PlanetId, number>)
  );
  const planetGroupRefs = useRef<Partial<Record<PlanetId, THREE.Group>>>({});
  const planetMeshRefs = useRef<Partial<Record<PlanetId, THREE.Mesh>>>({});
  const earthCloudsRef = useRef<THREE.Mesh>(null);
  const moonPivotRef = useRef<THREE.Group>(null);
  const planetWorldPos = useRef<Record<PlanetId, THREE.Vector3>>(
    PLANETS.reduce((acc, p) => {
      acc[p.id] = new THREE.Vector3(
        Math.cos(p.initialAngle) * p.orbitRadius,
        0,
        -Math.sin(p.initialAngle) * p.orbitRadius
      );
      return acc;
    }, {} as Record<PlanetId, THREE.Vector3>)
  );

  // Dive-in animation state
  const diveStartPosRef = useRef(new THREE.Vector3());
  const diveStartTargetRef = useRef(new THREE.Vector3());
  const diveProgressRef = useRef(0);
  const diveFinishedRef = useRef(false);
  const prevDivingRef = useRef<PlanetId | null>(null);
  const isResettingRef = useRef(false);

  const defaultCamPos = useMemo(
    () => new THREE.Vector3(0, 19 * responsiveScale, 34 * responsiveScale),
    [responsiveScale]
  );
  const defaultTarget = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const approachVec = useMemo(() => new THREE.Vector3(), []);
  const desiredCam = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const prevAspectRef = useRef(aspect);

  useEffect(() => {
    if (resetSignal > 0) {
      isResettingRef.current = true;
    }
  }, [resetSignal]);

  useEffect(() => {
    if (!divingPlanetId && Math.abs(prevAspectRef.current - aspect) > 0.12) {
      isResettingRef.current = true;
    }
    prevAspectRef.current = aspect;
  }, [aspect, divingPlanetId]);

  useEffect(() => {
    document.body.style.cursor = hoveredId ? 'pointer' : 'auto';
    onHoverPlanetChange(hoveredId ? PLANET_BY_ID[hoveredId] : null);
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredId, onHoverPlanetChange]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const speedFactor = isPlaying ? orbitSpeed : 0;

    // Update orbital positions and axial spins
    for (const p of PLANETS) {
      if (p.orbitRadius > 0) {
        anglesRef.current[p.id] += p.orbitSpeed * speedFactor * dt;
        const a = anglesRef.current[p.id];
        const x = Math.cos(a) * p.orbitRadius;
        const z = -Math.sin(a) * p.orbitRadius;
        planetWorldPos.current[p.id].set(x, 0, z);
        const grp = planetGroupRefs.current[p.id];
        if (grp) grp.position.set(x, 0, z);
      }
      const mesh = planetMeshRefs.current[p.id];
      if (mesh) {
        mesh.rotation.y += p.rotationSpeed * dt;
      }
    }

    if (earthCloudsRef.current) {
      earthCloudsRef.current.rotation.y += 0.22 * dt;
    }
    if (moonPivotRef.current) {
      moonPivotRef.current.rotation.y += (0.24 * speedFactor + 0.03) * dt;
    }

    // Detect dive start
    if (divingPlanetId && prevDivingRef.current !== divingPlanetId) {
      diveStartPosRef.current.copy(camera.position);
      if (controlsRef.current) {
        diveStartTargetRef.current.copy(controlsRef.current.target);
      } else {
        diveStartTargetRef.current.set(0, 0, 0);
      }
      diveProgressRef.current = 0;
      diveFinishedRef.current = false;
      isResettingRef.current = false;
    }
    prevDivingRef.current = divingPlanetId;

    // Execute smooth warp dive-in animation
    if (divingPlanetId) {
      const targetPlanet = PLANET_BY_ID[divingPlanetId];
      const targetPos = planetWorldPos.current[divingPlanetId];

      diveProgressRef.current = Math.min(1, diveProgressRef.current + dt / 1.15);
      const t = diveProgressRef.current;
      // Ease in-out cubic with strong final surge
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      approachVec
        .subVectors(diveStartPosRef.current, targetPos)
        .normalize()
        .multiplyScalar(targetPlanet.size * 1.15);
      desiredCam.copy(targetPos).add(approachVec);
      desiredCam.y += targetPlanet.size * 0.12 * (1 - eased);

      camera.position.lerpVectors(diveStartPosRef.current, desiredCam, eased);
      desiredLook.lerpVectors(diveStartTargetRef.current, targetPos, Math.min(1, eased * 1.45));
      camera.lookAt(desiredLook);

      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = THREE.MathUtils.lerp(45, 74, Math.pow(t, 1.8));
        camera.updateProjectionMatrix();
      }

      if (t >= 1 && !diveFinishedRef.current) {
        diveFinishedRef.current = true;
        onDiveComplete(targetPlanet);
      }
      return;
    }

    // Restore normal FOV when not diving
    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - 45) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, 45, dt * 6);
      camera.updateProjectionMatrix();
    }

    // Handle smooth camera reset
    if (isResettingRef.current && controlsRef.current) {
      camera.position.lerp(defaultCamPos, Math.min(1, dt * 4.5));
      controlsRef.current.target.lerp(defaultTarget, Math.min(1, dt * 4.5));
      controlsRef.current.update();
      if (
        camera.position.distanceTo(defaultCamPos) < 0.15 &&
        controlsRef.current.target.distanceTo(defaultTarget) < 0.1
      ) {
        isResettingRef.current = false;
      }
    }
  });

  const isDiving = divingPlanetId !== null;

  return (
    <>
      <color attach="background" args={['#030712']} />
      <ambientLight intensity={0.28} color="#b8d4ff" />
      <hemisphereLight args={['#a5c8ff', '#0b1020', 0.25]} />
      {/* Sun primary illumination */}
      <pointLight position={[0, 0, 0]} intensity={4.8} distance={140} decay={0.55} color="#fff3d6" />

      <SpaceEnvironment isDiving={isDiving} />
      <AstrometricsGrid visible={showGrid} />

      {/* Orbit Trails */}
      {PLANETS.filter((p) => p.orbitRadius > 0).map((p) => (
        <OrbitTrail
          key={`orbit-${p.id}`}
          radius={p.orbitRadius}
          color={p.accentColor}
          highlighted={hoveredId === p.id || divingPlanetId === p.id}
        />
      ))}

      {/* Interactable Main Asteroid Belt */}
      <AsteroidBelt
        isPlaying={isPlaying}
        orbitSpeed={orbitSpeed}
        selectedAsteroidId={selectedAsteroidId}
        onSelectAsteroid={onSelectAsteroid}
        onIntactCountChange={onIntactCountChange}
        nudgeSignal={nudgeSignal}
        shatterSignal={shatterSignal}
        respawnSignal={respawnSignal}
        isDiving={isDiving}
      />

      {/* Sun + 8 Planets */}
      {PLANETS.map((planet) => {
        const isSun = planet.id === 'sun';
        const isHovered = hoveredId === planet.id;

        return (
          <group
            key={planet.id}
            ref={(el) => {
              if (el) planetGroupRefs.current[planet.id] = el;
            }}
            position={[
              Math.cos(planet.initialAngle) * planet.orbitRadius,
              0,
              -Math.sin(planet.initialAngle) * planet.orbitRadius,
            ]}
          >
            {/* Clickable Planet Mesh */}
            <group rotation={[0, 0, planet.axialTilt]}>
              <mesh
                ref={(el) => {
                  if (el) planetMeshRefs.current[planet.id] = el;
                }}
                onPointerOver={(e) => {
                  if (isDiving) return;
                  e.stopPropagation();
                  setHoveredId(planet.id);
                  lcarsAudio.playHoverTick();
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHoveredId((prev) => (prev === planet.id ? null : prev));
                }}
                onClick={(e) => {
                  if (isDiving) return;
                  e.stopPropagation();
                  onSelectAsteroid(null);
                  onTriggerDive(planet);
                }}
              >
                <sphereGeometry args={[planet.size, 48, 48]} />
                {isSun ? (
                  <meshBasicMaterial map={textureByPlanet.sun} />
                ) : (
                  <meshStandardMaterial
                    map={textureByPlanet[planet.id]}
                    roughness={0.82}
                    metalness={0.08}
                  />
                )}
              </mesh>

              {/* Sun subtle coronal rim */}
              {isSun && (
                <mesh scale={1.12}>
                  <sphereGeometry args={[planet.size, 32, 32]} />
                  <meshBasicMaterial
                    color="#ff9f1c"
                    transparent
                    opacity={0.18}
                    blending={THREE.AdditiveBlending}
                    side={THREE.BackSide}
                    depthWrite={false}
                  />
                </mesh>
              )}

              {/* Earth cloud layer */}
              {planet.hasClouds && (
                <mesh ref={earthCloudsRef} scale={1.018}>
                  <sphereGeometry args={[planet.size, 40, 40]} />
                  <meshStandardMaterial
                    map={earthCloudsTex}
                    transparent
                    opacity={0.42}
                    depthWrite={false}
                  />
                </mesh>
              )}

              {/* Saturn Rings */}
              {planet.ringType === 'saturn' && (
                <mesh rotation={[Math.PI / 2, 0, 0]} geometry={saturnRingGeo}>
                  <meshStandardMaterial
                    map={saturnRingTex}
                    transparent
                    opacity={0.9}
                    side={THREE.DoubleSide}
                    roughness={0.85}
                  />
                </mesh>
              )}

              {/* Uranus Rings */}
              {planet.ringType === 'uranus' && (
                <mesh rotation={[Math.PI / 2, 0, 0]} geometry={uranusRingGeo}>
                  <meshBasicMaterial
                    map={uranusRingTex}
                    transparent
                    opacity={0.55}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
              )}
            </group>

            {/* Earth's Moon */}
            {planet.hasMoon && (
              <group ref={moonPivotRef}>
                <mesh position={[planet.size * 2.15, 0.14, 0]}>
                  <sphereGeometry args={[0.19, 24, 24]} />
                  <meshStandardMaterial map={moonTex} roughness={0.92} />
                </mesh>
              </group>
            )}

            {/* Star Trek Hover Targeting Reticle */}
            {isHovered && !isDiving && (
              <Html
                position={[0, planet.size + 0.7, 0]}
                center
                style={{ pointerEvents: 'none' }}
              >
                <div className="lcars-reticle-card min-w-[205px] px-3 py-2 border border-sky-400/70 bg-slate-950/90 backdrop-blur-md shadow-[0_0_24px_rgba(56,189,248,0.28)]">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono tracking-widest text-amber-400">
                    <span>{planet.sectorCode}</span>
                    <span
                      className="px-1.5 py-0.5 rounded-sm text-[9px] font-bold"
                      style={{
                        backgroundColor: `${planet.accentColor}26`,
                        color: planet.accentColor,
                      }}
                    >
                      {planet.status}
                    </span>
                  </div>
                  <div className="font-lcars text-xl tracking-wider text-slate-50 leading-tight mt-0.5">
                    {planet.name}
                  </div>
                  <div className="text-[11px] font-tech uppercase tracking-wider text-sky-300 mt-0.5">
                    {planet.destinationLabel}
                  </div>
                  <div className="mt-1.5 pt-1 border-t border-slate-700/80 text-[10px] font-mono text-amber-300/90 flex items-center justify-between">
                    <span>CLICK TO ENGAGE WARP</span>
                    <span>&gt;&gt;</span>
                  </div>
                </div>
              </Html>
            )}
          </group>
        );
      })}

      <OrbitControls
        ref={controlsRef}
        enabled={!isDiving}
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.85}
        zoomSpeed={0.9}
        touches={{
          ONE: THREE.TOUCH.ROTATE,
          TWO: THREE.TOUCH.DOLLY_ROTATE,
        }}
        minDistance={6.5}
        maxDistance={85}
        maxPolarAngle={Math.PI * 0.48}
        minPolarAngle={0.18}
        onStart={() => {
          isResettingRef.current = false;
        }}
      />
    </>
  );
}

export function SolarSystemScene(props: SolarSystemSceneProps) {
  const [bgResetSignal, setBgResetSignal] = useState(0);
  const pointerDownRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const activePointersRef = useRef<Set<number>>(new Set());
  const hadMultiTouchRef = useRef(false);

  return (
    <div
      className="fixed inset-0 z-0 touch-none select-none overscroll-none"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        activePointersRef.current.add(e.pointerId);
        if (activePointersRef.current.size > 1) {
          hadMultiTouchRef.current = true;
        } else {
          hadMultiTouchRef.current = false;
          pointerDownRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
        }
      }}
      onPointerUp={(e) => {
        activePointersRef.current.delete(e.pointerId);
      }}
      onPointerCancel={(e) => {
        activePointersRef.current.delete(e.pointerId);
        hadMultiTouchRef.current = true;
      }}
    >
      <Canvas
        style={{ touchAction: 'none' }}
        camera={{ position: [0, 19, 34], fov: 45, near: 0.1, far: 650 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onPointerMissed={(e) => {
          props.onSelectAsteroid(null);
          if (hadMultiTouchRef.current || activePointersRef.current.size > 0) return;
          const down = pointerDownRef.current;
          const moved = down ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 999;
          const elapsed = down ? performance.now() - down.time : 999;
          if (!props.divingPlanetId && moved < 8 && elapsed < 320) {
            setBgResetSignal((n) => n + 1);
          }
        }}
      >
        <Suspense fallback={null}>
          <SolarSystemContent {...props} resetSignal={props.resetSignal + bgResetSignal} />
        </Suspense>
      </Canvas>
    </div>
  );
}
