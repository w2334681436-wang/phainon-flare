"""Unmodified release. Offline opening, full deck, resume and preference isolation."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=b.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
 p.context.set_offline(True)
 p.set_default_timeout(125000)
 errors=[];traffic=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('request',lambda r:traffic.append(r.url[:5]))
 p.add_init_script("""if(!localStorage.getItem('phainon.flare.advance.config'))localStorage.setItem('phainon.flare.advance.config',JSON.stringify({quality:1,resolution:78}));
 window.seenDeck=0;new MutationObserver(()=>{if(document.getElementById('rite'))seenDeck=1}).observe(document,{subtree:true,childList:true})""")
 p.goto((cwd.parent/'Flare.html').as_uri())
 def tap(k):p.locator('[data-a="'+k+'"]').first.tap()
 def count():
  s=p.evaluate("JSON.parse(localStorage.getItem('phainon.flare.advance.save'))")
  return s['perfectMode'],len(set(s['boons']))
 tap('perfectMode');tap('start')
 p.locator('.cutfilm').tap()
 p.locator('#rite').wait_for()
 assert p.locator('#rite article').count()==12
 print('cold story',count(),p.evaluate('typeof window.test'),flush=True)
 assert count()==(True,12)
 p.locator('#rite').wait_for(state='detached')
 p.locator('#reel').wait_for(state='hidden')
 tap('pause')
 assert p.locator('.gift-list>span').count()==12
 snap(p,'../check/complete12')
 tap('home')
 tap('perfectMode')
 p.reload()
 assert p.locator('[data-a=perfectMode]').get_attribute('aria-checked')=='false'
 tap('continue')
 p.locator('#pause').wait_for()
 tap('pause')
 assert p.locator('.gift-list>span').count()==12 and count()==(True,12)
 assert p.evaluate('seenDeck')==0
 print('resume retained 12, no animation replay or second award',flush=True)
 tap('home');tap('start');p.locator('.cutfilm').tap()
 p.locator('#reel').wait_for(state='hidden')
 assert count()==(False,0) and p.evaluate('seenDeck')==0
 assert not errors,errors
 assert all(x in ['blob:','file:','data:'] for x in traffic),traffic
 print('new regular story',count(),' requests',traffic,'errors',errors,flush=True)
 b.close()
