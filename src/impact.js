// Shared by simulation, physical fragments, lighting and VFX. The fallback
// is used in headless tests. In a rendered game both passes read the height
// of the same triangle even on the diagonal of a displaced terrain cell.
import { height, rnd, clamp, TAU, damp, course } from './common.js';
let map;
export function bindTerrain(values) {
  map = values;
}
export function surfaceAt(x, z) {
  if (!map || x <= -110 || x >= 110 || z <= -110 || z >= 466) return height(x, z);
  const px = ((x + 110) * 720) / 220,
    pz = ((z + 110) * 1920) / 576;
  const i = Math.floor(px),
    j = Math.floor(pz),
    b = j * 721 + i;
  const u = px - i,
    v = pz - j;
  return u + v < 1
    ? map[b] * (1 - u - v) + map[b + 1] * u + map[b + 721] * v
    : map[b + 722] * (u + v - 1) + map[b + 1] * (1 - v) + map[b + 721] * (1 - u);
}
export const perStack = 16;
export function rain(g, spent, targets) {
  const p = g.p,
    count = spent * perStack;
  const startAngle = Math.random() * TAU;
  for (let i = 0; i < count; i++) {
    const n = i % perStack,
      tier = Math.floor(i / perStack);
    const final = i === count - 1,
      prime = final || n === 11 || n === 4;
    const track =
      targets.length && (n === 0 || n === 6 || n === 9 || n === 13 || final)
        ? targets[(i * 7 + tier) % targets.length]
        : null;
    const sector = n % 4;
    const arc =
      sector === 1
        ? rnd(-1.24, -0.39)
        : sector === 2
          ? rnd(0.38, 1.21)
          : sector === 3
            ? rnd(-0.48, 0.48)
            : TAU * ((startAngle + i * 0.6180339887) % 1);
    const angle = p.yaw + arc;
    const r = sector === 3 ? rnd(21, 54) : sector === 0 ? rnd(8, 31) : rnd(13, 44);
    let x = p.x + Math.sin(angle) * r,
      z = p.z - Math.cos(angle) * r;
    if (track) {
      x = track.x + rnd(-2.61, 2.61);
      z = track.z + rnd(-2.61, 2.61);
    } else if (g.road) {
      z = clamp(z, -52, 448);
      x = clamp(x, course(z) - 34, course(z) + 34);
    } else {
      let d = Math.hypot(x, z);
      if (d > 68) {
        x *= 68 / d;
        z *= 68 / d;
      }
    }
    const radius = final ? 2.63 : prime ? rnd(1.39, 1.93) : rnd(0.57, 1.14);
    // Stagger four advancing waves. Aim the initial contrails back into the
    // source vortex so nearby entries converge yet their impacts stay spread.
    const t = Math.atan2(x - p.x, p.z - z);
    const H = prime ? rnd(47, 69) : rnd(29, 49);
    const offset = -(x - p.x) * 0.36 + rnd(-6.7, 6.7) + 4.2 * Math.cos(t);
    const drift = -(z - p.z) * 0.24 - 6.44 + rnd(-3, 3);
    const delay = tier * 0.567 + n * 0.033 + (final ? 0.202 : 0);
    g.meteors.push({
      x,
      z,
      y: surfaceAt(x, z),
      age: -delay,
      track: track || null,
      dur: final ? 1.34 : prime ? rnd(1.04, 1.34) : rnd(0.713, 1.12),
      tilt: offset,
      drift,
      H,
      radius,
      prime,
      final,
      impact: final ? 12.5 : prime ? 8.15 : 5.75,
      spin: i * 2.39996,
    });
  }
}
export function position(m) {
  const f = clamp(1 - m.age / m.dur),
    u = f * (1.39 - 0.39 * f);
  return { x: m.x + m.tilt * u, y: m.y + u * m.H + m.radius * 0.75, z: m.z + u * m.drift, f };
}
export function advanceMeteor(m, dt) {
  const old = m.age;
  m.age += dt;
  if (m.age < 0) return false;
  if (m.track && !m.track.dead && m.age < m.dur * 0.35) {
    m.x = damp(m.x, m.track.x, 6, dt);
    m.z = damp(m.z, m.track.z, 6, dt);
    m.y = surfaceAt(m.x, m.z);
  }
  const b = position(m);
  if (b.y - 0.75 * m.radius > surfaceAt(b.x, b.z) + 0.001 && m.age < m.dur) return false;
  // Back up to the first contact within this step. Even when the target has
  // moved behind a crest, sparks and damage use the actual collision point.
  let left = Math.max(old, 0),
    right = Math.min(m.age, m.dur);
  for (let i = 0; i < 7; i++) {
    m.age = 0.5 * (left + right);
    const q = position(m);
    if (q.y - m.radius * 0.75 <= surfaceAt(q.x, q.z) + 0.001) right = m.age;
    else left = m.age;
  }
  m.age = right;
  const p = position(m);
  m.x = p.x;
  m.z = p.z;
  m.y = surfaceAt(p.x, p.z);
  return true;
}
export function fracture(a, dt) {
  if (!dt || a.rest) return;
  const drag = Math.exp(-(a.b ? 0.77 : 1.34) * dt);

  a.dx *= drag;
  a.dz *= drag;
  a.dy -= dt * (a.b ? 24 : 17);
  a.x += a.dx * dt;
  a.y += a.dy * dt;
  a.z += a.dz * dt;
  const w = a.b ? a.w * 1.47 : 0.023;
  const floor = surfaceAt(a.x, a.z) + w;
  if (a.y > floor) return;
  const dx = surfaceAt(a.x - 0.085, a.z) - surfaceAt(a.x + 0.085, a.z);
  const dz = surfaceAt(a.x, a.z - 0.085) - surfaceAt(a.x, a.z + 0.085);
  const length = Math.hypot(dx, 0.17, dz) || 1;
  const nx = dx / length,
    ny = 0.17 / length,
    nz = dz / length;
  const dot = Math.min(0, nx * a.dx + ny * a.dy + nz * a.dz);
  const force = (a.b ? 1.42 : 1.29) * dot;
  a.y = floor;
  a.dx = (a.dx - force * nx) * 0.66;
  a.dy = (a.dy - force * ny) * 0.78;
  a.dz = (a.dz - force * nz) * 0.66;
  a.bounces = (a.bounces || 0) + 1;
  if (a.bounces >= 3 || Math.abs(dot) < 0.4) {
    a.rest = true;
    a.dur = Math.min(a.dur, a.t + (a.b ? 0.46 : 0.098));
  }
}
