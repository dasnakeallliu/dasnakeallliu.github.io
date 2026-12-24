import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { FirstPersonWeaponProps, WeaponId, WeaponSpec } from './types';

export const WEAPON_ORDER: readonly WeaponId[] = [
  'beam-rifle',
  'pulse-carbine',
  'rail-pistol',
] as const;

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  'beam-rifle': {
    id: 'beam-rifle',
    name: 'Type-IX Phased Beam Rifle',
    shortName: 'BEAM RIFLE',
    category: 'DIRECTED ENERGY RIFLE',
    fireMode: 'beam',
    rpm: 500,
    magSize: 40,
    reloadSec: 1.75,
    adsFov: 44,
    hipSpread: 0.011,
    adsSpread: 0.0012,
    recoilKick: 0.26,
    beamColor: '#38f2ff',
    accentColor: '#ffaa33',
    damage: 28,
    range: 95,
  },
  'pulse-carbine': {
    id: 'pulse-carbine',
    name: 'VX-77 Pulse Carbine',
    shortName: 'PULSE CARBINE',
    category: 'TACTICAL ASSAULT CARBINE',
    fireMode: 'auto',
    rpm: 740,
    magSize: 32,
    reloadSec: 1.55,
    adsFov: 52,
    hipSpread: 0.022,
    adsSpread: 0.004,
    recoilKick: 0.42,
    beamColor: '#ff7b29',
    accentColor: '#38f2ff',
    damage: 24,
    range: 82,
  },
  'rail-pistol': {
    id: 'rail-pistol',
    name: 'MK-IV Plasma Rail Pistol',
    shortName: 'RAIL PISTOL',
    category: 'PLASMA RAIL SIDEARM',
    fireMode: 'semi',
    rpm: 320,
    magSize: 12,
    reloadSec: 1.15,
    adsFov: 56,
    hipSpread: 0.015,
    adsSpread: 0.002,
    recoilKick: 0.62,
    beamColor: '#c084fc',
    accentColor: '#38f2ff',
    damage: 55,
    range: 72,
  },
};

interface WeaponPoseConfig {
  hipPos: [number, number, number];
  hipRot: [number, number, number];
  adsPos: [number, number, number];
  adsRot: [number, number, number];
  recoilZ: number;
  recoilY: number;
  recoilPitch: number;
  recoilRoll: number;
  recoilYaw: number;
  adsRecoilScale: number;
}

const WEAPON_POSES: Record<WeaponId, WeaponPoseConfig> = {
  'beam-rifle': {
    hipPos: [0.24, -0.22, -0.46],
    hipRot: [0.02, -0.05, -0.03],
    adsPos: [0.0, -0.118, -0.34],
    adsRot: [0, 0, 0],
    recoilZ: 0.082,
    recoilY: 0.012,
    recoilPitch: 0.11,
    recoilRoll: 0.006,
    recoilYaw: 0.003,
    adsRecoilScale: 0.48,
  },
  'pulse-carbine': {
    hipPos: [0.23, -0.23, -0.44],
    hipRot: [0.025, -0.055, -0.035],
    adsPos: [0.0, -0.122, -0.33],
    adsRot: [0, 0, 0],
    recoilZ: 0.09,
    recoilY: 0.016,
    recoilPitch: 0.15,
    recoilRoll: 0.014,
    recoilYaw: 0.008,
    adsRecoilScale: 0.48,
  },
  'rail-pistol': {
    hipPos: [0.21, -0.21, -0.42],
    hipRot: [0.02, -0.04, -0.025],
    adsPos: [0.0, -0.095, -0.36],
    adsRot: [0, 0, 0],
    recoilZ: 0.08,
    recoilY: 0.024,
    recoilPitch: 0.28,
    recoilRoll: 0.018,
    recoilYaw: 0.007,
    adsRecoilScale: 0.52,
  },
};

interface BuiltWeaponModel {
  group: THREE.Group;
  magGroup: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  muzzleFlashGroup: THREE.Group;
  emissiveMaterials: THREE.MeshStandardMaterial[];
}

interface SharedWeaponMaterials {
  darkChassisMat: THREE.MeshStandardMaterial;
  gunmetalMat: THREE.MeshStandardMaterial;
  silverTrimMat: THREE.MeshStandardMaterial;
  gripMat: THREE.MeshStandardMaterial;
  opticGlassMat: THREE.MeshBasicMaterial;
  flashCoreMat: THREE.MeshBasicMaterial;
}

