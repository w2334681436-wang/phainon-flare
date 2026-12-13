// Headless soak test. Time here refers to accumulated simulation inputs, not
// elapsed wall-clock time or rendering performance. No timers or sleep calls.
import { Battle, actions } from '../src/game.js';
import { seed, dist, angle, arena } from '../src/common.js';
import assert from 'node:assert/strict';
const target = Number(process.argv[2] || 8) * 3600;
let seconds = 0,
  steps = 0,
  runs = 0,
  down = 0,
  won = 0,
  casts = 0,
  maxUnits = 0,
  clashes = 0,
  jumps = 0;
const suite = ['story', 'drill', 'duel', 'endless', 'story', 'duel'];
const skills = {};
for (; seconds < target; runs++) {
  const runSeed = 0xfacee + (runs + 1) * 15829;
  Math.random = seed(runSeed);
  const mode = suite[runs % suite.length];
  const d = (runs + Math.floor(runs / suite.length)) % 3;
  let events = 0;
  const g = new Battle((k, data) => {
    if (k === 'bossTell') skills[data.move] = (skills[data.move] || 0) + 1;
    if (k === 'crossWon') clashes++;
    if (k === 'transform') casts++;
    if (k === 'jump') jumps++;
    events++;
  });
  if (mode === 'drill') {
    const variants = ['still', 'cross', ...Object.keys(actions)];
    g.rehearse(variants[Math.floor(runs / suite.length) % variants.length], d);
  } else g.start(mode, d);
  let session = 0,
    input = {},
    last = 0;
  function check(ok, label) {
    if (!ok)
      throw new Error(
        JSON.stringify({
          label,
          runSeed,
          runs,
          steps,
          mode,
          d,
          state: g.state,
          wave: g.wave,
          session,
          events,
        }),
      );
  }
  const fps = [30, 50, 60, 90, 120][runs % 5];
  const length = mode === 'drill' ? 68 : mode === 'duel' ? 125 : 180;
  const aggressive = runs % 4 !== 2;
  while (session < length && seconds < target) {
    const p = g.p;
    if (g.state === 'won') {
      won++;
      break;
    }
    if (g.state === 'lost') {
      down++;
      if (Math.random() > 0.44) break;
      g.retry();
      continue;
    }
    if (g.state === 'boon') {
      g.choose(g.choices[~~(Math.random() * g.choices.length)]);
      continue;
    }
    if (!g.active && Math.random() < 0.041) g.skip();
    if (g.active && session >= last) {
      last = session + 0.043 + Math.random() * 0.178;
      const tgt = g.track(165);
      if (tgt) {
        const d = dist(p, tgt);
        if (!p.lock && aggressive) p.yaw = angle(p, tgt) + (Math.random() - 0.5) * 0.355;
        input = {
          fire: d < (p.god ? 14 : 6.3) && Math.random() < 0.81,
          z: d > 4.7 ? 0.91 : Math.random() * 1.65 - 0.83,
          x: Math.random() * 2 - 1,
          guard: Math.random() < 0.046,
          run: Math.random() < 0.3,
        };
        if (!aggressive && Math.random() < 0.41) input = {};
        if (p.energy === 12 && Math.random() < 0.68) g.command('god');
        else if (d < 48 && Math.random() < 0.34) g.command('q');
        if (Math.random() < 0.148) g.command('w');
        if (Math.random() < (p.god ? 0.018 : 0.15)) g.command('f');
        if (tgt.tell > 0.654 && Math.random() < 0.66) g.command(Math.random() < 0.43 ? 'guard' : 'dash');
      }
      if (g.road && (!tgt || g.state === 'breath')) {
        p.lock = null;
        p.yaw = angle(p, g.road.gate);
        input = { z: 1, run: true };
      }
      if (g.clash && aggressive && g.clash.t >= g.clash.len * 0.49) g.command(g.clash.need);
      if (Math.random() < 0.028) g.command('lock');
      if (Math.random() < 0.054) g.command('jump');
      if (Math.random() < 0.024) g.command('guard');
      if (Math.random() < 0.036) g.command('dash');
      if (g.clash && Math.random() < 0.33) g.command('atk');
    }
    let left = (0.68 + 0.64 * Math.random()) / fps;
    if (Math.random() < 0.006) left = 0.084;
    while (left > 0.000001) {
      let dt = Math.min(left, 1 / 90);
      left -= dt;
      session += dt;
      seconds += dt;
      steps++;
      g.step(dt, input);
      if (['boon', 'won', 'lost'].includes(g.state)) break;
    }
    maxUnits = Math.max(maxUnits, g.mobs.length);
    check(
      Number.isFinite(p.x + p.y + p.z + p.yaw + p.pitch + p.hp + g.clock + g.t) &&
        (g.road
          ? Math.abs(p.x) < 59 && p.z <= g.road.start + 11.01 && p.z >= g.road.end - 4.01
          : Math.hypot(p.x, p.z) <= arena + 0.01),
      'position',
    );
    check(
      p.hp >= 0 &&
        p.hp <= p.max &&
        p.god >= 0 &&
        p.god <= g.godMax &&
        p.energy >= 0 &&
        p.energy <= 12 &&
        p.ruin >= 0 &&
        p.ruin <= 7,
      'player',
    );
    check(!g.clash || (g.boss && !g.boss.dead && g.state === 'boss'), 'clash');
    check(
      g.mobs.length <= 72 && g.meteors.length <= 128 && g.bullets.length < 120 && g.zones.length < 128,
      'buffers',
    );
    if (steps % 7 === 0) {
      for (let a of g.mobs)
        check(
          Number.isFinite(a.x + a.y + a.z + a.face + a.hp + a.cd + a.hit + a.born + a.wind + a.stun) &&
            a.hp >= 0,
          'actors',
        );
      for (let q of g.bullets) check(Number.isFinite(q.x + q.y + q.z + q.age + q.vx + q.vz), 'arcs');
      for (let q of g.zones) check(Number.isFinite(q.x + q.z + q.life + q.r), 'zones');
    }
  }
  if (runs % 80 === 0) console.log('progress', runs, Math.floor(seconds), 'sim. seconds');
}
assert(seconds >= target);
if (target > 7200) {
  for (const a in actions) assert(skills[a] > 0);
  assert(casts > 0 && clashes > 0 && won > 0 && jumps > 0);
}
console.log({
  simulationHours: seconds / 3600,
  steps,
  runs,
  won,
  down,
  casts,
  maxUnits,
  clashes,
  jumps,
  skills,
});
