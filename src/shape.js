import { softShade } from './shadow.js';
import { probe } from './specular.js';
import { surfaceAtlas, matter } from './fabrics.js';
// Geometry is baked per articulated part, then instanced across an enemy family.
// Palette values are stored in display space for the custom cel/rim shaders.
import * as T from 'three';
import { fogShader } from './fog.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const color = (n) => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
export const P = {
  ink: 0x15131c,
  dark: 0x24212c,
  blue: 0x373544,
  mid: 0x524954,
  rim: 0x806151,
  bronze: 0xad683d,
  gold: 0xf3ac48,
  light: 0xffdd91,
  white: 0xfff8d1,
  ember: 0xff5013,
  hot: 0xff952c,
  blood: 0xe3230a,
  cyan: 0x96faff,
};
const base = new Map();
function primitive(k) {
  if (base.has(k)) return base.get(k);
  let g;
  switch (k) {
    case 'rock':
    case 'stone':
    case 'ball':
      g = new T.IcosahedronGeometry(1, k === 'rock' ? 0 : k === 'ball' ? 4 : 1);
      break;
    case 'oct':
      g = new T.OctahedronGeometry(1);
      break;
    case 'cube':
      g = new T.BoxGeometry(2, 2, 2);
      break;
    case 'ring':
      g = new T.TorusGeometry(1, 0.032, 9, 88);
      break;
    case 'wire':
      g = new T.TorusGeometry(1, 0.009, 3, 80);
      break;
    default:
      g = new T.CylinderGeometry(
        k === 'tip' ? 0.005 : k === 'cone' ? 0.45 : 1,
        1,
        1,
        k === 'pipe' ? 32 : 9,
        1,
        false,
      );
  }
  if (g.index) g = g.toNonIndexed();
  if (k === 'rock' || k === 'stone') {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        s = 0.82 + 0.24 * Math.sin(15 * x + 32 * y + 91 * z);
      p.setXYZ(i, x * s, y * s, z * s);
    }
  }
  base.set(k, g);
  return g;
}
let m = new T.Matrix4(),
  v = V(),
  e = new T.Euler(),
  quat = new T.Quaternion(),
  n = V(),
  tmp = V(),
  q = V(),
  axis = V(0, 1, 0);
