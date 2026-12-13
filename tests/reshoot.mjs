// Director's regression checks. Rendering, input and offline assets are also
// exercised separately in a real WebGL context, with the network disabled.
import * as T from 'three';
import assert from 'node:assert/strict';
import {Battle} from '../src/game.js';
import {startCharge} from '../src/charge.js';
import {seed,dist} from '../src/common.js';
import {weapon} from '../src/weapon.js';
import {sovereign} from '../src/poise.js';
globalThis.__TEST__=true;
// The kinematic test doesn't rasterize the lens sprite.
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}})})})};
let checked=0,lowest=1,highest=-1,minOffset=10;
const view=weapon(),cam=new T.PerspectiveCamera();
const fake={render(s,c){s.updateMatrixWorld(true);}};
let pos,awake;
const test=(rig,v,form)=>{
 const {pivot,joint,shoulder,cuff,upper}=rig;
 assert(cuff.elements.every(Number.isFinite)&&upper.elements.every(Number.isFinite));
 const a=new T.Vector3(.047,-.077,.024);
 // Verify continuity in local grip space (the two meshes share the elbow ball).
 assert(new T.Vector3().copy(a).applyMatrix4(cuff).distanceTo(a)<1e-6);
 const near=new T.Vector3(.255,-.34,.372).multiplyScalar(1.117).add(a).applyMatrix4(cuff);
 assert(near.distanceTo(new T.Vector3().applyMatrix4(upper))<1e-6);
 assert(shoulder.z>0 && joint.y<.12 && (pivot.y<-.50||joint.y<pivot.y+.09),JSON.stringify([joint.toArray(),pivot.toArray()]));
 if(pivot.y>-.5)minOffset=Math.min(minOffset,pivot.y-joint.y);
 highest=Math.max(highest,joint.y);lowest=Math.min(lowest,joint.y);
 checked++;pos=v.slice();awake=form;
};
const dt=1/90;
for(const aspect of [1920/816,16/9,4/3,9/16]){
 Math.random=seed(3312563);
 let wall=0;
 const log=[];
 const g=new Battle((k,v)=>{log.push([wall,k,v?.id||v?.move])});
 g.checkRig=test;
 const draw=()=>{view.draw(fake,g,aspect,g.t,dt,0,cam,1)};
 const go=(n,ctrl={})=>{for(let i=0;i<n;i++){g.step(dt,ctrl);draw();wall++}};
 g.start('story');g.skip();
 let p=g.p;const origin=p.z;startCharge(p);go(92);
 assert(p.pitch>.37&&p.z<origin-8);go(1,{x:.4});assert(p.entrance!=null);
 g.command('atk');assert.equal(p.attack,null);assert(p.entrance!=null);
 go(220,{x:.4,fire:true});assert.equal(p.entrance,null);assert.equal(p.entranceReveal,1);
 // Keep the independent combo scenario free from the preceding entrance test's events.
 log.length=0;
 g.start('story');g.skip();p=g.p;
 g.mobs=[];p.inv=6;
 const target=g.add('brute',p.x,p.z-3.5);
 target.born=3;target.cd=18;target.pursuit=true;
 go(201,{fire:true});
 const chain=log.filter(([f,k])=>k==='arc').slice(0,5);
 assert.deepEqual(chain.map(x=>x[2]),[...'abcde']);
 assert.equal(g.stop,0);
 assert(chain[4][0]-chain[0][0]<151);
 g.start('duel',0,null,true);g.skip();
 const b=g.boss;p=g.p;
 assert.equal(g.mode,'duel');assert.equal(g.lesson,null);
 const play=(input={})=>{
   let d=g.clash;
   if(d&&!d.result&&d.t>=(d.center-.03)*d.len)g.command(d.need);
   go(1,input);
 };
 for(let n=0;(g.clash||g.fall)&&n<3800;n++)play();
 assert(!g.fall&&!g.clash);
 g.command('lock');
 let dx,side=0,shots=0,startBank=0,groundGuard=false;
 for(let k=0;k<1450;k++){
   const d=dist(b,p);
   if(b.wind>0&&b.move==='bolts'){
     if(!dx)dx=[b.x,b.z];
     side=Math.max(side,Math.hypot(b.x-dx[0],b.z-dx[1]));
   }
   if(!g.clash&&b.wind>0&&b.wind<.11&&p.brace===0)g.command('guard');
   play({z:d>6.5?.95:d<5?-.48:.04,x:.22,run:true});
   if(b.volley>startBank)shots++;
   startBank=b.volley||0;
   const r=sovereign(b,g.t,g.t);
   assert(r.aim.toArray().every(Number.isFinite)&&r.pelvis.elements.every(Number.isFinite));
   if(g.clash&&!g.clash.sky){groundGuard=true;break}
 }
 assert(side>3&&shots>=2&&groundGuard);
 assert.equal(g.mode,'duel');
 g.castCredit=9;
 g.start('duel',0,null,true);g.skip();
 for(let n=0;(g.clash||g.fall)&&n<3800;n++)play();
 g.command('lock');g.command('god');p=g.p;const foe=g.boss;
 let finishing=false,backing=false,first=0,last=0;
 for(let n=0;n<4000&&g.state==='boss';n++){
  const d=dist(foe,p);
  if(foe.phase===3&&foe.hp<2100)backing=true;
  if(backing&&!finishing&&foe.move==='warp'&&foe.wind>0&&foe.wind<=.22){
    g.command('f');finishing=true;
  }
  if(finishing)play({x:.07,z:.38});
  else if(backing)play({x:.23,z:d<18?-.93:d>20?.35:0,run:true});
  else play({x:.22,z:d>6.5?.95:d<5?-.48:.04,fire:true,run:true});
  if(p.attack?.id==='end'&&p.attack.time>p.attack.dur*.51&&p.attack.time<p.attack.dur*.53){first=pos[0];assert(awake)}
 }
 assert.equal(g.state,'ending');
 assert(g.killingBlow);
 go(35);last=pos[0];assert(awake&&first>last&&last<0);
 while(g.clock<2.17)go(1);
 const start=pos[0];
 while(g.clock<2.55)go(1);
 assert(!awake && start>0&&pos[0]<0);
 assert(foe.dead);
 console.log('Pass',aspect.toFixed(3),'lateral travel',side.toFixed(3),'volley pulses',shots,'combo ticks',chain.map(x=>x[0]).join('/'));
}
console.log('Grip frames',checked,'elbow extent',lowest,highest,'minimum vertical separation',minOffset);
