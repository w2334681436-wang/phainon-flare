import assert from 'node:assert/strict';
import { Battle } from '../src/game.js';
import { seed, dist, height } from '../src/common.js';
Math.random = seed(80371);
const dt = 1 / 90;
function scene(mode = 'duel', distance = 4.4) {
  const log = [];
  const g = new Battle((e, d) => {
    log.push([e, d?.id, d?.i, d?.miss]);
  });
  g.start(mode);
  // This fixture isolates ground combat. ascent.mjs exercises the entire cinematic and air duel.
  if (mode === 'duel') g.mode = 'drill';
  g.skip();
  g.mode = mode;
  const a = g.boss,
    p = g.p;
  if (a) Object.assign(a, { x: p.x, z: p.z - distance, cd: 99, born: 3, turn: 0 });
  const frame = (n, input = {}) => {
    for (let j = 0; j < n; j++) g.step(dt, input);
  };
  const count = (e) => log.filter((d) => d[0] === e).length;
  return { g, log, p, a, frame, count };
}
{
  const { g, p, frame } = scene('story');
  assert(g.mobs.length === 10);
  assert(g.mobs.every((a) => a.z < p.z && a.falling));
  assert(g.mobs.some((a) => height(a.x, a.z) > 1.5));
  const nearest = Math.min(...g.mobs.map((a) => dist(a, p)));
  const fire = p.energy;
  g.command('atk');
  frame(39);
  assert.equal(p.energy, fire);
  g.command('q');
  frame(59);
  assert.equal(p.energy, fire + 1);
  frame(180);
  assert(Math.min(...g.mobs.map((a) => dist(a, p))) < nearest - 8);
}
{
  const { p, frame } = scene('story');
  const start = p.x;
  frame(12, { x: 1 });
  const slow = p.x - start;
  frame(70, { x: 1 });
  const next = p.x;
  frame(12, { x: 1 });
  assert(p.running > 0.91 && p.x - next > slow * 1.31);
}
for (const choice of ['fire', 'guard', 'idle', 'dash', 'wrong', 'timed', 'mash', 'late']) {
  const { g, p, a, frame, count, log } = scene();
  a.turn = 1;
  a.guardDelay = 0;
  g.command('atk');
  frame(14);
  assert(g.clash && a.clash && p.lock === a);
  if (choice === 'dash') g.command('dash');
  if (choice === 'dash') frame(74);
  for (let j = 0; j < 490 && g.clash; j++) {
    let b = g.clash;
    if (choice === 'timed' && b.t > b.len * (b.center-.04) && !b.result) g.command(b.need);
    if (choice === 'wrong' && b.t > b.len * (b.center-.04) && !b.result)
      g.command(b.need === 'guard' ? 'atk' : 'guard');
    if (choice === 'mash') g.command(b.need);
    if (choice === 'late' && b.t > b.len * 0.92) g.command(b.need);
    frame(1, { [choice]: true });
  }
  assert(!g.clash);
  if (choice === 'dash') {
    assert.equal(count('cross'), 1);
    assert.equal(count('crossLost'), 0);
    assert.equal(p.dashN, 1);
  } else {
    assert.equal(count('cross'), 4);
    assert.deepEqual(
      log.filter((e) => e[0] === 'cross').map((e) => e[2]),
      [-1, 0, 1, 2],
    );
    assert.equal(g.clashes, choice === 'timed' ? 1 : 0);
    if (choice !== 'timed') assert(p.hp < p.max);
    else assert(a.hp < a.max && p.hp === p.max);
  }
}
for (const d of [13.8, 25]) {
  const { g, a, p, count } = scene('duel', d);
  p.god = 8;
  g.sunWave('a');
  assert(g.bullets[0].golden);
  for (let j = 0; j < 100; j++) g.hazards(dt);
  assert.equal(g.bullets.length, 0);
  assert.equal(a.max - a.hp, d === 25 ? 0 : 83);
  assert.equal(count('hit'), d === 25 ? 0 : 1);
}
{
  const { g, p, frame } = scene('duel', 22);
  g.command('jump');
  frame(36);
  const base = p.air;
  assert(base > 1.25);
  frame(60);
  g.command('god');
  frame(140);
  assert(p.god > g.godMax - 0.3 && p.god <= g.godMax);
  g.command('jump');
  frame(60);
  const high = p.air;
  assert(high > base * 2.45);
  g.command('atk');
  frame(31);
  assert(p.glide > 0 && p.air > high - 0.27 && p.vy >= -0.69 && p.god > 18 && p.god < 19);
  assert(g.bullets.some((b) => b.golden));
  frame(155);
  assert(p.air === 0);
}
{
  const { g, p, a, frame, count } = scene('duel', 18);
  a.cd = 60;
  g.command('god');
  frame(145);
  g.command('atk');
  frame(45);
  assert.equal(p.ruin, 2); // a swing alone cannot grant a ruin
  // At 18 metres only actual travelling sword waves can earn credit.
  for(let j=0;j<540&&p.ruin<4;j++)frame(1,{fire:true});
  assert.equal(p.ruin,4);
  frame(65); // complete the last buffered recovery and travelling waves
  assert.equal(p.ruin,4);
  const beforeQ=p.god;assert(beforeQ>10&&beforeQ<20);
  g.command('q');
  frame(60);
  assert.equal(g.meteors.length, 64);
  assert.equal(p.ruin, 0);
  assert(g.meteors.some((q) => !q.track) && g.meteors.some((q) => q.track));
  frame(382);
  assert.equal(count('meteor'), 64);
  g.command('w');
  frame(27);
  assert(p.reprisal > 0 && p.ruin === 2);
  frame(136);
  assert(!p.reprisal);
  assert.equal(count('challenge'), 1);
  assert(p.god > 0 && p.god < beforeQ-4);
}
{
  const { g, p, frame, log } = scene('duel', 13.8);
  g.command('god');
  frame(141);
  for (let j = 0; j < 32 * 90 && p.divine; j++) frame(1, { fire: true });
  assert.equal(p.god, 0);
  assert.equal(p.energy, 0);
  assert(!p.finish);
  let attacks = log.filter((e) => e[0] === 'swing').map((e) => e[1]);
  assert.deepEqual(attacks.slice(0, 5), ['a', 'b', 'c', 'd', 'e']);
  assert(attacks.length > 25 && attacks.at(-1) === 'end');
}
{
  const { g, a, p, frame } = scene('duel', 9);
  a.turn = 3;
  a.cd = 0;
  frame(70);
  assert.equal(a.move, 'drop');
  assert(a.y > 5);
  frame(85);
  assert(a.descent < 0.1);
  assert(g.zones.some((z) => z.kind === 'ring'));
  assert(p.hp > 0);
}
console.log(
  'Ridge spawns, 3-beat clashes, run, jump, glide, golden waves, meteors, counters, final stroke and drop passed.',
);
