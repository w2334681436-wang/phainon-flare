import * as T from 'three';
import { clamp,seed,smooth,TAU } from './common.js';
import { surfaceAt,position as meteorPosition } from './impact.js';

// Deterministic tileable flow field. Mipmaps filter the tongues at the horizon.
// The same field is advected at three different speeds instead of repeating
// a flipbook frame for every plume on the battlefield.
let flow;
function field(){
  if(flow)return flow;
  const n=256,rand=seed(18355),pixels=new Uint8Array(n*n*4);
  for(let c=0;c<3;c++){
    const grid=new Float32Array(n*n);
    for(let step=64,amp=.53;step>=2;step/=2,amp*=.53){
      const size=n/step, values=Float32Array.from({length:size*size},rand);
      for(let j=0;j<n;j++){
        const b=Math.floor(j/step),B=(b+1)%size,v=smooth(j/step-b);
        for(let i=0;i<n;i++){
          const a=Math.floor(i/step),A=(a+1)%size,u=smooth(i/step-a);
          grid[j*n+i]+=amp*((values[b*size+a]*(1-u)+values[b*size+A]*u)*(1-v)+
                             (values[B*size+a]*(1-u)+values[B*size+A]*u)*v);
        }
      }
    }
    grid.forEach((v,i)=>pixels[i*4+c]=Math.floor(clamp(v)*255));
  }
  flow=new T.DataTexture(pixels,n,n,T.RGBAFormat);
  flow.wrapS=flow.wrapT=T.RepeatWrapping;
  flow.generateMipmaps=true;
  flow.magFilter=T.LinearFilter;flow.minFilter=T.LinearMipmapLinearFilter;flow.needsUpdate=true;
  return flow;
}
const vertex=`
attribute vec4 root;attribute vec4 draft;
varying vec2 q;varying vec3 state;
uniform float time;
void main(){
  vec4 foot=modelViewMatrix*vec4(root.xyz,1.);
  q=uv;
  float noise=draft.z;
  float a=time*(1.86+fract(noise*.71)*.79)+noise*34.;
  float gust=(cos(a)*.05+sin(a*2.17)*.079+.88);
  float rise=draft.x*gust*uv.y;
  vec2 d=vec2((uv.x-.5)*root.w+rise*(draft.w+.073*sin(a+uv.y*4.)),rise-draft.x*.156);
  #ifdef EMBERS
   float f=fract(time*(.53+.068*sin(noise*27.))+noise);
   d*=vec2(.046,.075);
   d+=vec2(sin(a+f*5.)*root.w*.31+draft.w*draft.x*f,draft.x*(.13+1.18*f));
   gust=sin(f*3.14159);
  #endif
  #ifdef ATTACHED
    foot.xy+=d;
    float fade=smoothstep(.105,.3,-foot.z);
    vec2 screen=foot.xy*vec2(projectionMatrix[0][0],projectionMatrix[1][1])/max(.01,-foot.z);
    fade*=mix(.28,1.,smoothstep(.08,.39,length(screen)));
  #else
    foot.x+=d.x;
    foot.xyz+=viewMatrix[1].xyz*d.y;
    float fade=smoothstep(.56,1.83,-foot.z);
  #endif
  gl_Position=projectionMatrix*foot;
  state=vec3(noise,draft.y*fade, gust);
}`;
const flame=`
uniform sampler2D wind;uniform float time;
varying vec2 q;varying vec3 state;
void main(){
 float s=state.x;
 float v=q.y,base=(q.x-.5)*2.;
 float speed=.197+.086*fract(s*8.);
 vec2 a=vec2(q.x*.39+s,q.y*.63-time*speed+s*.2);
 vec3 t=texture2D(wind,a).rgb;
 float x=base+(t.r-.5)*(.46+1.92*v)+.08*sin(17.*v-time*4.1+s);
 vec2 uv=vec2(x*.43+s,v*.76-time*speed*1.89);
 vec3 b=texture2D(wind,uv+.31*t.rb).rgb;
 float wisps=texture2D(wind,vec2(x*1.45,v*.9-time*speed*2.43)+.19*b.gr+s).b;
 float d=1.-abs(x)*.99-pow(v,.86)+.6*(t.g-.54)+.76*(b.r-.54)+.49*(wisps-.54);
 float fade=(1.-smoothstep(.54,1.,abs(base)))*(1.-smoothstep(.71,1.,v))*smoothstep(.0,.193,v);
 float glow=exp(-base*base*3.)*exp(-abs(v-.23)*4.);
 float hue=smoothstep(-.19,.82,d);
 vec3 fire=mix(vec3(.81,.064,.008),vec3(1.,.42,.012),smoothstep(.12,.71,hue));
 fire=mix(fire,vec3(1.,.962,.49),smoothstep(.64,.93,hue));
 fire+=vec3(.22,.096,.025)*glow+vec3(.28,.2,.1)*exp(-abs(d-.36)*31.);
 float alpha=fade*(.79*smoothstep(.005,.192,d)+glow*.38+.16*smoothstep(-.3,.3,d))*state.y;
 if(alpha<.011)discard;
 gl_FragColor=vec4(fire,min(alpha,.975));
}`;
const spark=`varying vec2 q;varying vec3 state;
 void main(){vec2 p=q-.5;
 float lum=exp(-dot(p,p)*16.);
 gl_FragColor=vec4(1.,.38+lum*.42,.092,lum*state.y*state.z);}`;
