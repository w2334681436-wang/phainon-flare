from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for w,h,touch in [(1008,567,False),(800,372,True),(390,844,True)]:
  n='b'+str(w);p=load(b,w,h,touch)
  errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.wait_for_timeout(550)
  def click(k):
   if k=='pause' and not touch: p.keyboard.press('p');return
   p.locator('[data-a="'+k+'"]').first.click(timeout=120000)
  def step(n=1):p.evaluate('i=>test.frames(i)',n)
  click('archive');step(5)
  click('blades');step(60);snap(p,n+'normal')
  click('next');step(24);snap(p,n+'divine')
  click('detail');step(4);snap(p,n+'gauntlet')
  click('back');click('modes');click('mode3');click('start');snap(p,n+'practice')
  click('play_cross');step(45);p.keyboard.down('j');step(127);p.keyboard.up('j')
  print(w,'clashes',p.evaluate('test.game.clashes'))
  click('pause');click('lesson');click('play_eclipse');step(157)
  snap(p,n+'danger')
  print(w,p.evaluate('test.game.boss.move'))
  click('pause');click('home');click('settings');snap(p,n+'settings')
  print('errors',errs);assert not errs;p.close()
 b.close()
