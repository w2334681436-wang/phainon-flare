// Mesh-based meteors, volumetric-looking wakes, and impact surfaces. These use
// local space for molten ridges and project the cooling splash onto topography.
import * as T from 'three';
import { haze, V } from './shape.js';
import { position as meteorPosition, surfaceAt } from './impact.js';
import { clamp } from './common.js';
const turbulence = `
float ihash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.173,.115,.123));a+=dot(a,a.yzx+24.54);return fract((a.x+a.z)*a.y);}
float inoise(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(ihash(a),ihash(a+vec2(1.,0.)),f.x),mix(ihash(a+vec2(0.,1.)),ihash(a+1.),f.x),f.y);
}
float turbulence(vec2 p){
 float n=0.;
 for(int j=0;j<4;j++){n+=inoise(p)*(.55*exp2(-float(j)));p=mat2(1.94,1.23,-1.23,1.94)*p+vec2(.129,1.139);}
 return n;
}`;
const hot = `
 vec3 lava(float v){
  vec3 deep=vec3(.128,.012,.033);
  vec3 l=mix(deep,vec3(.966,.082,.012),smoothstep(.07,.52,v));
  l=mix(l,vec3(1.,.699,.034),smoothstep(.41,.96,v));
  return mix(l,vec3(1.16,1.,.634),smoothstep(.78,1.28,v));
 }
`;
export function firestorm(scene) {
  const pieces = new T.IcosahedronGeometry(1, 16),
    obj = new T.Object3D();
  let pv = pieces.attributes.position;
  for (let i = 0; i < pv.count; i++) {
    const x = pv.getX(i),
      y = pv.getY(i),
      z = pv.getZ(i);
    let v =
      0.965 +
      0.077 * Math.cos(x * 11 - y * 5 + z * 16) +
      0.13 * Math.sin(x * 4 + y * 7 - z * 2) +
      0.043 * Math.cos(y * 16 + z * 18);
    pv.setXYZ(i, x * v, y * v, z * v);
  }
  pieces.computeVertexNormals();
  const meteor = new T.InstancedMesh(
    pieces,
    new T.ShaderMaterial({
      uniforms: haze,
      vertexShader: `varying vec3 nv,local,ww;
  void main(){vec4 a=instanceMatrix*vec4(position,1.);ww=a.xyz;local=position;
    nv=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*a;}`,
      fragmentShader: `varying vec3 nv,local,ww;uniform float time;
   ${turbulence}
   ${hot}
   void main(){
    float view=1.-abs(dot(normalize(nv),normalize(cameraPosition-ww)));
    float vein=turbulence((local.xy+local.z*.42)*4.49+time*.21);
    float line=exp(-abs(vein-.492)*34.);
    float heat=.183+.7*line+.77*view+.18*max(0.,-nv.y)+.19*vein;
    gl_FragColor=vec4(lava(heat),1.);
   }`,
    }),
    128,
  );
  const sheet = new T.PlaneGeometry(1, 1, 4, 22);
  const plume = new T.InstancedMesh(
    sheet,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: haze,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 uvp;
    void main(){
     uvp=uv;vec4 p=instanceMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*viewMatrix*p;
    }`,
      fragmentShader: `varying vec2 uvp;uniform float time;
    ${turbulence}
    ${hot}
    void main(){
      vec2 u=uvp;
      float s=turbulence(vec2(4.75*u.x,3.*u.y-time*4.66));
      float n=turbulence(vec2(19.*u.x+s*3.,7.91*u.y-time*7.7));
      float x=abs(2.*u.x-1.+(s-.5)*.31);
      float shape=pow(max(0.,1.-u.y),.54);
      float d=(.85+.42*s+.37*n)*shape-x*1.58;
      float a=smoothstep(.01,.56,d)*(.49+.61*n)*smoothstep(.0,.052,u.y);
      vec3 col=lava(d*.88+.51*n-.23*u.y);
      gl_FragColor=vec4(col,a);
    }`,
    }),
    128,
  );
  const marks = new T.PlaneGeometry(1, 1, 38, 38);
  const life = new T.InstancedBufferAttribute(new Float32Array(144), 1);
  marks.setAttribute('age', life);
  const scar = new T.InstancedMesh(
    marks,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: haze,
      vertexShader: `attribute float age;uniform sampler2D topography;
    varying float seconds;varying vec2 uvp;
    void main(){
     vec4 p=instanceMatrix*vec4(position,1.);
     p.y=texture2D(topography,((p.xz+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.)).r+.105;
     uvp=uv;seconds=age;gl_Position=projectionMatrix*viewMatrix*p;
    }`,
      fragmentShader: `varying float seconds;varying vec2 uvp;uniform float time;
    ${turbulence}
    ${hot}
    void main(){
      vec2 u=uvp-.5;float d=length(u),a=atan(u.y,u.x);
      float n=turbulence(u*17.+vec2(1.));
      float r=d+.125*(n-.5);
      float stripe=abs(sin(9.*a+1.26*sin(a*12.)+n*1.78));
      float k=exp(-abs(r-.245)*62.)+.74*exp(-abs(stripe)*22.);
      float glow=exp(-seconds*2.68)*1.26;
      float heat=glow*(1.-smoothstep(.04,.39,r))+.66*exp(-seconds*.54)*n+1.48*k*exp(-seconds*.33);
      vec3 c=mix(vec3(.06,.052,.067)*(.3+n),lava(heat),smoothstep(.19,.37,heat));
      float alpha=(1.-smoothstep(.28,.474,r))*(1.-smoothstep(5.,7.5,seconds));
      gl_FragColor=vec4(c,alpha);
    }`,
    }),
    144,
  );
  // Low ash is advected around each crater. The foot of every billow is
  // sampled independently, so it climbs over ridges and fades into the ground.
  const smokeQuad = new T.PlaneGeometry(1, 1);
  const thermal = new T.InstancedBufferAttribute(new Float32Array(144 * 5 * 3), 3);
  smokeQuad.setAttribute('thermal', thermal);
  const cloud = new T.InstancedMesh(
    smokeQuad,
    new T.ShaderMaterial({
      uniforms: haze,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec3 thermal;varying vec3 p,heat;varying vec2 st;
    void main(){st=uv;heat=thermal;p=(instanceMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p,heat;varying vec2 st;
    uniform sampler2D topography;
    ${turbulence}
    void main(){
      float t=heat.x;
      vec2 u=st*2.-1.;
      float fall=1.-dot(u,u);
      if(fall<.01)discard;
      float terrain=texture2D(topography,((p.xz+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.)).r;
      float gap=p.y-terrain;
      float soften=smoothstep(0.,.57,gap)*smoothstep(1.22,5.83,distance(p,cameraPosition));
      vec2 q=u*1.54+vec2(heat.y,-t*1.52);
      float n=turbulence(q);
      float curl=turbulence(q*2.12+1.51*n+vec2(.72*t,heat.y));
      float smoke=smoothstep(.42,1.,fall*(.37+n+curl*.61));
      float flare=clamp(exp(-3.15*t)*(.68+.65*n)+.26*(1.-st.y),0.,1.);
      vec3 c=mix(vec3(.05,.044,.061)+.14*curl,vec3(.96,.19,.016),flare);
      c+=vec3(1.,.56,.08)*smoothstep(.56,.82,curl)*exp(-4.9*t);
      float a=.38*soften*smoke*(1.-smoothstep(.26,1.88,t))*heat.z;
      gl_FragColor=vec4(c,a);
    }`,
    }),
    144 * 5,
  );
  cloud.renderOrder = 2;
  for (let mesh of [meteor, plume, scar, cloud]) {
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
  }
  scar.renderOrder = 1;
  plume.renderOrder = 2;
  let stains = [];
  const eye = V(),
    up = V(),
    normal = V(),
    basisX = V(),
    basis = new T.Matrix4();
  return {
    clear() {
      stains = [];
    },
    hit(m) {
      stains.push({
        x: m.x,
        z: m.z,
        r: (m.impact || 4.4) * 1.51,
        scale: m.radius,
        prime: m.prime,
        turn: Math.random() * 6.28,
        age: 0,
      });
      if (stains.length > 144) stains.shift();
    },
    draw(g, dt, camera) {
      meteor.count = plume.count = scar.count = cloud.count = 0;
      for (const m of g.meteors) {
        if (m.age < 0 || meteor.count >= 128) continue;
        const { x, y, z, f: u } = meteorPosition(m);
        const r = m.radius * (1 - 0.18 * u);
        obj.position.set(x, y, z);
        obj.rotation.set(g.t * 2.9, m.age * 8.41, m.tilt);
        obj.scale.setScalar(r);
        obj.updateMatrix();
        meteor.setMatrixAt(meteor.count++, obj.matrix);
        eye.copy(camera.position).sub(obj.position).normalize();
        up.set(m.tilt, m.H, m.drift).normalize();
        basisX.crossVectors(up, eye).normalize();
        normal.crossVectors(basisX, up);
        basis.makeBasis(basisX, up, normal);
        const long = m.H * (0.42 + 0.18 * u);
        obj.quaternion.setFromRotationMatrix(basis);
        obj.scale.set(4.52 * r, long, 1);
        obj.position.addScaledVector(up, long / 2 - 0.78 * r);
        obj.updateMatrix();
        plume.setMatrixAt(plume.count++, obj.matrix);
      }
      for (let a of stains) {
        a.age += dt;
        obj.rotation.set(-Math.PI / 2, 0, a.turn);
        obj.position.set(a.x, surfaceAt(a.x, a.z), a.z);
        obj.scale.setScalar(a.r * (0.31 + 0.69 * clamp(a.age * 6)));
        obj.updateMatrix();
        life.setX(scar.count, a.age);
        scar.setMatrixAt(scar.count++, obj.matrix);
        if (a.age < 1.88) {
          const spread = a.r * (0.094 + 0.37 * (1 - Math.exp(-a.age * 4.21)));
          const width = (1.25 + a.scale) * (0.76 + Math.sqrt(a.age) * 1.58);
          const count = a.prime ? 5 : 3;
          for (let j = 0; j < count; j++) {
            const theta = a.turn + (j * 6.283) / count;
            const x = a.x + Math.cos(theta) * spread + a.age * 1.46,
              z = a.z + Math.sin(theta) * spread;
            const h = surfaceAt(x, z) + 0.11 + 0.27 * width + a.age * (0.54 + 0.19 * j);
            obj.position.set(x, h, z);
            obj.scale.set(width * 1.57, width * (0.79 + 0.183 * Math.cos(theta) + a.age * 0.17), 1);
            obj.quaternion.copy(camera.quaternion);
            obj.updateMatrix();
            thermal.setXYZ(cloud.count, a.age, a.turn * 7.9 + j * 12, a.prime ? 1 : 0.74);
            cloud.setMatrixAt(cloud.count++, obj.matrix);
          }
        }
      }
      stains = stains.filter((a) => a.age < 7.5);
      thermal.needsUpdate = true;
      cloud.instanceMatrix.needsUpdate = true;
      life.needsUpdate = true;
      for (let o of [scar, plume, meteor]) o.instanceMatrix.needsUpdate = true;
    },
  };
}
// A vertical cut of stepped fragments propagates into a diagonal rupture.
// Nearest band displacements remain below the separately composited gameplay HUD.
export const faultFunctions = `
 uniform float fault,execution,intensity;
 float rng(vec2 x){vec3 v=fract(x.xyx*vec3(.113,.173,.139));v+=dot(v,v.yzx+14.17);return fract((v.x+v.z)*v.y);}
 vec2 disturbed(vec2 uv){
   float row=rng(vec2(floor(uv.y*87.),floor(time*38.)));
   float shift=step(.801,row)*(row-.856)*fault*.272;
   return clamp(uv+vec2(shift*intensity,0.),.001,.999);
 }
 vec3 rupture(vec3 color,vec2 uv){
   vec2 p=uv-.5;
   float k=floor(time*32.);
   float side=abs(p.x);
   float band=abs(p.y-.45*p.x);
   vec2 cell=floor((p+vec2(.0,.27*time))*vec2(84.,38.));
   float id=rng(cell),stair=rng(vec2(floor(side*35.),5.));
   float arc=.018+1.22*floor(side*24.)/24.+.089*stair+.055*(1.-fault);
   float colID=floor(side*42.+.004);
   float crest=rng(vec2(colID,38.));
   float offset=(crest-.46)*.166;
   float Y=p.y-arc+.2+offset;
   float slat=fract(side*42.);
   float inner=smoothstep(.03,.11,slat)*(1.-smoothstep(.9,.97,slat));
   float raised=smoothstep(-.025,.01,Y)*(1.-smoothstep(.22,.49,Y));
   float trim=(
      exp(-Y*Y*16400.)*inner+
      exp(-abs(slat-.136)*42.)*raised+
      .76*exp(-abs(slat-.947)*22.)*raised
   )*(.45+crest);
   float mass=raised*inner*smoothstep(.047,.216,side+.079);
   float a=abs(arc-.2-p.y);
   float edge=exp(-a*77.);
   float h=exp(-a*15.)*.59;
   float rect=step(.797,id)*step(a,.185)*(.4+.6*rng(cell+k));
   float block=step(.855,rng(cell+14.))*step(abs(p.y),.47)*step(.13,side);
   float cut=exp(-band*77.)*.19;
   float scatter=step(.772,rng(vec2(floor(p.y*63.),k)))*.11;
   vec3 col=color*mix(vec3(1.),vec3(.42,.161,.248),(.78+.21*execution)*intensity);
   col+=vec3(.126,.012,.055)*(.54+id);
   col=mix(col,vec3(.105,.013,.047),.59*block);
   // Dark facets terminate against narrow pink edges on either side of the cut.
   vec3 graphite=vec3(.037,.004,.055)+vec3(.213,.012,.047)*(.54*slat+.48*crest);
   col=mix(col,graphite,mass*.898);
   col+=vec3(.884,.015,.097)*(rect*.49+edge+h+scatter+trim);
   col+=vec3(.997,.193,.417)*pow(trim,2.)*.81;
   vec2 nova=p-vec2(.002,.036);
   float ray=exp(-length(nova)*18.);
   float star=exp(-min(abs(nova.x)*401.,abs(nova.y)*620.))*ray;
   col+=vec3(.648,.235,.762)*(star*2.+ray*.46);
   col+=vec3(.82,.031,.077)*execution*(cut+.34*exp(-band*8.));
   col+=vec3(.84,.36,.42)*(edge*.51+rect*.13);
   float focus=smoothstep(.026,.17,length(p*vec2(1.86,1.)));
   return mix(color,col,clamp(fault*intensity*(.52+.46*focus),0.,1.));
 }`;
