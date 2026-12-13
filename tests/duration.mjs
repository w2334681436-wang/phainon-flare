import { Battle, baseCD, godCD } from '../src/game.js';
import assert from 'node:assert/strict';
const H = 1 / 90;
function match() {
  const events = [];
  const g = new Battle((k, obj) => events.push([k, obj?.id]));
  g.start('story');
  g.skip();
  g.mobs.length = 0;
  g.spawnTimer = 1e4;
  const p = g.p;
  const tick = (n, input = {}) => {
    for (let i = 0; i < n; i++) g.stepPlayer(H, input);
  };
  return { g, p, tick, events };
}
{
  const { g, p, tick } = match();
  assert.equal(p.energy, 0);
  for (let j = 0; j < 4; j++) {
    for (const [i, id] of ['q', 'w', 'f'].entries()) {
      const before = p.energy;
      g.command(id);
      tick(1);
      assert.equal(p.cd[i], baseCD[i]);
      assert.equal(p.energy, before);
      tick(72);
      assert.equal(p.energy, before + 1);
      for (let k = 0; k < 16; k++) g.command(id);
      tick(30);
      assert.equal(p.energy, before + 1);
    }
    tick(1000);
  }
  assert.equal(p.energy, 12);
  p.hp = 69;
  g.boons = [0, 2];
  g.command('god');
  assert.equal(p.god, 25);
  assert.equal(p.hp, 139);
  g.command('god');
  assert.equal(p.hp, 139);
  assert.equal(p.energy, 0);
  g.savePoint(0);
  const newGame = new Battle();
  newGame.start('story', 1, g.saved);
  assert.equal(newGame.p.god, 25);
  assert.equal(newGame.p.energy, 0);
  assert.equal(newGame.godMax, 25);
  console.log('12 Q/E/F casts + cooldown spam, 35% heal once, 25s trait, save/load OK');
}
{
  const { p, g, tick } = match();
  g.command('q');
  tick(4);
  g.command('guard');
  tick(31);
  assert.equal(p.energy, 0);
  p.hp = 75;
  p.energy = 12;
  g.command('god');
  assert.equal(p.hp, 75);
  p.transform = 0;
  g.command('q');
  tick(1);
  assert.equal(p.cd[0], godCD[0]);
  tick(107);
  g.command('w');
  tick(1);
  assert.equal(p.cd[1], godCD[1]);
  assert.equal(p.energy, 0);
}
for (let fire of [true, false]) {
  const { g, p, tick, events } = match();
  p.energy = 12;
  g.command('god');
  for (let i = 0; i < 132; i++) g.step(H, {});
  assert.equal(p.god, 20);
  const zp = p.z;
  for (let j = 0; j < 1800; j++) {
    if (fire && !p.attack) g.command('atk');
    tick(1, { z: j < 90 ? 1 : 0 });
    if (j === 89) {
      assert(zp - p.z > 13.4 && p.hover > 0.76 && p.running === 0);
      assert(!events.find(([e]) => e === 'step'));
    }
    if (j === 899) assert(Math.abs(p.god - 10) < 1e-7);
  }
  assert.equal(p.god, 0);
  assert(p.finish);
  tick(230);
  assert(!p.divine);
  assert.equal(p.energy, 0);
  assert.equal(events.filter(([k, id]) => k === 'swing' && id === 'end').length, 1);
  console.log(
    'Time budget 20.000s, automatic finisher once, hover sprint without footfalls, attack starts',
    events.filter(([k]) => k === 'swing').length,
  );
}
