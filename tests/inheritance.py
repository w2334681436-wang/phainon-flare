from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=load(b,1280,720,True)
 errs=[]
 p.on("pageerror",lambda e:errs.append(str(e)))
 def capture(t,key,w,h):
  p.set_viewport_size({'width':w,'height':h})
  ans=p.evaluate("""t=>{let {rite:r,game:g}=test.ui;r.hold=true;r.paint(t);r.t=t;
   return [g.state,g.elapsed,g.boons.length,r.pieces.map(({el})=>{let q=el.getBoundingClientRect();return [Math.round(q.x),Math.round(q.y),Math.round(q.right),Math.round(q.bottom),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]})]}""",t)
  print(key,ans[:3],flush=True)
  if 'deck' in key:
   assert len(ans[-1])==12 and all(x>=0 and y>=0 and xx<=w and yy<=h and ex<=1 and ey<=1 for x,y,xx,yy,ex,ey in ans[-1]),ans
  snap(p,'../check/'+key)
 p.locator('[data-a=perfectMode]').tap()
 assert p.locator('[data-a=perfectMode]').get_attribute('aria-checked')=='true'
 snap(p,'../check/fulltitle')
 p.evaluate("""()=>{test.ui.mode=1;test.ui.render();test.ui.click('start');test.ui.rite.hold=true}""")
 capture(1.03,'flight',1200,676)
 for w,h in [(1280,720),(844,390),(360,760),(960,600),(568,320),(320,568),(768,1024),(612,612)]:capture(2.12,'deck'+str(w),w,h)
 capture(3.33,'receive',1332,728)
 capture(3.49,'receiveM',820,376)
 assert p.evaluate("test.game.clock===0&&test.game.p.max===260&&test.game.boons.length===12")
 p.locator('.skiprite').tap()
 assert p.evaluate("test.ui.rite===null&&test.ui.page==='play'")
 p.evaluate("""()=>{test.ui.pause();test.ui.click('home');test.ui.mode=0;test.ui.click('perfectMode');
 let g=test.game;g.start('story');g.skip();g.choices=[6,0,11];g.reserve=[5,3,10];g.swaps=[false,false,false];g.enter('boon');test.ui.click('boon0');test.ui.rite.hold=true;test.ui.click('boon6')}""")
 capture(.32,'light',1280,720)
 capture(.95,'absorb',1280,720)
 capture(.88,'absorbV',380,821)
 assert p.evaluate("test.game.state==='boon'&&!test.game.boons.length")
 p.evaluate('test.ui.rite.hold=false')
 p.wait_for_function('!test.ui.rite',timeout=15000)
 assert p.evaluate("test.game.state==='wave'&&test.game.boons.length===1&&test.game.boons[0]===0&&test.ui.page==='play'")
 assert not errs,errs
 print("one pick / highlight / dissolve / 12 visible / skip / freeze passed")
 b.close()
