from shots import *
with sync_playwright() as pw:
 b=new(pw);p=b.new_page(has_touch=True,is_mobile=True)
 p.context.set_offline(True);p.add_init_script("""localStorage.setItem('phainon.flare.advance.save',JSON.stringify({wave:2,difficulty:1,boons:[0]}))""")
 p.goto((cwd.parent/'Flare.html').as_uri())
 for w,h in [(1024,768),(768,1024),(580,580),(540,946),(780,360),(840,392),(1536,1004),(1360,610),(1280,800),(400,873),(1200,720)]:
  p.set_viewport_size({'width':w,'height':h})
  p.wait_for_timeout(300)
  snap(p,'../check/'+os.getenv('MENU','m')+str(w))
  print('home',w,h,p.evaluate("document.querySelector('[data-a=start]').getBoundingClientRect().top"),flush=True)
 b.close()
