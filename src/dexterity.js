// Left-hand rig. +Y follows the middle finger, +X points to the thumb,
// -Z is the palmar side. Dimensions are in local millimetres until upload.
import {Matrix4,Vector3} from 'three';
import {loft,stroke,surface,curve} from './atelier.js';
import {clamp,smooth,lerp,TAU} from './common.js';

// Root, phalanx lengths, half-thickness, resting splay and bend limits.
// The knuckles describe an arc, with the fifth metacarpal rolling inwards.
export const rays=[
 [50,53,-2,61,36,28,16.2,  .186, 82,103,58],
 [16,60, 1,68,41,30,16.8,  .035, 85,105,61],
 [-18,56,0,64,38,28,15.7,-.081, 85,105,59],
 [-49,42,-5,51,29,24,13.5,-.254, 86,102,54],
 [30,-44,-14,56,40,32,18.3,0,0,0,0]
];
const deg=Math.PI/180;
const vec=()=>new Vector3();
const thumbOpen=[[.752,.519,-.41],[.594,.727,-.337],[.239,.916,-.265]];
const thumbMiddle=[[.72,.31,-.62],[.43,.66,-.63],[-.22,.81,-.55]];
const thumbShut=[[.507,.486,-.709],[-.182,.572,-.80],[-.819,.565,-.096]];

export function fingerPose(){
  const bones=Array.from({length:16},()=>new Matrix4());
  const points=rays.map(()=>Array.from({length:4},vec));
  const X=vec(),Y=vec(),Z=vec(),A=vec(),ref=vec(),origin=vec();
  function update(flex){
    const c=clamp((flex-.095)/.932);
    for(let i=0;i<5;i++){
      const ray=rays[i],pts=points[i];
      pts[0].set(ray[0],ray[1],ray[2]).multiplyScalar(.001);
      origin.copy(pts[0]);
      const k=clamp(c+(i-1.35)*.28*c*(1-c));
      const spread=ray[7]*(1-smooth(k*1.15));
      const twist=[.011,0,-.056,-.136,0][i]*k;
      const co=Math.cos(spread),si=Math.sin(spread);
      let angle=0;
      for(let j=0;j<3;j++){
        const p=pts[j],bone=bones[1+i*3+j];
        if(i===4){
          // Opposition starts at the saddle joint. The thumb deliberately
          // travels round, rather than through, the curling index finger.
          Y.fromArray(thumbOpen[j]).lerp(A.fromArray(thumbMiddle[j]),smooth(k/.63));
          Y.lerp(A.fromArray(thumbShut[j]),smooth((k-.666-j*.083)/(.322-j*.083))).normalize();
          // Clear the fingertip during opposition, then settle onto the
          // outside of the bent index. Bone lengths stay constant.
          const arc=smooth((k-.488)/.218)*(1-smooth((k-.763)/.218));
          Y.z-=arc*(j===0?.284:.239);Y.normalize();
          ref.set(.8,.06,.67);
          X.crossVectors(Y,ref).normalize();Z.crossVectors(X,Y).normalize();
        }else{
          const ease=clamp(k+[.08,.41,.22][j]*k*(1-k));
          angle+=deg*lerp([5+i*1.55,7+i*1.33,4+i*.58][j],ray[8+j],ease);
          const cs=Math.cos(angle),sn=Math.sin(angle);
          X.set(co*Math.cos(twist),-si,-co*Math.sin(twist));
          Y.set(si*cs*Math.cos(twist)-sn*Math.sin(twist),co*cs,-sn*Math.cos(twist)-si*cs*Math.sin(twist));
          Z.crossVectors(X,Y).normalize();
        }
        bone.makeBasis(X,Y,Z);
        A.copy(origin).applyMatrix4(bone).negate().add(p);
        bone.setPosition(A);
        pts[j+1].copy(p).addScaledVector(Y,ray[3+j]*.001);
        origin.y+=ray[3+j]*.001;
      }
    }
  }
  update(.095);
  return {bones,points,update};
}

