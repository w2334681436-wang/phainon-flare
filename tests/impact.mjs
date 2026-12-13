// Exercise the same field interpolation, update and impact code used by WebGL.
import { seed, height, dist, course } from '../src/common.js';
import { surfaceAt, bindTerrain, perStack, rain, advanceMeteor, position, fracture } from '../src/impact.js';
import assert from 'node:assert/strict';
const random = seed(42152);
Math.random = random;
const field = new Float32Array(721 * 1921);
const X = (i) => (i * 220) / 720 - 110,
  Z = (j) => (j * 576) / 1920 - 110;
for (let z = 0; z <= 1920; z++)
  for (let x = 0; x <= 720; x++)
    field[z * 721 + x] = 0.29 * Math.sin(0.34 * x + 0.05 * z) + 0.44 * Math.cos(0.23 * z);
bindTerrain(field);
for (let k = 0; k < 2500; k++) {
  const i = 3 + Math.floor(random() * 714),
    j = 3 + Math.floor(random() * 1914),
    u = random(),
    v = random(),
    start = i + j * 721;
  const a = field[start],
    b = field[start + 1],
    c = field[start + 721],
    d = field[start + 722];
  const y = u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  assert(Math.abs(y - surfaceAt(X(i + u), Z(j + v))) < 1e-5);
}
console.log('PASS surface interpolation | 2500 points across both triangles');
const hill = new Float32Array(field.length);
for (let i = 380; i <= 420; i++) for (let j = 290; j <= 410; j++) hill[i + 721 * j] = 18;
bindTerrain(hill);
for (let rate of [30, 50, 90, 144]) {
  const m = { x: 0, y: 0, z: 0, radius: 1, dur: 1, age: 0, H: 32, tilt: 26, drift: 0 };
  for (let n = 0; n < rate + 2; n++) {
    if (advanceMeteor(m, 1 / rate)) break;
  }
  assert(Math.abs(m.x - 14.625) < 0.013 && Math.abs(m.y - 18) < 1e-5 && m.age < 0.8);
}
console.log('PASS intercepted by ridge instead of landing beyond it | 30, 50, 90 and 144 Hz');
bindTerrain(field);
let n = 0,
  stopped = 0,
  far = 0,
  last = 0;
for (const rate of [30, 50, 60, 90, 120, 144])
  for (const road of [true, false])
    for (let count = 1; count <= 4; count++)
      for (let k = 0; k < 4; k++) {
        const z = road ? 340 : 9,
          p = { x: course(z), y: 4, z, yaw: 0 };
        const g = { meteors: [], road, p };
        const track = { x: 2, z: z - 20, dead: 0 };
        rain(g, count, [track]);
        assert.equal(g.meteors.length, perStack * count);
        assert.equal(g.meteors.filter((m) => m.final).length, 1);
        assert.equal(g.meteors.at(-1).impact, 12.5);
        if (count === 4) {
          assert(g.meteors.some((q) => q.x - p.x < -9));
          assert(g.meteors.some((q) => q.x - p.x > 9));
        }
        for (let m of g.meteors) {
          const start = position(m);
          assert(start.y - m.y >= 29);
          far = Math.max(far, dist(p, m));
          last = Math.max(last, -m.age + m.dur);
          let impact = false;
          for (let i = 0; i < 5 * rate; i++) {
            track.x = 2 + 0.67 * Math.sin(i / rate);
            if (advanceMeteor(m, 1 / rate)) {
              impact = true;
              break;
            }
            if (m.age > 0) {
              const q = position(m);
              assert(q.y - 0.75 * m.radius >= surfaceAt(q.x, q.z));
            }
          }
          assert(impact && Math.abs(m.y - surfaceAt(m.x, m.z)) < 0.0001);
          n++;
          const a = {
            x: m.x,
            y: m.y + 0.41,
            z: m.z,
            dx: 14 * random() - 7,
            dy: 13 * random(),
            dz: 22 * random() - 11,
            b: random() > 0.4,
            w: 0.11,
            t: 0,
            dur: 6,
          };
          for (let i = 0; i < 6 * rate && !a.rest; i++) {
            fracture(a, 1 / rate);
            a.t += 1 / rate;
            assert(a.y >= surfaceAt(a.x, a.z));
          }
          if (a.rest) stopped++;
        }
      }
assert.equal(stopped, n);
assert(far > 50);
assert(last < 4);
bindTerrain(null);
assert.equal(surfaceAt(0, 0), height(0, 0));
console.log('PASS full and partial salvos, rough ground, spread, fragment bounces and settling', {
  impacts: n,
  stopped,
  furthest: far,
  lastSeconds: last,
});
import { Battle } from '../src/game.js';
{
  let drops = 0;
  const g = new Battle((k) => {
    if (k === 'meteor') drops++;
  });
  g.start('story');
  g.skip();
  g.p.z = g.road.end;
  g.spawned = g.waveTotal;
  g.mobs = [];
  g.p.god = 17;
  rain(g, 4, []);
  g.step(1 / 90);
  assert.equal(g.state, 'breath');
  const held = g.p.god;
  for (let i = 0; i < 315; i++) {
    g.command('q');
    g.step(1 / 90);
  }
  assert.equal(g.state, 'breath');
  assert.equal(g.p.god, held);
  for (let i = 0; i < 57; i++) g.step(1 / 90, { z: 1 });
  assert.equal(g.wave, 1);
  assert.equal(drops, 64);
  assert.equal(g.meteors.length, 0);
  console.log('PASS between fronts | all 64 impacts before next wave, frozen timer and no recasts');
}
