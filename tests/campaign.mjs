// Input-only run. Neither HP, damage, cooldowns, boss state nor resources
// are overwritten. Camera heading, commands and boon choices are user inputs.
import { Battle } from '../src/game.js';
import { angle, seed, dist } from '../src/common.js';
import assert from 'node:assert/strict';
function route(level,perfect=false) {
  let offered=0;
  Math.random = seed(180 + level);
  let retry = 0,
    finish = 0,
    forms = 0,
    events = 0;
  const g = new Battle((k) => {
    if (k === 'transform') forms++;
    if (k === 'crossWon') events++;
    if (k === 'win') finish++;
  });
  g.start('story',level,null,perfect);
  for (let i = 0; i < 75 * 850; i++) {
    if (g.state === 'won') break;
    if (g.state === 'lost') {
      if (++retry > 10) break;
      g.retry();
      continue;
    }
    if (g.state === 'boon'){offered++;g.choose(g.choices[0])}
    const p = g.p;
    const input = {};
    if (g.clash) {
      let b = g.clash;
      if (!b.result && b.t / b.len >= b.center-.012) g.command(b.need);
    } else if (g.active) {
      const enemy = g.track(158);
      const pull = g.zones.find((x) => x.kind === 'gravity');
      if (pull) {
        p.yaw = angle(p, pull);
        input.z = dist(p, pull) < pull.r+10.5 ? -1 : 0;
        input.run = true;
      } else if (enemy) {
        const d = dist(p, enemy);
        const boss = enemy === g.boss;
        p.yaw = angle(p, enemy);
        input.z = d > (boss ? 4.45 : 3) ? 1 : 0;
        input.x = d <= 5 ? 0.47 : 0;
        input.run = true;
        const evade = boss && enemy.wind > 0 && enemy.wind < 0.18;
        if (evade && !p.inv && p.dashN && ['cleave', 'drop', 'lunge', 'warp'].includes(enemy.move)) {
          g.command('dash');
        } else if (evade && ['sweep', 'bolts', 'lunge', 'warp'].includes(enemy.move) && d < 9 && !p.brace) {
          g.command('guard');
        } else if (!boss && enemy.tell > 0.65 && d < 5 && p.dashN > 0 && !p.inv) {
          g.command('dash');
        } else if (!p.divine && p.energy === 12 && d < 17) {
          g.command('god');
        } else if (!p.attack) {
          if (p.divine) {
            if (p.ruin >= 4 && !p.cd[0]) g.command('q');
            else if (!p.cd[1] && d < 25) g.command('w');
            else input.fire = d < 20;
          } else {
            if (!p.cd[0] && d < 32) g.command('q');
            else if (!p.cd[2] && d < 11) g.command('f');
            else if (!p.cd[1] && d < 9) g.command('w');
            else input.fire = d < 5.97;
          }
        }
      } else if (g.road) {
        p.yaw = angle(p, g.road.gate);
        input.z = dist(p, g.road.gate) > 1 ? 1 : 0;
        input.run = true;
      }
    }
    g.step(1 / 75, input);
  }
  console.log({
    level,perfect,offered,
    state: g.state,
    retry,
    forms,
    events,
    finish,
    kills: g.kills,
    remainingHP: Math.round(g.p.hp),
  });
  assert.equal(offered,perfect?0:2);assert.equal(g.boons.length,perfect?12:2);
  assert(g.state === 'won' && finish === 1 && g.kills === 206);
}
for(const perfect of [false,true])for (const difficulty of [0, 1, 2]) route(difficulty,perfect);
