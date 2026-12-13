from shots import *
with sync_playwright() as pw:
 b=new(pw)
 w=int(os.getenv('WIDTH','1190'));h=int(os.getenv('HEIGHT','644'));mobile=os.getenv('PHONE','0')=='1'
 p=load(b,w,h,mobile)
 errs=[]
 p.on('pageerror',lambda err:errs.append(str(err)))
 p.on('console',lambda m:errs.append(m.text[:100]) if m.type=='error' or 'INVALID_' in m.text else None)
 p.evaluate("""()=>{
 const {ui,game:g,hud}=test;
 window.fireScene=(field,key,dt)=>{
   ui.page='play';
   if(field){
     g.castCredit=9;g.start('story');g.skip();g.p.energy=12;
     g.mobs.forEach((a,j)=>Object.assign(a,{born:2,z:g.p.z-10-j*1.87,x:Math.sin(6*j)*12,cd:3}));
   }else g.rehearse('furnace',1);
   ui.render();
   const time=n=>{for(let j=0;j<n;j+=3) test.stepEffects(Math.min(3,n-j)/90)};
   time(30);
   if(key!=='before')g.command('god');
   if(key==='opening')time(dt);
   else if(key!=='before'){
      time(231);
      if(key==='f'){g.command('f');time(261)}
      else if(key==='end'){g.command('f');time(dt)}
      else if(key==='q'){g.p.ruin=4;g.command(key);time(dt)}
      else if(key==='normal'){g.command('f');time(261);g.command('atk');time(dt)}
      else if(key!=='idle'){g.command(key);time(dt)}
   }
   g.p.pitch=field?.105:key==='q'?.286:.2;
   if(key!=='opening'&&key!=='before')hud.toast=null;
   test.draw();
   return [g.embers,g.heat,g.p.hp,g.p.energy,g.p.attack?.id,g.state,test.renderer.getContext().getError()];
 };
 }""")
 scenes={'before':[0,'before',0],'ignite':[0,'opening',98],'hover':[0,'idle',0],'rain':[0,'q',122],'strike':[0,'atk',19],'battle':[1,'idle',0],'sun':[1,'f',0],'embers':[1,'normal',17],'last':[1,'end',90],'swarm':[1,'q',115],'blitz':[0,'w',35]}
 for key in sys.argv[1:] or ['before','ignite','hover','battle','sun','rain','strike']:
  val=p.evaluate('args=>fireScene(...args)',scenes[key])
  print(key,val,errs,flush=True)
  assert not val[-1] and not errs
  snap(p,'../check/'+os.getenv('PREFIX','')+key)
 b.close()
