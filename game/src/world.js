// Deterministic valley: river, town, runway, ridge and the ring courses.
export const RUNWAY = { x: 0, z0: -420, z1: 420, halfWidth: 34, heading: 0 };

function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function riverCenterX(z) {
  return -520 + Math.sin(z * 0.0016) * 260 + Math.sin(z * 0.0042) * 70;
}

export function terrainHeight(x, z) {
  const ridge = Math.max(0, (Math.abs(x) - 1050) / 900);
  let h = 26
    + Math.sin(x * 0.0018 + 1.7) * 34
    + Math.cos(z * 0.0015 - 0.6) * 30
    + Math.sin((x + z) * 0.0009) * 22
    + ridge * ridge * 620
    + Math.max(0, (-z - 1500) / 1100) ** 2 * 380;
  const riverD = Math.abs(x - riverCenterX(z));
  if (riverD < 150) h = Math.min(h, 6 + riverD * 0.12);
  const townD = Math.hypot(x - 430, z - 260);
  if (townD < 430) h = h * (townD / 430) + 18 * (1 - townD / 430);
  const stripD = Math.max(Math.abs(x - RUNWAY.x) - RUNWAY.halfWidth, Math.abs(z) - 560);
  if (stripD < 260) {
    const t = Math.max(0, stripD / 260);
    h = h * t + 14 * (1 - t);
  }
  return Math.max(2, h);
}

export function isWater(x, z) {
  return Math.abs(x - riverCenterX(z)) < 78 && terrainHeight(x, z) < 16;
}

export function buildTown() {
  const houses = [];
  for (let i = 0; i < 64; i++) {
    const gx = 250 + (i % 8) * 52 + hash2(i, 3) * 22;
    const gz = 70 + Math.floor(i / 8) * 56 + hash2(i, 7) * 24;
    houses.push({ x: gx, z: gz, w: 26 + hash2(i, 11) * 20, d: 24 + hash2(i, 13) * 18, h: 20 + hash2(i, 17) * 34, hue: hash2(i, 19) });
  }
  houses.push({ x: 430, z: 300, w: 34, d: 34, h: 118, hue: 0.15, tower: true });
  houses.push({ x: 350, z: 180, w: 54, d: 40, h: 42, hue: 0.6, tower: false });
  return houses;
}

export function buildTrees() {
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const x = -1900 + hash2(i, 23) * 3800;
    const z = -2100 + hash2(i, 29) * 4400;
    if (Math.abs(x) < 150 && Math.abs(z) < 700) continue;
    if (Math.hypot(x - 430, z - 260) < 330) continue;
    if (isWater(x, z)) continue;
    trees.push({ x, z, s: 0.8 + hash2(i, 31) * 0.9 });
  }
  return trees;
}

export function buildTurbines() {
  const list = [];
  for (let i = 0; i < 9; i++) {
    list.push({ x: -1250 + i * 40, z: -900 + i * 260, phase: i * 0.9 });
    list.push({ x: 1320 - i * 30, z: -700 + i * 240, phase: i * 1.3 });
  }
  return list;
}

// A flowing course: rings sweep over river, town and ridge, never in a straight line.
export function buildRingCourse(count, seed = 1) {
  const rings = [];
  let heading = 0.12 * seed;
  let x = 0, z = -40, y = 210;
  for (let i = 0; i < count; i++) {
    const turn = Math.sin(i * 1.35 + seed * 2.1) * 0.62;
    heading += turn * 0.55;
    const step = 430 + (i % 3) * 70;
    x += Math.sin(heading) * step;
    z += Math.cos(heading) * step;
    x = Math.max(-1250, Math.min(1250, x));
    if (z > 2300) { heading = Math.PI + Math.sin(i) * 0.4; z = 2300; }
    y = Math.max(150, Math.min(520, 250 + Math.sin(i * 1.9 + seed) * 150));
    rings.push({ x, y, z, r: 52, heading, done: false, index: i });
  }
  return rings;
}

export function buildCargoPads(count) {
  const spots = [
    { x: 430, z: 620 }, { x: -420, z: 1050 }, { x: 620, z: 1420 },
    { x: -260, z: 1750 }, { x: 180, z: 2050 },
  ];
  return spots.slice(0, count).map((s, i) => ({ ...s, r: 85, done: false, index: i }));
}

export function buildClouds() {
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: -2400 + hash2(i, 41) * 4800,
      y: 620 + hash2(i, 43) * 420,
      z: -2400 + hash2(i, 47) * 5200,
      s: 130 + hash2(i, 53) * 220,
    });
  }
  return clouds;
}

export function formatHeading(rad) {
  let deg = Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360);
  return String(deg === 0 ? 360 : deg).padStart(3, "0");
}
