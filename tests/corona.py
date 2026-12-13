"""Out-of-game audio. Drive the real offline page, observing WebAudio routing."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for touch in (True,False):
  p=b.new_page(viewport={'width':860,'height':444},has_touch=touch,is_mobile=touch)
  p.set_default_timeout(122000)
  p.context.set_offline(True)
  errors=[]
  p.on('pageerror',lambda err: errors.append(str(err)))
  p.on('console',lambda m: errors.append(m.text[:130]) if m.type=='error' else None)
  p.add_init_script("""(()=>{
   const wire=AudioNode.prototype.connect,play=AudioBufferSourceNode.prototype.start;
   const state=window.listen={hits:[],players:0,full:0};
   AudioNode.prototype.connect=function(dest,...args){
     if(this instanceof MediaElementAudioSourceNode){
        state.el=this.mediaElement;state.gain=dest;state.players++;
        const meter=state.meter=this.context.createAnalyser();meter.fftSize=2048;
        wire.call(dest,meter);
     }
     return wire.call(this,dest,...args);
   };
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer?.numberOfChannels===2&&this.buffer.sampleRate===this.context.sampleRate
       &&this.buffer.duration>.235&&this.buffer.duration<.278){
       const a=this.buffer.getChannelData(0),rate=this.buffer.sampleRate;
       const peak=(s,e)=>Math.max(...a.subarray(Math.round(rate*s),Math.round(rate*e)).map(Math.abs));
       state.hits.push([+this.buffer.duration.toFixed(4),peak(.001,.013),peak(.031,.083),peak(.18,.19)]);
     }
     if(this.buffer?.duration>210)state.full++;
     return play.apply(this,args);
   };
   state.peak=()=>{const w=new Float32Array(2048);state.meter.getFloatTimeDomainData(w);return Math.max(...w.map(Math.abs))};
  })()""")
  p.goto((cwd.parent/'Flare.html').as_uri())
  p.wait_for_selector('#curtain.alive')
  def tap(k):
   x=p.locator('[data-a="'+k+'"]').first
   if touch:x.tap()
   else:x.click()
  def n():return p.evaluate('listen.hits.length')
  def wait(js):p.wait_for_function('()=>'+js,polling=130)
  tap('modes')
  wait('listen.el.currentTime>1.45 && !listen.el.paused && listen.peak()>.00003')
  info=p.evaluate('[listen.el.duration,listen.el.loop,listen.players,listen.el.currentTime,listen.peak(),listen.gain.gain.value,listen.hits]')
  print('Touch' if touch else 'Keyboard','Lobby',info,flush=True)
  assert 200<info[0]<201 and info[1:3]==[True,1] and info[5]>.4 and n()==1
  tap('mode3');tap('settings');tap('preset1')
  assert n()==4
  p.locator('[data-range=resolution]').fill('72')
  p.locator('[data-range=music]').fill('41')
  assert n()==4
  wait("Math.abs(listen.gain.gain.value-.2419)<.001")
  assert p.evaluate('listen.el.currentTime')>=info[3]
  p.locator('[data-range=foley]').fill('0')
  tap('preset2');assert n()==4
  p.locator('[data-range=foley]').fill('91')
  tap('preset1');tap('back')
  assert n()==6
  tap('sound');wait('listen.el.paused');cur=p.evaluate('listen.el.currentTime')
  tap('diff');tap('back');assert n()==6
  tap('sound');wait('!listen.el.paused && listen.gain.gain.value>.229')
  print('unmute',n(),cur,p.evaluate('listen.el.currentTime'),flush=True)
  assert n()==7 and p.evaluate('listen.el.currentTime')>=cur
  p.evaluate('window.flarePause()')
  wait('listen.el.paused')
  p.evaluate('window.flareResume()')
  wait('!listen.el.paused')
  tap('start')
  assert n()==8 and p.locator('.lessons').is_visible()
  tap('play_furnace');p.locator('#pause').wait_for()
  wait('listen.el.paused && listen.full>=1')
  print('Clicks before combat',n(),'battle music',p.evaluate('listen.full'),flush=True)
  assert n()==9
  if touch:p.touchscreen.tap(762,343)
  else:p.keyboard.press('j')
  if touch:tap('pause')
  else:p.keyboard.press('p')
  p.locator('[data-a=resume]').first.wait_for()
  assert n()==9 and p.evaluate('listen.el.paused')
  tap('settings');assert p.evaluate('listen.el.paused')
  tap('back');tap('home')
  wait('!listen.el.paused && listen.gain.gain.value>.229')
  hits=p.evaluate('listen.hits')
  assert n()==12 and p.evaluate('listen.players')==1
  assert len(set(a[0] for a in hits))>=4
  assert all(a[1]>.22 and a[2]>.17 and a[3]<.047 for a in hits),hits
  assert not errors,errors
  print('PASS exact clicks, two transients, sliders silent, menu continuity, mute, background, battle separation and return',sorted(set(a[0] for a in hits)),flush=True)
  p.close()
 b.close()
