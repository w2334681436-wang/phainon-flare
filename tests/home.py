from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for saved in [False,True]:
  p=b.new_page(viewport={'width':1280,'height':720},has_touch=saved,is_mobile=saved)
  p.context.set_offline(True)
  errors=[]
  p.on('pageerror',lambda e:errors.append(e.stack[:480]))
  p.add_init_script("""window.webgl=0;let orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(n,...a){if(n.startsWith('webgl')){if(this.id==='world')webgl++;return null}return orig.call(this,n,...a)};"""+("""localStorage.setItem('phainon.flare.advance.save',JSON.stringify({wave:2,difficulty:1,boons:[0]}));localStorage.setItem('phainon.flare.advance.config','{"diff":99,"resolution":0}');""" if saved else ''))
  p.goto((cwd.parent/'Flare.html').as_uri())
  p.wait_for_timeout(320)
  print('menu',saved,errors,p.evaluate("document.body.className"),flush=True)
  assert not errors
  for w,h in [(1280,720),(844,390),(568,320),(640,360),(915,412),(360,780),(320,568),(430,900),(1280,960),(912,912),(700,560),(1512,680),(780,360),(480,320),(2560,1080)]:
   p.set_viewport_size({'width':w,'height':h})
   p.wait_for_timeout(80)
   err=p.evaluate('''()=>{let all=Array.from(document.querySelectorAll('.menu button,.menu .brand,.menu .logo,.menuFoot small')).filter(e=>e.offsetHeight>0);return all.map(e=>{let r=e.getBoundingClientRect(),m=Array.from(all).filter(f=>{let s=f.getBoundingClientRect();return f!==e&&s.top<r.bottom&&s.bottom>r.top&&s.left<r.right&&s.right>r.left});if(m.length||r.left<0||r.top<0||r.right>innerWidth+.02||r.bottom>innerHeight+.02||e.tagName==="BUTTON"&&!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return [(e.dataset.a||e.className),m.map(n=>n.dataset.a||n.className)]}).filter(Boolean)}''')
   if err:errors.append((w,h,err))
   if (w in [1280,844,360,568,480] and h!=960):snap(p,'../check/home'+str(w)+str(int(saved)))
  print(errors,flush=True)
  assert p.evaluate("webgl")==0
  p.locator('[data-a=settings]').click();p.locator('[data-a=back]').first.click()
  assert p.evaluate("webgl")==0
  p.locator('[data-a=start]').click()
  p.wait_for_selector('#loader button')
  assert p.evaluate("webgl")==1
  print('cold UI ready, settings and fallback passed',flush=True)
  p.close()
  assert not errors
 b.close()
