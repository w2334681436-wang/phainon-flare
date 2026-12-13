from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=b.new_page(viewport={'width':1280,'height':720},has_touch=True)
 p.context.set_offline(True);p.set_default_timeout(120000)
 errs=[]
 p.on('pageerror',lambda e:errs.append(str(e)))
 p.on('console',lambda m:print(m.type,m.text[:1300],flush=True) if m.type in ['error','warning'] else None)
 p.goto((cwd.parent/'Flare.html').as_uri())
 p.wait_for_selector('#curtain.alive')
 for w,h in [(1280,720),(844,390),(390,844),(1024,768)]:
  p.set_viewport_size({'width':w,'height':h})
  p.wait_for_timeout(390)
  p.wait_for_function('()=>Math.abs(throne.width/throne.height - innerWidth/innerHeight)<0.02')
  snap(p,'../check/regal'+str(w))
  if w==1280:
   p.wait_for_timeout(1140)
   snap(p,'../check/regalShift')
  print(w,p.evaluate("()=>[throne.width,throne.height,throne.getContext('webgl2').getError()]"),flush=True)
 assert not errs,errs
 b.close()
