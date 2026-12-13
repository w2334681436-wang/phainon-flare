import {Battle,validFullDeck,traits} from '../src/game.js';
import {seed} from '../src/common.js';
import assert from 'node:assert/strict';
Math.random=seed(45456);
const all=traits.map((_,i)=>i);
for(const mode of ['story','duel','endless','drill'])for(const d of [0,1,2]){
  const g=new Battle();
  if(mode==='drill')g.rehearse('eclipse',d,true);
  else g.start(mode,d,null,true);
  assert.equal(g.perfectMode,true);
  assert.deepEqual(g.boons,all);
  assert.equal(g.godMax,25);
  assert.equal(g.p.max,260);assert.equal(g.p.dashN,3);
  assert(!g.choices.length);
  if(mode==='story')g.skip();
  if(g.saved&&mode!=='drill'){
    const save=JSON.parse(JSON.stringify(g.saved));
    assert(validFullDeck(save));assert(!validFullDeck({...save,boons:[0,...all.slice(0,-1)]}));
    g.start(mode,d,save,false);
    assert(!g.summonCards);
    assert.deepEqual(g.boons,all);
    assert.equal(g.p.hp,260);
    assert.equal(g.p.dashMax,3);
  }
  g.start('story',d,null,false);g.skip();const s=g.saved;
  assert(!g.perfectMode&&!g.boons.length);
  g.start('story',d,s,true);assert(!g.boons.length&&!g.perfectMode);
}
console.log('PASS 4 modes x 3 difficulties, 12 boons at start, saved mode wins over menu choice');
function scene(e=0){
  const log=[];const g=new Battle((k,d)=>log.push([k,d?.kind]));
  g.start('story');g.skip();g.mobs=[];g.p.energy=e;g.p.inv=0;
  return {g,p:g.p,log};
}
for(const key of ['guard','dash'])for(const init of [0,10,11,12]){
 const {g,p,log}=scene(init);
 g.command(key);
 assert.equal(p.energy,init);
 for(let j=0;j<10;j++)g.damage(10);
 assert.equal(p.energy,Math.min(12,init+1));
 assert.equal(g.evades+g.parries,1);
 assert.equal(log.filter(([k])=>k==='ember').length,+(init<12));
 assert.equal(log.filter(([k])=>k==='charged').length,+(init===11));
 const m=scene();m.g.command(key);
 for(let j=0;j<15;j++)m.g.step(1/60,{guard:key==='guard'});
 m.g.damage(10);assert.equal(m.p.energy,0);
 for(const state of ['god','transform']){
   const q=scene();q.p[state]=1;q.g.command(key);q.g.damage(20);
   assert.equal(q.p.energy,0);
 }
}
{
 const {g,p}=scene();g.command('guard');g.damage(10,{x:p.x,z:p.z+2});
 assert.equal(p.energy,0);
}
{
 const {g,p}=scene();g.command('guard');g.damage(10,null,false);assert.equal(p.energy,0);
}
{
 const g=new Battle();g.rehearse('cross',1);g.mode='duel';
 const b=g.boss;Object.assign(g.p,{inv:0,energy:3});b.clashCD=0;
 g.command('guard');g.damage(32,b);assert(g.clash);assert.equal(g.p.energy,4);
 g.releaseClash('win');assert.equal(g.p.energy,4);
}
console.log('PASS guard/dodge actual trigger only, same-window hits once, 12 cap, normal block, back, boss counter, divine, transform');
