"""Audio rate ramps, one source on rapid resume, profile persistence and card reveal."""
from shots import *
with sync_playwright() as pw:
 b=new(pw); p=load(b,1100,620)
 err=[];p.on('pageerror',lambda e:err.append(str(e)))
 def click(a):p.locator('[data-a="'+a+'"]').first.click()
 click('settings')
 p.locator('input[data-range=shutter]').fill('72')
 assert p.evaluate("test.opt.shutter===72&&JSON.parse(localStorage.getItem('phainon.flare.advance.config')).shutter===72")
 p.locator('input[data-range=shutter]').scroll_into_view_if_needed()
 snap(p,'../check/motion')
 click('playEffort')
 p.wait_for_function('()=>test.music.song&&Object.keys(test.music.clips).length===27')
 click('back')
 a=p.evaluate("""async()=>{
   const {ui,game:g,music:m}=test;
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),view=()=>+m.gate.gain.value.toFixed(4);
   g.start('endless');ui.page='play';ui.render();m.set(true);m.step(g,true);
   const from=m.offset,t=m.since;
   await wait(650);const start=view();
   m.set(true,true);m.step(g,false);
   const cursor=from+m.silenceAt-t;
   await wait(201);const soft=view();await wait(398);
   if(m.player||Math.abs(m.offset-cursor)>.005)throw Error('lost cursor');
   let frozen=m.offset;
   await wait(122);let silent=view();if(m.offset!==frozen)throw Error('position changed');
   m.set(true);m.step(g,true);let source=m.player;
   await wait(210);let fadein=view();await wait(420);let resumed=view();
   for(let i=0;i<5;i++){
     m.set(true,true);m.step(g,false);await wait(57);
     m.set(true);m.step(g,true);if(m.player!==source)throw Error('overlap');await wait(80);
   }
   await wait(616);if(!m.player||m.player!==source)throw Error('orphan stop');
   let calls=[],fn=m.recording.bind(m);
   m.recording=(id,...args)=>{calls.push([id,m.pan]);return fn(id,...args)};
   for(let i=0;i<10;i++){
     m.last.step=-1;m.event('step',{running:i/10,divine:false});
   }
   m.last.step=-1;m.event('step',{running:1,divine:true});
   m.event('jump',{});m.event('footfall',{});m.recording=fn;
   return {curve:[start,soft,silent,fadein,resumed,view()],cursor,frozen,calls};
 }""")
 print('Audio',a,flush=True)
 a0,a1,a2,a3,a4,a5=a['curve']
 assert a0>.60 and .01<a1<.58 and a2==0 and .008<a3<.57 and a4>.59 and a5>.59
 calls=a['calls']
 assert len(calls)==13 and all(x[0].startswith('stone') for x in calls)
 assert all(calls[i][0]!=calls[i-1][0] and calls[i][1]*calls[i-1][1]<0 for i in range(1,10))
 assert [calls[10][0],calls[11][0]]==['stone6','stone7']
 p.evaluate("""()=>{let g=test.game;g.start('story');g.skip();g.choices=[6,0,11];g.reserve=[5,3,10];g.swaps=[false,false,false];g.enter('boon');
 const n=document.querySelector('#app .draw');let a=n.getAnimations({subtree:true});a.forEach(m=>m.pause());
 window.dealAt=ms=>{a.forEach(x=>x.currentTime=ms);return [n,...n.querySelectorAll('article')].map(x=>+getComputedStyle(x).opacity)}
 }""")
 values=[]
 for t in (0,270,860):
  row=p.evaluate('t=>dealAt(t)',t);values.append(row);print(t,row,flush=True)
  if t: snap(p,'../check/appear'+str(t))
 assert values[0]==[0,0,0,0] and values[-1]==[1,1,1,1] and 0<values[1][3]<values[1][2]<values[1][1]<1
 click('redraw0');assert p.locator('#app>.draw.arriving').count()==0
 p.evaluate("""()=>{let g=test.game;g.start('story');g.skip();g.castCredit=g.embers=8;g.p.energy=12;g.command('god')}""")
 p.reload();p.wait_for_function("()=>!!window.test")
 assert p.evaluate("test.opt.shutter===72&&test.game.castCredit===9")
 p.evaluate("""()=>{let g=test.game;g.start('story');g.skip();g.p.energy=12;g.command('god')}""")
 p.reload();p.wait_for_function("()=>!!window.test")
 assert p.evaluate("test.game.castCredit===0&&test.ui.saved.ablaze")
 click('continue')
 assert p.evaluate("test.game.ablaze&&test.game.embers===10&&test.game.heat===1")
 assert not err,err
 print('PASS gain, suspend/resume, steps, slider, stagger, reroll, saved ninth and tenth cast')
 b.close()