function batch(parent,max,hand=false,points=false){
  const g=new T.InstancedBufferGeometry(),unit=new T.PlaneGeometry(1,1,1,points?1:4);
  g.index=unit.index; g.setAttribute('position',unit.attributes.position);g.setAttribute('uv',unit.attributes.uv);
  function newAttr(n){
    const a=new T.InstancedBufferAttribute(new Float32Array(4*max),4);
    a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a);return a;
  }
  const pos=newAttr('root'),shape=newAttr('draft'),tick={value:0};
  const m=new T.ShaderMaterial({
    uniforms:{time:tick,wind:{value:field()}},defines:{...(hand?{ATTACHED:1}:{}),...(points?{EMBERS:1}:{})},
    transparent:true,depthWrite:false,vertexShader:vertex,fragmentShader:points?spark:flame,
    blending:points?T.AdditiveBlending:T.NormalBlending
  });
  const obj=new T.Mesh(g,m);
  obj.name=points?'Embers':'Fire';obj.frustumCulled=false;obj.visible=false;
  obj.renderOrder=(hand?14:2)+(points?1:0);parent.add(obj);
  let count=0;
  function add(x,y,z,w,h,a,s,wind=0){
    if(count>=max||a<.006)return;
    pos.setXYZW(count,x,y,z,w);
    shape.setXYZW(count,h,a,s,wind);
    count++;
  }
  add.end=time=>{
    obj.visible=count>0;g.instanceCount=count;tick.value=time;
    if(count)for(const attr of [pos,shape]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true;
    }
    count=0;
  };
  return add;
}

