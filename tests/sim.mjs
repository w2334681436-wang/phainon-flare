import { Battle, chapters } from '../src/game.js';
import { seed, dist, angle, clamp } from '../src/common.js';
import assert from 'node:assert/strict';
const dt = 1 / 60;
const count = chapters.reduce((s, t) => s + t[1].length, 0);
console.log(
  'Enemies',
  count,
  chapters.map((t) => t[1].length),
);
const story = (difficulty, mode, serial) => {
  Math.random = seed(100 + serial);
  let events = {},
    moves = [],
    turns = [],
    retries = 0;
  const g = new Battle((k, data) => {
    events[k] = (events[k] || 0) + 1;
    if (k === 'bossTell') moves.push(data.move);
    if (k === 'state') turns.push([data.state, Math.round(g.elapsed)]);
  });
  g.start(mode, difficulty);
  for (let i = 0; i < 60 * 480; i++) {
    let p = g.p;
    if (g.state === 'won') break;
    if (g.state === 'lost') {
      if (retries++ > 1) break;
      g.retry();
      continue;
    }
    if (g.state === 'boon') g.choose(g.choices[1]);
    let input = {};
    if (g.active) {
      const a = g.track(160);
      if (g.clash) {
        const c = g.clash;
        if (c.t > c.len * (c.center-.05) && !c.result) g.command(c.need);
      } else if (g.road && !a) {
        p.yaw = angle(p, g.road.gate);
        input = { z: 1, run: true };
      } else if (a) {
        let d = dist(a, p);
        p.yaw = angle(p, a);
        input = { fire: d < 5.7, z: d > 3 ? 1 : 0, x: d < 4 ? 0.42 : 0 };
        if (p.energy >= 12 && d < 11) g.command('god');
        else if (!p.attack) {
          if (p.god && p.ruin >= 4 && p.cd[0] === 0) g.command('q');
          else if (!p.god && !p.cd[2] && d < 9) g.command('f');
          else if (!p.cd[1] && d < 8) g.command('w');
          else if (!p.god && !p.cd[0] && d < 27) g.command('q');
        }
        if (i % 10 === 0 && a.tell > 0.62 && d < 6 && p.dashN > 0) g.command('dash');
      }
    }
    g.step(dt, input);
    assert(Number.isFinite(g.p.yaw + g.p.y + g.t));
  }
  console.log({
    mode,
    difficulty,
    retries,
    state: g.state,
    elapsed: g.elapsed | 0,
    hp: g.p.hp | 0,
    kills: g.kills,
    moves,
    turns: serial ? '' : turns,
  });
  if (mode === 'story' && difficulty === 1) {
    assert.equal(g.state, 'won');
    assert.equal(g.kills, count + 1);
    assert.equal(events.break > 0, true);
    assert(events.phase >= 2);
  }
};
story(1, 'story', 0);
story(0, 'duel', 1);
story(2, 'story', 2);
// Test individual rules without a renderer.
function encounter(mode = 'story', difficulty = 1) {
  const g = new Battle();
  g.start(mode, difficulty);
  // This fixture isolates ground combat. ascent.mjs exercises the entire cinematic and air duel.
  if (mode === 'duel') g.mode = 'drill';
  g.skip();
  g.mode = mode;
  return g;
}
function run(g, n, input = {}) {
  for (let i = 0; i < n; i++) g.step(dt, input);
}
{
  const g = encounter('duel'),
    p = g.p;
  assert.equal(g.state, 'boss');
  assert.equal(p.energy, 12);
  const b = g.boss;
  run(g, 33);
  g.command('guard');
  g.damage(32, b);
  assert.equal(g.parries, 1);
  assert.equal(p.hp, 200);
  run(g, 65);
  g.command('dash');
  g.damage(40, b);
  assert.equal(g.evades, 1);
  assert.equal(p.dashN, 1);
  g.command('god');
  assert.equal(p.transform, 1.46);
  run(g, 98);
  assert(p.god > g.godMax - 0.3 && p.god <= g.godMax);
  assert.equal(p.energy, 0);
  g.command('q');
  run(g, 38);
  assert.equal(g.meteors.length, 0); // held in the open palm
  run(g, 1);
  assert.equal(g.meteors.length, 32); // fist contact at 0.644 s
  run(g, 59);
  g.command('w');
  run(g, 14);
  assert.equal(p.attack.id, 'blitz');
  run(g, 59);
  g.command('f');
  run(g, 21);
  assert.equal(p.attack.id, 'end');
  run(g, 1000);
  assert.equal(p.god, 0);
  assert(!g.meteors.length);
}
{
  const g = encounter();
  g.p.hp = 1;
  g.damage(40, g.mobs[0]);
  assert.equal(g.state, 'defeat');
  for (let t = 0; t < 310; t++) g.step(1 / 60);
  assert.equal(g.state, 'lost');
  g.retry();
  assert.equal(g.state, 'wave');
  assert.equal(g.p.hp, g.p.max);
  run(g, 500, { x: 1, z: 1 });
  assert(g.p.z >= g.road.end - 4 && g.p.z <= g.road.start + 11 && Math.abs(g.p.x) < 58);
  const saved = g.saved;
  g.start('story', 1, saved);
  assert.equal(g.wave, 0);
  assert.equal(g.mobs.length, 10);
}
{
  const g = encounter('endless');
  for (let i = 0; i < 11; i++) {
    assert.equal(g.wave, i);
    for (let k = 0; k < 5000 && g.state === 'wave'; k++) {
      for (let a of g.mobs) if (!a.dead) g.hurt(a, 5000, 1, g.p);
      g.step(0.025);
    }
    assert.equal(g.state, 'breath');
    run(g, 160);
    if (g.state === 'boon') g.choose(g.choices[0]);
    assert.equal(g.state, 'wave');
    assert(!g.boss);
  }
}
{
  const g = encounter('duel'),
    b = g.boss;
  g.hurt(b, 100000, 1, g.p);
  assert(b.hp > 0);
  run(g, 200);
  assert.equal(b.phase, 2);
  g.hurt(b, 100000, 1, g.p);
  run(g, 200);
  assert.equal(b.phase, 3);
  g.hurt(b, 100000, 1, g.p);
  assert.equal(g.state, 'ending');
  run(g, 560);
  assert.equal(g.state, 'won');
  assert(g.severed && g.dawn === 1);
}
{
  const g = encounter();
  let p = g.p;
  g.step(dt, { fire: true, x: 1 });
  const before = p.x;
  g.command('dash');
  run(g, 11, { fire: true, x: 1 });
  assert(p.x - before > 3);
  assert.equal(p.attack?.id, 'rush');
}
console.log('All checks passed.');
