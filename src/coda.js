// Seconds on the cinematic clock. The fight itself advances slowly during
// defeat. This also keeps the soundtrack fade independent of frame rate.
import { smooth, clamp, lerp, damp, height, PI } from './common.js';
const step = (t, a, b) => smooth((t - a) / (b - a));
export function defeat(g) {
  const p = g.p;
  g.knock = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, landed: false, struck: false };
  p.attack = p.queue = null;
  p.transform = 0;
  p.lock = null;
  p.guard = false;
  p.dash = 0;
  p.speed = p.running = p.flight = 0;
  p.hit = 0;
  p.airRoll = p.airRise = 0;
  g.clash = g.fall = null;
  g.slow = g.stop = 0;
  g.enter('defeat');
  g.emit('lose', p);
}
export function sink(g, dt) {
  const p = g.p,
    k = g.knock,
    t = (g.clock += dt);
  const ds = dt * (0.062 + 0.168 * step(t, 1.66, 3.3));
  g.t += ds;
  const h = k.yaw,
    lean = step(t, 0.31, 2.69),
    tilt = step(t, 1.35, 3.04);
  const recoil = 0.26 * step(t, 0, 0.45) + 0.36 * lean;
  const sidestep = 0.37 * tilt;
  p.x = k.x + sidestep * Math.cos(h) - recoil * Math.sin(h);
  p.z = k.z + sidestep * Math.sin(h) + recoil * Math.cos(h);
  g.constrain(p);
  const thud = Math.max(0, t - 3.04);
  p.y =
    lerp(k.y, height(p.x, p.z) + 0.268, Math.pow(tilt, 1.95)) -
    0.22 * lean * (1 - tilt) +
    0.105 * Math.abs(Math.sin(thud * 18)) * Math.exp(-thud * 6);
  p.pitch =
    lerp(k.pitch, 0.089, step(t, 0, 0.59)) +
    0.109 * step(t, 0.6, 1.58) -
    0.062 * step(t, 1.69, 2.52) -
    0.193 * step(t, 2.6, 3.4);
  p.yaw = h - 0.114 * step(t, 0.39, 2.86);
  for (const a of g.mobs) {
    if (a.dead) {
      g.stepEnemy(a, ds);
      continue;
    }
    // Follow through on the lethal swing without selecting another attack.
    a.strike = Math.max(0, (a.strike || 0) - ds * 1.52);
    a.step += ds * 2.45;
    a.hit = Math.max(0, a.hit - ds);
    a.tell = damp(a.tell, 0, 6, ds);
    if (a.wind > 0) a.wind = Math.max(0, a.wind - ds);
    a.x += a.kx * ds;
    a.z += a.kz * ds;
    a.kx *= Math.exp(-4 * ds);
    a.kz *= Math.exp(-4 * ds);
  }
  for (const b of g.bullets) {
    b.x += b.vx * ds;
    b.z += b.vz * ds;
    b.age += ds;
  }
  if (t >= 3.04 && !k.landed) {
    k.landed = true;
    g.emit('fallThud', p);
  }
  if (t >= 3.34 && !k.struck) {
    k.struck = true;
    g.emit('unarmed', p);
  }
  if (t > 4.94) g.enter('lost');
  return ds;
}
export function frameFall(cam, g, motion) {
  const t = g.clock,
    u = step(t, 0.31, 3.04),
    v = Math.max(0, t - 3.04);
  const cant =
    -1.16 * Math.pow(u, 1.91) -
    0.07 * Math.sin(t * 4.6) * Math.exp(-t * 1.7) -
    0.097 * Math.sin(v * 17) * Math.exp(-v * 5);
  cam.rotation.z = cant * (motion ? 1 : 0.39);
  cam.fov = 67 + motion * (11 * Math.exp(-t * 4) - 6 * Math.sin(PI * u));
}
