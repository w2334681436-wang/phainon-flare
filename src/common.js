export const TAU = Math.PI * 2,
  PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, u) => a + (b - a) * u;
// Bound a single mouse-look event so pointer-lock reacquisition or a browser
// delta spike cannot spin the camera. Normal motion remains unmodified.
export function safeMouseDelta(dx,dy,sensitivity=100){
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>240||Math.abs(dy)>240)return null;
  const coeff=.00244*Math.min(260,Math.max(1,Number(sensitivity)||100))/100;
  const angle=Math.hypot(dx,dy)*coeff;
  if(angle<=.14||angle===0)return [dx,dy];
  const scale=.14/angle;
  return [dx*scale,dy*scale];
}
export const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  damp = (a, b, s, dt) => lerp(a, b, 1 - Math.exp(-s * dt));
export const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)),
  rnd = (a, b) => lerp(a, b, Math.random());
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  angle = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
export function seed(n) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export const arena = 90;
export const span = 80,
  terminus = 11,
  trailHead = terminus + span * 5;
export const course = (z) =>
  smooth((z - 12) / 40) * (7.4 * Math.sin((z - 11) * 0.037) + 3.3 * Math.sin(0.079 * z));
export const trailStart = (i) => trailHead - span * i;
const craters = [
  [-9, 4, 4.8, 1.2],
  [7, -8, 4.2, 1.3],
  [-3, -15, 5, 0.9],
  [11, 8, 6.5, 1.1],
  [-18, -10, 3.8, 1.1],
  [-12, 17, 5, 1.5],
  [19, -5, 5, 0.95],
  [1, 21, 5, 1.15],
  [1, 2, 3, 0.58],
];
export function height(x, z) {
  const d = x * x + z * z,
    t = Math.min(1, d / 1300);
  let h =
    0.18 * Math.sin(0.48 * x + 0.7) * Math.cos(z * 0.44) +
    0.11 * Math.sin(x * 0.75 + z * 0.52) +
    0.26 * Math.cos(x * 0.28 + z * 0.1) +
    0.22 * Math.sin(z * 0.33 - x * 0.12);
  h += t * (0.44 * Math.cos(x * 0.7 + z * 0.41) + 0.28 * Math.sin(z * 0.57 - x * 0.81));
  for (let i = 0; i < craters.length; i++) {
    const [a, b, r, k] = craters[i],
      q = ((x - a) ** 2 + (z - b) ** 2) / (r * r);
    if (q < 2.25) h += k * (0.28 * Math.exp(-10 * (q - 1) ** 2) - 0.88 * Math.max(1 - q, 0) ** 2);
  }
  const r = Math.sqrt(d),
    a = Math.atan2(x, z);
  // Volcanic rim, cut by several ridges that run down into the crater.
  const shelf = smooth((r - 52 + 4 * Math.sin(6 * a) + 2 * Math.cos(a * 13)) / 34);
  const weathered = smooth((r - 28) / 31);
  h +=
    weathered *
    (0.5 * Math.cos(x * 0.21 + z * 0.081) +
      0.37 * Math.sin(z * 0.38 - x * 0.16) +
      0.15 * Math.sin(z * 0.91 + x * 0.11));
  h += shelf * (10.4 + 2.6 * Math.cos(5 * a) - 1.43 * Math.sin(9 * a) + 0.77 * Math.sin(x * 0.28 - z * 0.19));
  h += shelf * 0.52 * Math.sin(17 * a + r * 0.35);
  if (z > 15) {
    const lane = x - course(z),
      w = Math.abs(lane),
      k = smooth((z - 15) / 38);
    const ridge = smooth((w - 21 + Math.sin(0.21 * z) * 3.7) / 29);
    const ash = smooth((w - 54) / 36);
    const face = z * 0.156 + lane * 0.088;
    let valley =
      0.96 * Math.sin(z * 0.145) +
      0.47 * Math.cos(face * 1.93) +
      0.19 * Math.sin(x * 0.71 + z * 0.44) +
      0.074 * Math.cos(z * 1.34 - lane * 0.57) +
      0.22 * Math.sin(lane * 0.4 + z * 0.245);
    // Tilted, broken shelves and the heaved rim of a chain of impact basins.
    valley +=
      ridge * (7.9 + 2.55 * Math.sin(z * 0.229 + lane * 0.21) + 1.66 * Math.cos(w * 0.63 + z * 0.11)) +
      ash * (7.4 + 4.3 * Math.cos(z * 0.196) + 1.93 * Math.sin(w * 0.5 + z * 0.28));
    const ci = Math.round(z / 19),
      cz = z - ci * 19;
    const cx = lane - 6.8 * Math.sin(ci * 7.2),
      d2 = (cx * cx + 0.83 * cz * cz) / (19 + 10 * Math.sin(ci * 1.8));
    if (d2 < 2.6) valley += 0.53 * Math.exp(-6.3 * (d2 - 1) ** 2) - 1.69 * Math.max(0, 1 - d2) ** 2;
    h = lerp(h, valley, k);
  }
  return h;
}
export const foes = {
  hound: {
    name: '猎袭体',
    hp: 55,
    spd: 4.9,
    r: 0.62,
    h: 1.12,
    reach: 2.5,
    damage: 10,
    cd: 1.8,
    wind: 0.52,
  },
  guard: {
    name: '黑潮战士',
    hp: 94,
    spd: 2.85,
    r: 0.69,
    h: 2.28,
    reach: 3.25,
    damage: 14,
    cd: 2,
    wind: 0.69,
  },
  fly: { name: '飞翼体', hp: 60, spd: 3.68, r: 0.64, h: 2.3, reach: 13, damage: 10, cd: 3.6, wind: 0.9 },
  brute: {
    name: '重甲体',
    hp: 215,
    spd: 2.35,
    r: 1.14,
    h: 3.48,
    reach: 4.25,
    damage: 21,
    cd: 2.8,
    wind: 1.04,
  },
  mage: {
    name: '咏咒者',
    hp: 120,
    spd: 2.7,
    r: 0.7,
    h: 2.8,
    reach: 17,
    damage: 15,
    cd: 3.75,
    wind: 1.27,
  },
  spider: {
    name: '潜袭体',
    hp: 44,
    spd: 5.4,
    r: 0.54,
    h: 0.85,
    reach: 2.12,
    damage: 8,
    cd: 1.95,
    wind: 0.42,
  },
  boss: {
    name: '焚风',
    hp: 21600,
    spd: 4.7,
    r: 1.88,
    h: 6.52,
    reach: 7.4,
    damage: 25,
    cd: 1,
    wind: 1,
  },
};
