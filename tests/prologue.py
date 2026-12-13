from shots import *
with sync_playwright() as pw:
 b=new(pw); p=load(b,856,482,True)
 errs=[];p.on('pageerror',lambda e:errs.append(e))
 p.wait_for_timeout(730)
 def state():return p.evaluate('()=>[test.game.state,test.ui.page,test.opening.phase,test.opening.v.currentTime,test.opening.v.videoWidth,test.music.song?.duration,!!test.music.player,test.game.p.z,test.opening.box.hidden]')
 p.locator('[data-a="start"]').first.tap(timeout=90000)
 p.wait_for_function('test.opening.v.currentTime>.5&&test.opening.v.videoWidth===1920',timeout=60000);print(state(),flush=True)
 assert state()[3]>0 and state()[4]==1920 and not state()[6]
 snap(p,'../check/prologue')
 p.locator('.cutfilm').tap()
 p.wait_for_function('test.game.state==="wave"&&test.opening.box.hidden',timeout=100000)
 print(state(),flush=True)
 assert state()[6]
 # Playback remains connected for the duration of the designed fade.
 fade=p.evaluate("""()=>{const m=test.music;
     window.meter=m.ctx.createAnalyser();meter.fftSize=2048;m.gate.connect(meter);
     test.ui.pause();
     return [!!m.player,m.paused,m.silenceAt-m.ctx.currentTime,m.offset+m.silenceAt-m.since]
 }""")
 assert fade[:2]==[True,True] and .40<fade[2]<.45,fade
 p.wait_for_function('()=>!test.music.player',polling=100,timeout=30000)
 p.wait_for_timeout(160)
 cursor,peak=p.evaluate("""()=>{let m=test.music,w=new Float32Array(meter.fftSize);
     meter.getFloatTimeDomainData(w);m.gate.disconnect(meter);
     return [m.offset,Math.max(...w.map(Math.abs))];
 }""")
 print('Paused cursor / peak',cursor,peak,flush=True)
 assert peak==0 and abs(cursor-fade[3])<.006
 assert not state()[6]
 print('Battle pause, source parked after fade',fade,flush=True)
 p.evaluate("test.ui.click('resume');test.recordStep(.015)");assert state()[6]
 p.evaluate("test.ui.pause();test.ui.click('home');test.ui.click('start')")
 p.wait_for_function('test.opening.v.currentTime>.2&&test.opening.v.videoWidth===1920',timeout=60000)
 p.evaluate("window.flarePause()")
 assert p.evaluate('test.opening.v.paused')
 p.locator('.continuefilm').tap()
 p.wait_for_function('test.game.state==="wave"&&test.opening.box.hidden',timeout=120000)
 print(state(),errs,flush=True)
 assert state()[6] and not errs
 b.close()
