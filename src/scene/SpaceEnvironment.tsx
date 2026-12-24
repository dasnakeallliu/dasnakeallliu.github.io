import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

interface SpaceEnvironmentProps {
  isDiving: boolean;
}

function createStarSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.24, 'rgba(235, 246, 255, 0.85)');
  grad.addColorStop(0.56, 'rgba(180, 218, 255, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function SpaceEnvironment({ isDiving }: SpaceEnvironmentProps) {
  const milkyWayTex = useLoader(
    THREE.TextureLoader,
    `${import.meta.env.BASE_URL}textures/2k_stars_milky_way.jpg`
  );
  milkyWayTex.colorSpace = THREE.SRGBColorSpace;

  const skyDomeRef = useRef<THREE.Mesh>(null);
  const starsRef = useRef<THREE.Points>(null);
  const warpRef = useRef<THREE.InstancedMesh>(null);
  const warpOpacityRef = useRef(0);

  const starSprite = useMemo(() => createStarSpriteTexture(), []);

  const starGeo = useMemo(() => {
    const count = 4200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#cce0ff'),
      new THREE.Color('#f4f7ff'),
      new THREE.Color('#fff4db'),
      new THREE.Color('#ffe0a8'),
      new THREE.Color('#a5d8ff'),
    ];

    for (let i = 0; i < count; i++) {
      const r = 105 + Math.random() * 155;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[Math.floor(Math.random() * palette.length)];
      const brightness = 0.35 + Math.pow(Math.random(), 1.8) * 0.65;
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  const warpCount = 260;
  const warpSeeds = useMemo(() => {
    return Array.from({ length: warpCount }, () => {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.5 + Math.random() * 28;
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z: 10 + Math.random() * 130,
        speed: 65 + Math.random() * 85,
        length: 2.2 + Math.random() * 5.0,
      };
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    if (skyDomeRef.current) {
      skyDomeRef.current.rotation.y += dt * 0.002;
    }
    if (starsRef.current) {
      starsRef.current.rotation.y += dt * (isDiving ? 0.16 : 0.003);
    }

    const targetWarp = isDiving ? 1 : 0;
    warpOpacityRef.current = THREE.MathUtils.lerp(
      warpOpacityRef.current,
      targetWarp,
      Math.min(1, dt * (isDiving ? 6.5 : 4.0))
    );

    if (warpRef.current) {
      const mat = warpRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = warpOpacityRef.current * 0.88;
      warpRef.current.visible = warpOpacityRef.current > 0.01;

      if (warpRef.current.visible) {
        // Align warp tunnel to camera orientation
        warpRef.current.position.copy(state.camera.position);
        warpRef.current.quaternion.copy(state.camera.quaternion);

        for (let i = 0; i < warpCount; i++) {
          const s = warpSeeds[i];
          s.z -= s.speed * dt;
          if (s.z < -8) {
            s.z = 110 + Math.random() * 35;
          }
          dummy.position.set(s.x, s.y, -s.z);
          dummy.scale.set(0.05, 0.05, s.length * (0.5 + warpOpacityRef.current * 1.4));
          dummy.updateMatrix();
          warpRef.current.setMatrixAt(i, dummy.matrix);
        }
        warpRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Milky Way deep space sky dome */}
      <mesh ref={skyDomeRef} scale={[-1, 1, 1]}>
        <sphereGeometry args={[280, 48, 32]} />
        <meshBasicMaterial
          map={milkyWayTex}
          side={THREE.BackSide}
          color="#566987"
          depthWrite={false}
        />
      </mesh>

      {/* Multi-magnitude spectral starfield */}
      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial
          map={starSprite}
          size={1.25}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.92}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Hyperspace warp streaks aligned to camera during dive-in */}
      <instancedMesh
        ref={warpRef}
        args={[undefined, undefined, warpCount]}
        frustumCulled={false}
        visible={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#7dd3fc"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