interface AllWeaponModels {
  rootGroup: THREE.Group;
  byId: Record<WeaponId, BuiltWeaponModel>;
  dispose: () => void;
}

function buildSingleWeaponModel(
  weaponId: WeaponId,
  shared: SharedWeaponMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): BuiltWeaponModel {
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const spec = WEAPONS[weaponId];
  const primaryColor = new THREE.Color(spec.beamColor);
  const accentColor = new THREE.Color(spec.accentColor);

  const {
    darkChassisMat,
    gunmetalMat,
    silverTrimMat,
    gripMat,
    opticGlassMat,
    flashCoreMat,
  } = shared;

  const primaryGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 2.2,
      metalness: 0.2,
      roughness: 0.15,
    })
  );
  emissiveMaterials.push(primaryGlowMat);

  const accentGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.8,
      metalness: 0.2,
      roughness: 0.2,
    })
  );
  emissiveMaterials.push(accentGlowMat);

  const group = new THREE.Group();
  const magGroup = new THREE.Group();
  const muzzleAnchor = new THREE.Object3D();

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    pos: [number, number, number],
    rot?: [number, number, number]
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    parent.add(mesh);
    return mesh;
  };

  const addCyl = (
    parent: THREE.Object3D,
    rTop: number,
    rBot: number,
    len: number,
    seg: number,
    mat: THREE.Material,
    pos: [number, number, number],
    rot?: [number, number, number]
  ) => {
    const mesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(rTop, rBot, len, seg)),
      mat
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    parent.add(mesh);
    return mesh;
  };

  if (weaponId === 'beam-rifle') {
    // Sleek Starfleet-inspired contoured beam rifle
    addBox(group, 0.072, 0.088, 0.44, darkChassisMat, [0, 0, -0.05]);
    // Upper brushed silver aerodynamic shroud
    addBox(group, 0.058, 0.026, 0.42, silverTrimMat, [0, 0.052, -0.07]);
    // Side armor cheeks
    addBox(group, 0.012, 0.052, 0.34, gunmetalMat, [-0.04, 0.005, -0.06]);
    addBox(group, 0.012, 0.052, 0.34, gunmetalMat, [0.04, 0.005, -0.06]);

    // Twin forward glowing emitter rails
    addBox(group, 0.016, 0.022, 0.34, gunmetalMat, [-0.026, 0.018, -0.38]);
    addBox(group, 0.016, 0.022, 0.34, gunmetalMat, [0.026, 0.018, -0.38]);
    // Glowing cyan energy channels inside rails
    addBox(group, 0.007, 0.011, 0.33, primaryGlowMat, [-0.016, 0.018, -0.38]);
    addBox(group, 0.007, 0.011, 0.33, primaryGlowMat, [0.016, 0.018, -0.38]);
    // Central emitter core barrel
    addCyl(
      group,
      0.012,
      0.015,
      0.32,
      12,
      silverTrimMat,
      [0, 0.006, -0.36],
      [Math.PI / 2, 0, 0]
    );
    // Emitter tip ring
    const tipRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.022, 0.0045, 8, 20)),
      primaryGlowMat
    );
    tipRing.position.set(0, 0.012, -0.53);
    tipRing.updateMatrix();
    tipRing.matrixAutoUpdate = false;
    group.add(tipRing);

    // Amber plasma conduit strips along chassis sides
    addBox(group, 0.005, 0.01, 0.26, accentGlowMat, [-0.045, 0.016, -0.06]);
    addBox(group, 0.005, 0.01, 0.26, accentGlowMat, [0.045, 0.016, -0.06]);
    // Dorsal charge status bar
    addBox(group, 0.018, 0.005, 0.11, primaryGlowMat, [0, 0.067, 0.05]);

    // Heat-sink fins along forward shroud
    for (let i = 0; i < 4; i++) {
      addBox(
        group,
        0.076,
        0.008,
        0.012,
        silverTrimMat,
        [0, 0.042, -0.24 - i * 0.045]
      );
    }

    // Rear grip & stock extension
    addBox(group, 0.042, 0.11, 0.052, gripMat, [0, -0.085, 0.08], [0.28, 0, 0]);
    addBox(group, 0.048, 0.074, 0.16, darkChassisMat, [0, -0.015, 0.22]);

    // Detachable glowing fusion magazine core
    addBox(magGroup, 0.044, 0.085, 0.072, gunmetalMat, [0, -0.068, -0.14], [-0.12, 0, 0]);
    addBox(magGroup, 0.048, 0.052, 0.032, primaryGlowMat, [0, -0.068, -0.14], [-0.12, 0, 0]);
    group.add(magGroup);

    // Clean open-frame Red Dot Reflex Sight (dot centered at y = 0.118)
    const opticY = 0.118;
    const opticZ = -0.06;
    addBox(group, 0.05, 0.01, 0.075, gunmetalMat, [0, 0.072, opticZ]);
    addBox(group, 0.0055, 0.058, 0.036, darkChassisMat, [-0.03, opticY - 0.008, opticZ]);
    addBox(group, 0.0055, 0.058, 0.036, darkChassisMat, [0.03, opticY - 0.008, opticZ]);
    addBox(group, 0.065, 0.0055, 0.036, silverTrimMat, [0, opticY + 0.023, opticZ]);
    const lens = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.054, 0.046)),
      opticGlassMat
    );
    lens.position.set(0, opticY, opticZ);
    lens.updateMatrix();
    lens.matrixAutoUpdate = false;
    group.add(lens);

    muzzleAnchor.position.set(0, 0.012, -0.56);
    muzzleAnchor.updateMatrix();
    muzzleAnchor.matrixAutoUpdate = false;
    group.add(muzzleAnchor);
  } else if (weaponId === 'pulse-carbine') {
    // Tactical COD-style futuristic assault carbine
    addBox(group, 0.074, 0.095, 0.4, darkChassisMat, [0, 0.004, -0.04]);
    // Upper receiver & Picatinny rail
    addBox(group, 0.048, 0.022, 0.44, gunmetalMat, [0, 0.06, -0.1]);
    // Angular vented handguard
    addBox(group, 0.064, 0.068, 0.24, gunmetalMat, [0, 0.01, -0.34]);
    addBox(group, 0.07, 0.016, 0.22, darkChassisMat, [0, 0.044, -0.34]);

    // Shrouded barrel + dual muzzle compensator
    addCyl(
      group,
      0.014,
      0.016,
      0.2,
      12,
      silverTrimMat,
      [0, 0.016, -0.49],
      [Math.PI / 2, 0, 0]
    );
    addBox(group, 0.028, 0.036, 0.06, darkChassisMat, [0, 0.016, -0.56]);
    // Glowing orange-amber pulse vents on handguard
    for (let i = 0; i < 3; i++) {
      addBox(group, 0.068, 0.008, 0.028, primaryGlowMat, [0, 0.02, -0.27 - i * 0.055]);
    }
    // Side cyan ammo status strip
    addBox(group, 0.006, 0.012, 0.14, accentGlowMat, [-0.039, 0.026, -0.02]);
    addBox(group, 0.006, 0.012, 0.14, accentGlowMat, [0.039, 0.026, -0.02]);

    // Tactical pistol grip, angled foregrip, rear stock
    addBox(group, 0.04, 0.11, 0.048, gripMat, [0, -0.088, 0.07], [0.25, 0, 0]);
    addBox(group, 0.034, 0.065, 0.038, gripMat, [0, -0.048, -0.31], [-0.35, 0, 0]);
    addBox(group, 0.05, 0.082, 0.18, darkChassisMat, [0, -0.01, 0.21]);

    // Angled glowing energy magazine core
    addBox(magGroup, 0.042, 0.135, 0.056, gunmetalMat, [0, -0.095, -0.14], [0.18, 0, 0]);
    addBox(magGroup, 0.046, 0.088, 0.024, primaryGlowMat, [0, -0.095, -0.14], [0.18, 0, 0]);
    group.add(magGroup);

    // Clean open-frame Red Dot Reflex Sight (dot centered at y = 0.122)
    const opticY = 0.122;
    const opticZ = -0.04;
    addBox(group, 0.052, 0.014, 0.078, darkChassisMat, [0, 0.08, opticZ]);
    addBox(group, 0.006, 0.056, 0.042, gunmetalMat, [-0.03, opticY - 0.004, opticZ]);
    addBox(group, 0.006, 0.056, 0.042, gunmetalMat, [0.03, opticY - 0.004, opticZ]);
    addBox(group, 0.066, 0.006, 0.042, darkChassisMat, [0, opticY + 0.026, opticZ]);
    const lens = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.054, 0.046)),
      opticGlassMat
    );
    lens.position.set(0, opticY, opticZ);
    lens.updateMatrix();
    lens.matrixAutoUpdate = false;
    group.add(lens);

    muzzleAnchor.position.set(0, 0.016, -0.6);
    muzzleAnchor.updateMatrix();
    muzzleAnchor.matrixAutoUpdate = false;
    group.add(muzzleAnchor);
  } else {
    // MK-IV Plasma Rail Pistol — snappy high-damage sidearm with twin rail prongs
    addBox(group, 0.052, 0.058, 0.24, darkChassisMat, [0, 0.012, -0.04]);
    // Brushed titanium upper slide
    addBox(group, 0.048, 0.026, 0.22, silverTrimMat, [0, 0.048, -0.03]);
    // Twin forward electromagnetic rail prongs
    addBox(group, 0.012, 0.032, 0.17, gunmetalMat, [-0.02, 0.03, -0.23]);
    addBox(group, 0.012, 0.032, 0.17, gunmetalMat, [0.02, 0.03, -0.23]);
    // Glowing plasma rails between the prongs
    addBox(group, 0.006, 0.014, 0.165, primaryGlowMat, [-0.011, 0.03, -0.23]);
    addBox(group, 0.006, 0.014, 0.165, primaryGlowMat, [0.011, 0.03, -0.23]);
    // Under-barrel laser/capacitor shroud
    addBox(group, 0.036, 0.024, 0.13, darkChassisMat, [0, -0.006, -0.18]);
    addBox(group, 0.014, 0.008, 0.09, accentGlowMat, [0, -0.019, -0.18]);

    // Ergonomic grip
    addBox(group, 0.042, 0.125, 0.054, gripMat, [0, -0.072, 0.035], [0.22, 0, 0]);

    // Glowing plasma cell inside grip base
    addBox(magGroup, 0.036, 0.075, 0.042, gunmetalMat, [0, -0.088, 0.042], [0.22, 0, 0]);
    addBox(magGroup, 0.04, 0.022, 0.046, primaryGlowMat, [0, -0.118, 0.052], [0.22, 0, 0]);
    group.add(magGroup);

    // Clean low-profile micro Red Dot Sight (dot centered at y = 0.095)
    const opticY = 0.095;
    const opticZ = 0.02;
    addBox(group, 0.042, 0.009, 0.048, darkChassisMat, [0, 0.066, opticZ]);
    addBox(group, 0.0048, 0.04, 0.028, gunmetalMat, [-0.022, opticY - 0.005, opticZ]);
    addBox(group, 0.0048, 0.04, 0.028, gunmetalMat, [0.022, opticY - 0.005, opticZ]);
    addBox(group, 0.049, 0.0048, 0.028, gunmetalMat, [0, opticY + 0.016, opticZ]);
    const lens = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.04, 0.034)),
      opticGlassMat
    );
    lens.position.set(0, opticY, opticZ);
    lens.updateMatrix();
    lens.matrixAutoUpdate = false;
    group.add(lens);

    muzzleAnchor.position.set(0, 0.03, -0.33);
    muzzleAnchor.updateMatrix();
    muzzleAnchor.matrixAutoUpdate = false;
    group.add(muzzleAnchor);
  }

  // Muzzle flash star + energy flare attached at muzzleAnchor (no PointLight to avoid shader overhead)
  const muzzleFlashGroup = new THREE.Group();
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const flashPlaneGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.028));
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(flashPlaneGeo, flashMat);
    fin.rotation.z = (i * Math.PI) / 3;
    fin.updateMatrix();
    fin.matrixAutoUpdate = false;
    muzzleFlashGroup.add(fin);
  }
  const flashCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.026, 0.16, 8, 1, true)),
    flashMat
  );
  flashCone.rotation.x = -Math.PI / 2;
  flashCone.position.z = -0.075;
  flashCone.updateMatrix();
  flashCone.matrixAutoUpdate = false;
  muzzleFlashGroup.add(flashCone);

  const flashCore = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.018, 8, 8)),
    flashCoreMat
  );
  flashCore.updateMatrix();
  flashCore.matrixAutoUpdate = false;
  muzzleFlashGroup.add(flashCore);
  muzzleFlashGroup.visible = false;
  muzzleAnchor.add(muzzleFlashGroup);

  return {
    group,
    magGroup,
    muzzleAnchor,
    muzzleFlashGroup,
    emissiveMaterials,
  };
}

