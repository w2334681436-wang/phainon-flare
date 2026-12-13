from shots import *
with sync_playwright() as pw:
 b=new(pw);p=load(b,1240,695,True)
 p.evaluate("""()=>{const play=AudioBufferSourceNode.prototype.start;window.uiChimes=0;
 AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer?.numberOfChannels===2 && this.buffer.duration.toFixed(3)==='0.269')uiChimes++;
   return play.apply(this,args);
 }}""")
 p.evaluate("""()=>{let g=test.game;g.start('story');g.skip();g.choices=[6,0,11];g.reserve=[5,3,10];g.swaps=[false,false,false];g.enter('boon')}""")
 for w,h in [(1240,695),(844,390),(568,320),(360,780),(320,568),(768,1024),(640,640),(960,600)]:
  p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(930)
  err=p.evaluate("""()=>[...document.querySelectorAll('.oracle,.copy,.reroll')].map(e=>{let r=e.getBoundingClientRect();let btn=e.closest('button'),b=btn.getBoundingClientRect();return [e.className,Math.max(0,r.bottom-b.bottom+6*(e!==btn),r.right-innerWidth,r.bottom-innerHeight,btn.scrollHeight-btn.clientHeight)]}).filter(a=>a[1]>1)""")
  print(w,h,err,flush=True);assert not err
  if w in (1240,844,320,568):snap(p,'../check/cards'+str(w))
 p.locator('[data-a=redraw0]').tap();p.wait_for_timeout(450)
 assert p.evaluate("test.game.choices[0]===10&&test.game.swaps[0]")
 assert p.locator('[data-a=redraw0]').is_disabled()
 p.locator('[data-a=boon10]').tap()
 p.wait_for_function('!test.ui.rite')
 assert p.evaluate("test.game.boons[0]===10&&test.game.state==='wave'")
 assert p.evaluate('uiChimes===2')
 print('single-slot redraw / choosing #10 / exactly two metallic card sounds passed')
 b.close()
