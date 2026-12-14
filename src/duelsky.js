import { brace } from './break.js';
import { height, angle, dist, diff, damp, clamp, lerp, smooth, PI } from './common.js';
const phase = (t, a, b) => smooth((t - a) / (b - a));
export function beatCenter(d){
  const positions=[.46,.64,.53,.39,.61,.48,.66,.43,.57,.63,.45,.55];
  const index=(d.i+(d.side>0?0:3))%positions.length;
  return clamp(positions[index],d.window/d.len+.035,1-.63*d.window/d.len-.12);
}
export function beatPhase(d){
  const t=clamp(d.t/d.len),c=d.center??.58;
  return t<c?.58*t/c:.58+.42*(t-c)/(1-c);
}
export function arrival(g, dt) {
  const t = g.clock,
    a = g.boss,
    p = g.p;
  if (g.mode === 'drill') {
    a.y = height(a.x, a.z);
    a.tell = 0;
    g.enter('boss');
    p.lock = null; p.manualLock=false;
    return;
  }
  const e = g.approach;
  // Descent, hover, then meet above the battlefield along the actual player's heading.
  const glide = phase(t, 0.21, 3.31),
    jump = phase(t, 3.65, 5.05),
    squat = phase(t, 3.17, 3.61) * (1 - phase(t, 3.61, 3.87));
  a.y = lerp(e.cloud, e.alt, glide) + 0.12 * Math.sin(4.5 * t) * glide;
  a.tell = 0;
  a.summoning = glide * (1 - jump);
  a.face = PI - angle(a, p);
  p.running = damp(p.running, 0, 7, dt);
  p.flight = damp(p.flight, 0, 7, dt);
  p.speed = damp(p.speed, 0, 7, dt);
  const step = 1 - Math.pow(1 - jump, 1.31);
  p.x = lerp(e.x, a.x - Math.sin(e.yaw) * 6.42, step);
  p.z = lerp(e.z, a.z + Math.cos(e.yaw) * 6.42, step);
  p.air = Math.max(0, p.air - dt * 13);
  p.vy = p.glide = 0;
  p.airRise = jump;
  p.hover = p.divine ? 0.86 : 0;
  p.y =
    lerp(height(p.x, p.z) + 1.71 + p.air + p.hover, e.alt + 3.25, step) -
    squat * 0.37 +
    Math.sin(Math.PI * jump) * 1.62;
  p.yaw += diff(angle(p, a), p.yaw) * (1 - Math.exp(-3.94 * dt));
  const pitch = Math.atan2(a.y + 3.77 - p.y, Math.max(1, dist(p, a)));
  p.pitch = damp(p.pitch, pitch, 8, dt);
  if (t >= 3.63 && !e.launched) {
    e.launched = true;
    g.emit('vault', p);
  }
  if (t < 5.14) return;
  g.enter('boss');
  a.summoning = 0;
  p.yaw = e.yaw;
  p.pitch = pitch;
  p.airRise = 0;
  p.air = 0;
  p.speed = p.flight = p.running = 0;
  g.blockStart(a);
  const d = g.clash;
  Object.assign(d, {
    sky: true,
    len: 1.13,
    side: a.side,
    heading: e.yaw,
    baseX: a.x,
    baseZ: a.z,
    alt: e.alt,
    lap: 0,
    need: 'guard',
    window: [0.22, 0.174, 0.138][g.difficulty] * (g.has(11) ? 1.35 : 1),
    sequence: [
      'guard',
      'atk',
      'guard',
      'guard',
      'atk',
      'atk',
      'guard',
      'atk',
      'guard',
      'atk',
      'atk',
      'guard',
    ],
  });
  for (let j of [3, 5, 7, 9])
    if (Math.random() > 0.5) [d.sequence[j], d.sequence[j + 1]] = [d.sequence[j + 1], d.sequence[j]];
  d.center=beatCenter(d);
  g.approach = null;
}
export function orbit(g, d, dt) {
  const p = g.p,
    a = g.boss,
    u = beatPhase(d);
  const f = d.i + u,
    spin = d.heading + 0.47 * Math.sin(f * 0.54) + 0.143 * f;
  const impact = phase(u, 0.51, 0.66) * (1 - phase(u, 0.66, 1.0)),
    draw = phase(u, 0.0, 0.34) * (1 - phase(u, 0.34, 0.58)),
    push = Math.sin(PI * u);
  // The retreat is driven by contact, not the input cue. Carry it over the
  // beat boundary when a late parry leaves too little time to separate.
  const near = 4.35;
  const receding = d.contact || (d.i && d.recoilTime < d.duration);
  const chase = d.contact ? 0 : phase(u, d.i ? 0.103 : 0.17, 0.558);
  let gap, lift = 0;
  if (d.i || d.contact) {
    d.recoilTime += dt;
    const alpha = clamp(d.recoilTime/d.duration);
    const kick = 1-Math.pow(1-alpha, 2.38);
    const amount = kick*(1-chase);
    gap = lerp(near, d.apart, amount);
    lift = amount * d.recoilSign;
    d.zoom = .194*amount+.19*Math.sin(PI*chase)+.096*(receding?1-kick:0);
  } else {
    gap = lerp(6.42, near, chase) + .74 * draw;
    d.zoom = .115*Math.sin(PI*chase);
  }
  const side = d.side,
    fall = (d.won ? -1 : 1) * impact;
  const base = d.alt + Math.sin(f * 0.73) * 1.49 + Math.sin(f * 0.3) * 2.17;
  const x = d.baseX + 2.8 * (Math.cos(f * 0.33) - 1),
    z = d.baseZ + 3.5 * Math.sin(f * 0.39);
  // Split recoil about the point of contact. The losing side travels farther.
  const reach = (6.42-near)*.42 - (gap-near)*(d.share??.42);
  a.x = x - Math.sin(spin) * reach + 0.53 * side * push * Math.cos(spin);
  a.z = z + Math.cos(spin) * reach + 0.53 * side * push * Math.sin(spin);
  a.y = base + 0.59 * draw - 0.21 * fall + .91*lift;
  p.x = x - Math.sin(spin) * (gap + reach);
  p.z = z + Math.cos(spin) * (gap + reach);
  p.y = base + 3.25 + 0.49 * push * side - 0.24 * fall - .58*lift;
  a.hit = Math.max(0, a.hit - dt);
  p.hit = Math.max(0, p.hit - dt);
  a.face = PI - angle(a, p);
  a.airborne = 1;
  a.punch = impact;
  a.exchange = d.i;
  p.airRoll = 0.059 * push * side - 0.071 * impact * side;
}
export function hitBeat(g, d) {
  const a = g.boss,
    p = g.p;
  let loss = d.won
    ? d.result === '完美'
      ? 280
      : 230
    : Math.round([6, 9, 11][g.difficulty] * (g.has(4) ? 0.88 : 1));
  if (d.won) {
    if(g.ablaze)loss=Math.round(loss*1.80);
    a.hp -= loss;
    g.total += loss;
    a.hit = 0.13;
  } else {
    p.hp -= loss;
    p.hit = 0.23;
  }
  d.lastLoss = loss;
  d.recoilTime = 0;
  d.duration = clamp((d.len-d.t)+.038, .134, .238);
  d.apart = d.i===11 ? 10.2 : [11.4,12.5,10.8,13.6][d.i%4] + (d.result==='完美'?.63:0);
  d.share = d.won ? .638 : .355;
  d.recoilSign = d.won ? 1 : -1;
  g.emit('skyHit', { a, won: d.won, loss, side: d.side, count: d.i + 1 });
}
export function returnFlight(g, d) {
  const a = g.boss,
    p = g.p;
  g.clash = null;
  a.clash = a.tell = a.strike = a.punch = 0;
  p.attack = p.queue = null;
  p.inv = 1;
  const result = d.success >= 8 ? 1 : d.success <= 4 ? -1 : 0;
  g.clashRounds++;if(result>0){g.clashWins++;g.clashes++;}
  const bonus = result > 0 ? 1350 : result < 0 ? Math.round(32 * (g.has(4) ? 0.88 : 1)) : 0;
  const yaw = angle(p, a);
  g.airRecord = { wins: d.success, results: [...d.results], result, bonus };
  g.fall = { age: 0, result, bonus, fromP: [p.x, p.y, p.z], fromA: [a.x, a.y, a.z], yaw, landed: false };
  g.emit(result > 0 ? 'crossWon' : result < 0 ? 'crossLost' : 'deflect', a);
}
export function touchdown(g, dt) {
  const a = g.boss,
    p = g.p,
    f = g.fall,
    t = (f.age += dt),
    w = f.result;
  const yaw = f.yaw,
    dx = Math.sin(yaw),
    dz = -Math.cos(yaw);
  const pa = w < 0 ? 0.88 : 1.67,
    ba = w > 0 ? 0.83 : 1.63;
  const k = phase(t, 0.07, pa),
    v = phase(t, 0.04, ba),
    s = phase(t, 0.0, 1.58);
  const ps = w < 0 ? 8 : 3,
    bs = w > 0 ? 7 : 3;
  p.x = f.fromP[0] - s * ps * dx;
  p.z = f.fromP[2] - s * ps * dz;
  const drift=w>0?phase(t,0,.81):s;
  a.x = f.fromA[0] + drift * bs * dx;
  a.z = f.fromA[2] + drift * bs * dz;
  const base = height(a.x, a.z),
    ground = height(p.x, p.z) + 1.71 + p.hover;
  a.airborne = 1 - v;
  if(w>0)brace(a,t,true);
  a.crash = w > 0 ? phase(t, 0.01, 0.63) * (1 - phase(t, 1.19, 2.2)) : 0;
  a.y = lerp(f.fromA[1], base, v * v) + (w > 0 ? 0 : Math.sin(v * PI) * 1.71);
  p.y =
    lerp(f.fromP[1], ground, k * k) +
    (w < 0 ? 0 : Math.sin(k * PI) * 1.14) -
    (w < 0 ? 0.48 : 0.19) * phase(t, pa - 0.13, pa) * (1 - phase(t, pa, pa + 0.46));
  a.face = PI - angle(a, p);
  p.yaw = yaw;
  p.pitch = damp(p.pitch, Math.atan2(a.y + 3.58-1.52*(a.kneel||0) - p.y, Math.max(2, dist(p, a))), 8, dt);
  p.airRoll *= Math.exp(-8 * dt);
  a.hit = Math.max(0, a.hit - dt);
  p.hit = Math.max(0, p.hit - dt);
  if (!f.landed && t >= Math.min(pa, ba)) {
    f.landed = true;
    if (w > 0) {
      a.hp -= f.bonus;
      g.total += f.bonus;
      a.hit = 0.16;
      g.emit('plant',a);
    }
    if (w < 0) {
      p.hp -= f.bonus;
      p.hit = 0.35;
    }
    g.emit('land', w < 0 ? { x: p.x, y: ground - 1.71 - p.hover, z: p.z } : a);
  }
  if (t < 2.34) return;
  g.fall = null;
  p.lock = null; p.manualLock=false;
  p.inv = 0.56;
  p.airRoll = 0;
  p.hit = 0;
  p.air = p.glide = p.vy = 0;
  a.airborne = a.crash = a.strike = 0;
  a.bracePin=null;
  a.break = w > 0 ? 44*g.breakMultiplier : 0;
  a.cd = w > 0 ? 2.11 : 1.21;
  a.clashCD = 3.9;
  a.y = base;
  p.y = ground;
  p.pitch = Math.atan2(a.y + 3.7 - p.y, dist(p, a));
  g.stop = 0;
  g.slow = 0;
  g.emit('notice', { text: '焚风　·　地面决战' });
}
