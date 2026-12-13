import { Battle, traits } from '../src/game.js';
import { seed, height, course, angle } from '../src/common.js';
import { gridPattern } from '../src/patches.js';
import { deal } from '../src/blessings.js';
import assert from 'node:assert/strict';
Math.random = seed(81756);
for (let s of [1, 2, 4, 6, 10]) {
  let a = gridPattern(721, s),
    area = 0,
    border = new Set();
  for (let i = 0; i < a.length; i += 3) {
    const [[x, y], [u, v], [m, n]] = Array.from(a.slice(i, i + 3), (k) => [k % 721, Math.floor(k / 721)]);
    let cross = (v - y) * (m - x) - (u - x) * (n - y);
    assert(cross > 0);
    area += cross * 0.5;
    for (let j = 0; j < 3; j++) {
      let r = a[i + j];
      if (r % 721 === 0 || r % 721 === 60 || Math.floor(r / 721) === 0 || Math.floor(r / 721) === 60)
        border.add(r);
    }
  }
  assert.equal(area, 3600);
  assert.equal(border.size, 240);
}
console.log('PASS all five terrain levels have 240 identical boundary vertices and full, upward coverage');
for (let level of [0, 1, 2])
  for (let target of [0, 1, 4, 5, 7, 8, 11, 12])
    for (let rate of [30, 90]) {
      const events = [],
        g = new Battle((k, v) => {
          if (k === 'skyHit') events.push(v);
        });
      g.start('duel', level);
      if (rate === 30) g.skip();
      else {
        for (let j = 0; j < 550 && g.state === 'descent'; j++) {
          g.step(1 / rate);
          assert(g.boss.y > 11);
          if (j === 400) assert(g.p.y > 6);
        }
      }
      assert(g.clash.sky && g.p.y > 14);
      const b = g.boss;
      for (let n = 0; n < 2700 && (g.clash || g.fall); n++) {
        const d = g.clash;
        if (d) {
          g.command('dash');
          assert(g.clash === d);
          if (d.i < target && d.t >= (d.center-.02) * d.len && !d.contact) g.command(d.need);
          assert(g.boss.y > 9 && g.p.y > 11);
        }
        g.step(1 / rate, { fire: true, guard: true });
      }
      assert.equal(events.length, 12);
      assert.equal(g.airRecord.wins, target);
      assert.equal(g.airRecord.result, target >= 8 ? 1 : target <= 4 ? -1 : 0);
      assert(g.p.hp > 0 && g.state === 'boss' && !g.fall && !g.clash);
      assert.equal(b.max - b.hp, target * 280 + (target >= 8 ? 1350 : 0));
      assert.equal(g.p.max - g.p.hp, (12 - target) * [6, 9, 11][level] + (target <= 4 ? 32 : 0));
      assert(Math.abs(b.y - height(b.x, b.z)) < 0.001);
      assert(Math.abs(g.p.y - height(g.p.x, g.p.z) - 1.71) < 0.003);
    }
