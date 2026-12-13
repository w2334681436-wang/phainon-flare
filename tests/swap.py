"""Tap Pause while pointer lock is active on a mixed input tablet."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=load(b,1000,586,True)
 errs=[]
 p.on('pageerror',lambda e:errs.append(str(e)))
 p.evaluate('''()=>{let {game:g,ui}=test;ui.page="play";g.start("story");g.skip();ui.render();test.frames(3)}''')
 p.mouse.click(360,304)
 p.wait_for_function("()=>!!document.pointerLockElement",timeout=10000)
 print('captured',p.evaluate('[test.opt.touch,test.ui.page, !!document.pointerLockElement]'),flush=True)
 pause=p.locator('#pause').bounding_box()
 p.touchscreen.tap(pause['x']+pause['width']/2,pause['y']+pause['height']/2)
 p.wait_for_timeout(450)
 state=p.evaluate('[test.opt.touch,test.ui.page, !!document.pointerLockElement,test.input().fire]')
 print('touch',state,errs,flush=True)
 assert state==[True,'pause',False,False] and not errs
 p.locator('[data-a=resume]').first.tap()
 p.keyboard.down('w')
 assert p.evaluate('test.ui.page==="play" && !test.opt.touch && test.input().z===1')
 p.keyboard.up('w')
 print('PASS touch pause from pointer lock, resume and keyboard movement')
 b.close()
