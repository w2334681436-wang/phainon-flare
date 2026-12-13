"""Production UI can only pass when real animation frames reach the renderer."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for w,h in [(892,410),(390,844)]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
  p.set_default_timeout(95000)
  p.context.set_offline(True)
  p.add_init_script("""localStorage.setItem('phainon.flare.advance.config',JSON.stringify({quality:1,resolution:78}));
  window.framesDrawn=0;
  const gl=WebGL2RenderingContext.prototype;for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const old=gl[n];gl[n]=function(...args){if(this.canvas.id==='world')framesDrawn++;return old.apply(this,args)}}
  """)
  p.add_init_script("""(()=>{
   const start=AudioBufferSourceNode.prototype.start, wire=AudioNode.prototype.connect;
   window.presses=[];window.beds=[];
   AudioNode.prototype.connect=function(...args){
     if(this instanceof MediaElementAudioSourceNode)beds.push(this.mediaElement);
     return wire.apply(this,args);
   };
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer?.numberOfChannels===2&&this.buffer.duration>.23&&this.buffer.duration<.28)
       presses.push(this.buffer.duration.toFixed(3));
     return start.apply(this,args);
   };
  })()""")
  errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
  p.goto((cwd.parent/os.getenv('PAGE','Flare.html')).as_uri())
  def tap(s):p.locator('[data-a="'+s+'"]').first.tap()
  tap("archive")
  p.locator('.orbit').wait_for()
  p.wait_for_function("()=>framesDrawn>50",timeout=35000)
  a=p.evaluate('framesDrawn')
  # Require at least four more actual frames, even when software GL
  # takes more than one second to compile the initial material set.
  t=time.monotonic()
  p.wait_for_function("first=>framesDrawn>=first+110",arg=a,timeout=30000)
  print("elapsed",round(time.monotonic()-t,3),flush=True)
  c=p.evaluate('framesDrawn')
  print(w,h,a,c,errs,p.evaluate("document.elementFromPoint(innerWidth*.72,innerHeight*.3).className"),flush=True)
  snap(p,'../check/'+os.getenv('PREFIX','new')+'live'+str(w))
  assert c>a and not errs, "3D preview has stalled"
  for k in ['next','prev','blades','detail','next','prev','back','archive','back']:
   tap(k)
  p.locator('[data-a=start]').first.wait_for()
  status=p.evaluate('[presses,beds.length,beds[0].currentTime,beds[0].paused]')
  print('Archive presses and music',status,flush=True)
  assert len(status[0])==10 and status[1]==1 and status[2]>.01 and not status[3] and not errs
  p.close()
 b.close()
