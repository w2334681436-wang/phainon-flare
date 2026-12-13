"""Render identical scenes and synchronize the GPU by reading back one pixel."""
from shots import *
import json
with sync_playwright() as pw:
 b=new(pw)
 path=sys.argv[1] if len(sys.argv)>1 else "test"
 start=time.monotonic()
 p=load(b,800,400,True,path+'.html')
 p.wait_for_timeout(520)
 p.evaluate('''()=>{
 const {renderer:r,ui,game:g}=test, gl=r.getContext(),px=new Uint8Array(4);
 r.info.autoReset=false;
 window.synch=()=>gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
 window.bench=()=>{
   synch();r.info.reset();const t=performance.now();
   test.recordStep(.0167);synch();
   let {calls,triangles}=r.info.render;
   return {time:Math.round(performance.now()-t),calls,triangles,error:gl.getError()};
 };
 window.stage=(name)=>{
  if(name==="menu")return;
  ui.page='play';
  g.start(name==="ridge"?"story":"duel");if(name==="court")g.mode="drill";g.skip();if(name==="court")g.mode="duel";ui.render();
  if(name==="court")Object.assign(g.boss,{x:0,z:g.p.z-8,cd:8,born:3});
  if(name==="ridge")for(let i=0;i<136;i++)g.step(1/90,{z:1,run:true});
 };
 synch()
}''')
 print('first',round(time.monotonic()-start,2),'s',flush=True)
 for name in ['menu','ridge','court']:
  p.evaluate('name=>stage(name)',name)
  counts=[]
  for i in range(4):
   v=p.evaluate('bench()');assert not v['error']
   print(name,i,json.dumps(v),flush=True)
   counts.append(v)
   if i==0:snap(p,'../check/'+path+name)
  print(name,"median",sorted(q['time'] for q in counts[1:])[1],flush=True)
 b.close()
