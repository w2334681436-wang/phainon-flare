import { Battle } from '../src/game.js';
import { seed, height } from '../src/common.js';
import assert from 'node:assert/strict';

Math.random = seed(184573);
let trials = 0;
for (const hz of [30, 59, 90, 144])
  for (const mode of ['story', 'duel'])
    for (const divine of [true, false])
      for (const skip of [true, false]) {
        const events = [];
        const g = new Battle((k, v) => events.push(k));
        g.start(mode);
        if (mode === 'duel') g.mode = 'drill';
        g.skip();
        g.mode = mode;
        for (let i = 0; i < 50; i++) g.step(1 / hz);
        const p = g.p;
        if (divine) {
          p.god = 12;
          p.hover = 0.86;
          p.y += 0.86;
        }
        p.inv = 0;
        g.damage(600, g.mobs[0], false);
        assert.equal(g.state, 'defeat');
        const before = g.t;
        for (let i = 0; i < hz; i++) g.step(1 / hz, { fire: true, run: true });
        assert(Math.abs(g.t - before - 0.062) < 1e-6);
        assert(!p.attack);
        assert.equal(g.state, 'defeat');
        if (skip) g.skip();
        for (let i = 0; i < 5 * hz; i++) {
          g.step(1 / hz);
          for (const a of [p, ...g.mobs, ...g.bullets]) {
            for (const [key, n] of Object.entries(a))
              if (typeof n === 'number') assert(Number.isFinite(n), key);
          }
        }
        assert.equal(g.state, 'lost');
        if (!skip) assert(Math.abs(p.y - height(p.x, p.z) - 0.268) < 0.002);
        assert.deepEqual(
          events.filter((a) => ['lose', 'unarmed', 'fallThud'].includes(a)),
          skip ? ['lose'] : ['lose', 'fallThud', 'unarmed'],
        );
        g.retry();
        assert(g.p.hp > 0 && !g.knock && g.state !== 'lost');
        trials++;
      }
console.log('PASS', trials, 'defeat shots: two forms, story / boss, skip / full, time and impacts, retry');
for (const hz of [30, 60, 90, 144])
  for (const skip of [true, false]) {
    let events = [];
    const g = new Battle((k) => events.push(k));
    g.start('duel');
    g.mode = 'drill';
    g.skip();
    g.mode = 'duel';
    g.boss.phase = 3;
    g.hurt(g.boss, 1e6, 5, g.p);
    assert.equal(g.state, 'ending');
    if (skip) g.skip();
    for (let i = 0; i < 10 * hz; i++) g.step(1 / hz);
    assert.equal(g.state, 'won');
    assert.deepEqual(
      events.filter((a) => ['win', 'sever', 'supernova', 'erase'].includes(a)),
      skip ? ['win'] : ['win', 'sever', 'supernova', 'erase'],
    );
  }
console.log('PASS victory events once, in order, at 30/60/90/144 Hz and on skip');
for (const response of ['hold', 'good', 'perfect']) {
  const g = new Battle(() => {});
  g.start('duel');
  g.skip();
  let hits = 0;
  for (let i = 0; i < 1550 && g.clash; i++) {
    const d = g.clash;
    if (response !== 'hold' && d.t >= d.center * d.len - (response === 'perfect' ? 0.01 : 0.133) && !d.result)
      g.command(d.need);
    let before = d.contact;
    g.step(0.01, { fire: true });
    if (!before && d.contact) {
      const place = d.t;
      assert.equal(g.stop, response === 'perfect' ? 0.063 : response === 'good' ? 0.048 : 0.043);
      assert.equal(g.buzz, 0.147);
      hits++;
      for (let j = 0; j < 4; j++) g.step(0.01);
      assert.equal(place, d.t);
      assert(g.buzz > 0 && g.buzz < 0.147);
    }
  }
  assert.equal(hits, 12);
  assert.equal(g.airRecord.wins, response === 'hold' ? 0 : 12);
  console.log('PASS', response, '12 contact holds and decays');
}
