"""Release-only. Preload and select all profiles before requesting WebGL."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for touch in [True,False]:
  p=b.new_page(viewport={'width':896 if touch else 1366,'height':414 if touch else 768},is_mobile=touch,has_touch=touch)
  p.set_default_timeout(105000)
  p.context.set_offline(True)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.add_init_script("""let get=HTMLCanvasElement.prototype.getContext;
   window.flow=[];
   HTMLCanvasElement.prototype.getContext=function(id,...a){if(id.startsWith('webgl')&&this.id==='world')flow.push('GPU');return get.call(this,id,...a)};
   let play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...a){if(this.tagName==='VIDEO')flow.push('PLAY');return play.call(this,...a)};
   window.addEventListener('loadstart',e=>{if(e.target.nodeName==='VIDEO')flow.push('LOAD')},true);
  """)
  p.goto((cwd.parent/'Flare.html').as_uri())
  def tap(sel):
   node=p.locator('[data-a="'+sel+'"]').first
   node.tap() if touch else node.click()
  p.wait_for_function('document.querySelector("video").readyState>=2')
  preload=p.evaluate('''()=>{const v=document.querySelector('video');window.localURL=v.src;return [v.readyState,v.paused,v.currentTime,v.videoWidth,v.duration,v.preload,flow]}''')
  print('Before input',preload,flush=True)
  assert preload[1:4]==[True,0,1920] and preload[5]=='auto' and preload[6]==['LOAD']
  snap(p,'../check/'+('menuMob' if touch else 'menuPc'))
  tap('settings')
  for width,height in ([(320,568),(390,844),(568,320),(896,414)] if touch else [(1366,768)]):
   p.set_viewport_size({'width':width,'height':height})
   for q in [1,2,0,3]:
    tap('preset'+str(q))
    p.wait_for_function('Array.from(document.querySelectorAll(".qShot img")).every(m=>m.complete&&m.naturalWidth===1120)')
    res=p.evaluate("""()=>[...document.querySelectorAll('.panel,.qShot,.qualityView')].map(n=>[n.scrollWidth-n.clientWidth,n.clientHeight]);""")
    assert all(a[0]<=1 and a[1]>40 for a in res),(width,res)
    assert p.evaluate('JSON.parse(localStorage.getItem("phainon.flare.advance.config")).quality')==q
    assert p.locator('[data-a=preset'+str(q)+']').get_attribute('aria-pressed')=='true'
   p.locator('.split').fill('43')
   assert p.locator('.qualityView').evaluate("n=>n.style.getPropertyValue('--split')")=='43%'
   p.wait_for_timeout(180)
   print('Options',width,res,p.locator('.qSize').inner_text(),flush=True)
   snap(p,'../check/compare'+str(width))
  tap('quality')
  tap('preset1')
  p.locator('[data-range=resolution]').fill('78')
  assert p.evaluate('flow.length===1')
  tap('back')
  tap('start')
  p.wait_for_function("document.querySelector('video').currentTime>.1")
  print('Startup',p.evaluate("""()=>[flow,document.querySelector('video').currentTime]"""),flush=True)
  assert p.evaluate('flow[1]==="PLAY"&&localURL===document.querySelector("video").src')
  p.locator('.cutfilm').click()
  p.wait_for_function("document.querySelector('#reel').hidden")
  p.locator('#pause').wait_for(state='visible')
  assert p.evaluate("flow.join()==='LOAD,PLAY,GPU'") and not errors,(p.evaluate('flow'),errors)
  print('PASS cut, first battle from cold shell',touch,flush=True)
  p.close()
 b.close()