// Bind each vertex to at most two neighbouring bones once. Finger collars,
// dorsal armour, inner folds and the skin then travel together.
export function bindFingers(attr,positions,sections){
  for(const [a,b,i,web] of sections){
    const ray=rays[i];
    const base=1+i*3;
    for(let k=a;k<b;k++){
      if(web){
        attr.setXY(k,23,-1+web[k-a]);continue;
      }
      const d=positions.getY(k)*1000-ray[1];
      const p=d-ray[3],q=p-ray[4];
      let link=base,weight=0;
      if(d<12){link=base;weight=-smooth((12-d)/25)}
      else if(q>-10){link++;weight=smooth((q+10)/20)}
      else if(p>-12)weight=smooth((p+12)/24);
      attr.setXY(k,10+link,weight);
    }
  }
}

export function leftGlove(f,divine,skin,gold){
  const cloth=divine?0x24213e:0x282333;
  const liner=divine?0x14132b:0x201923;
  const suede=divine?0x363158:0x423543;
  const metal=divine?0xa67134:0x886138;
  const knuckle=divine?0x635991:0x59444a;
  // Separate the ball of the thumb from the heel. The central depression
  // opens toward the small energy core and remains clear in the fist.
  function palm([x,y,z],a,v){
    const inside=Math.max(0,-Math.cos(a)),back=Math.max(0,Math.cos(a));
    const pad=(h,k,r,s)=>Math.exp(-(((x-h)/r)**2+((y-k)/s)**2));
    z+=inside*(.006*pad(0,0,.034,.04)-.016*pad(.035,-.027,.022,.045)
        -.009*pad(-.04,-.026,.022,.045)-.006*pad(0,.041,.087,.017));
    z+=back*.0023*Math.cos((x+.002)*185)*Math.sin(v*Math.PI);
    return [x,y,z];
  }
  loft(f,[
   [-.134,.044,.035,.004,0],[-.098,.047,.034,.002,0],
   [-.073,.047,.030,.002,.001],[-.044,.059,.029,.001,.004],
   [-.017,.066,.027,.001,.003],[.01,.068,.025,0,0],
   [.038,.067,.019,.001,0],[.052,.061,.016,.001,.005],
   [.063,.035,.012,.001,.011],[.066,.012,.004,0,.016]
  ],cloth,76,66,.053,palm);
  // Palmar seams follow the thenar crease, not lines projected on the screen.
  const seam=(path,width,color)=>stroke(f,path.map(a=>[...a,width]),color,7,22,.094);
  seam([[.043,-.059,-.033],[.023,-.04,-.036],[.014,-.024,-.028],
    [.016,-.002,-.024],[.032,.016,-.023],[.053,.023,-.019]],.00126,liner);
  seam([[-.056,.007,-.018],[-.033,.025,-.023],[.003,.03,-.023],
    [.032,.029,-.022],[.055,.036,-.019]],.00113,liner);
  // Raised metacarpal panels fan out from a gold chevron at the cuff.
  for(let i=0;i<4;i++){
    const [x,y]=rays[i];
    const at=(u,v)=>{
      const t=(u-.5)*2, s=.0068*(.4+.6*Math.sin(Math.PI*v));
      const a=x*(.45+.55*v)*.001+t*s;
      const b=lerp(-.078,(y-8)*.001,v);
      return [a,b, (.031-.012*smooth((v-.64)/.36))*
            Math.sqrt(Math.max(.18,1-(a/.074)**2))+.002*(1-t*t)];
    };
    surface(f,12,28,at,(u,v)=>u<.1||u>.9?metal:suede,.16);
  }
  f.digits=[];
  // First web space. The thenar surface joins the heel to the base of
  // the thumb. Weights follow the cross-section all the way to the saddle.
  const startWeb=f.pos.length/3,weights=[];
  const rings=[
    [-.068,.019,-.011,.011,.012,0],
    [-.054,.031,-.014,.021,.019,.031],
    [-.032,.036,-.014,.029,.025,.113],
    [-.008,.039,-.011,.030,.024,.219],
    [.009,.042,-.008,.023,.017,.274],
    [.02,.044,-.005,.013,.012,.275],
    [.029,.048,-.003,.004,.005,.105],
    [.033,.05,-.003,.001,.001,0]
  ];
  const nx=42,ny=38;
  surface(f,nx,ny,(u,v)=>{
    const [y,x,z,r,h]=curve(rings,v),k=u*TAU;
    return [x+r*Math.cos(k),y,z+h*Math.sin(k)];
  },cloth,.061);
  for(let i=0;i<ny;i++){
    const a=curve(rings,i/ny)[5],b=curve(rings,(i+1)/ny)[5];
    for(let j=0;j<nx;j++)weights.push(a,a,b,a,b,b);
  }
  f.digits.push([startWeb,f.pos.length/3,4,weights]);
  for(let i=0;i<5;i++){
    const [x,y,z,a,b,d,r]=rays[i],end=a+b+d,thumb=i===4;
    const first=f.pos.length/3;
    const outline=[
      [-15,.46],[-7,.93],[1,1.035],[.39*a,.973],[a-8,.90],[a,.963],[a+8,.885],
      [a+b-7,.803],[a+b,.838],[a+b+6,.772],[end-11,.769],[end-6,.691],
      [end-2.1,.456],[end-.3,.195],[end,.005]
    ];
    const line=(u,v,extra=0)=>{
      const [h,w]=curve(outline,v);
      const theta=(u-.5)*TAU,side=Math.sin(theta),cos=Math.cos(theta);
      const pad=Math.max(0,-cos);
      const taper=clamp((h-(a+b))/d);
      const crease=Math.exp(-(((h-a)/2.1)**2))+Math.exp(-(((h-a-b)/1.7)**2));
      const saddle=thumb?1-smooth((h+5)/52):0;
      const radius=w*(r+6.7*saddle)+extra-crease*(.28+.86*pad);
      return [(x+side*radius)*.001,(y+h)*.001,
          (z+cos*radius*(.94+.045*pad)+saddle*5.4-1.1*taper*pad)*.001];
    };
    surface(f,36,68,line,(u,v)=>{
      if(v<.177)return cloth;
      if(!divine)return skin;
      return ((u<.084||u>.916)&&v<.7)?suede:0x29264b;
    },.071);
    for(const t of [.296,.507]){
      // Slim leather folds along the flexor sides.
      for(let k=0;k<2;k++){
        const path=[];
        for(let j=0;j<13;j++){
          const u=(j/12-.5)*.32;
          path.push([...line(u,t+.016*k+.009*Math.cos(u*15),.085),.00062]);
        }
        stroke(f,path,divine?liner:0xb58476,6,15,.056);
      }
    }
    if(thumb){
      // Raised cuff stitched around the mobile base of the thumb.
      surface(f,36,12,(u,v)=>line(u,.247+v*.041+.021*Math.cos(TAU*u),.35+.38*Math.sin(v*Math.PI)),
        (u,v)=>v<.21||v>.8?metal:liner,.157);
    }else{
      surface(f,36,12,(u,v)=>line(u,.18+v*.06+.018*Math.cos(TAU*u),.32+.69*Math.sin(v*Math.PI)),
        (u,v)=>v<.16||v>.84?gold:metal,.186);
    }
    // The nail-shaped inlays have a raised outer rim, never on the palm.
    surface(f,20,24,(u,v)=>{
      const k=.095+.047*Math.sin(Math.PI*v);
      return line(.5+(u-.5)*2*k,.603+.215*v,.28+.51*Math.sin(Math.PI*u));
    },(u,v)=>!divine?0xf2cebd:u<.06||u>.94||v<.08?metal:knuckle,.164);
    if(divine){
      for(const [p,q] of [[.242,.337],[.418,.535]]){
        surface(f,16,19,(u,v)=>line(.5+(u-.5)*(.10+.22*Math.sin(v*Math.PI)),
          lerp(p,q,v),.42+1.47*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)),
          (u,v)=>u<.09||u>.91?metal:knuckle,.165);
      }
    }
    f.digits.push([first,f.pos.length/3,i]);
  }
}

