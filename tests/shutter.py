"""Pixel readback with a known camera pan and identical world time."""
from shots import *
with sync_playwright() as pw:
 b=new(pw);p=load(b,768,432)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda r:errors.append(r.text[:175]) if r.type=='error' else None)
 p.evaluate("""()=>{
 let {game:g,ui,opt,renderer}=test;
 ui.page='play';g.start('story');g.skip();ui.render();test.stepEffects(.2);
 g.p.pitch=.145;
 const gl=renderer.getContext();
 window.pair=q=>{
   Object.assign(opt,{contact:q===3,quality:q,resolution:82,shutter:100,msaa:true,bloom:50});test.resize();
   g.p.yaw=-.048;test.draw(1/60);
   g.p.yaw=.035;test.draw(1/60);
   let pixels=()=>{const c=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,c);return c};
   let mov=pixels();
   opt.shutter=0;test.draw(1/60);let ref=pixels();
   opt.shutter=100;test.draw(1/60);test.draw(1/60);let idle=pixels();
   function delta(a,b){
     let result=0,total=0;
     for(let j=0;j<a.length;j+=4){
       const col=(j/4)%gl.drawingBufferWidth;
       if(col>.38*gl.drawingBufferWidth)continue;
       result+=Math.abs(a[j]-b[j]);total++;
     }
     return result/total;
   }
   return {sweep:delta(mov,ref),still:delta(idle,ref),err:gl.getError()};
 };
 }""")
 for q in (1,3):
  stats=p.evaluate("q=>pair(q)",q)
  print(q,stats,errors,flush=True)
  assert not stats['err'] and stats['sweep']>stats['still']+.1 and not errors
 p.evaluate("()=>{test.game.p.yaw-=.077;test.draw(1/60)}")
 snap(p,'../check/dynamicPan')
 p.evaluate("()=>{test.opt.shutter=0;test.draw(1/60)}")
 snap(p,'../check/clearPan')
 b.close()