console.log(
  'PASS 48 aerial trials at 30/90 Hz, per-beat damage, held controls, skip, life and 4/5/7/8 thresholds',
);
let observed = new Set();
for (let trial = 0; trial < 120; trial++) {
  let g = new Battle();
  g.start('story');
  g.skip();
  for (let round = 0; round < 2; round++) {
    g.enter('boon');
    deal(g);
    const seen = new Set(g.choices);
    assert.equal(seen.size, 3);
    for (let i = 0; i < 3; i++) {
      let old = g.choices.slice();
      assert(g.redraw(i));
      assert(!g.redraw(i));
      assert(!seen.has(g.choices[i]));
      for (let j = 0; j < 3; j++) if (i !== j) assert.equal(old[j], g.choices[j]);
      seen.add(g.choices[i]);
    }
    for (let n of seen) {
      observed.add(n);
      assert(!g.boons.includes(n));
    }
    assert.equal(seen.size, 6);
    g.choose(g.choices[0]);
    assert.equal(g.boons.length, round + 1);
  }
}
assert.equal(observed.size, 12);
assert.equal(traits.length, 12);
{
  let g = new Battle();
  g.start('story');
  g.skip();
  g.boons = [6, 0];
  g.savePoint(1);
  g.p.hp = 1;
  g.damage(2000, null, false);
  assert.equal(g.p.hp, 100);
  assert.equal(g.p.inv, 3);
  assert(g.revived && g.saved.revived);
  g.p.energy = 12;
  g.command('god');
  assert.equal(g.p.hp, 170);
  g.retry();
  assert(g.revived);
  g.p.inv = 0;
  g.damage(2000, null, false);
  assert.equal(g.state, 'defeat');
  for (let t = 0; t < 310; t++) g.step(1 / 60);
  assert.equal(g.state, 'lost');
}
console.log(
  'PASS 240 independent deals, 720 single-slot redraws, twelve names, one resurrection and transformation healing',
);
{
  let g = new Battle();
  g.start('story');
  g.skip();
  for (let i = 0; i < 5; i++) {
    const p = g.p,
      r = g.road;
    p.x = course(r.end) + 3;
    p.z = r.end + 1.38;
    p.yaw = 0.21;
    p.pitch = 0.041;
    p.dash = 0.16;
    p.dashDir = 0;
    g.step(0.022, { z: 1, run: true });
    assert(p.z > r.end + 1);
    assert(r.burst > 0.6);
    g.mobs = [];
    g.spawned = g.waveTotal;
    p.dash = 0;
    p.z = r.end + 14;
    p.kx = p.kz = 0;
    for (let j = 0; j < 280; j++) g.step(1 / 60);
    assert.equal(g.state, 'breath');
    assert(r.open && r.breach > 4);
    assert.equal(g.wave, i);
    for (let k = 0; k < 402 && g.state === 'breath'; k++) {
      let { x, z, yaw, pitch } = p;
      g.step(1 / 60, { z: 1, run: true });
      assert(Math.hypot(p.x - x, p.z - z) < 0.25);
      assert(Math.abs(p.yaw - yaw) < 0.0001);
      assert(Math.abs(p.pitch - pitch) < 0.0001);
    }
    if (g.state === 'boon') g.choose(g.choices[0]);
    assert.equal(g.wave, i + 1);
  }
  assert.equal(g.state, 'descent');
  assert.equal(g.boons.length, 2);
}
console.log(
  'PASS dash stops behind wall, no timer transition, all five seams and two selections preserve position and camera',
);
{
  const g=new Battle();let entrances=0,cuts=0;
  g.onEntrance=()=>entrances++;
  g.beforeDescent=()=>cuts++;
  for(let i=0;i<3;i++){
    g.start('story');g.skip();g.skip();
    assert.equal(g.state,'wave');assert.equal(entrances,i+1);
  }
  g.wave=4;g.enter('breath');g.road.open=true;g.road.breach=2;g.p.z=g.road.end;
  g.advanceStory(0);
  assert.equal(cuts,1);assert.equal(g.state,'breath');
  g.descent();assert.equal(g.state,'descent');assert(g.boss);
  console.log('PASS entrance every fresh story and deferred descent hook');
}
function trial(which) {
  const g = new Battle();
  g.start('story', 1);
  g.skip();
  g.boons = [which];
  g.enhance();
  return g;
}
function damage(which, chain = 0, weak = false) {
  const g = trial(which),
    a = g.mobs[0];
  g.p.chain = chain;
  a.hp = weak ? 350 : 1000;
  a.max = 1000;
  const h = a.hp;
  g.hurt(a, 100, 0, g.p);
  return h - a.hp;
}
assert.equal(damage(1), 124);
assert.equal(damage(7, 0, true), 155);
assert.equal(damage(7), 100);
assert.equal(damage(8, 9), 118);
assert.equal(damage(8, 99), 130);
{
  const g = trial(2);
  g.p.energy = 12;
  g.command('god');
  assert.equal(g.p.ruin, 4);
  assert.equal(g.p.god, 25);
}
{
  const g = trial(3);
  g.command('q');
  g.step(1 / 90);
  assert(Math.abs(g.p.cd[0] - 3.96) < 0.0001);
  g.p.perfect = g.p.inv = 0.3;
  g.damage(10);
  assert.deepEqual(g.p.cd, [0, 0, 0]);
}
{
  const g = trial(4);
  assert.equal(g.p.hp, 260);
  g.p.inv = 0;
  g.damage(100, undefined, false);
  assert(Math.abs(260 - g.p.hp - 88 * g.diff[2]) < 0.01);
}
{
  const g = trial(5);
  assert.equal(g.p.dashMax, 3);
  g.command('dash');
  assert.equal(g.p.dashCD, 1.54);
}
{
  const g = trial(9),
    a = g.mobs[0];
  a.hp = a.max = 1000;
  g.bullets = [
    {
      x: a.x,
      z: a.z,
      y: a.y + 1,
      launch: a.y + 1,
      age: 0.124,
      vx: 0,
      vz: 1,
      golden: true,
      damage: 100,
      width: 1,
      hit: new Set(),
    },
  ];
  g.hazards(1 / 90);
  assert.equal(a.hp, 865);
}
{
  const g = trial(10);
  g.p.dashN = 1;
  g.p.perfect = g.p.inv = 0.3;
  g.damage(10);
  assert.equal(g.shadow, 5);
  assert.equal(g.p.dashN, 2);
}
{
  const g = trial(11);
  g.descent();
  g.skip();
  assert(Math.abs(g.clash.window / 0.174 - 1.35) < 1e-5);
  let dt = 1 / 90,
    t = 0;
  while (g.clash) {
    if (g.clash.t / g.clash.len > g.clash.center-.02) g.command(g.clash.need);
    g.step(dt);
    t += dt;
  }
  assert(t > 9 && t < 10.7);
  while (g.fall) g.step(dt);
  g.boss.clashCD = 0;
  g.p.cd = [2, 2, 2];
  g.blockStart(g.boss);
  let ground = 0;
  while (g.clash) {
    if (g.clash.t / g.clash.len > g.clash.center-.02) g.command(g.clash.need);
    g.step(dt);
    ground += dt;
  }
  assert.deepEqual(g.p.cd, [0, 0, 0]);
  assert(ground < 2.68);
  console.log(
    'PASS all twelve blessings, timed exchanges at 90 Hz',
    t.toFixed(3),
    's in sky,',
    ground.toFixed(3),
    's on ground',
  );
}
