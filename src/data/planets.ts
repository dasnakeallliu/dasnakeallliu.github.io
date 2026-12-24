export type PlanetId =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export type SectorStatus = 'ACTIVE' | 'STANDBY' | 'UNASSIGNED';

export interface PlanetConfig {
  id: PlanetId;
  name: string;
  sectorCode: string;
  destinationLabel: string;
  status: SectorStatus;
  route: string;
  /**
   * Optional external URL. If set, clicking this body and completing the
   * warp dive-in animation will redirect the browser to this URL instead
   * of opening the internal sector page.
   */
  externalUrl?: string;
  accentColor: string;
  orbitRadius: number;
  size: number;
  orbitSpeed: number;
  rotationSpeed: number;
  axialTilt: number;
  initialAngle: number;
  textureFile: string;
  hasClouds?: boolean;
  hasMoon?: boolean;
  ringType?: 'saturn' | 'uranus';
  telemetry: {
    classification: string;
    meanDistance: string;
    orbitalPeriod: string;
    surfaceTemp: string;
    radiusKm: string;
  };
}

export const PLANETS: PlanetConfig[] = [
  {
    id: 'sun',
    name: 'SUN',
    sectorCode: 'SOL-00',
    destinationLabel: 'ABOUT ME',
    status: 'STANDBY',
    route: '/sun',
    accentColor: '#ff9f1c',
    orbitRadius: 0,
    size: 2.35,
    orbitSpeed: 0,
    rotationSpeed: 0.08,
    axialTilt: 0.12,
    initialAngle: 0,
    textureFile: '2k_sun.jpg',
    telemetry: {
      classification: 'G2V MAIN-SEQUENCE STAR',
      meanDistance: '0.00 AU',
      orbitalPeriod: '230M YR (GALACTIC)',
      surfaceTemp: '5,778 K',
      radiusKm: '696,340 KM',
    },
  },
  {
    id: 'mercury',
    name: 'MERCURY',
    sectorCode: 'SOL-01',
    destinationLabel: 'PLANETARY DOSSIER',
    status: 'STANDBY',
    route: '/mercury',
    accentColor: '#c4b5fd',
    orbitRadius: 4.5,
    size: 0.38,
    orbitSpeed: 0.11,
    rotationSpeed: 0.12,
    axialTilt: 0.03,
    initialAngle: 0.6,
    textureFile: '2k_mercury.jpg',
    telemetry: {
      classification: 'TERRESTRIAL // CLASS-B',
      meanDistance: '0.39 AU',
      orbitalPeriod: '88.0 DAYS',
      surfaceTemp: '440 K',
      radiusKm: '2,439 KM',
    },
  },
  {
    id: 'venus',
    name: 'VENUS',
    sectorCode: 'SOL-02',
    destinationLabel: 'PLANETARY DOSSIER',
    status: 'STANDBY',
    route: '/venus',
    accentColor: '#ffbe76',
    orbitRadius: 6.4,
    size: 0.62,
    orbitSpeed: 0.075,
    rotationSpeed: -0.07,
    axialTilt: 3.09,
    initialAngle: 2.1,
    textureFile: '2k_venus_atmosphere.jpg',
    telemetry: {
      classification: 'TERRESTRIAL // CLASS-N',
      meanDistance: '0.72 AU',
      orbitalPeriod: '224.7 DAYS',
      surfaceTemp: '737 K',
      radiusKm: '6,051 KM',
    },
  },
  {
    id: 'earth',
    name: 'EARTH',
    sectorCode: 'SOL-03',
    destinationLabel: 'MINECRAFT PROJECTS',
    status: 'ACTIVE',
    route: '/earth',
    accentColor: '#38bdf8',
    orbitRadius: 8.7,
    size: 0.72,
    orbitSpeed: 0.055,
    rotationSpeed: 0.18,
    axialTilt: 0.41,
    initialAngle: 4.2,
    textureFile: '2k_earth_daymap.jpg',
    hasClouds: true,
    hasMoon: true,
    telemetry: {
      classification: 'TERRESTRIAL // CLASS-M',
      meanDistance: '1.00 AU',
      orbitalPeriod: '365.25 DAYS',
      surfaceTemp: '288 K',
      radiusKm: '6,371 KM',
    },
  },
  {
    id: 'mars',
    name: 'MARS',
    sectorCode: 'SOL-04',
    destinationLabel: 'MARS BASE FPS RANGE',
    status: 'ACTIVE',
    route: '/mars',
    accentColor: '#f87171',
    orbitRadius: 11.1,
    size: 0.52,
    orbitSpeed: 0.04,
    rotationSpeed: 0.17,
    axialTilt: 0.44,
    initialAngle: 5.5,
    textureFile: '2k_mars.jpg',
    telemetry: {
      classification: 'TERRESTRIAL // CLASS-K',
      meanDistance: '1.52 AU',
      orbitalPeriod: '687.0 DAYS',
      surfaceTemp: '210 K',
      radiusKm: '3,389 KM',
    },
  },
  {
    id: 'jupiter',
    name: 'JUPITER',
    sectorCode: 'SOL-05',
    destinationLabel: 'OTHER PROJECTS',
    status: 'ACTIVE',
    route: '/jupiter',
    accentColor: '#fbbf24',
    orbitRadius: 17.5,
    size: 1.48,
    orbitSpeed: 0.022,
    rotationSpeed: 0.3,
    axialTilt: 0.05,
    initialAngle: 1.15,
    textureFile: '2k_jupiter.jpg',
    telemetry: {
      classification: 'GAS GIANT // CLASS-J',
      meanDistance: '5.20 AU',
      orbitalPeriod: '11.86 YRS',
      surfaceTemp: '165 K',
      radiusKm: '69,911 KM',
    },
  },
  {
    id: 'saturn',
    name: 'SATURN',
    sectorCode: 'SOL-06',
    destinationLabel: 'PLANETARY DOSSIER',
    status: 'STANDBY',
    route: '/saturn',
    accentColor: '#f5d08a',
    orbitRadius: 22.0,
    size: 1.2,
    orbitSpeed: 0.015,
    rotationSpeed: 0.26,
    axialTilt: 0.47,
    initialAngle: 3.3,
    textureFile: '2k_saturn.jpg',
    ringType: 'saturn',
    telemetry: {
      classification: 'GAS GIANT // CLASS-J',
      meanDistance: '9.58 AU',
      orbitalPeriod: '29.45 YRS',
      surfaceTemp: '134 K',
      radiusKm: '58,232 KM',
    },
  },
  {
    id: 'uranus',
    name: 'URANUS',
    sectorCode: 'SOL-07',
    destinationLabel: 'PLANETARY DOSSIER',
    status: 'STANDBY',
    route: '/uranus',
    accentColor: '#67e8f9',
    orbitRadius: 26.2,
    size: 0.86,
    orbitSpeed: 0.01,
    rotationSpeed: -0.2,
    axialTilt: 1.71,
    initialAngle: 5.05,
    textureFile: '2k_uranus.jpg',
    ringType: 'uranus',
    telemetry: {
      classification: 'ICE GIANT // CLASS-T',
      meanDistance: '19.2 AU',
      orbitalPeriod: '84.0 YRS',
      surfaceTemp: '76 K',
      radiusKm: '25,362 KM',
    },
  },
  {
    id: 'neptune',
    name: 'NEPTUNE',
    sectorCode: 'SOL-08',
    destinationLabel: 'PLANETARY DOSSIER',
    status: 'STANDBY',
    route: '/neptune',
    accentColor: '#60a5fa',
    orbitRadius: 29.8,
    size: 0.84,
    orbitSpeed: 0.0075,
    rotationSpeed: 0.22,
    axialTilt: 0.49,
    initialAngle: 2.6,
    textureFile: '2k_neptune.jpg',
    telemetry: {
      classification: 'ICE GIANT // CLASS-T',
      meanDistance: '30.1 AU',
      orbitalPeriod: '164.8 YRS',
      surfaceTemp: '72 K',
      radiusKm: '24,622 KM',
    },
  },
];

export const PLANET_BY_ID: Record<PlanetId, PlanetConfig> = PLANETS.reduce(
  (acc, planet) => {
    acc[planet.id] = planet;
    return acc;
  },
  {} as Record<PlanetId, PlanetConfig>
);
