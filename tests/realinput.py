"""Exercise DOM controls and decode checks without bypassing the pointer handlers."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for touch in [True,False]:
  p=load(b,844,390,touch)
  errors=[]
  p.on('pageerror',lambda e: errors.append(e.stack))
  def tap(k):
   btn=p.locator('[data-a="'+k+'"]').first
   (btn.tap() if touch else btn.click())
  tap('guide');p.locator('summary').filter(has_text='黄金裔').click()
  assert p.locator('.library-grid > div').count()==12
  assert p.locator('.library-grid').is_visible()
  tap('back')
  tap('settings')
  for j in range(4):
   tap('playCry')
   p.wait_for_function('test.music.demo?.buffer===test.music.clips.cry'+str(j+1)+' && !!test.music.demo')
   rms=p.evaluate("""()=>{const x=test.music.demo.buffer.getChannelData(0);return [test.music.demo.buffer.duration,Math.sqrt(x.reduce((a,v)=>a+v*v,0)/x.length)]}""")
   print('voice',j+1,'length and rms',rms,flush=True)
   assert .25<rms[0]<2 and .1<rms[1]<.5
  p.locator('[data-range="voice"]').evaluate("""e=>{e.value=0;e.dispatchEvent(new Event('input',{bubbles:true}))}""")
  assert p.evaluate("test.music.voice===0")
  assert '已静音' in p.locator('[data-a=playCry]').inner_text()
  for j in range(3):
   tap('playEffort')
   p.wait_for_function('test.music.demo?.buffer===test.music.clips.effort'+str(j+1)+' && !!test.music.demo')
   rms=p.evaluate("()=>{const x=test.music.demo.buffer.getChannelData(0);return [test.music.demo.buffer.duration,Math.sqrt(x.reduce((a,v)=>a+v*v,0)/x.length)]}")
   assert .25<rms[0]<.45 and .09<rms[1]<.4
   print('effort',j+1,rms,flush=True)
  p.locator('[data-range="voice"]').evaluate('''e=>{e.value=70;e.dispatchEvent(new Event('input',{bubbles:true}))}''')
  assert p.evaluate("test.music.voice===.7")
  tap('back');tap('modes');tap('mode1');tap('start')
  if touch:tap('skip')
  else:p.keyboard.press('Enter')
  p.evaluate("test.frames(1)")
  for i in range(12):
   pos=p.evaluate("""n=>{let g=test.game;for(let i=0;i<250&&g.clash&&(g.clash.i<n||g.clash.t<g.clash.len*.559);i++)g.step(1/90);
   let q=g.clash,b=test.hud.buttons.find(b=>b.id===q.need);
   return [q.i,q.need,b.x,b.y]}""",i)
   assert pos[0]==i
   if touch:p.touchscreen.tap(pos[2],pos[3])
   else:p.keyboard.press('j' if pos[1]=='atk' else 'k')
   assert p.evaluate('test.game.clash.won===true')
  res=p.evaluate("""()=>{let g=test.game;for(let j=0;j<400&&(g.clash||g.fall);j++)g.step(1/90);test.draw();return [g.airRecord.wins,g.airRecord.bonus,g.state,g.p.hp]}""")
  print('touch' if touch else 'keys',res,errors,flush=True)
  assert res==[12,1350,'boss',200] and not errors
  events=p.evaluate('''()=>{const m=test.music,source=m.recording.bind(m),l=[];
  m.recording=(id,...args)=>{if(id.startsWith('cry'))l.push(id);return source(id,...args)};
  m.nextCry=0;m.event('swing',{id:"q",dur:.5,at:.4});m.event('swing',{id:'e',dur:.4,at:.35});
  m.nextCry=0;m.event('swing',{id:'end',dur:1,at:.7});
  m.voice=0;m.nextCry=0;m.event('swing',{id:'star',dur:1,at:.7});
  return l}''')
  print('preview, voice mix and rate limiter',events,flush=True)
  assert events==['cry3','cry4']
  p.close()
 b.close()
