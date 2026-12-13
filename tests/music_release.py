"""Observe the release audio graph. Never call game logic or its test hooks."""
from shots import *
with sync_playwright() as api:
 b=new(api)
 p=b.new_page(viewport=dict(width=820,height=406),is_mobile=True,has_touch=True)
 p.set_default_timeout(130000)
 p.context.set_offline(True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""(()=>{
  const edge=new WeakMap(), wire=AudioNode.prototype.connect, begin=AudioBufferSourceNode.prototype.start;
  window.trace={starts:[],ramps:[],levels:[]};
  AudioNode.prototype.connect=function(t,...rest){
   edge.set(this,t);
   return wire.call(this,t,...rest);
  }
  AudioBufferSourceNode.prototype.start=function(when,offset,...rest){
   const result=begin.apply(this,arguments);
   if(this.buffer?.duration>200){
    const m=window.trace, c=this.context,gate=edge.get(edge.get(edge.get(this)));
    m.starts.push([when,offset]);
    if(!m.gate){
     m.gate=gate;
     if(!(gate instanceof GainNode) || !(edge.get(gate) instanceof DynamicsCompressorNode)
         || edge.get(edge.get(gate))!==c.destination)throw Error('BGM not routed to output');
     const r=AudioParam.prototype.linearRampToValueAtTime;
     AudioParam.prototype.linearRampToValueAtTime=function(v,t){
      if(this===gate.gain)m.ramps.push([v,t]);
      return r.call(this,v,t);
     };
     const src="class Monitor extends AudioWorkletProcessor{constructor(){super();this.ss=0;this.n=0;}process(i){let f=i[0]?.[0];if(f){for(let s of f)this.ss+=s*s;this.n+=f.length;if(this.n>=1536){this.port.postMessage([currentTime,Math.sqrt(this.ss/this.n)]);this.ss=0;this.n=0;}}return true;}}registerProcessor('probe',Monitor);";
     const url='data:text/javascript;charset=utf-8,'+encodeURIComponent(src);
     c.audioWorklet.addModule(url).then(()=>{
       const w=m.monitor=new AudioWorkletNode(c,'probe',{numberOfOutputs:0});
       w.port.onmessage=e=>m.levels.push(e.data);
       // Keep the meter running after the source stops by mixing a silent
       // clock into the meter ONLY. It is never routed to the game output.
       const clock=m.clock=c.createConstantSource();
       clock.offset.value=0;wire.call(clock,w);clock.start();wire.call(gate,w);

     }).catch(e=>m.error=String(e));
    }
   }
   return result;
  }
 })()""")
 p.goto((cwd.parent/'Flare.html').as_uri())
 p.wait_for_selector('#curtain.alive')
 def tap(k):p.locator('[data-a="'+k+'"]').first.tap()
 def wait(js):
  try:p.wait_for_function("()=>"+js,timeout=40000,polling=150)
  except Exception:
   print('Timeout',js,p.evaluate("""()=>[trace.gate?.gain.value,trace.gate?.context.currentTime,trace.levels.length,trace.levels.at(-1),trace.ramps.at(-1),trace.error]"""),errors,flush=True)
   raise
 tap('settings')
 tap('preset1')
 p.locator('[data-range=resolution]').fill('75')
 tap('back');tap('modes');tap('mode3');tap('start');tap('play_furnace')
 p.locator('#pause').wait_for()
 wait("trace.levels.length>20 || trace.error")
 print(p.evaluate("()=>[trace.error,typeof test,trace.levels.length]"),flush=True)
 assert p.evaluate('()=>!trace.error && typeof test==="undefined"')
 for i in range(2):
  wait("trace.gate.gain.value>.608")
  p.wait_for_timeout(370)
  p.evaluate("trace.ramps.length=0")
  if i:p.keyboard.press('p')
  else:tap('pause')
  p.locator('[data-a=resume]').first.wait_for()
  print('pause ramp',p.evaluate("()=>[trace.ramps.length,trace.ramps.at(-1),trace.levels.at(-1),trace.gate.gain.value]"),flush=True)
  wait("trace.levels.at(-1)[0]>trace.ramps.at(-1)[1]+.20")
  fade=p.evaluate("""()=>{let m=trace,r=m.ramps, t=r.at(-1)[1];
   let samples=(start,end)=>m.levels.filter(x=>x[0]>t+start&&x[0]<t+end).map(x=>x[1]);
   return [r.length, r[0][0],r.at(-1)[0], (t-r[0][1])*12/11,
        Math.max(...samples(-.41,-.24)), Math.max(...samples(.06,.19)), t];}""")
  print('keyboard' if i else 'tap','pause',fade,flush=True)
  assert fade[0]==12 and fade[1]>.58 and fade[2]==0 and abs(fade[3]-.44)<.001 and fade[4]>.00003 and fade[5]==0
  p.evaluate("trace.ramps.length=0")
  if i:p.keyboard.press('p')
  else:tap('resume')
  wait("trace.gate.gain.value>.608 && trace.levels.at(-1)[0]>trace.ramps.at(-1)[1]+.16")
  resume=p.evaluate("""()=>{let m=trace,r=m.ramps,t=r.at(-1)[1];
  return [r.length,r[0][0],r.at(-1)[0], (t-r[0][1])*12/11,Math.max(...m.levels.filter(x=>x[0]>t-.22).map(x=>x[1])),m.starts];}""")
  print('resume',resume,flush=True)
  assert resume[0]==12 and resume[1]<.02 and resume[2]>.60 and abs(resume[3]-.55)<.001 and resume[4]>.00003
  starts=resume[5];assert len(starts)==i+2
  t0,offset=starts[-2];assert abs(starts[-1][1]-(offset+fade[-1]-t0))<.006
 assert not errors,errors
 print('PASS offline release, touch and P, 12 fade segments, PCM silence and cursor continuity')
 b.close()