function buildAllWeaponModels(): AllWeaponModels {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared materials across all 3 weapons to minimize WebGL setProgram switches
  const shared: SharedWeaponMaterials = {
    darkChassisMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1b2230',
        metalness: 0.78,
        roughness: 0.34,
      })
    ),
    gunmetalMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2c3648',
        metalness: 0.85,
        roughness: 0.28,
      })
    ),
    silverTrimMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#9aa8bd',
        metalness: 0.9,
        roughness: 0.22,
      })
    ),
    gripMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#11151d',
        metalness: 0.25,
        roughness: 0.85,
      })
    ),
    opticGlassMat: trackMat(
      new THREE.MeshBasicMaterial({
        color: '#dbeafe',
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
      })
    ),
    flashCoreMat: trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),
  };

  const rootGroup = new THREE.Group();
  const byId: Record<WeaponId, BuiltWeaponModel> = {
    'beam-rifle': buildSingleWeaponModel('beam-rifle', shared, trackGeo, trackMat),
    'pulse-carbine': buildSingleWeaponModel('pulse-carbine', shared, trackGeo, trackMat),
    'rail-pistol': buildSingleWeaponModel('rail-pistol', shared, trackGeo, trackMat),
  };

  for (const id of WEAPON_ORDER) {
    byId[id].group.visible = id === 'beam-rifle';
    rootGroup.add(byId[id].group);
  }

  return {
    rootGroup,
    byId,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export const FirstPersonWeapon = React.memo(function FirstPersonWeapon({
  weaponLiveRef,
  muzzleAnchorRef,
}: FirstPersonWeaponProps): React.ReactElement {
  const { camera } = useThree();
  const cameraRigRef = useRef<THREE.Group | null>(null);
  const animGroupRef = useRef<THREE.Group | null>(null);
  const adsBlendRef = useRef(0);
  const prevRecoilRef = useRef(0);
  const activeWeaponIdRef = useRef<WeaponId>('beam-rifle');
  const shotJitterRef = useRef({ roll: 0, yaw: 0, sign: 1, count: 0 });

  // Build & cache all 3 weapon models once (zero GPU buffer rebuild hitch on weapon switch)
  const allModels = useMemo(() => buildAllWeaponModels(), []);

  useEffect(() => {
    const initialId = weaponLiveRef.current?.weaponId ?? 'beam-rifle';
    activeWeaponIdRef.current = initialId;
    for (const id of WEAPON_ORDER) {
      allModels.byId[id].group.visible = id === initialId;
    }
    if (muzzleAnchorRef) {
      muzzleAnchorRef.current = allModels.byId[initialId].muzzleAnchor;
    }
    return () => {
      if (muzzleAnchorRef) {
        muzzleAnchorRef.current = null;
      }
      allModels.dispose();
    };
  }, [allModels, muzzleAnchorRef, weaponLiveRef]);

  useFrame((state, rawDelta) => {
    const live = weaponLiveRef.current;
    const rig = cameraRigRef.current;
    const anim = animGroupRef.current;
    if (!live || !rig || !anim) return;

    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const weaponId = live.weaponId;

    // Instant visibility swap when weapon changes (zero React re-render or GPU alloc)
    if (activeWeaponIdRef.current !== weaponId) {
      const prevModel = allModels.byId[activeWeaponIdRef.current];
      prevModel.group.visible = false;
      prevModel.muzzleFlashGroup.visible = false;
      const nextModel = allModels.byId[weaponId];
      nextModel.group.visible = true;
      activeWeaponIdRef.current = weaponId;
      if (muzzleAnchorRef) {
        muzzleAnchorRef.current = nextModel.muzzleAnchor;
      }
    }

    const model = allModels.byId[weaponId];

    // Lock weapon rig cleanly to active camera
    rig.position.copy(camera.position);
    rig.quaternion.copy(camera.quaternion);

    // Smooth ADS blend (COD-style snappy optic centering)
    const targetAds = live.isAds && live.reloadProgress <= 0.001 ? 1 : 0;
    const blendRate = 1 - Math.exp(-16 * dt);
    adsBlendRef.current += (targetAds - adsBlendRef.current) * blendRate;
    const ads = adsBlendRef.current;

    const pose = WEAPON_POSES[weaponId];
    const t = state.clock.elapsedTime;

    // Idle breathing + weapon sway (damped heavily while ADS)
    const swayScale = 1 - ads * 0.78;
    const bobX = Math.sin(t * 1.9) * 0.0022 * swayScale;
    const bobY = Math.cos(t * 3.8) * 0.0018 * swayScale;
    const swayX = THREE.MathUtils.clamp(live.swayX, -0.08, 0.08) * swayScale;
    const swayY = THREE.MathUtils.clamp(live.swayY, -0.08, 0.08) * swayScale;

    // Reload tilt/drop animation
    const reloadProgress = live.reloadProgress;
    const reloadWave =
      reloadProgress > 0 && reloadProgress < 1
        ? Math.sin(reloadProgress * Math.PI)
        : 0;
    const reloadDropY = -0.14 * reloadWave;
    const reloadTiltZ = 0.55 * reloadWave;
    const reloadTiltX = -0.35 * reloadWave;

    // Magazine drop/re-seat animation during reload
    const magWave =
      reloadProgress > 0.15 && reloadProgress < 0.85
        ? Math.sin(((reloadProgress - 0.15) / 0.7) * Math.PI)
        : 0;
    model.magGroup.position.set(0, -0.11 * magWave, 0);

    // Clean, steady COD-style recoil kickback & controlled muzzle-flip (minimal lateral/sight shake)
    const recoilScale = THREE.MathUtils.lerp(1, pose.adsRecoilScale, ads);
    const jitterAdsScale = THREE.MathUtils.lerp(1, 0.14, ads);
    const clampedRecoil = Math.max(0, Math.min(live.recoilOffset, 2.5));

    // Detect fresh shot impulse for a very subtle, quickly damped roll/yaw settle
    const jitter = shotJitterRef.current;
    if (clampedRecoil > prevRecoilRef.current + 0.025) {
      jitter.count += 1;
      jitter.sign = jitter.count % 2 === 0 ? 1 : -1;
      const pulseMag = Math.min(1.1, Math.max(0.4, clampedRecoil));
      jitter.roll = jitter.sign * pose.recoilRoll * pulseMag;
      jitter.yaw = -jitter.sign * pose.recoilYaw * pulseMag;
    }
    prevRecoilRef.current = clampedRecoil;

    // Rapidly damp subtle lateral/roll settle so the sight stays rock-steady
    const jitterDecay = Math.exp(-26 * dt);
    jitter.roll *= jitterDecay;
    jitter.yaw *= jitterDecay;

    const recZ = Math.min(0.14, clampedRecoil * pose.recoilZ * recoilScale);
    const recPitch = clampedRecoil * pose.recoilPitch * recoilScale;
    const recY = clampedRecoil * pose.recoilY * recoilScale;
    const recRoll = jitter.roll * jitterAdsScale;
    const recYaw = jitter.yaw * jitterAdsScale;

    // Interpolate Hip -> ADS position & rotation
    const baseX = THREE.MathUtils.lerp(pose.hipPos[0], pose.adsPos[0], ads);
    const baseY = THREE.MathUtils.lerp(pose.hipPos[1], pose.adsPos[1], ads);
    const baseZ = THREE.MathUtils.lerp(pose.hipPos[2], pose.adsPos[2], ads);

    const baseRotX = THREE.MathUtils.lerp(pose.hipRot[0], pose.adsRot[0], ads);
    const baseRotY = THREE.MathUtils.lerp(pose.hipRot[1], pose.adsRot[1], ads);
    const baseRotZ = THREE.MathUtils.lerp(pose.hipRot[2], pose.adsRot[2], ads);

    anim.position.set(
      baseX + swayX + bobX,
      baseY + swayY + bobY + reloadDropY + recY,
      baseZ + recZ
    );
    anim.rotation.set(
      baseRotX + recPitch + reloadTiltX - swayY * 1.4,
      baseRotY + recYaw - swayX * 1.6,
      baseRotZ + recRoll + reloadTiltZ - swayX * 1.2
    );

    // Muzzle flash + emitter charge glow
    const flash = THREE.MathUtils.clamp(live.muzzleFlash, 0, 1);
    const showFlash = flash > 0.03;
    model.muzzleFlashGroup.visible = showFlash;
    if (showFlash) {
      const s = 0.65 + flash * 0.85;
      model.muzzleFlashGroup.scale.set(s, s, 0.8 + flash * 0.9);
      model.muzzleFlashGroup.rotation.z = (t * 47) % (Math.PI * 2);
    }

    // Pulse emissive rails subtly when firing
    const emitBoost = live.isFiring ? 3.2 + Math.sin(t * 40) * 0.6 : 1.9 + flash * 1.8;
    for (let i = 0; i < model.emissiveMaterials.length; i++) {
      model.emissiveMaterials[i].emissiveIntensity = emitBoost;
    }
  });

  return React.createElement(
    'group',
    { ref: cameraRigRef },
    React.createElement(
      'group',
      { ref: animGroupRef },
      React.createElement('primitive', { object: allModels.rootGroup })
    )
  );
});
