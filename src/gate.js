import * as T from 'three';
import { course, clamp, smooth, seed, lerp } from './common.js';
import { surfaceAt } from './impact.js';

// One terrain-anchored lattice for the active front. uv.y measures metres
// above the local surface. Fragments opening around the runner drop depth
// and colour together so no screen-sized dissolving quad remains.
export function roadGate(scene, { line, glow, chip }) {
  const geom = new T.PlaneGeometry(116, 27, 404, 1);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      tick: { value: 0 },
      strength: { value: 0 },
      split: { value: -1 },
      center: { value: 0 },
      impact: { value: 0 },
      at: { value: 0 },
    },
    vertexShader: `
 varying vec2 plane;
 void main(){plane=vec2(position.x,uv.y*27.-.4);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec2 plane;uniform float tick,strength,split,center,impact,at;
 float hash(vec2 x){vec3 p=fract(x.xyx*vec3(.137,.163,.132));p+=dot(p.yzx,p+11.71);return fract((p.x+p.y)*p.z);}
 float bar(float d,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d));}
 vec2 lines(vec2 p,float w){vec2 d=abs(fract(p-.5)-.5);return 1.-smoothstep(vec2(w),vec2(w)+fwidth(p)*.87,d);}
 void main(){
 vec2 p=plane;
 float aa=max(.001,fwidth(p.y));
 float depth=1.-smoothstep(10.,26.,p.y);
 float col=floor(p.x*3.7);
 float h=hash(vec2(col,1.));
 float phase=tick*(1.3+h*4.2)+h*25.;
 vec2 byte=vec2(p.x*3.7,p.y*8.25+floor(phase*7.));
 float cell=hash(floor(byte));
 float scan=fract((p.y+phase)*.121);
 float code=step(.33,h)*step(.27,cell)*pow(1.-scan,3.)*step(fract(byte.y),.68)*step(abs(fract(byte.x)-.5),.087+cell*.163);
 float lineFall=(1.-smoothstep(.003,.059,abs(fract(byte.x)-.5)))*pow(1.-scan,5.);
 vec2 grid=lines(p*.785,.005),fine=lines(p*3.14,.004);
 vec2 dash=abs(fract(p*.785-.5)-.5);
 float cross=max(grid.x*step(dash.y,.068),grid.y*step(dash.x,.068));
 float diamond=abs(fract(p.x*.167+.5)-.5)*6.+abs(p.y-2.22);
 float badge=bar(diamond-1.,.018,aa)+.58*bar(diamond-.87,.011,aa);
 float dx=abs(fract(p.x*.167+.5)-.5)*6.;
 badge+=bar(dx-abs(p.y-2.22),.046,aa)*step(diamond,.67);
 float radar=bar(p.y-mod(tick*2.55,12.),.022,aa+.06);
 float pulse=impact*bar(length(vec2(p.x-at,p.y-1.44))-(1.-impact)*6.,.05,.32);
 vec2 block=floor(p*vec2(4.,6.));float rand=hash(block);
 float distanceTo=length(vec2((p.x-center)*.73,p.y-1.6));
 float edge=distanceTo+rand*1.8+h*1.1-(split*split*69.+split*14.)+min(split,0.)*(-100.);
 float white=1.-smoothstep(0.,1.45,abs(edge));
 float solid=smoothstep(-.17,.19,edge);
 float ticks=.66*max(grid.x,grid.y)+.16*max(fine.x,fine.y)+.54*cross;
 float luma=ticks+code*1.42+lineFall+badge+radar+pulse*2.;
 float floorGlow=exp(-max(0.,p.y)*2.6);
 vec3 color=vec3(.29,.001,.009)+vec3(.55,.012,.019)*luma+vec3(.44,.035,.015)*floorGlow;
 color+=vec3(1.,.41,.13)*(white*1.2+.46*pulse+.16*code);
 color+=vec3(.56,.22,.17)*max(0.,luma-1.12);
 float alpha=clamp(.195+.59*luma+.46*floorGlow+white,.0,.94);
 gl_FragColor=vec4(color,strength*depth*alpha*solid);
 }`,
  });
  mat.forceSinglePass = true;
  const wall = new T.Mesh(geom, mat);
  wall.visible = false;
  wall.renderOrder = 2;
  wall.frustumCulled = false;
  scene.add(wall);
  const rng = seed(713),
    shards = Array.from({ length: 440 }, () => [rng() * 2 - 1, rng(), rng(), rng()]);
  let last = null,
    centre = 0;
  function attach(r) {
    last = r;
    const a = geom.attributes.position,
      base = course(r.end);
    for (let i = 0; i < a.count; i++)
      a.setY(i, surfaceAt(a.getX(i) + base, r.end) - 0.4 + geom.attributes.uv.getY(i) * 27);
    a.needsUpdate = true;
    wall.position.set(base, 0, r.end);
  }
  function ribbon(x, z, xx, zz, w, c, l) {
    let v = [x, surfaceAt(x, z) + 0.135, z];
    for (let i = 1; i <= 5; i++) {
      let X = lerp(x, xx, i / 5),
        Z = lerp(z, zz, i / 5),
        q = [X, surfaceAt(X, Z) + 0.135, Z];
      line(v, q, w, c, l);
      v = q;
    }
  }
  return function draw(g, options) {
    wall.visible = false;
    if (!g.road || (g.state !== 'wave' && g.state !== 'breath')) return;
    const r = g.road,
      p = g.p,
      t = g.t,
      z = r.end,
      d = p.z - z,
      sp = r.breach;
    if (last !== r) attach(r);
    if (!r.open || sp === 0) centre = p.x;
    const k = smooth((39 - d) / 27) * (1 - smooth((sp - 0.75) / 0.57));
    if (k > 0.001 && d > 0) {
      wall.visible = true;
      let u = mat.uniforms;
      u.tick.value = t;
      u.strength.value = k;
      u.split.value = r.open ? sp : -1;
      u.center.value = centre - wall.position.x;
      u.impact.value = r.burst;
      u.at.value = r.contactX - wall.position.x;
      // Contact reflections dissolve with the corresponding columns, left to right.
      for (let i = -20; i <= 20; i++) {
        let x = wall.position.x + i * 2.7;
        const opacity = k * (r.open ? smooth((Math.abs(x - centre) - sp * sp * 62 - sp * 15 + 2) * 0.6) : 1);
        if (opacity < 0.01) continue;
        const y = surfaceAt(x, z);
        glow(x, y + 0.35, z + 0.09, 4.51, 0xff0321, 0.91 * opacity, 0.48);
        ribbon(x - 1.35, z + 0.14, x + 1.35, z + 0.14, 0.063, 0xff2636, opacity * 1.7);
        if (i % 2 === 0) line([x, y, z], [x, y + 14, z], 0.016, 0xff324d, opacity * 0.71);
      }
    }
    if (!r.open) return;
    if (sp < 1.64) {
      for (const [dx, h, a, b] of shards) {
        const x = wall.position.x + dx * 55;
        const age = (sp - 0.084 * Math.sqrt(Math.abs(x - centre)) - 0.14 * b) * 1.35;
        if (age <= 0 || age >= 1) continue;
        const weight = Math.sin(age * Math.PI);
        const colour = age < 0.31 ? 0xff293b : a > 0.4 ? 0xffb04c : 0xfff7d2;
        const X = x + Math.sign(x - centre) * age * a * 6,
          Y = surfaceAt(x, z) + h * h * 11 + age * (a + 1) * 3,
          Z = z - age * b * 6;
        let size = 0.024 + 0.077 * b;
        chip(X, Y, Z, size * weight, size * weight * (1 + a * 3), colour, age * 7, a * 17, t + dx);
        if (b > 0.33)
          line(
            [X, Y, Z],
            [X + dx * age, Y + weight * a * 1.11, Z - b * weight],
            size * 0.31,
            colour,
            weight * 1.27,
          );
      }
    }
    let alpha = smooth((sp - 0.26) / 0.41);
    if (alpha <= 0) return;
    const target = course(z - 7);
    for (let i = 0; i < 14; i++) {
      let n = i * 2.64 + 2.4,
        zz = p.z - n;
      if (zz < z - 11) break;
      const x = lerp(p.x, target, clamp(n / Math.max(d + 7, 2))),
        s = 0.58 + 0.05 * i;
      const pulse = 0.32 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(i * 1.23 - t * 6.1), 3);
      for (const side of [-1, 1]) {
        ribbon(x, zz, x + side * s, zz + s * 0.65, 0.052, 0xffdb79, pulse * alpha * 1.39);
        ribbon(x, zz + 0.35, x + side * s * 0.69, zz + 0.35 + s * 0.53, 0.027, 0xffb347, pulse * alpha);
      }
      glow(x, surfaceAt(x, zz) + 0.29, zz, 2, 0xffac2d, pulse * alpha, 0.49);
    }
    for (const dir of [-1, 1]) {
      const x = target + dir * 4.8,
        y = surfaceAt(x, z - 7);
      line([x, y, z - 7], [x, y + 12, z - 7], 0.035, 0xffe5aa, alpha);
      glow(x, y + 3.5, z - 7, 2.81, 0xffb347, 0.71 * alpha, 5.3);
    }
  };
}
