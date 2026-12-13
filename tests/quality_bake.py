"""Use a fixed event, camera and a 2x CSS display. Only the render preset changes."""
from shots import *
import base64
with sync_playwright() as pw:
 b=new(pw)
 p=b.new_page(viewport={'width':704,'height':306},device_scale_factor=2,has_touch=True,is_mobile=True)
 p.on("console",lambda m: print(m.type,m.text[:350],flush=True) if m.type in ["warning","error"] else None)
 p.set_default_timeout(95000);p.context.set_offline(True)
 p.goto((cwd.parent/'test.html').as_uri());p.wait_for_function("()=>!!window.test")
 p.wait_for_timeout(450)
 p.evaluate("""async()=>{
   let seed=1373; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   const {game:g,ui}=test;
   ui.page='play';g.start('story');g.skip();ui.render();
   for(let i=0;i<84;i++)g.step(1/90);
   g.mobs=[];
   for(const [type,x,z] of [['guard',-1.65,5.3],['brute',1.6,11.6],['hound',-4.6,7.6],['fly',6.2,16.1]]){
    let a=g.add(type,g.p.x+x,g.p.z-z);Object.assign(a,{face:Math.atan2(-x,z),born:5,seed:.51,cd:4})
   }
   g.p.pitch=.031; g.p.yaw=-.01;g.p.lock=null;
   test.hud.toast=null;
   test.draw();
 }""")
 for q,n in enumerate(['auto','flow','balance','max']):
  u=p.evaluate("""q=>{
    let {renderer,opt}=test;Object.assign(opt,{quality:q,resolution:100,bloom:100,tracing:true,msaa:true,contact:true});
    test.resize();test.draw();
    let src=renderer.domElement;
    const view=document.createElement('canvas');view.width=1120;view.height=487;
    const ctx=view.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(src,0,0,1120,487);
    return [src.width,src.height,renderer.getContext().getError(),view.toDataURL('image/webp',.957).split(',')[1]];
   }""",q)
  print(n,u[:3],flush=True);assert not u[2]
  Path('art/mode-'+n+'.webp').write_bytes(base64.b64decode(u[3]))
 b.close()
