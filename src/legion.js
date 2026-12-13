import { sovereign, poseBlade } from './poise.js';
// The model builder passes local parts to a compact hierarchical instancer.
// Every individual has an independent pose, attack tell, flinch and death.
import * as T from 'three';
import { Form, V, faceted, radial } from './shape.js';
import { clamp, PI, foes, height, smooth } from './common.js';
import { echoRig } from './echo.js';
import { zephyro } from './zephyro.js';
import { biped, beast } from './antimatter.js';
const rot = new T.Euler(),
  quat = new T.Quaternion(),
  pos = V(),
  sca = V(),
  one = V(1, 1, 1);
function set(m, x, y, z, rx, ry, rz, s = 1) {
  rot.set(rx, ry, rz, 'YXZ');
  quat.setFromEuler(rot);
  m.compose(pos.set(x, y, z), quat, s === 1 ? one : sca.setScalar(s));
}
const sizes = { hound: 1, guard: 1, brute: 1.49, fly: 1, mage: 1.09, boss: 2.54, spider: 0.87 };
export function rig(scene, type, mat, stage=false) {
  const parts = [],
    map = { root: { m: new T.Matrix4() } },
    max = type === 'boss' ? 1 : 42;
  function part(name, parent, x, y, z) {
    const item = { name, parent: map[parent], x, y, z, m: new T.Matrix4(), f: new Form() };
    parts.push(item);
    map[name] = item;
    return item.f;
  }
  if (['hound', 'fly', 'spider'].includes(type)) beast(part, type);
  else if (type === 'boss') zephyro(part);
  else biped(part, type);
  for (const item of parts) {
    const g = item.f.geo(),
      attr = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    attr.setUsage(T.DynamicDrawUsage);
    g.setAttribute('effect', attr);
    const mesh = new T.InstancedMesh(g, mat, max);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    mesh.layers.enable(1);
    scene.add(mesh);
    item.mesh = mesh;
    mesh.name=type+'.'+item.name;
    item.f=null;
    item.attr = attr;
  }
  const echoes = type === 'boss' && !stage ? echoRig(scene, parts) : null;
  let count = 0,
    prior,
    tick = -100;
  function draw(a, time) {
    if (count >= max) return;
    const t = time + a.seed,
      walk = clamp(a.moving || 0),
      p = a.step,
      air = type === 'fly' || type === 'mage' || type === 'boss';
    // Each body has an independent short, time-based follow-through. An
    // enemy cannot snap from the top of a wind-up to its final impact pose.
    const dt = Math.max(0, time - (a.poseAt ?? -1));
    const blend = dt > 0.23 ? 1 : 1 - Math.exp(-(a.strike > 0 ? 36 : 24) * dt);
    a.poseAt = time;
    const goal = a.tell || 0;
    const release = smooth((goal - 0.72) / 0.28);
    const raise = (a.poseRaise =
        (a.poseRaise || 0) * (1 - blend) + blend * clamp(goal * (1 - 0.61 * release))),
      strike = (a.poseStrike =
        (a.poseStrike || 0) * (1 - blend) + blend * clamp(Math.max(release * 0.63, a.strike || 0))),
      hurt = clamp(a.hit * 6),
      fall = clamp(a.dead / 0.65),
      drop = clamp(a.born / 0.55);
    const boss = type === 'boss',
      size = sizes[type] * (1 - smooth(fall) * 0.64) * (0.48 + 0.52 * smooth(drop));
    const down=boss?(a.kneel||0):0;
    const lift = air
      ? 0.088 * Math.sin(2.43 * t) + (boss ? 1.047 + 0.061 * Math.sin(t * 1.3) : 0.224)
      : 0.059 * Math.abs(Math.sin(p)) * walk;
    set(
      map.root.m,
      a.x,
      a.y + lift*(1-down) - down*(1.49+.074*(a.impactDip||0)) - (1 - drop) * 0.45,
      a.z,
      fall * fall * 1.32 - hurt * 0.086*(1-down),
      a.face,
      Math.sin(t * 5) * hurt * 0.1*(1-down),
      size,
    );
    // Lengthen the trunk along its own axis while keeping the rib cage narrow.
    // Knee and ankle positions inherit the same matrix as the upper leg.
    if (boss) map.root.m.scale(sca.set(0.952, 1.097, 0.994));
    const pose = boss ? sovereign(a, t, time) : null;
    if (boss) map.root.m.multiply(pose.pelvis);
    const reset = prior !== a || time < tick || time - tick > 0.34;
    const elapsed = Math.max(0, time - tick);
    const turnAlpha = reset
      ? 1
      : 1 - Math.exp(-elapsed * (a.clash || a.strike || a.guard || a.tell > 0.74 ? 38 : 17));
    if (boss) {
      prior = a;
      tick = time;
    }
    for (const item of parts) {
      const { name, x, y, z, m, parent, mesh, attr } = item,
        s = name.includes('-') ? -1 : 1,
        i = +name.slice(-1);
      let rx = 0,
        ry = 0,
        rz = 0,
        Y = y;
      const b = Math.sin(p) * s * walk;
      if (boss) {
        [rx, ry, rz, Y] = pose.apply(item);
      } else if (name === 'body') {
        rx = 0.095 * walk - 0.24 * raise + 0.47 * strike + hurt * -0.14 + (a.stun > 0 ? 0.48 : 0);
        ry = (0.1 * Math.sin(p) * walk - 0.43 * raise + 0.52 * strike) * (a.side || 1);
        rz = 0.02 * Math.sin(t * 2.3) + (a.drift > 0 ? a.side * 0.31 * Math.sin((PI * a.drift) / 0.46) : 0);
        Y += 0.029 * Math.sin(t * 3.6) - 0.116 * raise - 0.105 * strike;
      } else if (name === 'head') {
        rx = -0.06 + 0.1 * Math.cos(t * 3.2) - 0.21 * strike + 0.136 * raise;
        ry = 0.085 * Math.sin(t);
      } else if (name === 'halo') {
        rz = t * 0.73 + (a.phase - 1 || 0) * 0.88;
      } else if (name === 'blade') {
        rz = -1.089 + 1.048 * raise - strike * 1.18;
        ry = -0.05 - 0.45 * raise + 0.64 * strike;
        rx = -0.37 - 0.58 * strike;
      } else if (name.startsWith('arm')) {
        rx = -0.3 + b * 0.54 - raise * (s === 1 ? 2.12 : 0.98) - strike * 1.13;
        rz =
          s *
          (0.27 +
            0.09 * Math.sin(t * 3) -
            0.17 * walk +
            raise * 0.28 +
            strike * 0.17 +
            (type === 'mage' ? 0.56 : 0));
        ry = s * (0.33 - 0.47 * strike);
        if (a.stun > 0) {
          rx = 0.23;
          rz = 0.18 * s;
        }
      } else if (name.startsWith('digit')) {
        const tension = ['judgment', 'eclipse', 'bolts', 'bells'].includes(a.move) ? raise : 0;
        rz = (i - 1.5) * (0.042 + tension * 0.27);
        rx = -0.048 + tension * 0.31 - 0.043 * Math.cos(t + i * 1.21);
      } else if (name === 'drape') {
        rz = -0.061 + 0.043 * Math.cos(t * 1.81);
        rx = -0.063 + 0.165 * raise + 0.084 * Math.cos(t * 2.6);
      } else if (name.startsWith('hand')) {
        rx = -0.21 - 0.38 * raise - 0.35 * strike - Math.abs(b) * 0.28;
        rz = -0.09 * s;
      } else if (name.startsWith('leg')) {
        rx = -b * 0.74 - 0.147;
        rz = s * (0.161 + raise * 0.11);
      } else if (name.startsWith('shin')) {
        rx = 0.13 + Math.max(0, -b) * 0.69;
      } else if (name.startsWith('paw')) {
        rx = b * (i % 2 ? 1 : -1) * 0.67;
        Y += 0.067 * Math.abs(b);
        rz = type === 'spider' ? s * Math.sin(p + i * 3 + s) * 0.141 : 0;
      } else if (name.startsWith('shard')) {
        rz =
          -0.168 -
          i * 0.227 +
          0.067 * Math.sin(t * 1.36 + i * 0.4) +
          raise * (i + 0.8) * 0.099 -
          strike * 0.31;
        ry = 0.048 + 0.126 * Math.cos(t * 1.6 + i) + raise * 0.48;
        Y += 0.027 * Math.sin(t * 1.94 + i);
      } else if (name.startsWith('cloth')) {
        rx = 0.082 + 0.034 * i + walk * 0.32 + raise * 0.226 + 0.093 * Math.cos(t * 2.25 + i * 0.73 + s);
        ry = boss
          ? s * (-0.093 + 0.037 * i + 0.093 * Math.cos(t * 2.18 + i * 0.47))
          : s * (0.124 + 0.131 * i + 0.118 * Math.cos(t * 2.18 + i * 0.47));
        rz = s * (i * 0.047 + 0.046 * Math.sin(t * 1.92 + i * 0.38) + raise * 0.188 + strike * 0.303);
      } else if (name.startsWith('skirt')) {
        rx = 0.21 + 0.28 * walk + 0.12 * Math.cos(t * 2.9 + s);
        rz = s * (0.06 + 0.114 * raise);
      } else if (name.startsWith('wing')) {
        rz =
          s *
          (boss
            ? [0.68, 0.067, -0.545][i] +
              0.116 * Math.sin(t * 2.1 + i * 0.64) +
              raise * 0.21 -
              strike * 0.36 +
              (a.phase === 3 ? 0.13 : 0)
            : 0.62 * Math.sin(t * 8.6) + raise * 0.67);
        ry = s * (0.26 + 0.21 * Math.sin(t * (boss ? 1.93 : 8.6)) + 0.65 * raise - 0.47 * strike);
      }
      if (boss) {
        if (reset || !item.angles) item.angles = [rx, ry, rz, Y];
        else {
          const alpha = down>.01 ? 1 :
            name.startsWith('cloth') || name.startsWith('shard') ? 1 - Math.exp(-elapsed * 10.8) : turnAlpha;
          const e = item.angles;
          e[0] += (rx - e[0]) * alpha;
          e[1] += (ry - e[1]) * alpha;
          e[2] += (rz - e[2]) * alpha;
          e[3] += (Y - e[3]) * alpha;
          [rx, ry, rz, Y] = e;
        }
      }
      if (boss && parent === map.root) Y += 0.09;
      set(m, x, Y, z, rx, ry, rz);
      if (boss && name.startsWith('leg')) m.scale(sca.set(0.99, 1.087, 1));
      if (boss && name.startsWith('cloth')) m.scale(sca.set(1, 1.085, 1));
      if (boss && name === 'body') {
        const chest=a.regal ? Math.sin(t*1.75-.08) : 0;
        m.scale(sca.set(.835+.012*chest,1+.017*chest,.918+.032*chest));
      }
      if (boss && name === 'head') m.scale(sca.set(1.085, 1.0, 1.095));
      if (fall && name !== 'body') {
        m.elements[12] += s * 0.31 * fall * fall;
        m.elements[13] += fall * fall * (0.89 + Math.sin(a.seed + x * 77 + y * 24));
        m.elements[14] += fall * fall * Math.sin(40 * z + 7 * y + a.seed);
      }
      m.premultiply(parent.m);
      if (boss && name === 'blade') poseBlade(item, pose.aim, size * 1.062, turnAlpha,a);
      mesh.setMatrixAt(count, m);
      attr.setXYZ(
        count,
        hurt,
        a.drift > 0 ? -1 : raise + (boss && a.phase >= 2 ? 0.46 : 0),
        fall ? -fall : drop,
      );
    }
    echoes?.(a, time);
    count++;
  }
  return {
    draw,
    commit() {
      if (!count) echoes?.(null, 0);
      for (const i of parts) {
        i.mesh.count = count;
        i.mesh.visible = count > 0;
        if (count) {
          for (let field of [i.mesh.instanceMatrix, i.attr]) {
            field.clearUpdateRanges();
            field.addUpdateRange(0, field.itemSize * count);
          }
          i.mesh.instanceMatrix.needsUpdate = true;
          i.attr.needsUpdate = true;
        }
      }
      count = 0;
    },
  };
}
export function legion(scene) {
  const mat = faceted('foe'),
    families = {};
  for (let k in foes) families[k] = rig(scene, k, k === 'boss' ? faceted('chief') : mat);
  const shade = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0x120911,
      map: radial(1.32),
      opacity: 0.81,
      depthWrite: false,
    }),
    48,
  );
  shade.frustumCulled = false;
  scene.add(shade);
  const flat = new T.Object3D();
  return (arr, t) => {
    let i = 0;
    for (const a of arr) {
      families[a.type].draw(a, t);
      if (a.preview) continue;
      const w = foes[a.type].r * 4.16;
      const y = height(a.x, a.z);
      flat.position.set(a.x, y + 0.084, a.z);
      flat.rotation.set(Math.atan(y - height(a.x, a.z + 1)), 0, Math.atan(height(a.x + 1, a.z) - y));
      flat.scale.set(w, 1, w);
      flat.updateMatrix();
      if (i < 48) shade.setMatrixAt(i++, flat.matrix);
    }
    shade.count = i;
    shade.instanceMatrix.needsUpdate = true;
    for (const k in families) families[k].commit();
  };
}
