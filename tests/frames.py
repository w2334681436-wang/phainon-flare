"""Screen captures with seeded simulation and actual rendered HUD."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 W=int(os.getenv('WIDTH','1280'))
 p=load(b,W,int(os.getenv('HEIGHT',round(W*9/16))),os.getenv('TOUCH')=='1',os.getenv('BUILD','test.html'))
 p.wait_for_timeout(680)
 err=[]
 p.on('pageerror',lambda e:err.append(str(e)))
 p.on('console',lambda m:err.append(m.text[:450]) if m.type=='error' else None)
 p.evaluate("""()=>{let seed=123243;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 Object.assign(window,{g:test.game,ui:test.ui,hud:test.hud});
 window.advance=(n,input={})=>{for(let j=0;j<n;j++)g.step(1/90,input)};
 window.visit=(d=12)=>{ui.page='play';g.start('duel');g.mode='drill';g.skip();g.mode='duel';ui.render();
 Object.assign(g.boss,{x:g.p.x,z:g.p.z-d,cd:36,born:5,turn:0,guardDelay:30,evadeCd:30});
 Object.assign(g.p,{yaw:0,pitch:.18,lock:null});advance(122);hud.toast=null;};
 window.road=()=>{ui.page='play';g.start('story');g.skip();ui.render();advance(69);hud.toast=null;};
 window.viewBoss=(angle=.158)=>{
  g.p.yaw=Math.atan2(g.boss.x-g.p.x,g.p.z-g.boss.z)+angle;g.p.pitch=.219
 };
 window.salvo=(n)=>{
   road();g.p.energy=12;g.command("god");
   for(let i=0;i<159;i+=3)test.stepEffects(3/90);
   g.p.ruin=4;g.command('q');g.p.pitch=.255;
   for(let i=0;i<n;i+=3)test.stepEffects(Math.min(n-i,3)/90);
   test.frames(2);
 };
 window.skyDuel=(index=4,phase=.43,win=8)=>{ui.page='play';g.start('duel');ui.render();
 while(g.state==='descent'||g.clash&&g.clash.i<index){
    let m=g.clash;if(m&&m.t>=m.len*.56&&m.i<win)g.command(m.need);g.step(1/90)
 }
 if(g.clash){hud.sweep=hud.burst=0;for(let s=g.clash.len*phase;s>0;s-=.026)test.stepEffects(Math.min(.026,s))}else if(g.fall)test.stepEffects(phase);
 test.frames(3)};
 window.dam=(sp,travel=12)=>{road();const r=g.road;g.p.z=r.end+travel;g.p.x=r.gate.x;g.p.yaw=0;g.p.pitch=.077;g.p.lock=null;g.spawned=g.waveTotal;g.cleared=g.waveTotal-(sp<0?2:0);g.mobs=g.mobs.slice(0,2);for(const [i,a] of g.mobs.entries())Object.assign(a,{x:r.gate.x+(i?4.7:-5.4),z:r.end+5,cd:12,face:0,born:4});advance(12);if(sp>=0){g.mobs=[];advance(1);test.stepEffects(sp);g.p.pitch=-.056;}paint()};
 window.vow=(id,u,d=11,tilt=.19)=>{ui.page='play';g.rehearse(id,1);ui.render();const a=g.boss;Object.assign(a,{x:0,z:g.p.z-d,cd:0,born:3,turn:1,guardDelay:8,evadeCd:9,face:0});g.p.hp=g.p.max;g.p.lock=null;advance(1);if(!a.wind)throw Error('no cast '+id);let time=a.wind*Math.min(1,u)+Math.max(0,u-1);for(;time>1e-4;time-=.033)test.stepEffects(Math.min(.033,time));g.p.yaw=Math.atan2(a.x-g.p.x,g.p.z-a.z)+.111;g.p.pitch=tilt;paint()};
 window.defend=key=>{road();g.p.inv=0;g.command(key);g.damage(15);test.frames(12);
 if(g.p.energy!==1||!hud.earned)throw Error('missing defence reward')};
 window.braceView=(sec,d=8)=>{visit(d);const a=g.boss;if(!g.blockStart(a)) throw Error('no contest');g.releaseClash("win");g.stop=g.slow=0;for(let s=sec;s>0;s-=.033)test.stepEffects(Math.min(.033,s));hud.sweep=hud.burst=hud.slash=hud.impact=0;g.p.pitch=.154;g.p.yaw=.184;paint()};
 window.losing=(sec)=>{visit(8);g.p.inv=0;g.damage(500,g.boss,false);test.stepEffects(sec);test.frames(2)};
 window.collapse=(sec)=>{visit(10);g.boss.phase=3;g.hurt(g.boss,999999,2,g.p);for(let r=sec+.14;r>0;r-=.08)test.stepEffects(Math.min(.08,r));test.frames(1)};
 window.paint=()=>{hud.toast=null;test.draw();};
 window.star=(n)=>{visit(17);g.command('god');for(let i=0;i<157;i+=3)test.stepEffects(Math.min(3,157-i)/90);g.p.ruin=4;g.command('q');g.p.pitch=.29;for(let i=0;i<n;i+=3)test.stepEffects(Math.min(n-i,3)/90);hud.toast=null;test.frames(2);};
 }""")
 scenes={
 'emberevade':'defend("dash")','emberparry':'defend("guard")',
 'reel':'braceView(.19)','kneel':'braceView(1.12)','rise':'braceView(2.11)',
 'gravity':'vow("eclipse",.76,19,.112)','blast':'vow("eclipse",1.22,24,.13)',
 'wide':'vow("eclipse",.76,26,.112)','draw':'braceView(.55)',
 'release':'losing(.62)','loss':'losing(1.47)','lower':'losing(2.646)','floor':'losing(3.7)',
 'slash':'collapse(2.64)','nova':'collapse(3.63)','erase':'collapse(5.42)','embers':'collapse(6.56)','after':'collapse(7.45)', 
 'cover':'',
 'contact':'skyDuel(4,.54,9);g.command(g.clash.need);test.frames(5)',
 'elastic':'skyDuel(4,.54,9);g.command(g.clash.need);test.frames(21)',
 'closing':'skyDuel(5,.382,9)',
 'reveal':'collapse(1.88)',
 'skyclash':'skyDuel(8,.41,7)',
 'parry':'skyDuel(4,.35,7)',
 'riposte':'skyDuel(4,.53,7);g.command(g.clash.need);test.frames(8)',
 'fly':'skyDuel(7,.22,9)',
 'ground':'visit(8.4);g.blockStart(g.boss);advance(34);hud.sweep=0;g.p.pitch=.32;test.frames(2)',
 'airhit':'skyDuel(5,.57,7);g.command(g.clash.need);test.frames(3)',
 'crash':'skyDuel(12,.945,10)',
 'pin':'skyDuel(12,1.48,10)',
 'kneeside':'braceView(1.21,9);g.p.x=g.boss.x+6;g.p.z=g.boss.z+6;g.p.yaw=-.714;g.p.pitch=.084;paint()',
 'pinned':'braceView(1.21,8.9);g.p.yaw=.036;g.p.pitch=.075;paint()',
 'lostair':'skyDuel(12,.99,4)',
 'arrival':"ui.page='play';g.start('duel');ui.render();advance(290);paint()", 
 'dam':'dam(-1,14)',
 'fracture':'dam(.34,15)',
 'route':'dam(1.53,12)',
 'leap':'road();g.p.god=g.godMax;test.stepEffects(1.56,{z:1,run:true});g.p.pitch=.044;test.frames(7)',
 'eclipse':'vow("eclipse",.88,12,.32)',
 'sweep':'vow("sweep",1.18,5.9,.091)',
 'cleave':'vow("cleave",1.14,12,.21)',
 'teleport':'vow("warp",.55,13,.185)',
 'lunge':'vow("lunge",1.115,17,.14)',
 'bolts':'vow("bolts",.81,10,.19)',
 'drop':'vow("drop",.68,13,.56)',
 'bells':'vow("bells",1.33,12,.12)',
 'judgment':'vow("judgment",.84,10,.34)',
 'impact':'vow("judgment",1.2,10,.14)',
 'athwart':'visit(7.1);viewBoss(.174);paint()',
 'godfall':'salvo(179)',
 'smoke':'salvo(263)',
 'disc':'visit(10.1);viewBoss(.059);paint()',
 'skyfall':'salvo(133)',
 'feint':'visit(6.5);viewBoss(.082);Object.assign(g.boss,{move:"sweep",tell:.65});paint()',
 
 'rift':'road();paint()',
 'sprint':'road();advance(126,{z:1,run:true});paint()',
 'dash':'road();advance(88,{z:1,run:true});g.command("dash");test.recordStep(.067);',
 'sentinel':'road();let unit=g.mobs.find(m=>m.type==="guard");Object.assign(unit,{x:g.p.x,z:g.p.z-2.9,born:3,face:0,y:g.p.y-1.69,tell:.3});g.p.pitch=-.069;paint();',
 'solar':'visit();g.command("god");advance(82);test.frames(1)',
 'guard':'visit(7);test.draw();g.command("guard");test.frames(15);',
 'zephyro':'visit(6.7);g.p.pitch=.243;paint()',
 'block':'visit(5.1);g.blockStart(g.boss);advance(33);paint()',
 'caldera':'star(168)',
 'inferno':'star(131)',
 'downpour':'star(204)',
 'burst':'star(287)',
 'end':'visit(10);g.command("god");advance(160);g.command("f");advance(85);test.frames(1)',
 'side':'road();g.p.yaw=-.44;g.p.pitch=.36;paint()',
 'ascend':'visit(8);g.command("god");advance(155);test.frames(3)'
 }
 for name in sys.argv[1:]:
  res=p.evaluate("""cmd=>{eval(cmd);return [g.state,g.meteors.length,g.p.god,test.renderer.getContext().getError()] }""",scenes[name])
  snap(p,'../check/'+os.getenv('PREFIX','new')+name)
  print(name,res,err,flush=True)
  assert not res[-1] and not err
 b.close()
