// Deterministic input tests for the edited duel takes, including off-camera lead-ins.
// No renderer, set-pose overrides, health writes, or drill calls.
import {Battle} from '../src/game.js';
import {seed,height,course} from '../src/common.js';
import assert from 'node:assert/strict';
const window={}, ui={render(){}}, hud={}, scenes={};
let f=-1,events=[];
const g=new Battle((k,v)=>{
 if(f>=0&&['arc','bossArc','perfect','cross','counter','eclipse','sidestep','ascend','win','injury','dash','sever','supernova'].includes(k)){
   events.push([f,k+(v?.id&&typeof v.id==='string'?'_'+v.id:'')]);
 }
});
const tools={
 H:height,C:course,pi:Math.PI,mix:(a,b,x)=>a+(b-a)*x,
 P:()=>g.p,B:()=>g.boss,act:k=>g.command(k),
 s:t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)},
 step:(d,input={})=>{let n=0;for(let t=d;t>1e-7;t-=1/90)n+=g.step(Math.min(t,1/90),input);return n},
};
const {step,mix,pi,act,s}=tools;
Object.assign(scenes, {
 exchange(){
   g.start('duel');ui.render();step(5.16);
   function seek(m){
    let ds=0;
    for(let j=0;j<1800;j++){
      const d=g.clash;if(!d||d.i+d.t/d.len>=m)break;
      if(d.t>=(d.center-.034)*d.len&&!d.result)act(d.need);
      ds+=g.step(1/132)
    }
    return ds
   }
   window.hudOn=true;seek(4.016);g.buzz=0;hud.impact=hud.burst=hud.sweep=0;
   return (u,dt,i,n)=>{
    const snaps=[0,10,24,39,54,58], beats=[4.028,4.588,5.59,6.59,7.59,7.824];
    let j=0;while(i>snaps[j+1])j++;
    const r=(i-snaps[j])/(snaps[j+1]-snaps[j]);
    const phase=mix(beats[j],beats[j+1],j===0?r*.55+.45*r*r:.58*r+.42*s(r));
    const ds=seek(phase);
    window.eye=cam=>{cam.fov-=4+3*Math.sin(pi*u);cam.rotation.z+=.07*Math.sin((phase-4)*pi)};
    return ds;
   }
 }
});
(()=>{
const {step,act,s,mix,point,H,pi,sat,P,B,pre}=tools;
const dist=()=>Math.hypot(B().z-P().z,B().x-P().x);
const ready=(burn=false,which=0,all=true)=>{
  let seed=3312563;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const emit=g.emit; g.emit=()=>{};
  g.castCredit=burn?9:0;
  g.start('duel',which,null,all);
  g.skip();
  for(let j=0;j<3600&&(g.clash||g.fall);j++){
    const c=g.clash;
    if(c&&!c.result&&c.t>=(c.center-.03)*c.len)act(c.need);
    g.step(1/120,{});
  }
  if(g.mode!=='duel'||g.lesson||g.state!=='boss'||g.clash||g.fall) throw Error('arena');
  g.emit=emit;
  ui.render();
  return [P(),B()]
};
const aim=(d=0,height=3.52)=>{
  const p=P(),b=B();
  p.yaw=Math.atan2(b.x-p.x,p.z-b.z)+d;
  p.pitch=Math.atan2(b.y+height-p.y,Math.max(2.6,dist()));
};
const head=(roll,delta)=>window.eye=cam=>{cam.rotation.z+=roll;cam.fov+=delta};
function advance(till,rule=()=>({}),limit=4800){
  const emit=g.emit;g.emit=()=>{};
  let i=0;
  try{
    while(!till(B(),P(),dist(),i/90)){
      const d=g.clash;
      if(d&&!d.result&&d.t>=(d.center-.032)*d.len)act(d.need);
      const keys=rule(B(),P(),dist(),i/90);
      g.step(1/90,keys);
      if(++i>limit||!['boss','ending'].includes(g.state))throw Error("missed cue "+g.state+' '+[B().hp,B().phase,B().move,B().turn,P().hp]);
    }
  }finally{g.emit=emit}
}
const chase=(b,p,d)=>({z:d>6.5?.95:d<5?-.48:.04,x:.22,run:true});
const escape=(b,p,d)=>({z:d<18?-.93:d>20?.35:0,x:.23,run:true});
function track(angle,range,above,lift,roll,fov,b=B()){
   const yaw=Math.atan2(P().x-b.x,P().z-b.z);
   const a=angle+yaw;
   window.eye=cam=>point(cam,b.x+Math.sin(a)*range,b.y+above,b.z+Math.cos(a)*range,b.x,b.y+lift,b.z,roll,fov)
}
Object.assign(window,{live:{ready,aim,dist,advance,chase,escape,track,head}});
})();
const live=window.live;
(()=>{
const {step,act,s,mix,point,H,pi,sat,P,B,pre}=tools;
const {ready,aim,dist,advance,chase,escape,track,head}=live;
const sidestep={x:-.82,z:.36,run:true};
function goTo(move,seconds,direction=chase){
  advance(b=>b.move===move&&b.wind>0&&b.wind<=seconds,direction);
}
function late(){
  const [p,b]=ready(true);
  act('lock');act('god');
  advance(b=>b.phase===3&&b.hp<2100,(b,p,d)=>({...chase(b,p,d),fire:true}));
  goTo('warp',.22,escape);
  if(b.stun||g.mode!=='duel'||b.phase!==3||!b.appeared)throw Error("finisher setup");
  return [p,b]
}
function phase(fire=false){
  const [p,b]=ready(fire);
  act('lock');act('god');
  advance(b=>b.phase===2,(b,p,d)=>{
    if(!g.clash&&!p.transform&&!p.attack&&p.ruin>=4&&!p.cd[0]&&p.god)act('q');
    return {...chase(b,p,d),fire:true}
  });
  return [p,b];
}
Object.assign(scenes,{
 // A single-handed plunge and a counter cast, filmed on a descending arc.
 spear(){
  const [p,b]=ready(false,1,false);act('lock');
  goTo('drop',.836,chase);
  window.noBlade=true;
  const front=Math.atan2(p.x-b.x,p.z-b.z);
  return(u,dt,i)=>{
    if(i===7)act('jump');
    if(i===14)act('dash');
    if(i===17)act('q');
    const elapsed=step(dt*(i<16?1.12:i<23?.778:1.03),{x:.52,z:.14,run:true});
    const arc=front+.89-1.068*(.5*s(u)+.5*u),range=10.63-2.7*u+2.85*s((u-.52)*3);
    const up=.69+1.54*u, slope=s((i-11)/9);
    window.eye=cam=>point(cam,b.x+Math.sin(arc)*range,Math.max(H(b.x,b.z)+.65,b.y*.55+up),b.z+Math.cos(arc)*range,
      b.x-.64*(1-u),b.y+3.30+.18*slope,b.z,-.19+.364*s(u),46-3*u+7.7*slope);
    return elapsed;
  }
 },
 // Replay the original aerial input stream through the repaired grip rig.
 crossed(){return scenes.exchange()},
 blink(){
   const [p,b]=ready(false,1,false);act('lock');
   goTo('warp',1.04,(b,p,d)=>({x:.33,z:d>9?.54:-.28,run:true}));
   return (u,dt,i)=>{
     if(i===9)act('guard');
     const ds=step(dt*(i<5?2.52:i<11?1.84:1.02),{x:-.18,z:i<5?.55:.08,guard:i>=9});
     if(!g.clash&&b.appeared)aim(.23*(1-s(i/6)),3.76);
     head(-.201+.326*s(u),-7+9*s((u-.43)/.47));
     return ds;
   }
 },
 pulse(){
   const [p,b]=ready(false);act('lock');
   goTo('bolts',.294,(b,p,d)=>({x:-.37,z:d<10?-.5:d>12?.74:0,run:true}));
   return (u,dt,i)=>{
     if(i===13)act('guard');
     if(i===19)act('god');
     const ds=step(i<19?dt*1.229:1.526/20,{x:i<9?.47:-.53,z:.15,guard:i>=13&&i<19});
     head(.132-.27*s(i/16)+.193*s((i-21)/15),-13+9*s((i-10)/8)-4*Math.sin(pi*s((i-20)/18)));
     return ds;
   }
 },
 rushgod(){
   const [p,b]=ready(false);act('lock');act('god');
   goTo('bolts',.166,(b,p,d)=>({x:.23,z:d<13?-.65:d>14?.9:0,run:true}));
   window.hudOn=true;
   act('atk');
   return (u,dt,i)=>{
     if(i===11)act('dash');
     if(i===14)act('atk');
     if(i===21)act('w');
     head(.146-.27*s(u)+.073*s((u-.6)/.36),-6+6*Math.sin(pi*u));
     return step(dt*1.13,{x:i<10?.42:i<17?-.46:.22,z:i<10?.21:i<15?.84:-.24,fire:i>14})
   }
 },
 horizon(){
   const [p,b]=ready(false);act('lock');
   advance(b=>b.phase===2,(b,p,d)=>({...chase(b,p,d),fire:true}));
   goTo('eclipse',.861,(b,p,d)=>({x:.24,z:d>10?.72:-.52,run:true}));
   const angle=.025;
   window.noBlade=true;
   return(u,dt,i)=>{
     if(i===1||i===10)act('dash');
     if(i===13)act('q');
     const ds=step(dt*(i<19?1.075:1.24),{x:.04,z:-1,run:true});
     const v=.63*u+.37*s(u),blast=s((u-.59)/.39),a=angle-.69+1.159*v,d=18-8.3*v+blast*18;
     window.eye=cam=>point(cam,b.x+Math.sin(a)*d,b.y+.96+v*.67+blast*10.6,b.z+Math.cos(a)*d,b.x,b.y+3.96,b.z,.18-.307*s(u),37+blast*28);
     return ds;
   }
 },
 // Leave the targeting lane on the last possible beat, cut across the dive.
 blaze(){
   const [p,b]=phase(false);
   goTo('lunge',.48,(b,p,d)=>({x:.31,z:d<15?-.71:d>16?.45:0,run:true}));
   const alpha=Math.atan2(p.x-b.x,p.z-b.z);
   return(u,dt,i)=>{
     if(i===8)act('dash');
     if(i===15)act('atk');if(i===22)act('w');
     const ds=step(dt*(i<11?1.09:i<17?.83:1.253),{z:dist()>8?.67:-.26,x:i<6?.01:i<14?.47:-.44,run:true,fire:i>15});
     window.noBlade=i<16;
     if(i<16) {
       const v=i/16,az=alpha+1.05-.669*v,r=10.32+2.7*v-4.2*s((i-10)/6);
       window.eye=cam=>point(cam,b.x+Math.sin(az)*r,b.y+1.76+1.42*v,b.z+Math.cos(az)*r,b.x,b.y+3.45,b.z,-.239+.35*v,42-4*v+11*s((i-10)/6));
     }else head(.135-.34*s((i-16)/12),-5+7*s((i-16)/12));
     return ds;
   }
 },
 rend(){
   const [p,b]=late();
   act('f');
   return(u,dt,i)=>{
     head(.127-.259*s((u-.22)*1.53),-5+7*s((u-.44)*2));
     return step(dt*(i<20?1.14:.99),{z:.38,x:.07})
   }
 },
 sunset(){
   const [p,b]=late();act('f');
   advance(()=>g.state==='ending'&&g.clock>=1.932,()=>({z:.38,x:.07}));
   if(!g.killingBlow)throw Error("missed killing blow");
   return(u,dt,i)=>step(dt*(i<11?.99:1.52));
 }
})
})();

