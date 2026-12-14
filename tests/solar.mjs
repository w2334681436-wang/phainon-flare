import { Battle } from '../src/game.js';
import {seed} from '../src/common.js';
import assert from 'node:assert/strict';
Math.random=seed(37013);
const news=[];
const g=new Battle((k,v)=>news.push({k,n:v?.count}));
for(let i=1;i<=10;i++){
  g.start(i%2?'endless':'story',1);
  if(i%2===0)g.skip();
  g.p.energy=11;g.command('god');assert.equal(g.embers,i-1);
  g.p.energy=12;g.command('god');g.command('god');
  assert.equal(g.embers,i);assert.equal(g.ablaze,i===10);
  assert.equal(g.castCredit,i%10);
}
assert.deepEqual(news.filter(v=>v.k==='bank').map(v=>v.n),[1,2,3,4,5,6,7,8,9,0]);
assert.equal(news.filter(v=>v.k==='ignite').length,1);
assert.equal(g.saved.ablaze,true);
const save=structuredClone(g.saved);
g.burnStep(3);assert.equal(g.burnTick,0);
for(let i=0;i<134;i++)g.step(1/90);
assert.equal(g.heat,1);
const enemyHP=g.mobs.map(a=>a.hp);
const hp=g.p.hp,combo=g.p.chain;
g.burnStep(1);
g.mobs.forEach((m,i)=>assert.equal(m.hp,enemyHP[i]-4));
assert.equal(g.p.hp,hp-1);
assert.equal(combo,g.p.chain);
const target=g.mobs[0];target.hp=999;
g.hurt(target,100,0,g.p);assert.equal(target.hp,819);
g.command('f');
for(let i=0;i<290;i++)g.step(1/90);
assert(!g.p.divine);assert.equal(g.ablaze,true);
g.start('story',1,save);
assert(g.ablaze);assert.equal(g.heat,1);assert.equal(g.p.energy,save.energy);
const m=g.mobs[0];m.hp=2;
const tally=g.kills;
g.burnStep(1);assert(m.dead>0);assert.equal(g.kills,tally+1);
g.boons=[6];g.p.hp=20.4;g.burnStep(1);assert.equal(g.p.hp,20);
g.burnStep(3);assert.equal(g.p.hp,20);assert(!g.revived);
g.p.hp=1;g.burnStep(1);assert.equal(g.p.hp,1);assert.equal(g.state,'wave');assert(!g.revived);
g.start('endless',0);assert(!g.ablaze&&g.embers===0);
console.log('PASS 10 accepted ultimates across modes, invalid input ignored, normal + divine heat, saves, kills, 4:1 burn, 80% hit scaling and non-lethal 20 HP floor');
g.castCredit=7;
g.rehearse('furnace');
assert.equal(g.embers,9);assert.equal(g.p.energy,12);
g.command('god');assert.equal(g.castCredit,7);assert.equal(g.ablaze,true);
for(let i=0;i<180;i++)g.step(1/90);
let hpB=g.boss.hp, hpP=g.p.hp;
g.burnStep(3);assert.equal(g.boss.hp,hpB-108);assert.equal(g.p.hp,hpP-3);
for(const k of ['clash','fall']){
 const x=g.burnTick;g[k]={};g.burnStep(3);assert.equal(g.burnTick,x);g[k]=null;
}
g.mode='duel';
g.boss.hp=Math.floor(g.boss.max*.672)+1;g.burnStep(1);
assert.equal(g.boss.hp,Math.floor(g.boss.max*.672));
g.boss.phase=3;g.boss.hp=35;g.p.hp=1;g.burnStep(1);
assert.equal(g.state,'ending');assert.equal(g.p.hp,1);
console.log('PASS drill isolation, 36:1 burn, clash suspension, phase gate, simultaneous finish');
g.rehearse('still',1);
const a=g.boss,p=g.p;
// Fire increases active damage and independent posture gain, not passive damage.
a.hp=a.max;a.stun=0;a.break=0;g.boons=[];g.ablaze=false;
const full=a.hp;g.hurt(a,100,0,p);const plain=full-a.hp,posture=a.break;
a.hp=full;a.break=0;g.ablaze=true;g.hurt(a,100,0,p);
assert.equal(full-a.hp,plain*1.8);assert(Math.abs(a.break-posture*1.2)<1e-8);
const before=a.break;g.hurt(a,36,0,p,true);assert.equal(a.break,before);
g.ablaze=false;a.hp=full;a.break=0;
a.x=1.7;a.z=p.z-4.8;a.cd=25;
g.auto=false;const startPitch=p.pitch;
for(let i=0;i<6;i++)g.step(1/90,{fire:true});
assert(!p.assist);assert.equal(p.yaw,0);assert.equal(p.pitch,startPitch);
g.auto=true;g.step(1/60);
assert(p.assist===a&&p.yaw!==0);
g.auto=false;g.step(1/90);assert(!p.assist&&!p.lock);
g.command('lock');assert.equal(p.lock,a);
g.auto=false;g.step(1/90);assert(p.assist===a);
g.command('lock');g.auto=true;g.step(1/90);assert(!p.assist&&!p.lock);
console.log('PASS no keyboard attraction, close steering on touch, per-input lock, manual override');

// Build 6: four distinct damaging enhanced attacks per ruin; never reward whiffs.
{
 const b=new Battle(()=>{});b.rehearse('still',1);const p=b.p,a=b.boss;
 p.god=20;p.transform=0;p.ruin=0;p.ruinHits=0;a.cd=20;a.guard=0;a.clashCD=20;a.born=3;
 a.x=p.x+100;a.z=p.z-100;
 b.resolve({id:'a',g:true});assert.equal(p.ruinHits,0);assert.equal(p.ruin,0);
 a.x=p.x;a.z=p.z-4;a.hp=a.max;a.stun=0;a.drift=0;
 p.yaw=0;
 for(let j=0;j<4;j++){b.resolve({id:'a',g:true});assert.equal(p.ruinHits,(j+1)%4);assert.equal(p.ruin,Math.floor((j+1)/4));}
 const token=b.bullets.at(-1).ruinStrike;assert(token.counted);b.creditRuin(token);assert.equal(p.ruinHits,0);
 p.ruin=6;p.ruinHits=3;b.creditRuin({});assert.equal(p.ruin,7);assert.equal(p.ruinHits,0);b.creditRuin({});assert.equal(p.ruinHits,0);
 p.ruin=0;b.resolve({id:'blitz',g:true});assert.equal(p.ruin,2);assert.equal(p.reprisal,1.01);
 b.mode='duel';p.hp=200;p.inv=0;p.perfect=0;p.parry=0;p.guard=false;b.boons=[];b.damage(100,a,false);assert(Math.abs(p.hp-(200-100*.48*.60))<1e-8);
 b.savePoint(5);assert.equal(b.saved.ruinHits,0);assert.equal(b.saved.clashRounds,0);assert.equal(b.saved.runCasts,0);
 console.log('PASS four distinct damaging swings per ruin, empty attacks, duplicate token, cap, boss E two ruin and 40% extra reduction');
}
