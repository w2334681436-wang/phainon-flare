import { wildfire } from './wildfire.js';
import { finale, brokenWorld } from './finality.js';
import { constellation } from './zenith.js';
import { roadGate } from './gate.js';
import { position as meteorPosition, surfaceAt, fracture } from './impact.js';
import { contacts } from './occlusion.js';
import { firestorm, faultFunctions } from './apocalypse.js';
import * as T from 'three';
import { color, P, haze, fireLights } from './shape.js';
import { clamp, TAU, PI, rnd, smooth, height } from './common.js';
import { card } from './scenery.js';
const { white, hot, ember, gold, light } = P;
const C = new Map();
const pixel = (c) => {
  if (!C.has(c)) C.set(c, color(c));
  return C.get(c);
};
const G = 0xffb033,
  H = 0xff3617,
  R = 0xff1203,
  S = 0xfffaaf,
  I = 0xe3ecff,
  A = 0x67fff0;
// All expanding shockwaves, arc trails and ground telegraphs share one upload.
function stream(scene, N = 105000) {
  const g = new T.BufferGeometry(),
    v = new T.BufferAttribute(new Float32Array(N * 3), 3),
    col = new T.BufferAttribute(new Float32Array(N * 4), 4);
  v.setUsage(T.DynamicDrawUsage);
  col.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', v);
  g.setAttribute('tint', col);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      depthTest: true,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: haze,
      vertexShader: `attribute vec4 tint; varying vec4 c;uniform sampler2D topography;
      void main(){
        vec3 pos=position;
        float h=textureLod(topography,((pos.xz+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.),0.).r;
        float gap=pos.y-h;
        c=tint;c.a*=smoothstep(-.053,.091,gap)*smoothstep(.32,1.11,distance(pos,cameraPosition));
        pos.y=max(h+.024,pos.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
      fragmentShader: `varying vec4 c;void main(){gl_FragColor=c;}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  let n = 0;
  function dot(p, c, l) {
    v.setXYZ(n, ...p);
    col.setXYZW(n++, ...pixel(c), l);
  }
  function quad(a, b, c, d, k, l, r = l) {
    if (n > N - 7) return;
    dot(a, k, l);
    dot(b, k, l);
    dot(c, k, r);
    dot(c, k, r);
    dot(d, k, r);
    dot(a, k, l);
  }
  function line(a, b, w, k, l = 1) {
    const dx = a[0] - b[0],
      dy = a[1] - b[1],
      dz = a[2] - b[2],
      flat = Math.hypot(dx, dz);
    const length = Math.hypot(flat, dy);
    if (length < 0.00001) return;
    // Two perpendicular ribbons, including the vertical case for light pillars.
    const x = flat > 1e-6 ? (w * dx) / flat : w,
      z = flat > 1e-6 ? (w * dz) / flat : 0;
    const u = (-x * dy) / length,
      v = (w * flat) / length,
      q = (-z * dy) / length;
    function beam(i, j, k0) {
      quad(
        [a[0] - i, a[1] - j, a[2] - k0],
        [b[0] - i, b[1] - j, b[2] - k0],
        [b[0] + i, b[1] + j, b[2] + k0],
        [a[0] + i, a[1] + j, a[2] + k0],
        k,
        l,
      );
    }
    beam(-z, 0, x);
    beam(u, v, q);
  }
  function ring(x, y, z, r, width, k, alpha = 1, h = 0, start = 0, arc = TAU, slant = 0, follow = false) {
    let cnt = Math.ceil((Math.max(14, Math.min(128, r * 5.8)) * arc) / TAU) + 3;
    const pp = (a, d, dy) => {
      let X = x + d * Math.sin(a),
        Z = z - d * Math.cos(a);
      const elev = surfaceAt(X, Z),
        Y = (follow ? elev + y : y) + dy + slant * Math.sin(a - start - arc * 0.5);
      return [X, Math.max(elev + 0.073, Y), Z];
    };
    let p1 = pp(start, r, 0),
      p2 = pp(start, Math.max(0.017, r - width), h);
    for (let i = 1; i <= cnt; i++) {
      const a = start + (arc * i) / cnt,
        r1 = pp(a, r, 0),
        r2 = pp(a, Math.max(0.017, r - width), h);
      quad(
        p1,
        r1,
        r2,
        p2,
        k,
        alpha * (arc === TAU ? 1 : Math.pow(Math.sin((PI * (i - 0.5)) / cnt), 0.58)),
        width < 0.12 && !h ? alpha * 0.76 : 0,
      );
      p1 = r1;
      p2 = r2;
    }
  }
  function strip(a, start, end, r, c, u) {
    let q = Math.cos(a.aim),
      s = Math.sin(a.aim),
      x = a.x,
      z = a.z;
    function vert(i, t) {
      let X = x + s * i + q * t,
        Z = z - q * i + s * t;
      return [X, surfaceAt(X, Z) + 0.156, Z];
    }
    for (let i = start; i < end; i++) {
      const j = Math.min(end, i + 1);
      quad(vert(i, -r), vert(j, -r), vert(j, r), vert(i, r), c, 0.13 + 0.23 * u);
      for (let k of [-1, 1])
        quad(vert(i, r * k), vert(j, r * k), vert(j, (r - 0.17) * k), vert(i, (r - 0.17) * k), c, 0.96);
    }
  }
  return {
    quad,
    line,
    ring,
    strip,
    end() {
      mesh.visible = n > 0;
      g.setDrawRange(0, n);
      for (let attr of [v, col]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * attr.itemSize);
        attr.needsUpdate = true;
      }
      n = 0;
    },
  };
}
export function fx(scene, compact) {
  const furnace=wildfire(scene);
  const storm = firestorm(scene);
  const { line, ring, strip, end } = stream(scene, compact ? 150000 : 341000);
  const zenith = constellation(scene, { line, ring, chip, glow });
  const gate = roadGate(scene, { line, glow, chip });
  let particles = [],
    waves = [],
    sparks = [],
    nums = [],
    flames = [],
    rays = [];
  const M = compact ? 1750 : 5100;
  const chips = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    M,
  );
  const glowG = new T.PlaneGeometry(1, 1),
    glowM = new T.ShaderMaterial({
      uniforms: haze,
      vertexShader: `varying vec3 point,light; varying vec2 st;
      void main(){
        point=(instanceMatrix*vec4(position,1.)).xyz;
        st=uv-.5;
        light=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
      fragmentShader: `varying vec3 point,light;varying vec2 st;uniform sampler2D topography;
      void main(){
        float k=1.-2.*length(st);
        if(k<.013)discard;
        float level=texture2D(topography,((point.xz+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.)).r;
        float soft=smoothstep(.0,.34,point.y-level)*smoothstep(.37,1.36,distance(cameraPosition,point));
        gl_FragColor=vec4(light,pow(k,2.72)*soft);
      }`,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    });
  const halos = new T.InstancedMesh(glowG, glowM, 724),
    dummy = new T.Object3D(),
    col = new T.Color();
  // An empty first frame must also compile with USE_INSTANCING_COLOR.
  halos.setColorAt(0, col.setRGB(0,0,0));
  for (let m of [chips, halos]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
    m.count = 0;
  }
  halos.renderOrder = 4;
  let eye,
    cameraQ,
    density = 1;
  const flashes = [];
  function radiate(x, y, z, amp, life = 0.31) {
    if (flashes.length >= 36) flashes.shift();
    flashes.push({ x, y, z, amp, life, t: 0 });
  }
  function inst(mesh, c, l = 1) {
    const j = mesh.count++;
    dummy.updateMatrix();
    mesh.setMatrixAt(j, dummy.matrix);
    col.setHex(c).multiplyScalar(l);
    mesh.setColorAt(j, col);
  }
  function chip(x, y, z, w, h, k, rx = 0, ry = 0, rz = 0) {
    if (chips.count >= M) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(w, h, w);
    inst(chips, k);
  }
  function glow(x, y, z, w, k = hot, l = 1, s = 1) {
    if (halos.count >= 723) return;
    const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    const near = clamp((d - 0.75) / Math.max(0.92, w * 0.48));
    const gap = y - surfaceAt(x, z);
    l *= near * clamp((gap + 0.088) / Math.max(0.17, w * 0.147));
    if (l < 0.002) return;
    dummy.position.set(x, y, z);
    dummy.quaternion.copy(cameraQ);
    dummy.scale.set(w, w * s, 1);
    inst(halos, k, l * l);
  }
  function burst(x, y, z, n, k, spd = 7, dark = false) {
    n = Math.ceil(n * density * (compact ? 0.69 : 1));
    for (let i = 0; i < n; i++) {
      let a = rnd(0, TAU),
        v = rnd(0.16, 1.22) * spd;
      let b = dark && i % 3 === 0;
      particles.push({
        x,
        y,
        z,
        dx: Math.sin(a) * v,
        dy: rnd(-1, spd * 1.22),
        dz: Math.cos(a) * v,
        t: 0,
        dur: rnd(0.25, 0.87),
        k: b ? 0x261b2b : i % 4 ? k : white,
        w: b ? rnd(0.035, 0.112) : rnd(0.011, 0.043),
        b,
        a,
      });
    }
    if (particles.length > M) particles.splice(0, particles.length - M);
  }
  function boom(x, y, z, dur, r, k, h = 0.52, kind = 'shock', rot = 0, arc = TAU, slope = 0) {
    waves.push({ x, y, z, dur, r, k, h, kind, rot, arc, slope, t: 0 });
  }
  function pillar(x, y, z, k, r, dur) {
    flames.push({ x, y, z, k, r, dur, t: 0 });
  }
  function event(k, a, g) {
    furnace.flash(k,a,g);
    zenith.event(k, a, g);
    const p = g.p;
    if (k === 'clear') {
      storm.clear();
      flashes.length = 0;
      particles = [];
      waves = [];
      nums = [];
      sparks = [];
      flames = [];
      rays = [];
    }
    if(k==='ignite'){
      const y=surfaceAt(p.x,p.z);
      for(let i=0;i<4;i++)boom(p.x,y+.18,p.z,.76+i*.45,28+i*13,i%2?0xffb33a:0xff4207,.3+i*.69);
      burst(p.x,y+.84,p.z,138,0xff8307,14,true);
      for(let i=0;i<32;i++){
        const angle=i*2.4,r=4+(i%8)*2.36,x=p.x+Math.sin(angle)*r,z=p.z+Math.cos(angle)*r;
        pillar(x,surfaceAt(x,z),z,i%2?0xff4d13:0xffac28,.92+(i%5)*.26,.74+.047*i);
      }
    }
    if (k === 'cross' || k === 'deflect' || k === 'crossWon') {
      const b = k === 'cross' ? a.a : a,
        big = k === 'crossWon';
      const side = a.side || 1,
        yaw = Math.atan2(b.x - p.x, p.z - b.z);
      const gap = Math.hypot(b.x - p.x, b.z - p.z),
        len = k === 'deflect' ? gap : Math.min(2.04, gap * 0.5);
      const x = p.x + len * Math.sin(yaw),
        z = p.z - len * Math.cos(yaw),
        y = p.y + len * Math.sin(p.pitch) * 0.57 + 0.09;
      const color = a.miss ? 0xff4641 : big ? 0xffd133 : I;
      burst(x, y, z, big ? 68 : 35, color, big ? 11 : 7, false);
      radiate(x, y, z, -6, 0.19);
      sparks.push({ x, y, z, r: big ? 3.75 : 1.79, t: 0, k: color });
      for (let i = 0; i < 3; i++) {
        const q = i === 1 ? -1 : 1;
        const v = 1.32 + 0.59 * i;
        rays.push({
          x,
          y: y + (i === 2 ? 0.095 : 0),
          z,
          dx: Math.cos(yaw) * v,
          dy: side * q * (0.74 + 0.29 * i),
          dz: Math.sin(yaw) * v,
          t: 0,
          thin: true,
          k: i === 1 ? G : color,
        });
      }
      boom(x, y - 0.32, z, 0.264, 3.42, color, 0.083, 'cut', yaw - 1.56, 3.12, side * 0.93);
      if (big) boom(b.x, b.y + 0.72, b.z, 0.54, 6.28, G, 0.16, 'cut', 0, TAU, -0.7);
    } else if (k === 'stomp') {
      burst(a.x, a.y + 0.18, a.z, 114, I, 12, true);
      boom(a.x, a.y + 0.26, a.z, 0.58, 7.91, white, 1.22);
      pillar(a.x, a.y, a.z, I, 2.9, 0.51);
    } else if (k === 'footfall') {
      boom(p.x, surfaceAt(p.x, p.z) + 0.12, p.z, 0.37, 2.59, p.divine ? G : 0x767889, 0.14);
      burst(p.x, surfaceAt(p.x, p.z) + 0.21, p.z, 15, p.divine ? G : 0x796369, 2.88, true);
    } else if (k === 'sever') {
      burst(a.x, a.y, a.z, 187, light, 13, true);
      boom(a.x, a.y, a.z, 1.11, 21, S, 1.62);
      // Trails only expand behind the right-to-left travelling edge.
      for(let i=0;i<5;i++)rays.push({x:a.x,y:a.y,z:a.z,dx:14,dy:3.56+i*.18,dz:0,t:0,sever:true});
      pillar(a.x, a.y - 4, a.z, G, 1.76, 0.91);
    } else if (k === 'hit') {
      const b = a.a,
        x = b.x + rnd(-0.23, 0.23),
        z = b.z + rnd(-0.23, 0.23),
        y = b.y + Math.min(3, b.k.h * rnd(0.49, 0.88));
      burst(x, y, z, a.heavy ? 27 : 13, p.divine ? light : hot, 9);
      sparks.push({ x, y, z, t: 0, r: a.heavy ? 4.2 : 2.2 });
      // Coalesce successive impacts on one target without losing combo hits.
      const prev = a.meteor && nums.find((n) => n.victim === b && n.t < 0.323);
      if (prev) {
        prev.d += a.dmg;
        prev.crit = prev.crit || a.crit;
        prev.t = 0.09;
        prev.x = x;
        prev.y = y;
        prev.z = z;
      } else
        nums.push({ x, y, z, d: a.dmg, t: 0, q: rnd(-0.5, 0.5), crit: a.crit, victim: a.meteor ? b : null });
    } else if (k === 'kill') {
      let boss = a.type === 'boss',
        w = a.k.r;
      burst(a.x, a.y + a.k.h * 0.52, a.z, boss ? 235 : 38, ember, boss ? 14 : 5, true);
      boom(a.x, a.y + 0.26, a.z, 0.67, w * 3.86, gold, 1.06);
      if (boss || a.type === 'mage' || a.type === 'brute')
        pillar(a.x, a.y, a.z, boss ? gold : hot, boss ? 2.83 : 1.14, boss ? 1.19 : 0.73);
    } else if (k === 'spawn') {
      boom(a.x, a.y + 0.19, a.z, 0.73, 1.72, H, 0.83);
      burst(a.x, a.y + 0.21, a.z, 10, H, 4, true);
    } else if(k==='plant'){
      const point=a.bracePin||a, x=point.x,z=point.z,y=surfaceAt(x,z);
      burst(x,y+.07,z,35,I,7,true);
      boom(x,y+.12,z,.36,2.12,I,.84);
      boom(a.x,a.y+.14,a.z,.48,3.35,gold,.36);
      burst(a.x,a.y+.08,a.z,27,ember,4,true);
      radiate(x,y+.27,z,3.7,.24);
    } else if (k === 'meteor' || k === 'burn' || k === 'land' || k === 'eclipse') {
      let y = surfaceAt(a.x, a.z),
        r = k === 'land' ? 15 : k === 'eclipse' ? a.r : k === 'meteor' ? a.impact : 3.7;
      let c = k === 'meteor' ? 0xff6715 : g.boss ? I : H;
      if (k === 'meteor') {
        storm.hit(a);
        radiate(a.x, y + 1.06 * a.radius, a.z, 10.8 * a.radius, 0.68);
        burst(a.x, y + 0.32, a.z, a.final ? 164 : a.prime ? 76 : 30, G, 9 + 4.69 * a.radius, true);
        boom(a.x, y + 0.23, a.z, 0.56, r * 1.22, 0xe22d06, 1.16);
        if (a.prime) {
          boom(a.x, y + 0.16, a.z, 0.85, r * 1.48, 0xffb028, 0.236);
          pillar(a.x, y, a.z, 0xfe5208, a.radius * 0.96, 0.68);
        }
        for (let i = 0; i < (a.prime ? 5 : 3); i++) {
          const yaw = i * (a.prime ? 1.25664 : 2.0944) + rnd(-0.21, 0.18),
            m = rnd(1.12, 2.7) * a.radius,
            X = a.x + Math.cos(yaw) * m,
            Z = a.z + Math.sin(yaw) * m;
          pillar(X, surfaceAt(X, Z), Z, i % 2 ? 0xff4125 : 0xff9207, rnd(0.19, 0.43), rnd(0.29, 0.64));
        }
        sparks.push({ x: a.x, y: y + 0.61, z: a.z, t: 0, r: 4.82 * a.radius, k: 0xff6703 });
        return;
      }

      if(k==='eclipse'){
        radiate(a.x,y+2.62,a.z,21,.61);
        burst(a.x,y+2.6,a.z,192,I,29,true);
        boom(a.x,y+1.92,a.z,.52,r*.79,I,1.08);
        pillar(a.x,y,a.z,light,3.24,.74);
      }
      burst(a.x, y + 0.5, a.z, r > 10 ? 84 : 21, c, r > 10 ? 16 : 9, true);
      boom(a.x, y + 0.34, a.z, 0.76, r, c, 0.83);
      pillar(a.x, y, a.z, c, r > 10 ? 1.39 : 0.91, 0.43);
    } else if (k === 'warp') {
      burst(a.x, a.y + 2.47, a.z, 81, I, 9, true);
      pillar(a.x, a.y, a.z, I, 1.46, 0.34);
      for (let j = 0; j < 6; j++)
        boom(a.x, a.y + 0.52 + j * 0.85, a.z, 0.29, 2.38, I, 0.12, 'cut', j * 0.84, 2.42, 0.392);
    } else if (k === 'blast') {
      burst(a.x, a.y + 1.1, a.z, 39, 0xc8cdff, 9, true);
      boom(a.x, a.y + 0.55, a.z, 0.44, 5.69, 0xcfcaef, 0.49);
      pillar(a.x, a.y, a.z, white, 0.65, 0.52);
    } else if (k === 'challenge') {
      boom(p.x, p.y - 0.98, p.z, 0.76, 16, 0xff1137, 0.99);
      burst(p.x, p.y - 0.12, p.z, 31, white, 4);
    } else if (k === 'sidestep') {
      for (let i = 0; i < 8; i++)
        burst(a.x + ((a.destX - a.x) * i) / 8, a.y + 1.8, a.z + ((a.destZ - a.z) * i) / 8, 8, hot, 4, true);
      boom(a.x, a.y + 0.5, a.z, 0.52, 5.7, H, 0.61);
    } else if (k === 'arc') {
      if(g.ablaze){
        const x=p.x+Math.sin(p.yaw)*2.33,z=p.z-Math.cos(p.yaw)*2.33;
        burst(x,p.y-.2,z,a.g?41:23,0xff6913,6,true);
        boom(p.x,p.y-.55,p.z,.47,a.g?14:7.8,0xff4c08,.26,'cut',p.yaw-1.56,3.12,
             a.id==='q'||a.id==='a'?.78:-.77);
        radiate(x,p.y,z,4.12,.34);
      }
      if (a.id === 'star') return;
      radiate(
        p.x + Math.sin(p.yaw) * 3.41,
        p.y + 0.33,
        p.z - Math.cos(p.yaw) * 3.41,
        a.g ? 8.21 : -7.13,
        0.43,
      );
      const red = a.g && ['end', 'blitz'].includes(a.id);
      let big = ['w', 'e', 'f', 'end', 'blitz', 'plunge', 'parry'].includes(a.id),
        circle = ['w', 'plunge', 'parry'].includes(a.id);
      const h = p.y - 0.46;
      let angle = circle ? TAU : a.id === 'end' ? 3.58 : 2.72;
      let slope = a.id === 'end' ? .91 : circle
        ? 0
        : ['f', 'e'].includes(a.id)
          ? 1.56
          : ['a', 'q', 'rush'].includes(a.id)
            ? 0.91
            : -0.93;
      boom(
        p.x,
        h,
        p.z,
        a.id === 'q' ? 0.7 : big ? 0.48 : 0.325,
        a.id === 'q' ? 23 : a.id === 'end' ? 41 : a.id === 'w' ? 9 : a.g ? 8.8 : 5.1,
        red ? 0xff0734 : a.g ? S : 0x4075ff,
        0.32,
        'cut',
        p.yaw - angle / 2,
        angle,
        slope,
      );
      if (big || a.g) {
        boom(
          p.x,
          h,
          p.z,
          0.42,
          circle ? 8 : 6.49,
          white,
          0.13,
          'cut',
          p.yaw - angle / 2,
          angle,
          -slope * 0.43,
        );
        if (a.id === 'f' || a.id === 'end' || a.id === 'plunge') {
          for (let j = 0; j < (a.id === 'end' ? 20 : 7); j++) {
            let b = p.yaw + rnd(-0.81, 0.81),
              r = rnd(2.54, a.id === 'end' ? 24 : 10),
              x = p.x + Math.sin(b) * r,
              z = p.z - Math.cos(b) * r;
            pillar(x, surfaceAt(x, z), z, red ? 0xff1034 : G, a.id === 'end' ? 1.7 : 0.67, rnd(0.42, 0.94));
            burst(x, surfaceAt(x, z), z, 16, red ? 0xf93265 : 0x609bff, 8, true);
          }
        }
      }
    } else if (['enemyArc', 'bossArc'].includes(k)) {
      const q = k === 'bossArc' ? a.a : a;
      if (k === 'enemyArc' || ['sweep', 'cleave', 'lunge', 'warp', 'bolts'].includes(a.id)) {
        let angle = a.id === 'sweep' ? TAU : 2.38;
        boom(
          q.x,
          q.y + Math.min(1.5, q.k.h * 0.5),
          q.z,
          0.35,
          k === 'bossArc' ? 8 : q.k.reach,
          k === 'bossArc' ? I : H,
          0.29,
          'cut',
          q.aim - angle * 0.5,
          angle,
          0.53,
        );
      }
    } else if (k === 'feather') {
      let ang = rnd(0, TAU);
      rays.push({
        x: a.x,
        y: a.y + 1.28,
        z: a.z,
        dx: Math.sin(ang) * 4,
        dy: rnd(-5, 5),
        dz: Math.cos(ang) * 4,
        t: 0,
      });
    } else if (k === 'pop') burst(a.x, a.y, a.z, 18, H, 6);
    else if (['counter', 'perfect', 'ascend', 'break', 'phase'].includes(k)) {
      let x = a.x,
        z = a.z,
        y = surfaceAt(x, z) + 0.22;
      const red = k === 'phase';
      boom(x, y, z, 0.79, red ? 22 : 14, red ? I : light, 1.1);
      burst(x, y, z, 82, red ? I : white, 9, true);
    }
  }
  function update(g, dt, camera, options) {
    furnace.paint(g,options,waves);
    density = (options?.debris ?? 100) / 100;
    const { p, t } = g;
    for (let j = flashes.length - 1; j >= 0; j--) {
      flashes[j].t += dt;
      if (flashes[j].t > flashes[j].life) flashes.splice(j, 1);
    }
    let n = 0;
    if(g.heat>.01)fireLights[n++].set(p.x+Math.sin(p.yaw+.35)*1.42,p.y-.23,p.z-Math.cos(p.yaw+.35)*1.42,g.heat*(4.4+Math.sin(t*8.)));
    for (let i = flashes.length - 1; i >= 0 && n < 4; i--) {
      const q = flashes[i];
      fireLights[n++].set(q.x, q.y, q.z, q.amp * (1 - q.t / q.life) ** 2);
    }
    for (const m of g.meteors) {
      if (n === 6) break;
      if (m.age < m.dur * 0.57) continue;
      const { x, y, z } = meteorPosition(m);
      fireLights[n++].set(x, y, z, 9.918 * m.radius);
    }
    while (n < 6) fireLights[n++].set(0, 0, 0, 0);
    eye = camera.position;
    cameraQ = camera.quaternion;
    storm.draw(g, dt, camera);
    chips.count = halos.count = 0;
    gate(g, options);
    zenith.draw(g, dt, camera, options);
    for (const a of g.mobs)
      if (!a.dead) {
        let r = a.k.r,
          xx = a.x + Math.sin(a.face) * r * 0.43,
          zz = a.z + Math.cos(a.face) * r * 0.43;
        let y = a.y + a.k.h * 0.656;
        if (a.type === 'boss') y = a.y + 4.11;
        if (a.type === 'boss') {
          glow(xx, y + 0.74, zz, 1.24 + a.tell, I, 0.42 + a.tell * 0.29);
          if (a.drift || a.dive) glow(xx, y - 0.4, zz, 1.4, I, 0.97, 2.88);
        } else {
          glow(xx, y, zz, r * (a.tell > 0 ? 2.16 : 1.04), 0xff1511, 0.57 + 1.26 * a.tell);
          if (a.falling && a.born > 0.48) {
            let da = a.face,
              dy = a.y + 0.25;
            line(
              [xx, dy + 0.33, zz],
              [xx - 2.33 * Math.sin(da), dy + 0.74, zz - 2.33 * Math.cos(da)],
              0.022,
              0xef3224,
              0.42,
            );
            if (Math.random() < dt * 6) burst(a.x, dy, a.z, 3, 0xdc5034, 1.66, true);
          }
        }
        if (a.guard > 0 && a === g.boss) {
          for (let j = 0; j < 4; j++)
            ring(
              a.x,
              a.y + 1.66 + j * 0.3,
              a.z,
              1.64 - j * 0.075,
              0.06,
              I,
              1.16,
              0.029,
              t * 4 + 1.5 * j,
              2.32,
              0.445,
            );
        }
        if (a.tell && !a.preview && !a.clash) {
          let u = a.tell;
          if (a !== g.boss) {
            if (a.type !== 'mage' && a.type !== 'fly')
              ring(a.x, 0.12, a.z, a.k.reach, 0.168, H, 0.51 + 0.51 * u, 0.035, a.aim - 1.11, 2.22, 0, true);
            glow(xx, y + 0.44, zz, 1 + 1.8 * u, H, 1.48, 1.4);
          } else {
            if (a.move === 'drop') {
              ring(a.destX, 0.12, a.destZ, 6.24, 0.31, 0xff5435, 1.48, 0.15, 0, TAU, 0, true);
              ring(a.destX, 0.15, a.destZ, 6.19 * u, 0.56, I, 0.88, 0.14, 0, TAU, 0, true);
              glow(a.destX, surfaceAt(a.destX, a.destZ) + 1.12, a.destZ, 3.42, I, 0.23 + 0.6 * u, 5);
            }
            if (a.move === 'warp') {
              const x = a.destX,
                z = a.destZ;
              ring(x, 0.14, z, 2.04, 0.14, I, 1.26, 0.54, 0, TAU, 0, true);
              glow(x, surfaceAt(x, z) + 2.46, z, 1.26, I, 1, 4.26);
              if (a.appeared) strip(a, 0, 8.18, 4.16, 0xfc9b69, u);
            }
            if (a.move === 'sweep') {
              ring(a.x, 0.19, a.z, 7.42, 0.21, R, 1, 0.055, 0, TAU, 0, true);
              ring(a.x, 0.14, a.z, 7.42 * u, 0.54, H, 0.85, 0.25, 0, TAU, 0, true);
            }
            if (a.move === 'lunge') strip(a, 0, a.range + 1, 2.14, R, u);
            if (a.move === 'cleave') {
              strip(a, -35, 35, 1.77, R, u);
              strip({ ...a, aim: a.aim + PI * 0.5 }, -35, 35, 1.77, R, u);
            }
            for (let j = 0; j < 9; j++)
              glow(
                a.x + Math.sin((j * TAU) / 9 + t) * r * 1.56,
                y + Math.cos((j * TAU) / 9 + t) * r * 1.56,
                a.z,
                1.15 + u,
                I,
                0.46 + u * 0.4,
              );
          }
        }
      }
    if (g.state === 'ending' && g.clock > 1.11 && g.clock < 2.57) {
      glow(p.x, p.y + 4.26, p.z - 11.62, 7.3, G, 0.79);
    }
    if (g.state === 'descent') {
      const a = g.boss;
      ring(a.x, 0.28, a.z, 6.21, 0.28, gold, 0.95, 3.4, 0, TAU, 0, true);
      for (let i = 0; i < 11; i++) {
        let an = (i * TAU) / 11 + t * 0.18,
          x = a.x + 5.4 * Math.sin(an),
          z = a.z - 5.4 * Math.cos(an);
        line([x, 0, z], [x, 25, z], 0.044, gold, 0.43);
        glow(x, 1, z, 3.2, gold, 1.61);
      }
    }
    if (g.boss && (g.state === 'boss' || g.state === 'descent')) {
      // Shafts and free-floating fracture shards at the perimeter of the white hole.
      for (let j = 0; j < 37; j++) {
        const a = j * 2.39996 + t * 0.008,
          r = 31 + 17 * Math.sin(j * 0.81);
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r,
          y = surfaceAt(x, z);
        if ((p.x - x) ** 2 + (p.z - z) ** 2 < 39) continue;
        const y2 = 28 + 18 * Math.sin(j * 1.73),
          fade = 0.56 + 0.31 * Math.sin(j * 1.03 + t);
        const x2 = x + Math.sin(a) * 0.9;
        if (j % 4 === 0) {
          glow(x, y + 0.47, z, 5.4, light, 0.78, 2.36);
          glow(x, y + 6.3, z, 2.51, light, 0.68, 9.1);
          line([x, y, z], [x2, y2, z - 0.3], 0.061, light, 0.45);
        }
        line([x, y, z], [x2, y2, z - 0.3], 0.013, white, fade);
        glow(x, y + 0.36, z, 5.34, light, 0.99, 0.137);
        for (let k = 0; k < 3; k++) {
          const Y = y + ((t * 1.11 + j * 1.47 + 3.75 * k) % 17);
          chip(
            x + Math.sin(k + a) * 2.64,
            Y,
            z + 0.41 * k,
            0.068,
            0.179,
            0x211b24,
            t * 0.63 + j,
            a + t * 0.47,
            k,
          );
        }
      }
    }
    if (p.reprisal) {
      for (let j = 0; j < 8; j++)
        ring(p.x, p.y - 0.84 + j * 0.196, p.z, 1.65, 0.046, G, 0.64, 0.03, t * 4 + j * 0.41, 1.46, 0.21);
    }
    for (const q of g.zones) {
      let u = 1 - q.life / q.dur,
        k = R;
      if (q.kind === 'fire') {
        ring(q.x, 0.195, q.z, q.r, 0.146, k, 1.22, 0.19, 0, TAU, 0, true);
        ring(q.x, 0.16, q.z, q.r, q.r * 0.57, k, 0.37 + u * 0.18, 0.08, 0, TAU, 0, true);
        ring(q.x, 0.186, q.z, q.r * (1 - u), 0.211, H, 1.2, 0.26, 0, TAU, 0, true);
        glow(q.x, surfaceAt(q.x, q.z) + 0.64, q.z, q.r * (0.8 + u), k, 0.72);
        if (u > 0.6) chip(q.x, surfaceAt(q.x, q.z) + 17 * (1 - u), q.z, 0.41, 2.46, ember);
      } else if (q.kind === 'ring') {
        ring(q.x, 0.24, q.z, q.r, 0.58, I, 1.21, 0.71, 0, TAU, 0, true);
        ring(q.x, 0.28, q.z, q.r, 0.206, light, 1, 0.12, 0, TAU, 0, true);
      }
    }
    for (const b of g.bullets) {
      let { x, y, z, vx, vz } = b;
      if (b.blade) {
        const d = Math.hypot(vx, vz),
          u = vx / d,
          v = vz / d;
        const radiant = b.golden,
          span = b.width || 2.37;
        const power = radiant ? clamp(b.age * 11) * clamp((0.782 - b.age) * 7.43) : 1;
        const color = radiant ? 0xffb60c : 0xafc2fe,
          core = radiant ? 0xfff3b3 : 0xf0faff;
        const pt = (s, lag = 0) => [
          x + s * v - u * (0.21 * s * s + lag),
          y + s * b.tilt,
          z - s * u - v * (0.21 * s * s + lag),
        ];
        for (let j = 0; j < 36; j++) {
          let k = (j / 18 - 1) * span,
            r = k + span / 18,
            w = Math.max(0.01, 1 - (k / span) ** 2) * power;
          line(pt(k), pt(r), 0.068 * w, core, 1.48);
          line(pt(k, 0.039), pt(r, 0.039), 0.263 * w, color, 0.72);
          line(pt(k, 0.35), pt(r, 0.35), 0.024 * w, white, 0.87);
          line(pt(k, 0.65), pt(r, 0.65), 0.014 * w, color, 0.87);
          if (j % 6 === 0) {
            let q = pt(k);
            glow(q[0], q[1], q[2], 2.39, color, 0.75 * w, 0.33);
          }
        }
        continue;
      }
      chip(x, y, z, 0.31, 0.45, H, t, 2 * t, t);
      glow(x, y, z, 2.6, H, 1.89);
      line([x, y, z], [x - vx * 0.175, y, z - vz * 0.175], 0.091, H, 1);
    }
    if (haze.inferno.value > 0.01) {
      for (let j = 0; j < 46; j++) {
        const u = (g.t * (1.03 + 0.32 * Math.sin(j * 12.29)) + j * 0.6761) % 1;
        const yaw = haze.stormYaw.value + Math.sin(j * 95.34) * 1.16;
        let r = 15.44 + 10 * Math.cos(j * 5.66) + 2.67 * u;
        let x = p.x + Math.sin(yaw) * r,
          y = p.y + (1 - u) * r * 1.49 - 0.51,
          z = p.z - Math.cos(yaw) * r;
        const alpha = haze.inferno.value * Math.sin(PI * u);
        line(
          [x, y, z],
          [x + 0.45 * Math.sin(j), y + 3.8, z - 0.28],
          0.013 + 0.037 * (1 - u),
          j % 2 ? H : G,
          0.76 * alpha,
        );
        if (j % 2) glow(x, y, z, 0.82, G, alpha * 0.92, 2.2);
      }
    }
    for (const m of g.meteors) {
      if (m.age < 0) continue;
      const { x, y, z, f: u } = meteorPosition(m);
      const radius = m.radius;
      glow(x, y, z, 5.11 * radius, 0xff7409, 0.94);
      glow(x, y + 0.55, z, 2.84 * radius, G, 0.76, 1.88);
      glow(m.x, m.y + 0.34, m.z, m.impact * 1.35, H, 0.91 * (1 - u), 0.47);
      for (let j = 0; j < 8; j++) {
        const w = (m.age * 1.61 + j * 0.321) % 1,
          dx = Math.sin(j * 8.83) * 1.29,
          dz = Math.sin(j * 2.13);
        const q = w * 0.45,
          X = x + dx + q * m.tilt,
          Y = y + m.H * q,
          Z = z + dz + q * m.drift;
        line([X, Y, Z], [X + 0.037 * m.tilt, Y + 0.96, Z - 0.2], 0.048 * (1 - w), j % 2 ? G : S, 0.94);
      }
      if (m.prime || u < 0.63)
        ring(
          m.x,
          0.147,
          m.z,
          m.impact * (0.55 + 0.23 * u),
          0.193,
          0xff6111,
          0.62 * (1 - u),
          0.087,
          m.spin,
          TAU,
          0,
          true,
        );
    }
    if (p.transform) {
      const focus = clamp(1 - p.transform / 1.46);
      const progress = Math.sin(Math.PI * focus),
        w = progress ** 0.71;
      const centre = new T.Vector3(0, 0, -4.03).applyMatrix4(camera.matrixWorld);
      const radial = (a, r, z = 0) => {
        const v = new T.Vector3(Math.sin(a) * r, Math.cos(a) * r, z);
        return v.applyQuaternion(cameraQ).add(centre).toArray();
      };
      // Twelve burning sigils fold into the core of the weapon. Alternating
      // ribs lift out of the plane before the gold blade opens.
      for (let j = 0; j < 12; j++) {
        const a = (j * TAU) / 12 + focus * 1.14;
        const radius = 0.38 + 4.21 * Math.abs(focus - 0.48) ** 1.02;
        const peel = Math.sin(focus * Math.PI * 2 + j * PI) * 0.36;
        const pt = radial(a, radius, peel),
          far = radial(a, radius + 0.48 * w, peel + 0.116);
        const l = radial(a - 0.047, radius + 0.177 * w, peel),
          r = radial(a + 0.047, radius + 0.177 * w, peel);
        for (let x of [l, r]) {
          line(pt, x, 0.009 * w, white, w);
          line(x, far, 0.014 * w, G, w);
        }
        glow(...pt, 0.81 * w, j % 3 ? G : white, w);
        for (let k = 1; k < 9; k++) {
          const angle = a + (TAU * k) / 108;
          const R = radius + 0.14 + 0.044 * Math.sin(k * 0.39);
          line(radial(angle, R, 0), radial(angle + TAU / 108, R + 0.008, 0), 0.0064 * w, light, 0.87 * w);
          if (k % 2)
            line(
              radial(angle, R + 0.05, 0),
              radial(angle, R + 0.078 + 0.024 * Math.sin(t * 3.1 + k), 0),
              0.0048 * w,
              white,
              w,
            );
        }
      }
      const a = clamp(1 - Math.abs(focus - 0.495) * 6);
      glow(...centre, 2.24 * a, white, a, 1.18);
      glow(...centre, 14 * a, light, a, 0.031);
    }
    if (p.divine && p.speed > 0.24 && !p.transform) {
      const forward = p.yaw,
        right = forward + PI * 0.5;
      for (const sign of [-1, 1])
        for (let i = 0; i < 13; i++) {
          let phase = (i * 0.618 + t * 0.96) % 1,
            off = sign * (1.24 + i * 0.123);
          const X = p.x + off * Math.sin(right),
            Z = p.z - off * Math.cos(right);
          const d = 4.47 - 3.78 * phase;
          const y = p.y - 0.76 + 0.66 * Math.sin(i * 9.85 + t);
          const pt = (s) => [X + s * Math.sin(forward), y, Z - s * Math.cos(forward)];
          line(
            pt(d),
            pt(d + 0.24 + p.speed * 0.62),
            0.0039,
            i % 5 === 0 ? white : G,
            0.84 * p.speed * Math.sin(phase * PI),
          );
        }
    }
    if (p.divine || p.transform) {
      let is = p.transform > 0;
      for (let j = 0; j < (is ? 68 : 23); j++) {
        const a = j * 2.42 + t * (is ? 3.1 : 0.408),
          r = (is ? 1.66 : 2.14) + 0.54 * Math.sin(j),
          y = p.y - 1.8 + ((t * (is ? 4.1 : 1.4) + 5.373 * j) % 4.27);
        const x = p.x + r * Math.sin(a),
          z = p.z - r * Math.cos(a);
        chip(x, y, z, 0.016, is ? 0.186 : 0.073, white, 0.36, a, 0.32);
        if (j % 3 === 0) glow(x, y, z, 0.65, gold, 0.71);
      }
    }
    if (p.attack?.id === 'end') {
      const a = p.attack.time / p.attack.dur,
        charge = Math.sin(Math.PI * a);
      for (let i = 0; i < 14; i++) {
        let q = i * 2.39,
          t0 = t * 6.24 + i * 0.32,
          R = 4 + (i % 4) * 2;
        let x = p.x + Math.sin(q) * R,
          z = p.z - Math.cos(q) * R;
        let v = 0.06 + Math.pow(charge, 2) * 0.24;
        line([x, surfaceAt(x, z), z], [x + Math.sin(t0), p.y+3 + 11 * charge, z + 0.45], v, 0xff3159, 0.35);
        glow(x, p.y+.24, z, 3.61, 0xff0418, 0.68, 6);
      }
    }
    for (let a of particles) {
      a.t += dt;
      let u = 1 - a.t / a.dur;
      if (u < 0) continue;
      const divisions = Math.max(1, Math.ceil(dt / 0.024));
      for (let q = 0; q < divisions; q++) fracture(a, dt / divisions);
      const w =
        a.w * u * clamp(Math.hypot(a.x - camera.position.x, a.z - camera.position.z) * 0.373, 0.18, 1);
      if (Math.hypot(p.x - a.x, p.z - a.z) < 0.89 && Math.abs(p.y - a.y) < 0.94) continue;
      if (a.b) chip(a.x, a.y, a.z, w, w * 1.83, a.k, a.rest ? 1.49 : a.a + t * 7, a.a, a.rest ? 0.42 : t * 4);
      else
        line([a.x, a.y, a.z], [a.x - a.dx * 0.035, a.y - a.dy * 0.035, a.z - a.dz * 0.035], w, a.k, 0.7 + u);
    }
    particles = particles.filter((a) => a.t < a.dur);
    for (let a of waves) {
      a.t += dt;
      let k = clamp(a.t / a.dur),
        r = (1 - (1 - k) ** 2) * a.r,
        l = 1 - k;
      let cut = a.kind === 'cut',
        { x, y, z } = a;
      if (r < 0.12) continue;
      const follow = !cut && y - surfaceAt(x, z) < 1.72;
      const level = follow ? clamp(y - surfaceAt(x, z), 0.09, 0.32) : y;
      ring(x, level, z, r, cut ? 1.31 : 0.8, a.k, 0.9 * l, cut ? -0.31 : a.h, a.rot, a.arc, a.slope, follow);
      const blood = a.k === 0xff0734;
      if (cut && a.k === 0x4075ff && r > 0.76) {
        ring(x, y + 0.084, z, r, 0.41, 0xffad08, l * 1.25, 0.12, a.rot, a.arc, a.slope);
        ring(x, y - 0.15, z, r - 0.71, 0.062, 0xffce46, l * 1.16, 0.04, a.rot, a.arc, a.slope);
        for (let j = 1; j < 19; j++) {
          let yaw = a.rot + (a.arc * j) / 19;
          let X = x + (r - 0.68) * Math.sin(yaw),
            Y = y - 0.14 + a.slope * Math.sin(yaw - a.rot - a.arc * 0.5),
            Z = z - (r - 0.68) * Math.cos(yaw);
          let size = 0.072 + 0.072 * Math.sin(j * 62);
          chip(X, Y, Z, size * 0.6, size * 1.26, S, 0, yaw, 0.04);
          glow(X, Y, Z, 0.83, G, 0.92 * l, 0.71);
        }
      }
      ring(
        x,
        level + 0.025,
        z,
        r,
        0.08,
        blood ? 0xff7a92 : S,
        1.13 * l,
        cut ? -0.076 : 0,
        a.rot,
        a.arc,
        a.slope,
        follow,
      );
      if (cut) ring(x, y + 0.09, z, r - 0.144, 0.62, a.k, 0.58 * l, 0.052, a.rot, a.arc, a.slope);
    }
    waves = waves.filter((a) => a.t < a.dur);
    for (let b of flames) {
      b.t += dt;
      let u = clamp(b.t / b.dur),
        s = (1 - u) ** 2,
        x = b.x,
        z = b.z,
        y = b.y,
        r = b.r;
      ring(x, 0.139, z, (0.4 + u) * r, r * 0.64, b.k, 0.59 * s, (3.17 + s * 5.07) * r, 0, TAU, 0, true);
      if (s > 0.005) line([x, y, z], [x, y + (2 + 8.9 * s) * r, z], 0.086 * r * s, b.k, 0.62 * s);
      glow(x, y + r, z, r * 4.11, b.k, 1.08 * s, 1.76);
    }
    flames = flames.filter((a) => a.t < a.dur);
    for (const a of sparks) {
      a.t += dt;
      glow(a.x, a.y, a.z, a.r, a.k || hot, a.k ? 1.09 * clamp(1 - a.t / 0.23) : 2.12 * clamp(1 - a.t / 0.23));
      glow(a.x, a.y, a.z, a.r * 1.43, white, clamp(1 - a.t / 0.23), 0.109);
    }
    sparks = sparks.filter((a) => a.t < 0.23);
    for (const a of rays) {
      a.t += dt;
      const { x, y, z, dx, dy, dz } = a;
      line(
        [x + dx, y + dy, z + dz],
        [x-dx*(a.sever?smooth(a.t/.17):1),y-dy*(a.sever?smooth(a.t/.17):1),z-dz],
        a.thin ? 0.019 : 0.066,
        a.k || white,
        clamp(1 - a.t / (a.thin ? 0.18 : 0.32)),
      );
    }
    rays = rays.filter((a) => a.t < 0.32);
    for (const f of nums) f.t += dt;
    nums = nums.filter((a) => a.t < 0.74).slice(-34);
    for (let m of [chips, halos])
      if (m.count) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    end();
  }
  return {
    event,
    update,
    get numbers() {
      return nums;
    },
  };
}
// A quarter-resolution bright pass and separable Gaussian blur.
export function grade(renderer) {
  const target = (w, h, depthBuffer = false) => new T.WebGLRenderTarget(w, h, { depthBuffer });
  const screen = target(1, 1, true),
    a = target(1, 1),
    b = target(1, 1),
    cam = new T.Camera();
  const zBuffer = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const gl = renderer.getContext();
  const bright = card(
    `uniform sampler2D tex;varying vec2 st;void main(){vec3 c=texture2D(tex,st).rgb;gl_FragColor=vec4(c*smoothstep(.65,.99,dot(c,vec3(.37,.48,.15))),1.);}`,
    { tex: { value: screen.texture } },
  );
  const blur = card(
    `uniform sampler2D tex;uniform vec2 axis;varying vec2 st;
 void main(){vec3 c=texture2D(tex,st).rgb*.228;
 for(int i=1;i<=2;i++){float k=i==1?.309:.077;vec2 d=axis*(i==1?1.385:3.23);
 c+=k*(texture2D(tex,st+d).rgb+texture2D(tex,st-d).rgb);}gl_FragColor=vec4(c,1.);}`,
    { axis: { value: new T.Vector2() }, tex: { value: null } },
  );
  const U = {
    src: { value: screen.texture },
    reproject: {value:new T.Matrix4()},
    shutter: {value:0},
    motionOn: {value:0},
    distances: { value: null },
    contactsOn: { value: 0 },
    severPhase:{value:-1},
    texel: { value: new T.Vector2(1, 1) },
    mask: { value: a.texture },
    exposure: { value: 1 },
    kick: { value: 0 },
    bloom: { value: 0 },
    cinematic: { value: new T.Vector3(-1, -1, 1) },
    ...haze,
  };
  const ruins = brokenWorld({ cinematic: U.cinematic, texel: U.texel });
  const result = card(
    `uniform float severPhase;uniform sampler2D src,mask;uniform mat4 reproject;uniform float shutter,motionOn;uniform float kick,bloom,sun,time,exposure,ascension,wild,breakout;uniform vec3 velocity;varying vec2 st;
 ${faultFunctions}
 ${contacts}
 ${finale}
 void main(){
  vec2 r=st-.5;
  // Evaluate depth before any glitch displacement. A displaced lookup must
  // not jump from background into either the grip or the blade.
  bool layered=fault>.001||severPhase>=0.||(cinematic.x>=1.4&&cinematic.x<4.21);
  float z0=layered?texture2D(distances,st).r:1.;
  bool gauntlet=z0<.19;
  vec2 coord=st;
  if(fault>.001&&!gauntlet){
    vec2 q=disturbed(st);
    if(texture2D(distances,q).r>=.19)coord=q;
  }
  vec3 c=texture2D(src,coord).rgb;
  // Camera reprojection in normalized clip space, combined with a single
  // exposure for dash zoom. The split depth buffer can reject foreground
  // taps and isolate the first-person grip from the moving scenery.
  float impulse=velocity.z;
  vec2 radial=st-.5-vec2(velocity.x*.243,.018*velocity.y);
  float peripheral=smoothstep(.075,.61,length(r));
  float stretch=smoothstep(.16,.72,length(r))*impulse;
  if(shutter>.0001 && (motionOn>.5 || impulse>.092)){
    float depth=contactsOn>.5?texture2D(distances,st).x:1.;
    bool rig=depth<.19;
    float z=contactsOn>.5?clamp((depth-.20)*1.25,0.,1.):.994;
    vec4 prev=reproject*vec4(2.*r,z*2.-1.,1.);
    vec2 vel=prev.xy/(2.*max(.09,prev.w))-r;
    vel*=motionOn*(rig?.034:1.)*(.12+.88*peripheral);
    vec2 extra=-(radial*(.11+.067*abs(velocity.y))+vec2(-.055*velocity.x,0.))*stretch;
    vec2 delta=(vel+extra*(rig?.22:1.))*shutter;
    float distPx=length(delta/texel);
    delta*=min(1.,.039/max(.00002,texel.y*distPx));
    if(distPx>1.05){
      vec3 acc=c;float total=1.;
      for(int i=1;i<8;i++){
        float x=float(i)/7.;
        vec2 q=st+delta*x;
        float w=1.-.77*x;
        if(contactsOn>.5){
          float zq=texture2D(distances,q).x;
          if(rig!=(zq<.19))w=0.;
          else if(!rig)w*=1.-.91*smoothstep(.001,.005,abs(depth-zq));
        }
        acc+=texture2D(src,q).rgb*w;total+=w;
      }
      c=mix(c,acc/total,smoothstep(1.,3.5,distPx));
    }
  }
  if(impulse>.092){
    float a=atan(radial.y,radial.x);
    float id=floor((a+3.142)*105.);
    float seed=fract(sin(id*5.182)*421.316);
    float line=pow(abs(sin(a*330.+seed*4.18)),18.)*pow(seed,8.);
    float travel=fract(length(radial)-time*(1.19+.82*seed)+seed*12.);
    c+=mix(vec3(.381,.668,1.),vec3(1.,.658,.177),sun)*stretch*line*exp(-25.*abs(travel-.4))*2.15;
  }
  if(ascension>.0){
    float k=sin(ascension*3.14159);
    float shock=exp(-abs(length(r*vec2(texel.y/texel.x,1.))-(ascension-.454)*2.12)*62.);
    c*=1.-.52*k*k*smoothstep(.26,.46,ascension)*(1.-smoothstep(.49,.71,ascension));
    c+=vec3(1.,.57,.092)*(.53*shock+.19*k*exp(-abs(r.x)*19.));
  }
  if(kick>.038&&!layered){
   vec2 d=r*kick*.0051;
   c.r=texture2D(src,st+d).r;c.b=texture2D(src,st-d*.68).b;
   c=mix(c,texture2D(src,st-d*2.2).rgb,kick*.27);
  }
  if(contactsOn>.5&&fault<.11){
    float ao=obscurance(st);
    c*=vec3(1.)-ao*vec3(1.03,.98,.84);
  }
  c=(c-.44)*1.083+.42;
  c+=texture2D(mask,st).rgb*(.167+sun*.028)*bloom;
  c*=1.-.84*dot(r,r);
  c+=.018*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
  if(fault>.001&&!gauntlet)c=rupture(c,st);
  if(severPhase>=0.){
    vec2 uv=(st-vec2(.5,.526))*vec2(texel.y/texel.x,1.);
    float d=abs(uv.y-uv.x*.274);
    float v=severPhase;
    float front=(.568-v)*12.;
    float e=smoothstep(.45,.563,v)*(1.-smoothstep(.68,.953,v));
    float leading=exp(-abs(uv.x-front)*13.);
    float beam=smoothstep(-.175,.086,uv.x-front)*e;
    float f=fract(uv.x*8.+time*3.);
    if(!gauntlet){
      float core=exp(-d*304.)+exp(-abs(d-.011)*410.)*.58;
      float grit=step(.71,rng(floor(uv*vec2(67.,73.))+floor(v*61.)));
      c+=intensity*beam*(vec3(1.,.015,.076)*(exp(-d*25.)*1.27+grit*.47*exp(-d*9.))+
         vec3(1.,.65,.73)*(core+.64*leading*exp(-d*5.))+
         vec3(1.,.14,.35)*exp(-abs(d-.027-.018*f)*380.));
    }else{
      c+=vec3(.16,.012,.019)*beam*exp(-d*4.)*intensity;
    }
  }
  if(wild>.001){
    float edge=pow(max(0.,4.*dot(r,r)-.25),1.52);
    float flicker=.62+.12*sin(time*7.+29.*r.x)+.11*sin(time*3.-31.*r.y+7.*sin(r.x*23.));
    c+=vec3(.41,.057,.002)*wild*edge*flicker;
    c+=vec3(.4,.107,.021)*breakout*(.21+edge)*(.39+.34*sin(atan(r.x,r.y)*71.+time*11.));
  }
  c*=exposure;
  if(cinematic.x>=1.4||cinematic.y>=0.)c=finalGrade(c,gauntlet);
  gl_FragColor=vec4(c,1.);
 }`,
    U,
  );
  function pass(dest, q) {
    renderer.setRenderTarget(dest);
    renderer.render(q, cam);
  }
  const vp=new T.Matrix4(),prior=new T.Matrix4(),lastCam=new T.Vector3(),lastFacing=new T.Quaternion();
  let history=null;
  return {
    resize(w, h, msaa, detail) {
      history=null;
      const samples = msaa ? Math.min(4, renderer.capabilities.maxSamples) : 0;
      // setSize alone doesn't recreate a same-size framebuffer when toggling MSAA.
      if (samples !== screen.samples || !screen.depthTexture) {
        screen.dispose();
        screen.samples = samples;
        screen.depthTexture = zBuffer;
        U.distances.value = screen.depthTexture;
      }
      U.contactsOn.value = +detail;
      U.texel.value.set(1 / w, 1 / h);
      screen.setSize(w, h);
      a.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      b.setSize(a.width, a.height);
    },
    begin() {
      renderer.setRenderTarget(screen);
      if (screen.depthTexture) gl.depthRange(0.2, 1);
      renderer.clear();
    },
    foreground() {
      if (screen.depthTexture) gl.depthRange(0, 0.18);
      else renderer.clearDepth();
    },
    end(kick, glow, exposure = 1, g, opt,camera,dt=0) {
      U.motionOn.value=0;U.shutter.value=0;
      const matrix=U.reproject.value.identity();
      const allow=camera&&dt>0&&opt.shutter>0&&g.state!=='menu';
      if(allow){
        vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        if(history===g.p){
          const delta=lastCam.distanceToSquared(camera.position);
          const turn=1-Math.abs(lastFacing.dot(camera.quaternion));
          if(delta<42 && turn<.105 && (delta>.0008 || turn>1.1e-6 || haze.velocity.value.z>.09)){
            matrix.copy(vp).invert().premultiply(prior);
            U.motionOn.value=1;
          }
        }
        // Treat intensity as shutter angle and bound large jumps on slow GPUs.
        U.shutter.value=opt.shutter*.018*Math.min(1.18,.023/Math.max(.001,dt));
        prior.copy(vp);lastCam.copy(camera.position);lastFacing.copy(camera.quaternion);history=g.p;
      }else history=null;
      const c = U.cinematic.value;
      c.set(
        g.state === 'ending' ? g.clock : g.state === 'won' ? 8.72 : -1,
        g.state === 'defeat' ? g.clock : g.state === 'lost' ? 4.94 : -1,
        opt.light ? 1 : 0.42,
      );
      const hit=g.p.attack;
      U.severPhase.value=hit?.id==='end'?clamp(hit.time/hit.dur):
        g.state==='ending'&&g.killingBlow&&g.clock<.55?.59+g.clock*.68:-1;
      U.exposure.value = exposure;
      if (screen.depthTexture) gl.depthRange(0, 1);
      if (glow) {
        pass(a, bright);
        const u = blur.material.uniforms;
        u.tex.value = a.texture;
        u.axis.value.set(1.46 / a.width, 0);
        pass(b, blur);
        u.tex.value = b.texture;
        u.axis.value.set(0, 1.46 / a.height);
        pass(a, blur);
      }
      U.bloom.value = +glow;
      U.kick.value = kick;
      pass(null, result);
      if (c.x > 4.27 && c.x < 8.37) pass(null, ruins);
    },
  };
}
