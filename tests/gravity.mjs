import assert from 'node:assert/strict';
import { Battle } from '../src/game.js';
import { dist,arena,angle,seed } from '../src/common.js';
import { escapeDirection,blastRange,pullFalloff,attract,braceDuration,brace } from '../src/break.js';
import { volume } from '../src/hands.js';
import { sovereign,poseBlade } from '../src/poise.js';
import { surfaceAt } from '../src/impact.js';
import * as T from 'three';
Math.random=seed(343);
function load(level=1,d=7){
  const events=[];
  const g=new Battle((k,q)=>events.push({k,inside:q?.inside,range:q?.r}));
  g.rehearse('eclipse',level);
  const a=g.boss,p=g.p;
  a.cd=0;a.z=p.z-d;
  p.lock=null;p.yaw=0;p.inv=0;
  g.step(1/90);
  assert.equal(a.move,'eclipse');
  assert.equal(g.zones[0].r,blastRange);
  return {a,g,p,events};
}
let total=0;
for(const frame of [30,60,90,144])for(const difficulty of [0,1,2]){
 for(const strategy of ['wait','run','pullback','break','sidestep','guard','wall','outside','edgeIn','edgeOut','late']){
  const d=strategy==='pullback'?blastRange+.59:strategy==='outside'?blastRange+pullFalloff+1.1:strategy==='run'?11:7;
   const {g,a,p,events}=load(difficulty,d);
  const q=g.zones[0];
  if(strategy==='wall'){a.z=arena-(blastRange-3);p.z=arena-.38}
  let clock=0;
  while(a.wind>0&&clock<4.1){
    if(strategy==='break'&&clock>1.15){g.shatter(a);break}
    if(strategy==='sidestep'&&clock>.28&&!p.dash&&p.dashN)g.command('dash');
    if(strategy==='wall')p.yaw=escapeDirection(a,p);
    if(strategy.startsWith('edge')&&a.wind<1/frame+.0001){
     p.z=a.z+blastRange+(strategy==='edgeIn'?-.01:.01);
    }
    const input=strategy==='run'||strategy==='sidestep'||(strategy==='late'&&clock>3)?
      {z:-1,run:true}:strategy==='guard'?{guard:true}:strategy==='wall'?{z:1,run:true}:{};
    const before=dist(a,p);g.step(1/frame,input);
    clock+=1/frame;
    if(a.wind>0&&strategy==='wait')assert(dist(a,p)<=before+.0001);
    if(a.wind>0){assert.equal(q.x,a.x);assert.equal(q.z,a.z);assert(q.life>0)}
  }
  assert(!g.zones.some(q=>q.kind==='gravity'));
  const blasts=events.filter(e=>e.k==='eclipse');
  if(strategy==='break'){
    assert.equal(blasts.length,0);assert.equal(p.hp,p.max);
  }else{
    assert.equal(blasts.length,1,strategy);
    const hit=['wait','pullback','guard','edgeIn','late'].includes(strategy);
    assert.equal(blasts[0].inside,hit,[frame,difficulty,strategy,dist(a,p)].join('/'));
    assert.equal(p.hp<p.max,hit,strategy);
    assert(Math.abs(clock-q.dur)<1/frame+.001);
  }
  total++;
 }
}
console.log('PASS gravity and single discharge',total,'cases incl. blast boundary, wall, interrupt, late, holding guard');
// Stronger suction throughout the inner zone, a wider falloff, and no force beyond it.
for (const [radius,shouldPull] of [[10,true],[25,true],[30,false],[31,false]]) {
  const q={x:0,z:0,r:blastRange,dur:4,life:2},p={x:radius,z:0,dash:0};
  attract(q,p,.1,1);
  assert.equal(p.x<radius,shouldPull);
  if(radius===10)assert(radius-p.x>(3.35+2.88*.5**1.56)*.1);
}
for(const outcome of ['win','lose','exit']){
 const {g,a,p,events}=load();
 assert(g.blockStart(a));g.releaseClash(outcome);g.stop=g.slow=0;
 assert.equal(!!a.stun,outcome==='win');
 if(!a.stun)continue;
 assert.equal(a.stun,braceDuration);
 let last=0,high=0;
 for(let i=1;i<=255;i++){
  g.step(.01);
  assert(Math.abs(a.kneel-last)<.026);
  if(i===19)assert(a.reel>.98&&a.kneel<.02);
  if(i===114){assert(a.kneel===1&&a.plant===1);let before=a.hp;g.hurt(a,100,5,p);assert.equal(before-a.hp,153)}
  if(i===222)assert(a.kneel<.29&&a.kneel>.17);
  assert(!a.wind);
  high=Math.max(high,a.kneel);last=a.kneel;
 }
 assert(high===1&&!a.kneel&&!a.plant&&!a.bow&&!a.stun);
 assert.equal(events.filter(e=>e.k==='plant').length,1);
}
console.log('PASS only ground win leads to recoil, lowering, 153% vulnerability, hold, recovery, no duplicate landing');
for(const yaw of [-3,-1,0,1.4,2.5]){
 const {a}=load();
 a.face=yaw;a.hit=a.stun=a.tell=a.strike=0;a.move=null;
 const part={m:new T.Matrix4()};let pin;
 for(let i=0;i<=248;i++){
   brace(a,i/100);
   const pose=sovereign(a,i/100,i/100);
   part.m.makeTranslation(3.2,3.71+Math.sin(i*.078)*.052,-.6);
   poseBlade(part,pose.aim,2.697,1,a);
   const tip=new T.Vector3(1.571,0,0).applyMatrix4(part.m);
   if(a.plant===1){pin??=tip;assert(pin.distanceTo(tip)<1e-5);assert(Math.abs(tip.y-surfaceAt(tip.x,tip.z))<.011)}
 }
}
const {data,size:N}=volume();
const field=(x,y,z)=>data[Math.round((x+118)/2.25)+Math.round((y+142)/2.25)*N+Math.round((z+98)/2.25)*N*N];
for(let i=-77;i<=60;i++)assert(field(0,i,0)>190);
for(let y of [45,11,-22,-54]){
  for(const [x,z] of [[-31,0],[29,0],[0,-31],[0,31]])assert(field(x,y,z)<128,[x,y,z].join(','));
}
console.log('PASS world-space blade pin at five angles, shaft bore and all four wrap contacts');
