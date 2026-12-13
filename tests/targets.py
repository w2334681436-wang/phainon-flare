"""Probe framebuffer completeness during repeated, non-monotonic option changes."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=load(b,480,246,True,os.getenv('BUILD','test.html'))
 p.evaluate("""()=>{
  let {renderer:r,game:g,ui}=test;
  let gl=r.getContext();window.fault=[];
  let set=r.setRenderTarget, setdim='';
  window.err=(code,step)=>{if(code&&code!==gl.FRAMEBUFFER_COMPLETE)fault.push([code,step,setdim])};
  r.setRenderTarget=function(t,...args){
    err(gl.getError(),'before-switch');
    set.call(this,t,...args);
    setdim=t?[t.width,t.height,!!t.depthTexture,t.samples]:'page';
    err(gl.getError(),'switch');err(gl.checkFramebufferStatus(gl.FRAMEBUFFER),'framebuffer');
  };
  ui.page='play';g.start('story');g.skip();ui.render();g.step(1/60);
 }""")
 failed=[]
 for n in [3,0,1,2,3,1,0,2,1,3,2,0,1,2,3]:
  result=p.evaluate("""q=>{
   let {renderer:r,opt}=test;fault.length=0;
   Object.assign(opt,{quality:q,resolution:78,msaa:true,tracing:true,contact:true});test.resize();test.draw();
   err(r.getContext().getError(),'final');return [fault,r.info.memory.textures];
  }""",n)
  print(n,result,flush=True)
  if result[0]:failed.append(n)
 assert not failed
 b.close()
