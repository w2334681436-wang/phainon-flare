// Physical separation and re-entry are state variables, never a camera-only trick.
import {Battle} from '../src/game.js';
import {seed, dist} from '../src/common.js';
import assert from 'node:assert/strict';
Math.random=seed(150823);
const results=[];
for(const scenario of ['all','passive','wrong','mixed','late']){
  for(const rate of [30,60,90,144]) for(const level of [0,1,2]){
    let g=new Battle(()=>{});
    g.start('duel',level);
    g.skip();
    const rows=Array.from({length:12},()=>({min:Infinity,max:0,after:0}));
    let n = 0, prev = 6.42, jump=0;
    while(g.clash&&n++<rate*25){
      const d=g.clash, row=rows[d.i],u=d.t/d.len;
      if(!d.result&&!d.contact&&u>=d.center+(scenario==='late'?.049:-.032)){
        if(scenario==='all'||scenario==='late'||scenario==='mixed'&&d.i%2===0)g.command(d.need);
        if(scenario==='wrong')g.command(d.need==='atk'?'guard':'atk');
      }
      g.step(1/rate,{fire:true,guard:true});
      const gap=dist(g.p,g.boss);
      jump=Math.max(jump,Math.abs(gap-prev));prev=gap;
      if(!d.contact)row.min=Math.min(row.min,gap);
      else if(!g.clash||d.i===rows.indexOf(row))row.after=Math.max(row.after,gap);
      row.max=Math.max(row.max,gap);
    }
    assert(g.airRecord);
    const expect={all:12,passive:0,wrong:0,mixed:6,late:12}[scenario];
    assert.equal(g.airRecord.wins,expect,scenario+' @'+rate);
    assert(rows.every(r=>r.min<4.62&&r.min>=4.34&&r.after>9.51&&r.max<14.45), JSON.stringify({scenario,rate,level,rows}));
    assert(jump/rate<.142,JSON.stringify({jump,rate,level}));
    results.push(...rows);
  }
}
const min=results.map(r=>r.min),max=results.map(r=>r.after);
console.log('PASS: 60 flight sequences, '+results.length+' impacts, 30/60/90/144 Hz, idle hold, wrong, alternating, early & late hits.');
console.log('Contact and rebound, world units:',...[Math.min(...min),Math.max(...min),Math.min(...max),Math.max(...max)].map(a=>a.toFixed(2)));
