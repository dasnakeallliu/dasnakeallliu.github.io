import type { PlanetId } from './planets';

export interface PlanetIntro {
  subtitle: string;
  overview: string;
  atmosphere: string;
  structure: string;
  moonsAndRings: string;
  metrics: {
    gravity: string;
    dayLength: string;
    moons: string;
    escapeVelocity: string;
  };
  highlights: string[];
}

export const PLANET_ENCYCLOPEDIA: Partial<Record<PlanetId, PlanetIntro>> = {
  mercury: {
    subtitle: 'THE SWIFT INNERMOST WORLD',
    overview:
      'Mercury is the smallest and innermost planet in the Solar System, completing an orbit around the Sun in just 88 Earth days. Despite its proximity to the Sun, it is not the hottest planet—without a thick atmosphere to trap heat, temperatures swing wildly between scorching days and freezing nights.',
    atmosphere:
      'Virtually airless, surrounded only by an ultra-thin exosphere of oxygen, sodium, hydrogen, helium, and potassium atoms blasted off the surface by solar wind and micrometeoroids.',
    structure:
      'An unusually massive iron-rich metallic core accounts for roughly 85% of the planet’s radius, wrapped in a thin silicate mantle and a heavily cratered rocky crust.',
    moonsAndRings: '0 natural moons and no planetary ring system.',
    metrics: {
      gravity: '3.7 m/s²',
      dayLength: '58.6 EARTH DAYS',
      moons: '0',
      escapeVelocity: '4.25 KM/S',
    },
    highlights: [
      'Caloris Basin: one of the largest impact craters in the Solar System at ~1,550 km wide.',
      'Water ice persists inside permanently shadowed craters near the north and south poles.',
      'Locked in a 3:2 spin-orbit resonance—rotating three times for every two orbits around the Sun.',
    ],
  },
  venus: {
    subtitle: 'EARTH’S SHROUDED TWIN',
    overview:
      'Venus is similar to Earth in size, mass, and bulk composition, yet evolved into the hottest planet in the Solar System. A dense, runaway greenhouse atmosphere traps thermal radiation so effectively that surface temperatures exceed the melting point of lead.',
    atmosphere:
      '96.5% carbon dioxide and 3.5% nitrogen with opaque cloud decks of sulfuric acid droplets. Surface atmospheric pressure is ~92 times Earth’s—comparable to being 900 meters underwater.',
    structure:
      'A rocky terrestrial world with a central iron core, rocky mantle, and vast volcanic plains dotted with thousands of shield volcanoes and highland plateaus.',
    moonsAndRings: '0 natural moons and no planetary ring system.',
    metrics: {
      gravity: '8.87 m/s²',
      dayLength: '243 EARTH DAYS (RETROGRADE)',
      moons: '0',
      escapeVelocity: '10.36 KM/S',
    },
    highlights: [
      'Rotates backward (retrograde) so slowly that a Venusian sidereal day is longer than its 225-day year.',
      'Maxwell Montes rises ~11 km above mean planetary radius—higher than Mount Everest.',
      'Brightest natural object in Earth’s night sky after the Moon due to its highly reflective cloud cover.',
    ],
  },
  saturn: {
    subtitle: 'THE RINGED GAS GIANT',
    overview:
      'Saturn is the second-largest planet in the Solar System and famous for its dazzling, expansive ring system. Composed predominantly of hydrogen and helium, Saturn has the lowest mean density of any planet—less dense than liquid water.',
    atmosphere:
      'Banded hydrogen (~96%) and helium (~3%) clouds with trace ammonia and methane, sculpted by ferocious jet streams reaching 1,800 km/h and a persistent hexagonal jet stream at its north pole.',
    structure:
      'Lacks a solid surface; transitions inward from molecular hydrogen gas to liquid metallic hydrogen surrounding a dense core of rock, ice, and heavy elements.',
    moonsAndRings:
      '146+ confirmed moons—including Titan (with a thick nitrogen atmosphere and liquid methane lakes) and Enceladus (with subsurface water geysers)—plus icy rings spanning ~282,000 km.',
    metrics: {
      gravity: '10.44 m/s²',
      dayLength: '10H 33M',
      moons: '146+',
      escapeVelocity: '35.5 KM/S',
    },
    highlights: [
      'Its iconic main rings are made of billions of water-ice particles, yet average only ~10–30 meters thick.',
      'The north polar hexagon is a stable six-sided atmospheric wave nearly 30,000 km across.',
      'Titan is the only moon in the Solar System known to possess a dense atmosphere and surface liquid seas.',
    ],
  },
  uranus: {
    subtitle: 'THE TILTED ICE GIANT',
    overview:
      'Uranus is the seventh planet from the Sun and the first discovered with a telescope (1781). Unlike the gas giants Jupiter and Saturn, most of Uranus’s mass is a hot, dense fluid of icy materials—water, methane, and ammonia—above a small rocky core.',
    atmosphere:
      'Hydrogen and helium with ~2.3% methane, which absorbs red sunlight and gives Uranus its calm cyan-blue hue. It records the coldest planetary atmospheric temperature in the Solar System (49 K).',
    structure:
      'A dense supercritical water-ammonia-methane ice mantle enclosing a silicate/iron-nickel core, generating an off-center, steeply tilted magnetic field.',
    moonsAndRings:
      '28 known moons named after characters from Shakespeare and Alexander Pope (including Titania, Oberon, and Miranda), plus 13 faint dark rings.',
    metrics: {
      gravity: '8.69 m/s²',
      dayLength: '17H 14M (RETROGRADE)',
      moons: '28',
      escapeVelocity: '21.3 KM/S',
    },
    highlights: [
      'Tilted at an extreme 97.8° axial tilt—effectively rolling around the Sun on its side.',
      'Each pole experiences roughly 42 continuous Earth years of sunlight followed by 42 years of darkness.',
      'Miranda features Verona Rupes, a ~20 km tall ice cliff—the tallest known cliff in the Solar System.',
    ],
  },
  neptune: {
    subtitle: 'THE WIND-SWEPT OUTER GIANT',
    overview:
      'Neptune is the eighth and farthest major planet from the Sun, discovered in 1846 through mathematical prediction before it was seen in a telescope. Driven by strong internal heat, this deep-blue ice giant hosts the fastest sustained winds in the Solar System.',
    atmosphere:
      'Hydrogen, helium, and methane with high-altitude cirrus-like methane ice clouds and supersonic winds exceeding 2,100 km/h across dynamic storm bands.',
    structure:
      'Similar to Uranus: a thick, electrically conductive mantle of hot, pressurized water, ammonia, and methane ices surrounding an Earth-sized rocky core.',
    moonsAndRings:
      '16 known moons dominated by Triton—a geologically active icy world with nitrogen geysers orbiting backward—plus 5 faint dusty rings and ring arcs.',
    metrics: {
      gravity: '11.15 m/s²',
      dayLength: '16H 06M',
      moons: '16',
      escapeVelocity: '23.5 KM/S',
    },
    highlights: [
      'Radiates more than twice as much internal heat as it receives from the distant Sun.',
      'Completes one full orbit around the Sun every 164.8 Earth years (completed its first full orbit since discovery in 2011).',
      'Triton’s retrograde orbit indicates it is a captured Kuiper Belt object similar to Pluto.',
    ],
  },
};
