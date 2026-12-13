import { terrainPatches, districts } from './patches.js';
import { bindTerrain } from './impact.js';
import { groundTransport } from './transport.js';
import { lavaBeds } from './geology.js';
import { lighting, ashBanks } from './weather.js';
import * as T from 'three';
import { Form, P, faceted, haze, fogCode, illumination } from './shape.js';
import { PI, TAU, seed, height, clamp, course } from './common.js';
const noise = `
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
vec2 hash2(vec2 p){return vec2(hash(p),hash(p+83.7));}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fbm(vec2 p){
 float v=0.,s=.51;
 for(int i=0;i<6;i++){v+=noise(p)*s;p=mat2(1.76,1.04,-1.04,1.76)*p+17.77;s*=.49;}
 return v;
}
`;
const quadVS = 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function card(fragmentShader, uniforms = {}) {
  const q = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: quadVS,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    }),
  );
  q.frustumCulled = false;
  return q;
}
function bake(r, w, h, frag) {
  const s = Math.min(1, r.capabilities.maxTextureSize / Math.max(w, h));
  const t = new T.WebGLRenderTarget(Math.round(w * s), Math.round(h * s), {
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  let q = card('varying vec2 st;' + noise + frag);
  r.setRenderTarget(t);
  r.render(q, new T.Camera());
  r.setRenderTarget(null);
  q.geometry.dispose();
  q.material.dispose();
  return t;
}
const cloud = `
void main(){
 vec2 p=(st-vec2(.5,.16))*vec2(6.2831853,2.);
 float y=p.y, x=p.x;
 // The storm folds into two torn lips, with a burning horizon shining underneath.
 vec2 z=p-vec2(0.,.375);
 z.y-=.075*sin(z.x*3.1)*cos(z.x*1.2);
 vec2 u=vec2(z.x*2.,z.y*5.4);
 float n=fbm(u*.96+4.91);
 float b=fbm(u*2.13+vec2(n*1.44,n*2.2));
 float c=fbm(u*5.+vec2(n*3.,b*3.));
 float d=fbm(u*11.+vec2(b,c)*3.5);
 float t=.25*n+.43*b+.22*c+.1*d;
 float f=abs(z.y)+.08*abs(z.x)+.13*z.x*z.x;
 float edge=f+.22*(t-.55)+.055*(d-.5)-.092;
 float tear=1.-smoothstep(-.018,.009,edge);
 float burn=exp(-abs(edge)*26.);
 float rays=pow(max(0.,1.-abs(z.x+.2*z.y)*.9),3.)*clamp(.65+noise(vec2((z.x/(.33-z.y*.5+.001)+.1)*32.,.57))*.55,.0,1.);
 float h=exp(-max(0.,y)*4.4);
 float s=exp(-abs(x)*2.1);
 vec3 light=vec3(1.13,.53,.155)+vec3(.2,.35,.36)*s;
 float opacity=smoothstep(.27,.73,t+.16*y-.2*h);
 vec3 col=mix(vec3(.66,.26,.076),vec3(.127,.093,.12),opacity);
 col=mix(col,vec3(.094,.074,.098),smoothstep(.12,1.,y)*.82);
 col*=.36+.38*t+.32*s;
 col+=vec3(.34,.23,.127)*smoothstep(.35,.62,c)*(.18+.55*h+s*.32)*(1.-opacity*.86);
 col+=vec3(.13,.053,.016)*d;
 col+=vec3(.47,.21,.059)*h*(.9+s*.4);
 col+=vec3(.71,.51,.26)*pow(h,2.)*(.4+s);
 col=mix(col,vec3(.12,.065,.065)+.18*light*b,tear);
 col+=burn*(.5+t)*light*(.56+.61*noise(u*6.8));
 col+=exp(-abs(edge)*145.)*vec3(1.,.98,.67);
 col+=vec3(.98,.48,.15)*exp(-f*4.)*(.45+1.55*c)*(.5+s*.44);
 col+=vec3(1.,.66,.28)*rays*smoothstep(.24,-.22,z.y)*.45;
 col*=.96+.085*hash(st);
 gl_FragColor=vec4(col,1.);
}
`;
import { firmament as skyFrag, skyPicture } from './firmament.js';
const earth = `
vec2 plates(vec2 p,float freq){
 vec2 x=p*freq, i=floor(x),f=fract(x);float a=4.,b=4.,t=0.;
 for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
  vec2 g=vec2(float(j),float(k));vec2 h=hash2(mod(i+g,freq));
  vec2 r=g+.1+h*.8-f;float d=dot(r,r);
  if(d<a){b=a;a=d;t=h.y;}else b=min(b,d);
 }return vec2(sqrt(b)-sqrt(a),t);
}
void main(){
 vec2 p=st;
 float n=fbm(p*18.), t=fbm(p*70.), f=fbm(p*163.);
 p+=vec2(n-.5,t-.5)*.031;
 vec2 a=plates(p,11.),b=plates(p,32.);
 float pit=smoothstep(.0,.05,min(a.x,b.x+.016));
 float stone=clamp((.33*a.y+.27*b.y+.2*t+.22*f+.23*n)*pit+.15*hash(st)-.09,0.,1.);
 float fire=(1.-smoothstep(.0,.045,a.x))*(.37+.85*t)*smoothstep(.31,.61,n);
 fire+=.85*(1.-smoothstep(.0,.03,b.x))*smoothstep(.5,.76,n);
 gl_FragColor=vec4(stone,fire,clamp((n*.78+.24*t)*(1.-smoothstep(.0,.22,a.x)),0.,1.),1.);
}`;
const rockFS = `
${lighting}
${illumination}

uniform sampler2D field;uniform float time,sun,danger,dawn;
varying vec3 W,N;

// Trace a reflected ray against the six nearby spherical lights. The basalt
// ridge field blocks rays, while the rough lobes spread bright hits into a sheen.
vec3 fireReflection(vec3 ro,vec3 rd,float rough){
   if(fidelity<2.5||rd.y<.016)return vec3(0.);
   vec3 outLight=vec3(0.);
   for(int i=0;i<6;i++){
     vec4 blob=emitters[i];if(abs(blob.w)<.32)continue;
     vec3 q=blob.xyz-ro;
     float t=dot(q,rd);
     if(t<.093||t>28.)continue;
     float r=clamp(.119*sqrt(abs(blob.w)),.104,.45);
     float footprint=r+t*(.03+.152*rough);
     float b2=max(0.,dot(q,q)-t*t);
     float disc=r*r-b2;
     if(b2>footprint*footprint*3.)continue;
     float len=disc>=0.?max(0.,t-sqrt(disc)):t;
     vec3 m=ro+rd*len*.48;
     float visibility=smoothstep(-.23,.19,m.y-top(m.xz));
     float energy=abs(blob.w)*exp(-b2/(footprint*footprint))/(1.67+.29*t*t);
     vec3 tint=blob.w<0.?vec3(.23,.525,.985):vec3(1.,.356,.055);
     outLight+=tint*visibility*(energy+(disc>0.?.39:.0));
   }
   return min(outLight,vec3(.99,.87,.69));
}
${fogCode}
${groundTransport}
void main(){
 vec2 uv=relief(W.xz*.054,normalize(cameraPosition-W),distance(W,cameraPosition));
 vec4 m=texture2D(field,uv);vec4 h=texture2D(field,uv*4.56+W.yy*.029);
 vec4 broad=texture2D(field,uv*.38);
 vec3 n=normalize(N);
 if(fidelity>1.5&&distance(W,cameraPosition)<34.)n=granular(uv,n,distance(W,cameraPosition));
 float dark=.46+.53*smoothstep(.15,.92,broad.r);
 float heat=clamp(m.g*2.34+.34*h.g,.0,1.)*smoothstep(.24,.62,broad.r+.1);
 float aura=m.b*.76;
 float d=length(W-cameraPosition);
 float slope=dot(n,normalize(vec3(.3,.52,-1.)));
 float face=max(0.,dot(n,normalize(cameraPosition-W)));
 float spec=pow(max(0.,dot(reflect(normalize(vec3(0.,-.44,.94)),n),normalize(cameraPosition-W))),6.);
 vec3 base=vec3(.31,.21,.20)*dark;
 vec3 c=base*(.24+1.14*m.r+.52*h.r)*(.44+.84*slope)+vec3(.046,.03,.044);
 c+=vec3(.79,.425,.167)*spec*(.11+m.r*.32+h.r*.08);
 c+=vec3(.78,.209,.041)*aura*(.38+heat);
 c+=vec3(1.,.41,.065)*heat+vec3(.2,.38,.183)*pow(heat,3.);
 c+=vec3(1.,.3,.045)*(sun*.13+danger*.065)*(1.+aura+heat);
 float r=length(W.xz);
 float sunVis=actorShadow(W)*basaltTrace(W);
 vec2 grad=vec2(dFdx(h.r),dFdy(h.r));
 float grit=texture2D(field,uv*14.12).r;
 float stria=.66+.32*grit+.1*m.r;
 float gn=clamp(.63+dot(grad,vec2(1.6,-1.4)),.18,1.);
 float glint=pow(max(.0,dot(reflect(-keyLight,normalize(n+vec3(grad.x,0.,grad.y)*.36)),normalize(cameraPosition-W))),29.);
 float wet=smoothstep(.11,.82,broad.r+.22*h.r)*smoothstep(.2,.63,n.y);
 vec3 hotBase=c*vec3(.285,.347,.418)*cavity(W)*(.43+.73*sunVis)*stria*(.74+.39*gn);
 hotBase+=vec3(.319,.308,.343)*glint*sunVis*stria;
 hotBase+=heat*heat*vec3(.69,.018,.006);
 hotBase+=vec3(.052,.061,.078)*wet*(.24+stria)+vec3(.066,.011,.002)*aura;
 hotBase+=vec3(.91,.176,.023)*pow(max(heat,0.),3.)*(.67+.24*sin(time*2.+W.z));
 hotBase+=vec3(.022,.024,.031)*gn;
 vec3 polar=vec3(.183,.172,.212)*(.48+.57*gn)*stria*sunVis*cavity(W)+vec3(.047,.047,.06);
 polar+=vec3(.748,.524,.217)*heat+vec3(.94,.787,.628)*glint*sunVis;
 polar+=vec3(.15,.17,.24)*spec*stria;
 if(fidelity>.0&&singularity>.003){
   vec4 uv=reflector*vec4(W.x,mirrorY,W.z,1.);
   vec2 coord=uv.xy/max(.001,uv.w)*.5+.5+grad*vec2(.04,.116)+(h.r-.5)*.047;
   float valid=smoothstep(0.,.043,min(min(coord.x,1.-coord.x),min(coord.y,1.-coord.y)));
   vec3 shiny=texture2D(mirror,coord).rgb;
   shiny+=.64*(texture2D(mirror,coord+vec2(.002,.008)).rgb+texture2D(mirror,coord-vec2(.002,.008)).rgb);
   float fresnel=pow(1.-abs(dot(normalize(cameraPosition-W),n)),3.);
   polar+=shiny/2.28*(.127+.487*fresnel)*(.61+.63*m.r)*valid*sunVis;
 }
 polar+=vec3(.33,.209,.068)*pow(heat,2.)+vec3(.098,.063,.035)*spec;
 c=mix(hotBase,polar,singularity);
 c=mix(c,c*vec3(.76,.48,.36)+vec3(.118,.042,.08)*stria,.85*inferno);
 c+=bounceLight(W,normalize(n+vec3(grad.x,0.,grad.y)*.6),normalize(cameraPosition-W))*(.41+.64*stria);
 if(fidelity>2.5&&d<34.){
   vec3 v=normalize(cameraPosition-W);
   vec3 film=normalize(n+vec3(grad.x,.0,grad.y)*.43);
   vec3 rd=reflect(-v,film);
   float fresnel=pow(max(0.,1.-dot(v,film)),4.);
   c+=fireReflection(W+film*.058,rd,.16+.6*(1.-grit))*(.24+.51*fresnel)*stria*(1.-smoothstep(23.,34.,d));
   c+=ironSky(W+film*.069,rd,film,clamp(.72-.46*m.r+.27*(grit-.41),.1,.92),v,sunVis)*(1.-smoothstep(21.,34.,d));
   float sunline=abs(atan(rd.x,-rd.z))*1.65+.12*abs(rd.y-.35);
   float day=exp(-sunline*4.1)*(.33+.97*stria)*smoothstep(.02,.37,rd.y);
   c+=vec3(.314,.158,.049)*day*(.21+.59*fresnel)*sunVis*(1.-singularity)*(1.-dawn);
 }
 c+=mix(vec3(.87,.42,.118),vec3(.38,.68,1.),singularity)*exp(-abs(r-90.)*5.)*.71*singularity;
 c+=vec3(.42,.34,.19)*dawn;
 if(wild>.001){
   vec2 p=W.xz;
   float f=texture2D(field,p*.023+vec2(time*.034,-time*.026)).x;
   float v=.5+.5*sin(p.x*.67-p.y*.42+time*2.1+f*6.);
   float molten=smoothstep(.11,.69,heat+.52*h.g+.47*grit)*(.55+.77*v);
   c+=wild*(vec3(1.,.218,.018)*(.115+.76*molten+.39*aura+.29*f)+vec3(.3,.31,.04)*heat);
   c+=wild*vec3(.49,.132,.014)*exp(-.48*d)*(1.+v);
 }
 gl_FragColor=vec4(haze(c,W,d),1.);
}`;
export function scenery(scene, renderer) {
  const rand = seed(93214),
    R = (a, b) => a + rand() * (b - a);
  const dome = bake(renderer, 4096, 1304, cloud);
  const surface = bake(renderer, 3072, 3072, earth);
  const sky = new T.Mesh(
    new T.SphereGeometry(155, 48, 32),
    new T.ShaderMaterial({
      vertexShader: `
 varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.9999999;}
 `,
      fragmentShader: skyFrag,
      uniforms: { ...haze, field: { value: dome.texture }, portrait: { value: skyPicture } },
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  sky.layers.enable(2);
  sky.frustumCulled = false;
  sky.renderOrder = 40;
  scene.add(sky);
  // Exact same samples drive rasterization and off-screen hit tests.
  const nx = 720,
    nz = 1920,
    plane = new T.PlaneGeometry(220, 576, nx, nz);
  const grid = new Uint16Array((nx + 1) * (nz + 1));
  plane.rotateX(-PI / 2);
  const p = plane.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i) + 178;
    const f = clamp((Math.max(Math.abs(x), -z, z - 350) - 92) / 18);
    const h =
      height(x, z) +
      0.047 * Math.sin(z * 5.45 + x * 2.31) * Math.cos(x * 7.08 - z * 2.93) +
      0.021 * Math.sin(z * 2.42 - x * 7.87) +
      R(-0.023, 0.023) +
      f * f * (R(0.1, 2.4) + Math.sin(x * 0.62) * 2);
    grid[i] = T.DataUtils.toHalfFloat(h);
    p.setXYZ(i, x, T.DataUtils.fromHalfFloat(grid[i]), z);
  }
  const topo = new T.DataTexture(grid, nx + 1, nz + 1, T.RedFormat, T.HalfFloatType);
  topo.minFilter = topo.magFilter = T.LinearFilter;
  topo.needsUpdate = true;
  haze.topography.value = topo;
  haze.lavaSurface.value = surface.texture;
  const contactMap = new Float32Array(grid.length);
  for (let i = 0; i < grid.length; i++) contactMap[i] = T.DataUtils.fromHalfFloat(grid[i]);
  bindTerrain(contactMap);
  plane.computeVertexNormals();
  const floorMaterial = new T.ShaderMaterial({
    uniforms: { ...haze, field: { value: surface.texture } },
    vertexShader: `
 varying vec3 W,N;void main(){W=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}
 `,
    fragmentShader: rockFS,
  });
  // Indexed patches reference the same positions and averaged surface normals.
  // Shared borders guarantee a seamless floor while off-camera patches are culled.
  const terrain = terrainPatches(scene, plane, floorMaterial, nx, nz);
  plane.setIndex(null);
  const env = new Form(),
    distant = new Form(),
    rune = new Form(),
    stone = faceted();
  const basalt = [0x372d32, 0x302735, 0x594236, 0x453332, 0x372931, 0x664a38];
  const rock = () => basalt[~~(rand() * basalt.length)];
  // Multiple layers of distant volcanic skyline, slabs of ruins, scattered rubble.
  for (let i = 0; i < 288; i++) {
    let a = i * 2.3999,
      r = R(106, 146),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (z > 0 && Math.abs(x - course(z)) < 58) continue;
    let h = R(12, 24) * (1 - 0.48 * Math.pow(Math.max(0, -Math.cos(a)), 12));
    distant.shape('rock', x, -1.1, z, R(4, 15), h, R(5, 12), rock(), R(-0.21, 0.21), a, R(-0.41, 0.41));
    let dx = R(-11, 10),
      dy = h * R(0.83, 1.52),
      dz = R(-7, 6),
      w = R(1, 5.7),
      c = rock();
    if (i % 3 !== 0) distant.line([x, -1, z], [x + dx, dy, z + dz], w, c, i % 4 === 0 ? 'tip' : 'cone');
    if (i % 2 === 1)
      distant.shape(
        'rock',
        x + dx * 0.86,
        dy * 0.8,
        z + dz * 0.75,
        w * 1.18,
        h * 0.57,
        w,
        c,
        0.27,
        a,
        -dx * 0.04,
      );
  }
  for (let i = 0; i < 88; i++) {
    const a = (TAU * i) / 88,
      r = R(98, 116),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      h = R(11, 26.4),
      w = R(0.6, 2.6);
    if (z > 0 && Math.abs(x - course(z)) < 54) continue;
    env.shape('rock', x, 0.3, z, w * 1.3, h * 0.56, w * 2, rock(), 0.23, a, 0.14);
    if (i % 3 === 0) {
      const sl = R(-0.75, 0.75);
      env.line([x, -1, z], [x + sl * h, 0.92 * h, z], w * 0.81, 0x352733, 'cone');
      env.line(
        [x - 0.4 * w, 0, z + 0.6 * w],
        [x - 0.4 * w + sl * h, h * 0.83, z + 0.31 * w],
        0.06,
        P.hot,
        'tip',
        1,
      );
      for (let j = 0; j < 4; j++)
        env.shape(
          'rock',
          x + sl * h + R(-1.8, 1.8),
          h + R(1, 7),
          z + R(-1, 1),
          0.5,
          R(0.3, 1.5),
          0.6,
          rock(),
          a,
          j,
          0.45,
        );
    }
  }
  for (const [ax, az, ah, tilt] of [
    [-18, -31, 12, -0.17],
    [22, -29, 10, 0.18],
    [-31, 9, 16, 0.21],
    [32, 3, 14, -0.12],
    [7, 32, 11, 0.18],
    [-23, 23, 12, -0.21],
  ]) {
    const x = ax * 3.25,
      z = az * 3.25,
      h = ah * 2.6;
    if (z > 0 && Math.abs(x - course(z)) < 54) continue;
    for (const s of [-1, 1]) {
      const X = x + 2.75 * s;
      for (let k = 0; k < 3; k++) {
        let w = 1.1 - k * 0.24;
        env.shape(
          'cube',
          X + tilt * h * (0.19 + 0.333 * k),
          h * (0.15 + 0.33 * k),
          z,
          w,
          h * 0.182,
          w,
          rock(),
          0,
          0,
          -tilt,
        );
        env.shape(
          'cube',
          X + tilt * h * (0.315 + 0.333 * k),
          h * (0.295 + 0.333 * k),
          z,
          w * 1.14,
          0.19,
          w * 1.14,
          P.bronze,
          0,
          0,
          -tilt,
        );
      }
      env.line([X + tilt * h, 0.93 * h, z], [X + tilt * (h + 4), h + 4, z], 0.75, P.dark, 'tip');
      env.line(
        [X + tilt * h * 0.34, h * 0.29, z + 0.97],
        [X + tilt * h * 0.94, h * 0.95, z + 0.59],
        0.049,
        P.gold,
        'tube',
        1.3,
      );
    }
    for (let i = 0; i < 15; i++) {
      const t = (PI * i) / 14;
      if (i === 5 || i === 6) continue;
      env.shape(
        'cube',
        x + tilt * h * 0.84 + 2.7 * Math.cos(t),
        h * 0.78 + 3.5 * Math.sin(t),
        z,
        0.415,
        0.46,
        0.51,
        rock(),
        0,
        0,
        t,
      );
    }
    for (let j = 0; j < 4; j++)
      env.shape(
        'oct',
        x + tilt * h * 0.82,
        h * 0.61 + j * 1.12,
        z,
        j === 3 ? 0.45 : 0.11,
        j === 3 ? 1 : 0.32,
        0.24,
        P.hot,
        0,
        0,
        0,
        1.3,
      );
  }
  const beds = lavaBeds(scene, surface.texture);
  const cobble = env.shape.bind(env, 'rock');
  for (let i = 0; i < 8800; i++) {
    const a = rand() * TAU,
      r = Math.sqrt(rand()) * 79,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const w = (0.04 + 0.42 * rand() ** 4) * (r > 71 ? 3 : 0.78);
    const place = w > 0.132 ? beds.stone : cobble;
    place(x, height(x, z) - 0.013, z, w * R(0.5, 2), w * 0.64, w, rock(), rand() * 0.54, a, rand() * 0.28);
  }
  const fault = (x, z, y, h, w, tilt, bank) => {
    const ax = Math.sin(bank),
      ay = Math.cos(bank),
      az = Math.sin(tilt);
    const faces = 6 + Math.floor(rand() * 4),
      base = R(0, 6.28),
      rim = [];
    for (let i = 0; i < faces; i++) {
      let a = base + (i * TAU) / faces,
        r = R(0.68, 1.19);
      rim.push([w * Math.sin(a) * r, w * Math.cos(a) * r, R(-0.13, 0.12)]);
    }
    const broken = R(0.47, 1.2),
      cut = R(-0.24, 0.24);
    let lower;
    for (const [t, f] of [
      [-0.35, 1.51],
      [0.14, 1.12],
      [0.43, 1.07],
      [0.62, 0.89],
      [0.77, 0.91],
      [0.94, 0.84],
      [1, 0.46],
    ]) {
      const section = rim.map(([u, v, l]) => {
        const b = h * (t + (l + (cut * u) / w) * (t > 0.75 ? 1 : 0.18));
        return [x + f * u - ax * b, y + b * ay, z + f * v + az * b];
      });
      if (lower)
        for (let j = 0; j < faces; j++) {
          const k = (j + 1) % faces,
            cc = rock();
          env.tri(lower[j], lower[k], section[j], cc).tri(section[j], lower[k], section[k], cc);
          if (t === 1) env.tri(section[j], section[k], [x - ax * h, y + ay * h, z + az * h], cc);
          if (t > 0.1 && rand() < 0.14) env.line(lower[j], section[j], 0.015 * broken, P.ember, 'tip', 0.82);
        }
      lower = section;
    }
  };
  // Repeated tilted basalt strata along both river banks, layers of exfoliated scree.
  for (let m = 0; m < 102; m++) {
    const z = R(46, 451),
      side = m % 2 ? 1 : -1,
      x = course(z) + side * R(62, 101);
    const ax = R(0.19, 0.67),
      bank = R(0.14, 0.62) * side,
      scale = R(9, 31);
    const width = R(0.68, 3.37);
    for (let k = 0; k < 9; k++) {
      const xx = x + R(-5, 5),
        zz = z + R(-6, 6),
        h = scale * R(0.41, 1.15);
      const base = height(xx, zz) - 2;
      const c = rock(),
        w = width * R(0.48, 1.25);
      fault(xx, zz, base, h, w, ax, bank * 0.65);
      if (k % 3 === 0) {
        const d = R(1, 6);
        env.shape(
          'stone',
          xx - Math.sin(bank) * (h * 0.76 + d),
          base + h * 0.39 + Math.cos(bank) * Math.cos(ax) * (h * 0.76 + d),
          zz + Math.sin(ax) * Math.cos(bank) * (h * 0.76 + d),
          w * 0.85,
          R(0.33, 1.2),
          w * 0.79,
          c,
          ax + 0.07,
          0.03,
          bank,
        );
        env.line(
          [xx + w, base + h * 0.39, zz],
          [
            xx + w - Math.sin(bank) * h * 0.61,
            base + h * 0.39 + Math.cos(bank) * Math.cos(ax) * h * 0.61,
            zz + Math.sin(ax) * Math.cos(bank) * h * 0.61,
          ],
          R(0.025, 0.087),
          P.ember,
          'tip',
          0.89,
        );
      }
    }
  }
  for (let i = 0; i < 10900; i++) {
    const z = R(36, 439),
      band = rand(),
      x = course(z) + (i % 2 ? -1 : 1) * Math.pow(band, 0.68) * 59;
    const w = (0.036 + 0.31 * rand() ** 5) * (1 + Math.max(0, band - 0.51) * 6);
    beds.stone(
      x,
      height(x, z) - 0.022,
      z,
      w * R(0.6, 2.6),
      w * R(0.34, 0.85),
      w,
      rock(),
      R(-0.35, 0.35),
      R(-3, 3),
      R(-0.25, 0.25),
    );
  }
  for (let i = 0; i < 1450; i++) {
    const z = R(34, 440),
      x = course(z) + (i % 2 ? -1 : 1) * R(46, 81),
      w = R(0.7, 5.41);
    beds.stone(
      x,
      height(x, z) - 0.6,
      z,
      w * R(0.61, 1.7),
      w * R(0.56, 2.15),
      w,
      rock(),
      0.52,
      R(0, 1),
      -0.33,
    );
  }
  beds.attach();
  for (let i = 0; i < 72; i++) {
    const a = (TAU * i) / 72,
      x = Math.sin(a) * 90,
      z = Math.cos(a) * 90,
      h = height(x, z);
    if (z > 0 && Math.abs(x - course(z)) < 51) continue;
    env.shape('oct', x, h + 0.4, z, 0.12, 0.55, 0.12, P.hot, 0, a, 0, 1.34);
    if (i % 3 === 0) env.shape('oct', x, h + 0.4, z, 0.24, 1.1, 0.24, P.bronze);
  }
  // Forks at the edge of the heavens. All lightning is actual branching geometry.
  function split(x, y, dx, dy, n, width, deep) {
    const point = (x, y) => [
      116 * Math.cos(y) * Math.sin(x),
      116 * Math.sin(y),
      -116 * Math.cos(y) * Math.cos(x),
    ];
    for (let i = 0; i < n; i++) {
      let a = x + dx + R(-0.016, 0.016),
        b = y + dy + R(-0.014, 0.014),
        w = width * (1 - i / n);
      rune
        .tri(point(x, y - w), point(x, y + w), point(a, b + w * 0.95), P.gold, 1)
        .tri(point(x, y - w), point(a, b + w * 0.95), point(a, b - w * 0.9), P.white, 1);
      x = a;
      y = b;
      if (deep > 0 && rand() < 0.18)
        split(x, y, dx * 0.7, dy + R(-0.024, 0.024), ~~R(4, 16), w * 0.6, deep - 1);
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const a = R(0.521, 0.861) * s;
      split(
        a,
        0.375 + 0.075 * Math.sin(a * 3.1) * Math.cos(1.2 * a) + R(-0.07, 0.07),
        R(0.013, 0.037) * s,
        R(-0.023, 0.028),
        ~~R(18, 53),
        R(0.0008, 0.0029),
        2,
      );
    }
  }
  const cracks = new T.Mesh(
    rune.geo(),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: haze,
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.9999999;}`,
      fragmentShader: `uniform float time,dawn,singularity;varying vec3 v;void main(){gl_FragColor=vec4(1.,.76,.35,(.69+.26*sin(time*2.+v.x*.25))*(1.-dawn)*(1.-singularity));}`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  cracks.frustumCulled = false;
  scene.add(cracks);
  // Tilted prism clusters on the rim.
  for (let i = 0; i < 38; i++) {
    let a = i * 2.39996,
      r = R(56, 84),
      x = r * Math.sin(a),
      z = -r * Math.cos(a);
    if (Math.abs(x - course(z)) < 45) continue;
    let h = R(6, 21),
      lean = R(0.31, 0.86);
    for (let j = 0; j < 9; j++) {
      let L = h * R(0.44, 1.11);
      env.shape(
        'cube',
        x + R(-1.5, 1.5),
        height(x, z) + L * 0.34,
        z + R(-1.3, 1.3),
        R(0.23, 0.81),
        L * 0.65,
        R(0.26, 0.8),
        rock(),
        lean,
        a,
        0.26,
      );
    }
  }
  for (const item of [env, distant]) {
    districts(scene, item.geo(), stone);
  }
  // Fragments suspended beyond the ring.
  let geo = new T.IcosahedronGeometry(1, 1),
    cnt = 950;
  const shards = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: 0x211d25 }), cnt),
    o = new T.Object3D();
  for (let i = 0; i < cnt; i++) {
    const a = R(0, 6.28),
      r = R(34, 76),
      w = 0.024 + rand() ** 7 * 0.44;
    o.position.set(Math.sin(a) * r, R(4, 41), Math.cos(a) * r);
    if (Math.abs(o.position.x) < 0.16 * r && o.position.z < 0) o.position.y += 18;
    o.rotation.set(rand(), rand() * 3, rand() * 3);
    o.scale.set(w, w * R(0.55, 2.5), w * 0.68);
    o.updateMatrix();
    shards.setMatrixAt(i, o.matrix);
  }
  scene.add(shards);
  const limbs = new T.Group();
  scene.add(limbs);
  const planets = [];
  for (let i = 0; i < 6; i++) {
    const size = [2.3, 1.71, 0.95, 1.62, 0.72, 3.01][i];
    const body = new T.Mesh(
      new T.SphereGeometry(size, 48, 32),
      new T.ShaderMaterial({
        uniforms: haze,
        vertexShader: `varying vec3 norm,view;
      void main(){vec3 pos=(modelMatrix*vec4(position,1.)).xyz;norm=mat3(modelMatrix)*normal;
        view=cameraPosition-pos;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
        fragmentShader: `varying vec3 norm,view;uniform float singularity;
      void main(){vec3 v=normalize(view),n=normalize(norm);
       float rim=pow(1.-abs(dot(v,n)),3.);
       float diffuse=max(0.,dot(n,normalize(vec3(.44,.75,-.92))));
       vec3 c=vec3(.035,.037,.057)+vec3(.31,.265,.22)*diffuse+vec3(1.,.92,.81)*rim*(.36+.77*diffuse);
       gl_FragColor=vec4(c,1.);}`,
      }),
    );
    planets.push(body);
    limbs.add(body);
  }

  const dustN = 4800,
    buf = new Float32Array(dustN * 3),
    dustG = new T.BufferGeometry();
  for (let i = 0; i < buf.length; i += 3) {
    buf[i] = R(-73, 73);
    buf[i + 1] = R(0, 22);
    buf[i + 2] = R(-73, 73);
  }
  dustG.setAttribute('position', new T.BufferAttribute(buf, 3));
  const dust = new T.Points(
    dustG,
    new T.ShaderMaterial({
      uniforms: haze,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float time,sun;varying float k;void main(){
 vec3 p=position;p.z=mod(p.z-cameraPosition.z+73.,146.)+cameraPosition.z-73.;float t=position.z*133.;float s=fract(t);
 p.y=mod(p.y+time*(.44+s*1.2),22.)-1.5;p.x+=sin(p.y+t)*.53+sin(t+time*.33)*2.;
 vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(74.*s/max(.25,-v.z),1.,8.);
 k=(.4+.48*s+.28*sin(t+time*3.))*smoothstep(.0,1.6,-v.z);}`,
      fragmentShader: `varying float k; void main(){vec2 a=gl_PointCoord-.5;float d=length(a*vec2(1.4,1.));gl_FragColor=vec4(1.,.53,.16,k*(1.-smoothstep(.02,.5,d)));}`,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  const mist = ashBanks(scene);
  return (t, viewpoint) => {
    terrain(viewpoint);
    beds.update(viewpoint);
    limbs.visible = haze.singularity.value > 0.093 && haze.inferno.value < 0.64;
    if (limbs.visible) {
      limbs.position.copy(viewpoint.position);
      for (let j = 0; j < planets.length; j++) {
        let a = [2.46, 3.62, 3.18, 1.02, 0.1, -0.41][j] + Math.sin(t * 0.08 + j) * 0.218,
          rad = 23 + 2.59 * j;
        planets[j].position.set(Math.cos(a) * rad, 41 + Math.sin(a) * rad * 0.748, -80);
        planets[j].scale.setScalar(haze.singularity.value);
      }
    }
    mist(t, viewpoint.position);
    shards.position.z = viewpoint.position.z * 0.973;
    cracks.visible = haze.singularity.value < 0.54;
    shards.position.y = 0.7 * Math.cos(t * 0.37);
    shards.rotation.y = 0.006 * t;
  };
}
