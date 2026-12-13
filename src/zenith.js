// Zephyro. Curved, layered cuts are one evolving indexed strip batch. Their
// dark shear can still be read against the backlit event horizon.
import * as T from 'three';
import { clamp, smooth, TAU, PI, angle } from './common.js';
import { haze } from './shape.js';
import { pullFalloff } from './break.js';
import { surfaceAt as floor } from './impact.js';
const { sin, cos, pow, max, min, abs } = Math;
const pearl = 0xd2e2ff,
  gold = 0xffb756,
  dusk = 0xaaa0ff,
  ice = 0x88fcff,
  soot = 0x15162b;
function strokes(scene) {
  const capacity = 9400;
  const geom = new T.BufferGeometry(),
    xyz = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage),
    attr = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage);
  const ids = new T.BufferAttribute(new Uint16Array(3 * capacity), 1).setUsage(T.DynamicDrawUsage);
  geom.setAttribute('position', xyz);
  geom.setAttribute('cut', attr);
  geom.setIndex(ids);
  geom.setDrawRange(0, 0);
  const mesh = new T.Mesh(
    geom,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { topography: haze.topography, time: { value: 0 } },
      vertexShader: `
  attribute vec4 cut; varying vec4 q;
  uniform sampler2D topography;
  void main(){
    q=cut; vec3 p=position;
    float f=textureLod(topography,((p.xz+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.),0.).r;
    q.z*=smoothstep(-.025,.101,p.y-f)*smoothstep(.53,1.8,distance(p,cameraPosition));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
      fragmentShader: `
  varying vec4 q;uniform float time;
  void main(){
    float x=q.x, y=q.y, ay=abs(y);
    float weave=sin(12.*x-7.*time+y*4.)+.3*sin(25.*x+time*8.);
    float line=.028*sin(x*13.+time*5.);
    float d=abs(y-line);
    float glint=pow(max(0.,.5+.5*cos(x*30.+y*7.-time*15.)),7.);
    float pen=.018+.043*min(2.,fwidth(y)*7.);
    float core=1.-smoothstep(.05,.17+pen,d);
    float fringe=exp(-32.*abs(ay-.54-weave*.055))+.75*exp(-70.*abs(ay-.8+.08*weave));
    float shade=smoothstep(.1,.32,-y)*(1.-smoothstep(.28,.7,-y));
    vec3 c=mix(vec3(.3,.56,1.),vec3(.96,.37,.15),clamp(q.w,0.,1.));
    c=mix(c,vec3(.72,.41,1.),max(0.,-q.w));
    vec3 energy=mix(vec3(.025,.017,.052),c+vec3(.26),.86*exp(-d*4.8))*(1.-.78*shade);
    energy+=vec3(1.,.96,.96)*core*(1.1+.71*glint);
    energy+=fringe*mix(c,vec3(1.),glint)*1.19;
    float a=(1.-smoothstep(.52,1.,ay))*.51+.47*shade+fringe*.86+core;
    gl_FragColor=vec4(energy,clamp(a*q.z,0.,1.));
  }`,
    }),
  );
  mesh.renderOrder = 2;
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  let ptr = 0,
    cnt = 0,
    intensity = 1;
  function cut(n, fn, width, alpha, tint = 0) {
    if (ptr + 2 * n + 2 >= capacity || alpha < 0.018 || width <= 0) return;
    for (let i = 0; i <= n; i++) {
      let s = i / n;
      const [x, y, z, bx = 0, by = 1, bz = 0] = fn(s);
      const w = width * (0.008 + 0.992 * pow(max(0, sin(PI * s)), 0.63));
      for (let k of [-1, 1]) {
        xyz.setXYZ(ptr, x + bx * w * k, y + by * w * k, z + bz * w * k);
        attr.setXYZW(ptr++, s, k, alpha * intensity * min(1, s * 16, (1 - s) * 16), tint);
      }
      if (i) {
        ids.setXYZ(cnt, ptr - 4, ptr - 3, ptr - 1);
        ids.setXYZ(cnt + 3, ptr - 4, ptr - 1, ptr - 2);
        cnt += 6;
      }
    }
  }
  const send = (buf, length) => {
    buf.clearUpdateRanges();
    buf.addUpdateRange(0, length);
    buf.needsUpdate = true;
  };
  return {
    cut,
    start(t, light) {
      ptr = cnt = 0;
      intensity = light;
      mesh.material.uniforms.time.value = t;
    },
    end() {
      mesh.visible = cnt > 0;
      if (!cnt) return;
      geom.setDrawRange(0, cnt);
      send(xyz, ptr * 3);
      send(attr, ptr * 4);
      send(ids, cnt);
    },
  };
}
// A small swirling pupil and a hot, lensed accretion disc suspended above
// his casting hand. This spell has its own depth in the world.
function singularity(scene) {
  const u = { time: { value: 0 }, energy: { value: 0 }, power: { value: 1 } };
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; uniform float time, energy,power;
   float hash(vec2 q){vec3 v=fract(vec3(q.xyx)*vec3(.427,.395,.372));v+=dot(v,v.yzx+23.13);return fract((v.x+v.y)*v.z);}
   float cloud(vec2 q){
      vec2 i=floor(q),a=fract(q);a*=a*(3.-2.*a);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),a.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),a.x),a.y);
   }
   void main(){
      float r=length(p),t=time;
      vec2 d=p/(r+.0001);
      float k=11.*r+1.9*t;
      vec2 b=mat2(cos(k),sin(k),-sin(k),cos(k))*d;
      float band=.6*cloud(7.*b)+.26*cloud(23.*b)+.14*cloud(51.*b);
      float rim=.332+.017*sin(t*5.)+.013*band;
      float a=abs(r-rim);
      float pulse=exp(-112.*a);
      float disk=exp(-10.*a)*smoothstep(-.016,.065,r-rim)*(.57+1.8*band);
      float trace=pow(.5+.5*sin(137.*r+6.*band+4.*t),7.)*exp(-5.*a);
      float ray=abs(p.y+.171*p.x-.082*exp(-17.*abs(r-.38)));
      float flame=exp(-98.*ray)*(1.-smoothstep(.32,.99,r))*smoothstep(.297,.405,r);
      float flux=pow(.5+.5*sin(p.x*4.+t),3.)+1.;
      float thread=exp(-247.*abs(r-.654-.01*band))*smoothstep(-.96,.7,b.y);
      vec3 col=mix(vec3(.025,.014,.045),vec3(.09,.061,.165),pow(min(1.,r/.332),4.));
      col+=vec3(.65,.79,1.22)*disk+vec3(1.35,.76,.34)*trace;
      col+=vec3(1.,.98,.89)*(2.3*pulse+flame*flux+thread);
      float alpha=max(1.-smoothstep(.33,.403,r),pulse+1.85*disk+.7*trace+flame*2.+thread);
      gl_FragColor=vec4(col*power,clamp(alpha,0.,1.)*energy);
   }`,
    }),
  );
  m.renderOrder = 1;
  m.visible = false;
  scene.add(m);
  return {
    hide() {
      m.visible = false;
    },
    show(cam, x, y, z, r, t, a, power) {
      m.position.set(x, y, z);
      m.quaternion.copy(cam.quaternion);
      m.scale.setScalar(r);
      m.visible = true;
      u.time.value = t;
      u.energy.value = a;
      u.power.value = power;
    },
  };
}
export function constellation(scene, { line, ring, glow, chip }) {
  const batch = strokes(scene),
    { cut } = batch,
    star = singularity(scene),
    memory = [];
  let time = 0,
    bright = 1;
  const cross = (x, y, z, r, k, power, a) => {
    const dx = r * cos(a),
      dz = r * sin(a);
    line([x - dx, y, z - dz], [x + dx, y, z + dz], 0.014 * r, k, power);
    line([x, y - r * 0.81, z], [x, y + r * 0.81, z], 0.016 * r, k, power);
    glow(x, y, z, 1.4 * r, k, power * 0.66);
  };
  function arc(x, y, z, r, start, angle, slant, width, alpha, tint = 0, roll = 0) {
    cut(
      42,
      (s) => {
        const a = start + angle * s,
          up = slant * sin((s - 0.5) * PI),
          shift = roll * cos((s - 0.5) * PI);
        return [x + sin(a) * r, y + up + shift, z - cos(a) * r, sin(a) * 0.42, 1, -cos(a) * 0.42];
      },
      width,
      alpha,
      tint,
    );
  }
  function dial(x, z, r, count, u, k, extra = 0) {
    const a = time * 0.53;
    for (let j = 0; j < count; j++) {
      let w = (j * TAU) / count + a,
        d = r - (j % 3 === 0 ? 0.82 : 0.42) * min(1, r * 0.37);
      const p = (w, d) => {
        const X = x + sin(w) * d,
          Z = z - cos(w) * d;
        return [X, floor(X, Z) + 0.198 + extra, Z];
      };
      let end = p(w, r);
      line(p(w, d), end, 0.034, k, u);
      if (j % 3 === 0) {
        line(p(w - 0.054, d + 0.17), end, 0.026, k, u);
        line(p(w + 0.054, d + 0.17), end, 0.026, k, u);
        glow(...end, 0.68, k, u * 0.72);
      }
    }
  }
  function lance(x, y, z, h, r, alpha, a, tint = -0.65) {
    const bx = cos(a),
      bz = sin(a);
    cut(17, (s) => [x, y + h * s, z, bx, 0, bz], r, alpha, tint);
    line([x, y, z], [x, y + h, z], r * 0.034, pearl, 1.4 * alpha);
    cross(x, y + 0.13 * h, z, r * 0.88, pearl, alpha, a);
  }
  function event(k, o, g) {
    if (k === 'clear') {
      memory.length = 0;
      return;
    }
    if(k==='bossArc'&&o.id==='eclipse')return;
    const id = k === 'bossArc' ? o.id : k;
    if (
      ![
        'bossArc',
        'cross',
        'warp',
        'phase',
        'burn',
        'land',
        'stomp',
        'eclipse',
        'revival',
        'sidestep',
      ].includes(k)
    )
      return;
    const a = k === 'cross' || k === 'bossArc' ? o.a : o;
    if (!a) return;
    const duration = {
      cross: 0.284,
      phase: 1.42,
      warp: 0.49,
      land: 0.84,
      stomp: 0.86,
      eclipse: 1.07,
      burn: 0.47,
      revival: 1.11,
      cleave: 0.63,
      lunge: 0.42,
    };
    if (memory.length > 34) memory.shift();
    let x = a.x,
      z = a.z,
      y = a.y ?? floor(x, z),
      aim = a.aim ?? angle(g.p, a);
    if (k === 'cross') {
      aim = angle(g.p, a);
      x = g.p.x + sin(aim) * 2.11;
      z = g.p.z - cos(aim) * 2.11;
      y = g.p.y + sin(g.p.pitch) * 1.58 + 0.04;
    }
    memory.push({
      kind: k,
      id,
      x,
      y,
      z,
      aim,
      side: o.side || a.side || 1,
      range: a.r??a.range,
      age: 0,
      dur: duration[id] || 0.66,
      miss: o.miss,
    });
  }
  function charge(g, a, cam, u) {
    const { x, y, z, aim: h, side: m, move: id } = a,
      eye = g.p.yaw;
    const cs = cos(h),
      sn = sin(h),
      f = smooth(4 * u),
      strength = bright * f,
      beat = u * u;
    function pos(d, w, height) {
      return [x + d * sn + w * cs, y + height, z - d * cs + w * sn];
    }
    if (id === 'eclipse') {
      const snap=smooth((u-.828)/.17), r=(1.18+3.17*smooth(u))*(1-.852*snap),
        v=y+6.42+u*1.09-4.82*snap;
      star.show(cam, x, v, z, r, time, strength, bright);
      for (let i = 0; i < 3; i++) {
        const t = time * (2.07 + i * 0.56) + 2.09 * i;
        arc(
          x,
          v,
          z,
          r * (0.58 + 0.111 * i),
          t,
          4.64,
          (i - 1.08) * 1.25,
          0.11 + 0.028 * i,
          0.81 * strength,
          i === 2 ? 1 : -0.55,
        );
        const ang = h + PI * 0.5 + PI * i;
        if (i < 2)
          cut(
            38,
            (s) => {
              let t = ang + 0.46 * sin(5 * s + time),
                d = (1 - s) * r * 1.8 + 0.28;
              return [x + sin(t) * d, v - 6.34 * pow(1 - s, 1.94), z - cos(t) * d, cs, 0.48, sn];
            },
            0.147,
            0.72 * strength,
            -1,
          );
      }
      for (let j = 0; j < 27; j++) {
        let k = (j * 0.618 + time * 0.77) % 1,
          t = j * 2.4 + k * 2.71,
          r0 = r * (0.38 + 1.5 * pow(1 - k, 2)),
          w = 0.084 * sin(k * PI) * f;
        const p = [x + r0 * sin(t), v + (1 - k) * sin(0.4 + j * 2) * 4.5, z - r0 * cos(t)];
        chip(...p, w, w * 2.46, j % 4 === 0 ? pearl : soot, k * 4, j, t);
      }
    }
    if (id === 'bolts' || id === 'judgment') {
      const n = id === 'bolts' ? 7 : 12;
      for (let j = 0; j < n; j++) {
        const t = PI * ((j + 0.5) / n),
          d = (4.51 + 0.25 * cos(j * 3.2 + time * 4)) * smooth(u * 2.84);
        const w = d * cos(t),
          v = 2.83 + d * 0.9 * sin(t),
          Q = pos(-0.91, w, v);
        const p = pos(-0.74, w * 1.14, v + 0.42);
        const k = j % 2 === 0 ? pearl : gold;
        line(Q, p, 0.04, k, strength);
        if (j > 0)
          line(
            pos(-0.91, d * cos(t - PI / n), 2.83 + d * 0.9 * sin(t - PI / n)),
            Q,
            0.013,
            k,
            0.64 * strength,
          );
        cross(...Q, 0.51 + 0.24 * cos(j + time * 5), k, strength, h);
        if (id === 'bolts')
          cut(
            14,
            (s) => pos(-2.3 + s * 3.7, w * (1.09 - 0.2 * s), v + 0.8 - 1.67 * s),
            0.31,
            strength,
            j % 2 === 0 ? -0.35 : 0.75,
          );
        else lance(...p, 1.94, 0.155, strength * 0.84, h, 0.63);
      }
    }
    if (id === 'sweep') {
      for (let i = 0; i < 3; i++) {
        let r = 2.93 + 2.62 * beat + 0.27 * i,
          t = h + m * (u * 3.2 - 3.15 + i * 1.94);
        arc(
          x,
          y + 2.32,
          z,
          r,
          t,
          m * 1.97,
          m * (0.72 + 0.21 * i),
          0.1 + 0.116 * u,
          strength,
          i === 2 ? 0.69 : -0.61,
        );
        cross(x + r * sin(t), y + 2.32 - m * (0.72 + 0.21 * i), z - r * cos(t), 0.48, pearl, strength, h);
      }
    }
    if (id === 'lunge') {
      for (let i of [-1, 1]) {
        const length = a.range + 1;
        for (let j = 0; j < 8; j++) {
          const d = length * ((j * 0.125 + u * 0.69) % 1);
          const pt = (l, b) => {
            const p = pos(l, b * i, 0);
            p[1] = floor(p[0], p[2]) + 0.28;
            return p;
          };
          line(pt(d, 2.05), pt(d + 0.87, 1.5), 0.069, pearl, strength);
        }
        cut(
          36,
          (s) =>
            pos(
              length * s,
              i * (1.65 + 0.36 * cos(s * 17 - u * 6)),
              1.04 + 1.12 * (1 - s) + 0.62 * sin(s * 17 - u * 6),
            ),
          0.186,
          strength,
          -0.79,
        );
      }
    }
    if (id === 'warp') {
      const A = a.destX,
        B = a.destZ,
        Y = floor(A, B) + 3.04,
        dx = cos(eye),
        dz = sin(eye);
      for (let j = 0; j < 6; j++) {
        cut(
          28,
          (s) => {
            let k = 1.047 * j + 0.94 * s + time * 2.04,
              r = 1.93 + 0.3 * sin(PI * s);
            return [
              A + r * cos(k) * dx,
              Y + 3.51 * sin(k),
              B + r * cos(k) * dz,
              cos(k) * dx,
              sin(k),
              cos(k) * dz,
            ];
          },
          0.179,
          strength,
          j % 2 ? 1 : -1,
        );
      }
      for (let j = 0; j < 9; j++) {
        let w = (j - 4) * 0.408,
          d = smooth(u * 2.2) * (3.36 - 0.104 * (j - 4) ** 2);
        if (d > 0.13) lance(A + w * dx, Y - d, B + w * dz, d * 2, 0.062, strength * 0.55, eye);
      }
    }
    if (id === 'drop') {
      const X = a.destX,
        Z = a.destZ,
        Y = floor(X, Z),
        r = 6.24;
      dial(X, Z, r, 27, f, pearl);
      for (let i = 0; i < 6; i++) {
        const v = (i * TAU) / 6 + time * 0.86;
        ring(X, 0.23, Z, 4.94, 0.048, pearl, strength, 0.04, v, 0.65, 0, true);
        cut(
          34,
          (s) => {
            const t = v + s * (2.3 - 1.145 * u),
              d = (r - 0.9) * (1 - s) * (1 - 0.2 * u) + 0.4;
            return [X + sin(t) * d, Y + 0.23 + 10.23 * s, Z - cos(t) * d, cos(t), 0.085, sin(t)];
          },
          0.153,
          strength * 0.83,
          i % 2 ? -0.75 : 1,
        );
      }
    }
    if (id === 'bells') {
      const r = 3.36 + 1.03 * u;
      for (let i = 0; i < 24; i++) {
        const t = h + (i * TAU) / 24 + time * 0.59,
          d = 1.3 + 4.8 * pow(abs(sin(3 * t - time * 3.17)), 2);
        let X = x + sin(t) * r,
          Z = z - cos(t) * r;
        lance(X, floor(X, Z) + 0.22, Z, d * u, 0.105, strength * 0.93, eye, i % 3 ? -1 : 1);
      }
      for (let j = 0; j < 3; j++)
        ring(x, y + 0.56 + j * 1.12, z, r, 0.043, pearl, strength, 0.046, j + time, TAU, 0.132);
    }
    if (id === 'cleave') {
      for (let j = 0; j < 4; j++) {
        const a = h + (PI / 2) * j,
          sn = sin(a),
          cs = cos(a);
        for (let v of [-1, 1]) {
          cut(
            40,
            (s) => {
              const d = s * 25 + 0.48,
                X = x + sn * d + v * 1.77 * cs,
                Z = z - cs * d + v * 1.77 * sn;
              return [X, floor(X, Z) + 0.264 + 0.75 * beat + 0.095 * cos(s * 41 - time * 6), Z];
            },
            0.15 + 0.37 * beat,
            strength,
            v > 0 ? 0.91 : -0.91,
          );
        }
        let D = 1.2 + u * 2.84;
        cross(x + sin(a) * D, y + 3.1, z - cos(a) * D, 0.91, pearl, strength, eye);
      }
    }
  }
  function release(v, u) {
    const { x, y, z, aim: h, id, side: k } = v,
      sn = sin(h),
      cs = cos(h);
    const fade = (1 - smooth((u - 0.12) / 0.88)) * bright;
    if(v.kind==='eclipse'){
      // Three rims peel away at different speeds. The leading edge
      // stops at exactly the simulation radius on the terrain.
      const R=v.range,front=1-pow(1-clamp(u*2.59),3);
      const h0=y+2.64;
      glow(x,h0,z,(4+front*8),pearl,fade*.79);
      cross(x,h0,z,5.1+10*front,pearl,fade,h);
      for(let j=0;j<3;j++){
        const extent=R*(1-pow(1-clamp((u-j*.064)*2.59),3));
        if(extent<.2)continue;
        const a=fade*(1-j*.19);
        ring(x,.19+j*.12,z,extent,.155+(1-front)*.49,j===1?gold:pearl,a,.31,0,TAU,0,true);
        arc(x,h0,z,extent*.92,time*.75+j*2.09,5.83,j*.506-.47,.16,a,j===1?.85:-.64,j*1.26);
      }
      for(let j=0;j<51;j++){
        const w=j*2.399963+.064*u, sn=sin(w), cs=cos(w),m=.52+.48*sin(j*76.31);
        const d=front*R*(.42+.56*m), dy=.37+(3+j%13)*front*(1-u*.63);
        const X=x+sn*d,Z=z+cs*d,Y=floor(X,Z)+dy;
        if(j%2===0) line([x+sn*d*u,h0+(Y-h0)*u,z+cs*d*u],[X,Y,Z],.019+.056*(1-u)*m,j%4===0?gold:pearl,.8*fade);
        const w0=(.048+.129*m)*(1-u);
        chip(X,Y,Z,w0,w0*2.95,j%3?soot:pearl,8*u+j,11*u,w);
      }
      return;
    }
    if (v.kind === 'cross') {
      const m = v.miss ? 1 : -0.88;
      for (let j = 0; j < 3; j++) {
        let f = smooth((u - j * 0.109) * 2.46);
        if (f <= 0) continue;
        const slope = (j === 1 ? -1 : 1) * k * (0.815 + 0.38 * j);
        cut(
          26,
          (s) => {
            let w = (s - 0.5) * 3.41 * f,
              shift = 0.13 * cos(PI * s) + 0.35 * u;
            return [
              x + cs * w + sn * shift,
              y + slope * w * 0.59 + 0.211 * sin(PI * s) - 0.19 - j * 0.148,
              z + sn * w - cs * shift,
            ];
          },
          j === 2 ? 0.057 : 0.164,
          fade,
          j === 1 ? 1 : m,
        );
      }
      return;
    }
    if (v.kind === 'warp' || id === 'sidestep') {
      for (let j = 0; j < 9; j++) {
        const w = (j - 4) * 0.33;
        lance(
          x + cs * w,
          y + 0.18 + u * (j % 3) * 0.85,
          z + sn * w,
          (6.45 - 0.123 * (j - 4) ** 2) * (1 - u),
          0.158,
          fade,
          h,
          -0.95,
        );
      }
      return;
    }
    if (id === 'sweep' || id === 'warp') {
      const length = id === 'warp' ? 3.8 : 5.64;
      for (let i = 0; i < 3; i++) {
        let start = h - k * length * 0.54 + u * k * 2.56 - i * 0.44;
        let r = 1.57 + 6.52 * (1 - (1 - u) ** 3) - 0.38 * i;
        arc(
          x,
          y + 2.327,
          z,
          r,
          start,
          k * length,
          k * (id === 'warp' ? 2.3 : 0.93) + i * 0.14,
          i === 0 ? 0.699 : 0.194,
          fade,
          i === 1 ? 1 : -0.63,
        );
      }
    } else if (id === 'lunge' || id === 'cleave') {
      for (let i = 0; i < (id === 'lunge' ? 1 : 4); i++) {
        const a = h + (i * PI) / 2,
          sn = sin(a),
          cs = cos(a),
          len = id === 'cleave' ? 34 : v.range;
        for (let j = 0; j < 3; j++) {
          cut(
            44,
            (s) => {
              const t = (TAU * j) / 3 + 11.2 * s + u * 5,
                d = len * s,
                w = id === 'cleave' ? (j - 1) * 0.69 : cos(t) * 1.48;
              const X = x + sn * d + cs * w,
                Z = z - cs * d + sn * w;
              return [
                X,
                floor(X, Z) +
                  0.48 +
                  max(
                    0,
                    id === 'cleave' ? (4.9 - 0.88 * j) * (1 - s) * (0.33 + 0.67 * u) : 1.9 + 1.18 * sin(t),
                  ),
                Z,
                cs * 0.52,
                1,
                sn * 0.52,
              ];
            },
            j === 1 ? 0.89 : 0.32,
            fade,
            j === 1 ? -0.75 : 0.56,
          );
        }
      }
    } else if (['stomp', 'phase', 'land', 'revival', 'burn'].includes(id)) {
      const count = id === 'burn' ? 5 : 18,
        rev = id === 'revival';
      const rmax = id === 'burn' ? 1.91 : id === 'phase' ? 12.5 : 6.46;
      const r = rmax * (1 - (1 - u) ** 2.9);
      for (let j = 0; j < count; j++) {
        const a = (j * TAU) / count + u * 0.25,
          X = x + sin(a) * r,
          Z = z - cos(a) * r,
          Y = floor(X, Z) + 0.11;
        const H = (1.76 + cos(j * 1.831)) * (id === 'burn' ? 1.36 : 3.16);
        cut(
          16,
          (s) => [X + 0.39 * s * sin(a), Y + s * H * (1 - u), Z - 0.39 * s * cos(a), cs, 0, sn],
          0.19,
          fade,
          rev || j % 3 === 0 ? 0.91 : -0.69,
        );
        line(
          [X, Y, Z],
          [X + 0.39 * sin(a), Y + 0.77 * H * (1 - u), Z - 0.39 * cos(a)],
          0.028,
          rev ? gold : pearl,
          fade,
        );
        if (j % 2) glow(X, Y + 0.42, Z, 1.11, rev ? gold : pearl, 0.68 * fade, 2.33);
      }
    }
  }
  function draw(g, dt, cam, options) {
    star.hide();
    const a = g.boss,
      t = g.t;
    time = t;
    bright = options?.light === false ? 0.66 : 1;
    batch.start(t, bright);
    if (a && !a.dead && !a.preview) {
      if (a.tell > 0 && !a.clash && a.wind > 0) charge(g, a, cam, clamp(a.tell));
      if (g.state === 'descent') {
        const glowIn = smooth(g.clock / 0.78) * (1 - smooth((g.clock - 3.51) / 1.38));
        for (let j = 0; j < 4; j++)
          arc(
            a.x,
            a.y + 2.41 + j * 0.261,
            a.z,
            3.81 + j * 0.761,
            t * (1 + j * 0.211) + j * 1.6,
            3.6,
            0.52 + j * 0.39,
            0.149,
            glowIn * bright,
            j % 2 ? 0.67 : -0.64,
          );
        for (let j = 0; j < 9; j++) {
          let w = (TAU * j) / 9 + t * 0.46;
          lance(
            a.x + sin(w) * 4.71,
            a.y - 3.54,
            a.z - cos(w) * 4.71,
            25,
            0.061,
            glowIn * 0.53,
            g.p.yaw,
            j % 2 ? 1 : -1,
          );
        }
      }
      if (g.clash) {
        let b = g.clash,
          h = angle(a, g.p),
          f = b.t / b.len,
          m = b.side;
        let k = smooth((f - 0.28) / 0.21) * (1 - smooth((f - 0.55) / 0.21));
        if (k > 0.01) {
          const reach = min(3.2, Math.hypot(a.x - g.p.x, a.z - g.p.z) * 0.56);
          const start = h + m * ((f - 0.507) * 3.6 - 1.01);
          arc(a.x, a.y + 3.5, a.z, reach, start, 2.14 * m, -1.48 * m, 0.167, bright * k, -0.63, 0.19);
          arc(
            a.x,
            a.y + 3.6,
            a.z,
            reach - 0.38,
            start - 0.12 * m,
            1.92 * m,
            -1.1 * m,
            0.058,
            bright * k,
            0.78,
          );
        }
      }
    }
    for (const q of g.zones) {
      if (q.kind === 'volley' || q.kind === 'echo') continue;
      const r = q.r,
        u = 1 - clamp(q.life / q.dur);
      if (q.kind === 'fire') {
        const dy = 9.42 * (1 - smooth((u - 0.43) / 0.62));
        const x = q.x,
          z = q.z,
          Y = floor(x, z);
        if (dy > 0.42) lance(x, Y + dy, z, 4.46, 0.33, bright * smooth(u / 0.34), g.p.yaw, 0.92);
        ring(x, 0.209, z, r * 0.8, 0.07, dusk, bright, 0.14, t * 3, PI * 1.42, 0, true);
      } else if(q.kind==='gravity'){
        const power=bright*(.61+.36*u+.083*sin(t*14)),rate=t*.63+u*u*1.76;
        ring(q.x,.17,q.z,r,.192,gold,power,.32,0,TAU,0,true);
        ring(q.x,.17,q.z,r-.26,.052,pearl,power,.11,0,TAU,0,true);
        dial(q.x,q.z,r,36,power,gold);
        // The faint outer circle marks the reach of attraction, not the blast.
        ring(q.x,.15,q.z,r+pullFalloff,.058,pearl,power*.28,.07,0,TAU,0,true);
        for(let j=0;j<3;j++){
          const k=(rate+j/3)%1;
          ring(q.x,.15,q.z,r*(1-k),.043+.081*k,pearl,power*.53*sin(PI*k),.13,0,TAU,0,true);
        }
        for(let j=0;j<16;j++){
          const base=j*2.39996, k=(j*.341+rate)%1;
          cut(28,s=>{
            const f=clamp(.67*k+.32*s),d=r*(1-f),w=base+f*f*1.98-t*.55;
            const x=q.x+sin(w)*d,z=q.z-cos(w)*d;
            return [x,floor(x,z)+.143+4.64*pow(f,4),z,cos(w),.35,sin(w)];
          },.073,power*.89*sin(PI*k),j%3?-.79:.71);
        }
        for(let j=0;j<73;j++){
          const k=(j*.618034+rate*.66)%1,d=(r+pullFalloff)*(1-k),w=j*16.11+k*k*1.66-t*.47;
          const x=q.x+sin(w)*d,z=q.z-cos(w)*d;
          const y=floor(x,z)+.16+(.69+j%7)*k*k,
            size=(.03+.014*(j%9))*sin(PI*k);
          chip(x,y,z,size,1.92*size,j%5===0?gold:j%3?soot:pearl,t+j,k*7,j);
          if(j%4===0) line([x,y,z],[x-sin(w)*k*1.87,y+.458*k,z+cos(w)*1.87*k],.02,pearl,power*sin(PI*k));
        }
      } else if (q.kind === 'ring' && r > 1) {
        const z = q.z,
          x = q.x;
        for (let j = 0; j < 2; j++) {
          ring(
            x,
            0.21,
            z,
            r - 0.26 - j * 0.54,
            0.092,
            j ? gold : dusk,
            0.81 * bright,
            0.32,
            t + PI * j,
            4.08,
            0,
            true,
          );
        }
        for (let j = 0; j < 21; j++) {
          const a = (j * TAU) / 21 + t * 0.14,
            X = x + sin(a) * r,
            Z = z - cos(a) * r,
            Y = floor(X, Z);
          cross(X, Y + 0.49, Z, 0.38, pearl, bright, g.p.yaw);
        }
      }
    }
    for (const b of g.bullets) {
      if (!b.blade || b.golden) continue;
      const h = Math.atan2(b.vx, -b.vz),
        cs = cos(h),
        sn = sin(h);
      cut(
        28,
        (s) => {
          let w = (s - 0.5) * 4.73,
            d = w * w * 0.267;
          return [b.x + cs * w - d * sn, b.y + b.tilt * w + 0.15 * sin(PI * s), b.z + sn * w + d * cs];
        },
        0.48,
        bright,
        -0.62,
      );
      for (let j of [-1, 1]) {
        cut(
          17,
          (s) => {
            const q = s * 4.4 + time * 10,
              d = 4 * s,
              w = j * (1.21 + 0.42 * sin(q));
            return [b.x + w * cs - d * sn, b.y + b.tilt * w + 0.44 * j * cos(q), b.z + w * sn + d * cs];
          },
          0.109,
          bright * 0.87,
          j,
        );
      }
    }
    for (let i = memory.length - 1; i >= 0; i--) {
      let e = memory[i];
      e.age += dt;
      if (e.age >= e.dur) {
        memory.splice(i, 1);
        continue;
      }
      release(e, e.age / e.dur);
    }
    batch.end();
  }
  return { event, draw };
}
