"""Bake a transparent fallback using the same title model on devices without a GL context."""
import base64
from shots import *
with sync_playwright() as pw:
 b=new(pw); p=b.new_page(viewport={'width':1536,'height':864})
 p.context.set_offline(True)
 p.set_default_timeout(120000)
 p.add_init_script("""let glctx=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(id,...args){if(this.id==='throne'&&id==='webgl2'){args[0].preserveDrawingBuffer=true}return glctx.call(this,id,...args)}""")
 p.goto((cwd.parent/'test.html').as_uri()+'#title')
 p.wait_for_selector('#curtain.alive')
 for name,w,h in [('regent',1536,864),('regent-v',720,1280)]:
  p.set_viewport_size({'width':w,'height':h})
  p.wait_for_function('()=>Math.abs(throne.width/throne.height - innerWidth/innerHeight)<0.02')
  data=p.evaluate("throne.toDataURL('image/webp',0.94).split(',')[1]")
  model=base64.b64decode(data)
  assert len(model)>12000
  (cwd.parent/'art'/(name+'.webp')).write_bytes(model)
  print(name,len(model))
 b.close()