export function armFire(parent,sign){
  let plumes,embers;
  const right=sign===1;
  const sleevePoint=new T.Vector3();
  return (g,active,awake,action,joints,cuff)=>{
    if(!active||!g.heat){
      plumes?.end(0);embers?.end(0);return;
    }
    if(!plumes){plumes=batch(parent,84,true);embers=batch(parent,116,true,true)}
    const rand=seed(right?432:176),k=g.heat,lean=action?.18:-.056;
    function lick(x,y,z,w,h,amp){
      const a=rand()*83;
      plumes(x,y,z,w,h,k*amp,a,lean+.13*(rand()-.5));
      embers(x,y,z,w,h*1.47,k*.98,a+.42,lean-.14);
    }
    // Wrist, fingers and hand guard follow the arm bones through every pose.
    for(let j=0;j<19;j++){
      const v=j/19,d=j*2.4,r=.044+.037*v;
      if(!right){lick(.018*v+Math.cos(d)*r,-.09-.556*v,.004+.049*v+Math.sin(d)*r,.116,.165+rand()*.096,.66);continue;}
      sleevePoint.set(.047+.255*v+Math.cos(d)*r,-.077-.34*v,.024+.372*v+Math.sin(d)*r);
      if(cuff)sleevePoint.applyMatrix4(cuff);
      lick(sleevePoint.x,sleevePoint.y,sleevePoint.z,.126,.142+rand()*.119,.79);
    }
    for(let j=0;j<11;j++){
      const a=j*TAU/11;
      lick(.054*Math.cos(a),.036*Math.sin(a),.033+.033*Math.sin(j*1.74),.082,.133+rand()*.088,.63);
    }
    if(right){
      for(let j=0;j<29;j++){
        const f=j/28;
        lick((j%2?1:-1)*(.068-f*.051),.157+f*(awake?1.344:1.18),-.003+rand()*.061,
          .092+rand()*.032,(.121+rand()*.191)*(action?1.21:1),.835);
      }
      for(let j=0;j<12;j++){
        let a=j*TAU/12;
        lick(.142*Math.cos(a),.165+.12*Math.sin(a),.016,.108,.153+rand()*.143,.605);
      }
    }else{
      for(const p of joints){const tip=p[2];lick(tip.x,tip.y,tip.z,.064,.107,.44);}
    }
    plumes.end(g.t);embers.end(g.t);
  };
}
function hash(i,j,n){
  let k=Math.imul(i,648113)+Math.imul(j,338921)+n;
  k=Math.imul(k^(k>>>16),0x7feb352d); k=Math.imul(k^(k>>>15),0x846ca68b);
  return ((k^(k>>>16))>>>0)/4294967296;
}
export function wildfire(scene){
  let fire,soot,lastPlayer,scars=[];
  function flash(k,d,g){
    if(k==='clear'){scars.length=0;lastPlayer=null;return}
    if(!g.ablaze)return;
    if(k==='hit'||k==='meteor'||k==='kill'||k==='counter'||k==='crossWon'){
      const a=d.a||d;
      if(!Number.isFinite(a?.x))return;
      if(a===g.boss&&(g.state==='descent'||a.airborne>.01||a.y-surfaceAt(a.x,a.z)>1.6))return;
      const big=k==='meteor'?(a.prime?3.4:1.67):k==='hit'?.74:1.33;
      if(scars.length>=96)scars.shift();
      scars.push({x:a.x,y:a.y+(k==='hit'?(a.type==='boss'?2.8:.88):0),z:a.z,t:g.t,r:big});
    }
  }
  function paint(g,options,waves){
    const p=g.p,K=g.heat,t=g.t;
    if(!K){fire?.end(0);soot?.end(0);return}
    if(!fire){fire=batch(scene,1400);soot=batch(scene,1310,false,true)}
    if(lastPlayer!==p){scars=[];lastPlayer=p;}
    const low=options.quality===1, budget=clamp(options.debris*.01,.29,1.28);
    // Stable world cells sit on the real triangulated ground, not a ring
    // attached to the camera. Fade across LOD bands as the player advances.
    function fieldBand(w,min,max,prob){
      const i0=Math.floor(p.x/w),j0=Math.floor(p.z/w),s=Math.ceil(max/w);
      for(let j=j0-s;j<=j0+s;j++)for(let i=i0-s;i<=i0+s;i++){
        const seed=hash(i,j,491),m=hash(i,j,713);
        if(seed>prob)continue;
        const x=w*(i+.03+.95*m),z=w*(j+.04+.92*hash(j,i,816));
        const d=Math.hypot(x-p.x,z-p.z);
        if(d>max||d<min)continue;
        const pass=g.fireAge*55;
        const amp=K*smooth((pass-d+8)/12)*smooth((d-min)/(w*.81))*smooth((max-d)/(w*1.23));
        if(!amp)continue;
        const y=surfaceAt(x,z), h=w*(.21+.74*Math.pow(hash(i,j,59),2));
        const a=.69+.24*Math.sin(t*.86+seed*113);
        fire(x,y+.024,z,w*(.76+m*.68),h,amp*a,seed*50,.166);
        if(m<budget*.75){
          soot(x,y,z,w*.82,h*1.35,amp,m*24,.23);
          if(!low)fire(x+w*.13,y,z-.17,w*.57,h*.81,amp*.57,m*69,.17);
        }
      }
    }
    // Large plumes first, small details and blades over them.
    fieldBand(8.3,23,68,.96);
    fieldBand(3.12,6.5,29,low?.46:.675);
    fieldBand(1.41,1.2,10,low?.34:.58);
    for(const a of g.mobs){
      if(a.dead||Math.hypot(a.x-p.x,a.z-p.z)>55)continue;
      const boss=a===g.boss,r=a.k.r*(boss?.8:.94);
      if(boss&&(g.state==='descent'||a.airborne>.01||a.y-surfaceAt(a.x,a.z)>1.6))continue;
      for(let i=0;i<(boss?17:4);i++){
        let s=i*2.4+a.id*.427;
        const x=a.x+r*Math.sin(s)*.8,z=a.z+r*Math.cos(s)*.78;
        const y=a.y+(boss?1.:.08)+a.k.h*(i%3)*.235;
        fire(x,y,z,r*.89,r*(1.32+.46*Math.sin(i)),K*(boss?.71:.85),s,.127);
        soot(x,y,z,r,r*2.85,K,s,.094);
      }
    }
    for(let i=scars.length-1;i>=0;i--){
      const b=scars[i],u=(t-b.t)/.87;
      if(u>1){scars.splice(i,1);continue}
      for(let j=0;j<3;j++){
        const a=j*TAU/3+b.x, r=b.r*(.16+u*.72);
        fire(b.x+Math.cos(a)*r,b.y,b.z+Math.sin(a)*r,b.r*1.22,b.r*(2.3-u),K*(1-u),a,.08);
      }
    }
    for(const a of waves){
      if(a.kind!=='cut'||a.k===0xffffff)continue;
      let u=clamp(a.t/a.dur), r=a.r*(1-(1-u)**2);
      if(r<1.03)continue;
      for(let j=0;j<41;j++){
        const d=a.rot+a.arc*j/40,y=a.y+a.slope*Math.sin(d-a.rot-a.arc*.5);
        const x=a.x+Math.sin(d)*r,z=a.z-Math.cos(d)*r;
        fire(x,Math.max(y-.13,surfaceAt(x,z)),z,.32+.085*r,.45+.11*r,(1-u)*K*.95,j,.31);
      }
    }
    for(const b of g.bullets)if(b.golden){
      const len=Math.hypot(b.vx,b.vz);
      for(let j=-12;j<=12;j++){
        const s=b.width*j/12, tail=.25*s*s+.13;
        fire(b.x+(b.vz*s-b.vx*tail)/len,b.y+b.tilt*s,b.z-(b.vx*s+b.vz*tail)/len,
          .64,1.14,K*(1-Math.abs(s/b.width)**3),j+.03,-.17);
      }
    }
    for(const m of g.meteors){
      if(m.age<.07||m.age>m.dur)continue;
      const q=meteorPosition(m);
      fire(q.x,q.y,q.z,m.radius*2.92,m.radius*6.2,K*.79,m.x,.12);
    }
    fire.end(t);soot.end(t);
  }
  return {paint,flash};
}
