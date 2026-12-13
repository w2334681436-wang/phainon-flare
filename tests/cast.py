from shots import *
from math import isfinite
with sync_playwright() as pw:
 b=new(pw)
 w=int(os.getenv('WIDTH',1056));h=int(os.getenv('HEIGHT',594))
 p=load(b,w,h,os.getenv('PHONE')=='1')
 errs=[]
 p.on('pageerror',lambda e:errs.append(str(e)))
 p.on('console',lambda m:errs.append(m.text[:125]) if m.type=='error' or 'INVALID_' in m.text else None)
 p.evaluate("""()=>{
   const {ui,game:g,hud}=test;ui.page='play';
   let dir,flex,spell;
   g.capturePose=(left,f,s)=>{dir=left.position.clone().set(0,0,-1).applyQuaternion(left.quaternion).toArray();flex=f;spell=s};
   const advance=(n,inp)=>{while(n>0){test.stepEffects(Math.min(3,n)/90,inp);n-=3;}};
   window.shot=(key,end,burning)=>{
     if(key==='star'||key==='guard'||key==='run'){
       g.rehearse(burning?'furnace':'still',1);
       g.boss.cd=94;ui.render();
       if(key!=='guard'){g.command('god');advance(201)}
       g.p.pitch=.08;
       if(key==='star'){g.p.ruin=4;g.command('q')}
       if(key==='guard')g.command('guard');
       let input=key==='guard'?{guard:true}:key==='run'?{run:true,z:1}:{};
       advance(end,input);
     }else{
       g.castCredit=0;g.start('story');g.skip();ui.render();
       g.p.pitch=.355;advance(61);
     }
     hud.toast=null;
     test.draw(.17);
     return {dir,flex,spell,action:g.p.attack?.id,n:g.meteors.length,gl:test.renderer.getContext().getError()};
   };
 }""")
 tests={'charge':['star',36,False],'grasp':['star',53,False],'burst':['star',61,False],'fall':['star',93,False],'blazing':['star',36,True],'guard':['guard',31,False],'run':['run',54,False],'nanook':['sky',0,False]}
 tests.update({'half':['star',46,False],'tip':['star',50,False],'fold':['star',55,False]})
 for key in sys.argv[1:] or tests:
  result=p.evaluate('a=>shot(...a)',tests[key])
  print(key,result,errs,flush=True)
  assert not result['gl'] and not errs
  if key!='nanook':assert result['dir'][0]>.50
  if key=='charge':assert result['flex']<.25 and result['spell']>.50 and not result['n']
  if key=='burst':assert result['flex']>1 and result['n']==64
  snap(p,'../check/'+os.getenv('PREFIX','')+key)
 b.close()
