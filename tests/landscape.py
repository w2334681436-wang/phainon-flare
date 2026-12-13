from playwright.sync_api import sync_playwright
import os,pathlib
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for touch in [True,False]:
  p=b.new_page(viewport=dict(width=390 if touch else 1280,height=844 if touch else 720),has_touch=touch,is_mobile=touch)
  p.context.set_offline(True)
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto((pathlib.Path(__file__).resolve().parents[1]/"Flare.html").as_uri(),wait_until="domcontentloaded")
  game=p.frame_locator("#wideGame") if touch else p
  btn=game.locator('[data-a=modes]')
  btn.wait_for(timeout=45000)
  assert game.locator('h1').text_content()=='耀斑 · 逐日'
  print('title',touch,btn.bounding_box(),flush=True)
  def tap(el):
   pos=el.bounding_box()
   if touch:p.touchscreen.tap(pos['x']+pos['width']/2,pos['y']+pos['height']/2)
   else:el.click()
  tap(btn)
  game.locator('[data-a=mode1]').wait_for(timeout=15000)
  if touch:
   f=p.frames[1]
   for w,h in [(390,844),(844,390),(600,900),(1200,800)]:
    p.set_viewport_size(dict(width=w,height=h))
    f.wait_for_function('([w,h])=>innerWidth===w && innerHeight===h',arg=[max(w,h),min(w,h)],timeout=20000)
    print('landscape',w,h,f.evaluate('[innerWidth,innerHeight]'),flush=True)
  tap(game.locator('[data-a=mode1]'))
  btn.wait_for(timeout=15000)
  assert not errors,errors
  print('PASS',touch,flush=True)
  p.close()
 b.close()