export class Form {
  constructor() {
    this.pos = [];
    this.co = [];
  }
  vertex(a, c, l) {
    this.pos.push(...a);
    this.co.push(...c, l);
  }
  tri(a, b, d, c, l = 0) {
    const f = color(c);
    this.vertex(a, f, l);
    this.vertex(b, f, l);
    this.vertex(d, f, l);
    return this;
  }
  shape(k, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0, l = 0) {
    quat.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
    return this.add(k, x, y, z, w, h, d, c, l);
  }
  add(k, x, y, z, w, h, d, c, l) {
    const a = primitive(k).attributes.position,
      cc = color(c);
    m.compose(v.set(x, y, z), quat, q.set(w, h, d));
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i).applyMatrix4(m);
      this.pos.push(n.x, n.y, n.z);
      this.co.push(...cc, l);
    }
    return this;
  }
  line(a, b, r, c, k = 'tube', l = 0, depth = 1) {
    const [x, y, z] = a;
    tmp.set(b[0] - x, b[1] - y, b[2] - z);
    let h = tmp.length();
    quat.setFromUnitVectors(axis, tmp.normalize());
    return this.add(k, x + tmp.x * h * 0.5, y + tmp.y * h * 0.5, z + tmp.z * h * 0.5, r, h, r * depth, c, l);
  }
  // A ridged plate or blade, tapered at each end. Path lies in the xy plane.
  fin(a, b, w, d, c, c2 = c, l = 0, at = 0.38) {
    const [x, y, z] = a,
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z,
      len = Math.hypot(dx, dy) || 1,
      u = x + dx * at,
      v = y + dy * at,
      f = z + dz * at;
    const r = [u + (w * dy) / len, v - (w * dx) / len, f],
      s = [u - (w * dy) / len, v + (w * dx) / len, f],
      t = [u, v, f + d],
      k = [u, v, f - d];
    for (let [o, p, h] of [
      [r, t, c],
      [t, s, c2],
      [s, k, c],
      [k, r, c2],
    ]) {
      this.tri(a, o, p, h, l).tri(p, o, b, h, l);
    }
    return this;
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('tint', new T.Float32BufferAttribute(this.co, 4));
    g.computeVertexNormals();
    if (this.patchNormals) {
      for (const [offset, values] of this.patchNormals) g.attributes.normal.array.set(values, offset);
      this.patchNormals = null;
    }
    g.computeBoundingSphere();
    this.pos = null;
    this.co = null;
    return g;
  }
}
// Point irradiance from the nearest blade, meteor and impact events.
// Identical world coordinates are used by terrain, actors and their reflections.
export const fireLights = Array.from({ length: 6 }, () => new T.Vector4(0, 0, 0, 0));
export const illumination = `
 uniform vec4 emitters[6];
 uniform float inferno, wild;
 vec3 bounceLight(vec3 wp,vec3 N,vec3 eye){
  vec3 li=vec3(0.);
  for(int i=0;i<6;i++){
   vec4 lamp=emitters[i];if(lamp.w==0.)continue;
   vec3 rd=lamp.xyz-wp;
   float d2=max(.011,dot(rd,rd));
   vec3 L=rd*inversesqrt(d2);
   float diffuse=.13+max(0.,dot(L,N))*.87;
   float spec=pow(max(0.,dot(reflect(-L,N),eye)),29.);
   float energy=abs(lamp.w)/(1.25+d2*.58);
   vec3 alb=lamp.w<0.?vec3(.21,.53,.98):vec3(.97,.314,.04);
   li+=alb*(diffuse+1.46*spec)*energy;
  }
  return min(li/(.92+li),vec3(.924,.772,.68));
 }
`;
export const haze = {
  emitters: { value: fireLights },
  inferno: { value: 0 },
  wild:{value:0}, breakout:{value:0},
  stormYaw: { value: 0 },
  fault: { value: 0 },
  execution: { value: 0 },
  intensity: { value: 1 },
  ascension: { value: 0 },
  velocity: { value: new T.Vector3() },
  time: { value: 0 },
  sun: { value: 0 },
  dawn: { value: 0 },
  danger: { value: 0 },
  singularity: { value: 0 },
  revelation: { value: 0 },
  galleryLight:{ value:0 },
  descent: { value: 0 },
  flare: { value: 0 },
  judgement: { value: 0 },
  mirror: { value: null },
  reflector: { value: new T.Matrix4() },
  mirrorY: { value: 0 },
  worldFromRig: { value: new T.Matrix4() },
  lavaSurface: { value: null },
  topography: { value: null },
  actorDepth: { value: null },
  fidelity: { value: 2 },
  keyLight: { value: V(-0.34, 0.39, -1).normalize() },
  shadowTexel: { value: 1 / 2048 },
  lightMatrix: { value: new T.Matrix4() },
};
export const fogCode = fogShader;
export function faceted(mode = 'terrain') {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...haze, craft: { value: surfaceAtlas() }, flash: { value: 0 } },
    defines:
      mode === 'hand'
        ? { HAND: 1 }
        : mode === 'chief'
          ? { ENEMY: 1, CHIEF: 1 }
          : mode === 'foe'
            ? { ENEMY: 1 }
            : {},
    vertexShader: `
 #ifdef OPEN
 uniform float flex;attribute vec2 joint;uniform mat4 phalanx[16];
 // Rotate distal, intermediate and proximal phalanges from the fingertip inward.
 void flexAt(inout vec4 w,inout vec3 n,vec2 center,float a,float k){
   float angle=a*k;
   mat2 m=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
   w.yz=center+m*(w.yz-center);
   n.yz=m*n.yz;
 }
 #endif
 uniform float ascension;varying vec3 localP;uniform float time;attribute vec4 tint;varying vec4 co; varying vec3 N,W;
 #ifdef ENEMY
 attribute vec3 effect;
 varying vec3 fx;
 #endif
 void main(){
  localP=position;vec4 w=vec4(position,1.);
  vec3 nor=normal;
  #if defined(HAND) && !defined(OPEN)
   if(ascension>.2 && position.y>.16){
     float cell=floor(position.y*16.);
     float lift=smoothstep(.19,.53,position.y)*smoothstep(.23,.46,ascension)*(1.-smoothstep(.52,.71,ascension));
     w.x+=lift*.104*sin(cell*42.21);
     w.y+=lift*(.037+.049*cos(cell*24.31));
     w.z+=lift*.116*cos(cell*14.18);
   }
  #endif
  #ifdef OPEN
   if(joint.x>10.5){
     int id=int(joint.x-9.99);
     int next=joint.y<0. ? 0 : min(id+1,15);
     mat4 skin=phalanx[id]*(1.-abs(joint.y))+phalanx[next]*abs(joint.y);
     w=skin*w;
     nor=normalize(mat3(skin)*nor);
   }else if(joint.x>4.5){
     // Oppose the thumb around the basal joint, then curl the tip over the index.
     float k=smoothstep(.02,.086,position.x);
     float b=clamp(flex,0.,1.03);
     float a=b*1.242*k;
     mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));
     w.xz=vec2(.033,.003)+m*(w.xz-vec2(.033,.003));
     nor.xz=m*nor.xz;
     float l=smoothstep(.013,.064,position.y)*b*.795;
     mat2 thumb=mat2(cos(l),sin(l),-sin(l),cos(l));
     w.xy=vec2(.077,.018)+thumb*(w.xy-vec2(.077,.018));
     nor.xy=thumb*nor.xy;
     w.y+=.008*k*b;
   }else if(joint.x>.0){
     float h=joint.y;
     float curl=clamp(flex,0.,1.06);
     float strength=mix(.801+.049*joint.x,.917+.001*joint.x-.041*step(3.5,joint.x),smoothstep(.57,1.,curl));
     float a=curl*strength+.013*sin(time*4.+joint.x*.73);
     float k=smoothstep(.61,.99,curl);
     flexAt(w,nor,vec2(.846*h,-.027),a*(.51+.308*k),smoothstep(.788,.883,position.y/h));
     flexAt(w,nor,vec2(.671*h,-.013),a*(1.15+.475*k),smoothstep(.59,.757,position.y/h));
     flexAt(w,nor,vec2(.067,0.),a*(.957+.382*k),smoothstep(.046,.089,position.y));
     w.x-=(2.5-joint.x)*.0183*curl*smoothstep(.066,h,position.y);
   }
  #endif
  #ifdef USE_INSTANCING
  w=instanceMatrix*w;nor=mat3(instanceMatrix)*nor;
  #endif
  #ifdef ENEMY
  #ifdef CHIEF
  if (effect.z>0. && position.y<-.6 && abs(position.x)>.065){
    float skirt=max(0.,-position.y-.58);
    w.x+=skirt*skirt*.171*sin(w.z*1.22+time*2.77+position.y*5.21);
    w.z+=skirt*skirt*.249*cos(time*2.12+position.x*3.9+position.y*1.42);
  }
  #endif
  fx=effect;
  // Small fragments shear from the smouldering boundary. World motion is
  // stable per local cluster even when the body is still turning.
  if(effect.z<0.){
    vec3 cell=floor(position*13.);
    float r=fract(sin(dot(cell,vec3(12.9898,78.233,52.17)))*43758.54);
    float split=smoothstep(.0,.78,-effect.z)*r;
    w.xyz+=split*vec3(.18*(r-.5),.47+sin(5.*position.y)*.11,.33*(fract(r*4.3)-.5));
  }
  #endif
  W=(modelMatrix*w).xyz;N=normalize(mat3(modelMatrix)*nor);co=tint;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`,
    fragmentShader: `
 precision highp float; varying vec3 W,N;varying vec4 co;
 uniform float time,sun,dawn,flash,galleryLight;
 #ifdef OPEN
 uniform float spell;
 #endif
 #ifndef HAND
 uniform sampler2D lavaSurface;
 ${softShade}
 #endif
 ${matter}
 #ifdef ENEMY
 varying vec3 fx;
 #endif
 ${fogCode}
 ${illumination}
 ${probe}
 void main(){
 vec3 v=normalize(cameraPosition-W);vec3 n=normalize(N);n*=sign(dot(v,n)+.00001);
 vec3 key=normalize(mix(vec3(-.31,.67,-.78),vec3(.12,.7,-.98),singularity));
 vec2 st=vec2(localP.x+localP.z*.64,localP.y+localP.z*.39);
 #ifdef HAND
 vec4 atlas=texture2D(craft,st*3.27);
 n=materialNormal(n,W,st*3.27,.00069);
 #else
 vec4 atlas=texture2D(craft,st*.83);
 n=materialNormal(n,W,st*.83,.0036);
 #endif
 float lam=max(0.,dot(key,n));float rim=pow(1.-abs(dot(v,n)),3.);
 float spec=pow(max(dot(reflect(-key,n),v),0.),18.);
 vec3 g=co.rgb;float l=co.a;
 vec3 c=g*(vec3(.47,.45,.52)+vec3(.78,.6,.4)*lam+vec3(.1,.08,.09)*n.y);
 c+=vec3(.98,.54,.21)*rim*(.23+.6*lam)+vec3(.46,.32,.15)*spec;
 #ifdef HAND
 c=g*(.79+.32*n.y+.22*lam)+vec3(1.,.82,.49)*(.45*rim+.4*spec+.28*pow(max(dot(n,normalize(vec3(.7,.23,.71))),0.),5.));
 c=mix(c,g*(1.02+sun*.02),clamp(l,0.,1.));
 c+=sun*vec3(1.,.38,.05)*(.31*rim+(.055+pow(.5+.5*sin(85.*W.y+time*8.),8.)*.14)*g.r);
 c+=vec3(1.,.63,.2)*flash*.16;
 float etch=sin(localP.y*539.+sin(localP.x*512.)*1.1+localP.z*537.);
 float alloy=smoothstep(.46,.82,g.r)*smoothstep(.19,.66,g.g)*(.83-.76*g.b);
 vec3 hilite=reflect(-v,n);
 float fold=sin(hilite.x*5.7+hilite.y*3.41+hilite.z*.73);
 float shade=smoothstep(-.6,.46,fold);
 float enamel=exp(-abs(fold-.34)*25.);
 c=mix(c,c*(.563+.532*shade)+vec3(1.,.787,.417)*(.447*enamel+.247*rim+.126*spec),alloy*(1.-clamp(l-.17,0.,1.)));
 vec3 fill=normalize(vec3(-.53,.39,.67));
 float fabric=1.-smoothstep(.26,.59,g.r);
 float brushed=texture2D(craft,st.yx*vec2(2.3,1.49)).b;
 vec3 diffuse=g*(.35+.24*lam+.28*max(dot(n,fill),0.)+.098*n.y);
 float edgeLight=pow(max(0.,1.-abs(dot(n,v))),4.);
 float lobe1=min(1.96,lobe(n,v,fill,.19));
 float lobe2=min(1.78,lobe(n,v,normalize(vec3(.86,.53,.25)),.27));
 vec3 reflection=mix(vec3(.16,.172,.21),vec3(.93,.714,.415),alloy);
 vec3 top=vec3(.142,.161,.205)*max(.0,n.y);
 vec3 dye=diffuse+reflection*(.42*lobe1+.31*lobe2+.36*edgeLight)+top;
 dye*=.74+.34*atlas.r+.22*atlas.g;
 c=mix(c,dye,.75*fabric*(1.-clamp(l,0.,1.)));
 c+=(.18*lobe1+.24*lobe2)*reflection*(brushed+.36);
 c*=.78+.15*atlas.g+.28*brushed+.023*etch;
 c=mix(c,c*vec3(.95,.88,.79)+.06*vec3(.51,.68,1.)*edgeLight,alloy*.67);
 c+=.087*vec3(.88,.81,.79)*edgeLight;
 
 c=coat(c,W,v,n,g,l,alloy,fabric,brushed);
 #ifdef OPEN
   vec3 toLight=vec3(.0,.048,-.071)-localP;
   float fresnel=pow(1.-abs(dot(v,n)),2.);
   float bounce=.18+.82*max(0.,dot(n,normalize(vec3(.76,.27,.59))));
   c+=vec3(1.,.013,.073)*spell*(.04+.64*fresnel+.39*bounce)/(1.+85.*dot(toLight,toLight));
   c+=vec3(.185,.164,.326)*fabric*(.38+fresnel)*(1.-smoothstep(.022,.08,abs(localP.x)));
 #endif
 if(wild>.001){
    float a=texture2D(craft,st*1.9+vec2(-time*.097,-time*.34)).r;
    float b=sin(localP.y*31.+localP.z*28.-time*7.2+a*8.);
    float seams=smoothstep(.74,.98,b)*smoothstep(.21,.85,a);
    c+=vec3(1.09,.253,.022)*wild*(.118+.79*seams+.66*edgeLight+.17*rim);
 }
 c+=inferno*vec3(.22,.076,.026)*(rim+.28);
 c=mix(c,c*vec3(.92,.96,1.)+vec3(.066,.097,.14)*rim,singularity);
 #else
 c=mix(c,g*(.97+.05*sin(time*3.+W.y*2.)),clamp(l,0.,1.));
 c+=max(0.,l-1.)*vec3(.24,.35,.28);
 float exposure=pow(max(0.,dot(normalize(v+key),n)),33.);
 c+=vec3(.32,.243,.154)*exposure;
 c=mix(c,c*vec3(.66,.83,1.22)+vec3(.115,.152,.225)*lam,singularity*.87);
 #ifdef ENEMY
 #ifdef CHIEF
 float pale=smoothstep(.43,.95,g.r);
 c=mix(g*.78+vec3(.058,.054,.062)*lam, g*(.70+.213*lam+.096*n.y),pale);
  c+=vec3(.058,.072,.117)*exposure;
 vec3 sheen=vec3(.61,.61,.78)*pow(max(0.,dot(n,normalize(vec3(-.61,.34,.68)))),8.);
 c+=sheen*(.187+.059*lam)+vec3(.62,.44,.26)*(.29*max(0.,dot(n,vec3(.711,.05,.693))))*(.24+.73*pale);
 c+=vec3(.132,.153,.22)*smoothstep(.28,.95,dot(n,v))*(.05+.24*pale);
 c=mix(c,vec3(.85,.96,1.)*(.72+.36*co.r),smoothstep(.46,1.08,l));
 c+=vec3(.74,.79,.99)*rim*(.29+.38*lam);
 vec3 bs=normalize(vec3(-.57,.74,.49));
 float curveShine=clamp(lobe(n,v,bs,.22),0.,2.);
 c*=.66+.238*max(0.,dot(bs,n))+.102*atlas.g+.088*atlas.a;
 c+=vec3(.24,.28,.36)*curveShine*(.68-.38*pale);
 c+=vec3(.49,.46,.57)*pow(max(0.,1.-dot(n,v)),5.)*(.39+.38*pale);
 c+=vec3(.136,.093,.049)*max(0.,-n.y)*(.56+.63*atlas.g);
 if(l>1.3)c=g*(.98+.2*rim);
 c+=vec3(.09,.045,.046)*fx.y;
 #else
 float metal=pow(max(0.,dot(n,normalize(vec3(-.2,.48,.9)))),22.);
 c=mix(c*.37+vec3(.006,.005,.01)+vec3(.052,.063,.079)*metal,c*.95,smoothstep(.64,1.18,l));
 c+=vec3(.31,.319,.37)*pow(1.-abs(dot(v,n)),4.)*(.12+lam*.65);
 c*=.63+.41*atlas.r+.25*atlas.b;
 c+=vec3(.108,.126,.168)*min(1.2,lobe(n,v,normalize(vec3(-.28,.84,.16)),.33));
 if(l>.92){
   float surge=.5+.5*sin(time*6.+localP.y*29.+W.x*.33);
   c=mix(c,vec3(.92+.085*surge,.014+.037*surge,.021)+vec3(.0,.16,.078)*max(0.,l-1.),.986);
 }
 
 #endif
 float visibility=actorShadow(W+n*(.012+1.55*shadowTexel*80.));
 c*=mix(1.,visibility,(.36+.39*lam)*(1.-smoothstep(.31,.99,l)));
 if(fx.y < -.25)c=mix(c,vec3(1.,.49,.12),.59);
 #ifdef CHIEF
 c+=vec3(.48,.68,1.)*max(0.,fx.y)*(.04+rim*.32);
 #else
 c+=vec3(1.,.04,.02)*max(0.,fx.y)*(.106+rim*.54);
 #endif
 #ifndef CHIEF
 if(galleryLight>.5){
   float satin=.15+.85*pow(max(0.,dot(n,normalize(vec3(-.42,.75,.76)))),2.);
   c+=vec3(.23,.262,.339)*(.65*satin+rim*.5)*(1.-smoothstep(.55,1.0,l));
 }
 #endif
 c+=bounceLight(W,n,v)*(.23+.31*rim+.14*g);
 c=mix(c,vec3(1.,.92,.68),fx.x*.57);
 if(fx.z<0.){
 float dissolve=vnoise(localP.xy*19.+localP.z*.81)*.62+.25*vnoise(localP.zy*9.)+.13*clamp(.69-localP.y,.0,1.);
 float cut=dissolve+fx.z;
 if(cut<0.)discard;
 c+=mix(vec3(1.,.123,.01),vec3(.62,.85,1.),singularity)*exp(-cut*18.);
 }else c+=vec3(1.,.4,.12)*max(.0,1.-fx.z)*.55;
 c+=vec3(.32,.17,.1)*max(0.,-n.y)*.041;
 #endif
 #ifndef ENEMY
 // Triplanar strata break up tall, distant basalt faces.
 vec3 wt=pow(abs(n),vec3(4.));wt/=max(.001,dot(wt,vec3(1.)));
 vec2 fx=W.xz*.165;
 vec2 uv0=vec2(W.z*.108,W.y*.197+W.x*.033);
 vec2 uv1=vec2(W.x*.083,W.y*.141+W.z*.059);
 float crag=texture2D(lavaSurface,uv0).x*wt.x+texture2D(lavaSurface,fx).x*wt.y+texture2D(lavaSurface,uv1).x*wt.z;
 float split=1.-smoothstep(.001,.092,abs(fract(W.y*.71+W.x*.186-W.z*.19+crag*.27)-.5));
 c*=.51+.34*atlas.r+.13*atlas.b+.1*atlas.a+.55*crag-.178*split;
 c+=vec3(.027,.029,.038)*smoothstep(.32,.64,atlas.r);
 #endif
 if(wild>.001){
   float sweep=sin(W.y*4.13-time*3.9+atlas.x*8.+W.x*.94);
   c+=wild*vec3(.88,.162,.012)*(.085+.27*rim+.22*max(0.,-n.y)+.1*sweep);
 }
 c=haze(c,W,distance(cameraPosition,W));
 #endif
 gl_FragColor=vec4(c,1.);
 }`,
  });
}
export function radial(power = 1) {
  const can = document.createElement('canvas');
  can.width = can.height = 128;
  const g = can.getContext('2d'),
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 12; i++)
    grad.addColorStop(i / 12, 'rgba(255,255,255,' + Math.pow(1 - i / 12, power) + ')');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(can);
}
