"""Check real Web Audio automation on loss. Also run without SFX in portrait mode."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=load(b,410,815,True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.locator('[data-a=settings]').first.tap()
 p.locator('[data-a=playEffort]').first.tap()
 p.wait_for_function("test.music.song && test.music.clips.effort3 && test.music.ctx.state==='running'")
 p.locator('[data-a=back]').first.tap()
 for muted in [False,True]:
  p.evaluate("""muted=>{
   const {music:m,game:g,ui}=test;
   ui.page='play';g.start('duel');g.mode='drill';g.skip();g.mode='duel';ui.render();
   m.mix(72,muted?0:91);
   m.step(g,true);
   let src=m.recording.bind(m);
   window.heard=[];
   m.recording=(id,...rest)=>{if(id.startsWith('effort'))heard.push(id);return src(id,...rest)};
   m.nextEffort=0;
   m.event('swing',{id:'c',dur:.6,at:.42});
   m.event('swing',{id:'c',dur:.6,at:.42});
   m.recording=src;
   }""",muted)
  assert len(p.evaluate("heard"))==(0 if muted else 1)
  p.wait_for_timeout(288)
  def vol():return p.evaluate("test.music.fader.gain.value")
  a=vol()
  p.evaluate("()=>{const{game:g,music:m}=test;g.p.inv=0;g.damage(400,g.boss,false);m.step(g,true)}")
  assert p.evaluate("test.game.state==='defeat'&&!!test.music.player&&test.music.fading")
  p.wait_for_timeout(450)
  mid=vol()
  p.wait_for_timeout(1380)
  low=vol()
  print('SFX muted',muted,'gain envelope',a,mid,low,flush=True)
  assert .74<a<1 and .05<mid<.49 and 0<=low<.03
  p.evaluate("()=>{test.stepEffects(3.52);test.music.step(test.game,true);test.draw()}")
  assert p.evaluate("!test.music.player&&test.game.knock.landed&&test.game.knock.struck")
  p.locator('[data-a=skip]').tap()
  assert p.evaluate("test.ui.page==='lost'")
  p.locator('[data-a=retry]').tap()
  assert p.evaluate("!test.music.fading&&test.game.state==='descent'&&!test.game.knock")
  assert not errors, errors
 b.close()