const plan=[
 ['spear',33,'bossArc_drop perfect arc_q'],
 ['crossed',56,'cross'],
 ['blink',20,'bossArc_warp cross'],
 ['pulse',39,'bossArc_bolts counter ascend'],
 ['rushgod',29,'bossArc_bolts perfect arc_rush'],
 ['horizon',29,'bossArc_eclipse dash eclipse'],
 ['blaze',29,'bossArc_lunge sidestep arc_a'],
 ['rend',39,'win arc_end'],
 ['sunset',29,'sever supernova']
];
for(const [key,n,req] of plan){
 f=-1;events=[];Math.random=seed(3343985);
 const advance=scenes[key]();
 const b=g.boss, start=b.hp, x=b.x,y=b.y,z=b.z;
 for(f=0;f<n;f++){
   advance(f/(n-1),1/24,f,n);
   assert.equal(g.mode,'duel');
   assert.equal(g.lesson,null);
   assert(!g.mobs.some(m=>!Number.isFinite(m.z+m.x+m.y)));
 }
 console.log(key,start,b.hp,'travel',Math.hypot(x-b.x,y-b.y,z-b.z).toFixed(3),events.map(t=>t.join('/')).join(' '));
 for(const tag of req.split(' '))assert(events.some(e=>e[1]===tag),tag);
 if(key==='crossed')assert.equal(events.filter(e=>e[1]==='cross').length,4);
 if(key==='rend'||key==='sunset')assert(g.killingBlow&&g.state==='ending');
}
