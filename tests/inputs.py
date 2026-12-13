from shots import *
def go():
 with sync_playwright() as pw:
  b=new(pw)
  for touch in [True,False]:
   p=load(b,844 if touch else 1152,390 if touch else 648,touch)
   errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.wait_for_timeout(520)
   def tap(a):
    el=p.locator('[data-a="'+a+'"]').first
    el.tap(timeout=90000) if touch else el.click(timeout=90000)
   def state(): return p.evaluate('()=>[test.game.state,test.ui.page,test.game.p.hp,test.game.p.energy,test.game.p.attack?.id,!!document.pointerLockElement]')
   def frames(n): p.evaluate('n=>test.frames(n)',n)
   def point(a):
    d=p.evaluate('k=>test.hud.buttons.find(i=>i.id===k)',a)
    return {'x':round(d['x']),'y':round(d['y']),'id':6}
   tap('guide');tap('back');tap('settings');tap('light');tap('quality');tap('back');tap('diff');tap('level0');tap('start')
   print('intro',state(),flush=True)
   if touch:p.locator(".cutfilm").tap()
   else:p.keyboard.press('Enter')
   p.wait_for_function("test.game.state==='wave'&&test.opening.box.hidden",timeout=90000)
   frames(70)
   if touch:
    c=p.context.new_cdp_session(p)
    def pts(ev,*points):c.send('Input.dispatchTouchEvent',{'type':'touch'+ev,'touchPoints':list(points)})
    stick={'x':88,'y':291,'id':2}
    pts('Start',stick);stick['y']-=46;pts('Move',stick)
    pts('Start',stick,point('atk'));frames(26)
    print('multi',p.evaluate('test.input()'),state(),flush=True)
    assert p.evaluate('test.input().z')>.95 and p.evaluate('test.input().fire')
    pts('End')
    for k in ['dash','guard','jump','q','w','f','lock']:
     q=point(k)
     p.touchscreen.tap(q['x'],q['y']);frames(42)
    print('touch',state(),p.evaluate('test.game.p.cd'),flush=True)
    assert p.evaluate('test.game.p.cd[2]')>0
    tap('pause')
   else:
    p.keyboard.down('w');p.mouse.down();frames(28)
    assert p.evaluate('test.input().z')==1 and p.evaluate('test.input().fire')
    p.mouse.up();p.keyboard.up('w')
    for key in ['Shift','Space','q','e','f','Tab']:
     p.keyboard.press(key);frames(44)
    print('pc',state(),p.evaluate('test.game.p.cd'),flush=True)
    assert p.evaluate('test.game.p.cd[2]')>0
    p.keyboard.press('p')
   print('pause',state(),flush=True)
   tap('resume');frames(22);p.keyboard.press('p');tap('home')
   assert p.locator('[data-a="continue"]').count()==1
   tap('continue');frames(45);p.keyboard.press('p');tap('home')
   tap('modes');tap('mode1');tap('start');frames(10)
   if touch: tap('skip')
   else:p.keyboard.press('Enter')
   frames(3)
   assert p.evaluate('test.game.clash?.sky===true')
   p.evaluate('''()=>{const g=test.game;while(g.clash||g.fall){const d=g.clash;if(d&&d.t>=.57*d.len)g.command(d.need);g.step(1/90)}test.frames(1)}''')
   assert p.evaluate('test.game.airRecord.wins===12')
   if touch:
    q=point('god');p.touchscreen.tap(q['x'],q['y'])
   else:p.keyboard.press('r')
   frames(95)
   print('duel',state(),p.evaluate('test.game.p.god'),flush=True)
   assert p.evaluate("test.game.p.god")>18; print("Samples decoded",p.evaluate("Object.keys(test.music.clips).length"));assert p.evaluate("Object.keys(test.music.clips).length")==27
   frames(13000);assert state()[1]=='lost'
   tap('retry');assert state()[0]=='descent';assert not errs,errs
   p.close()
  b.close()
if __name__=='__main__':go()
