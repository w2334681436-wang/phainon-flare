"""Audition the six real 2-channel UI samples made by the offline release."""
from shots import *
from array import array
import wave,base64
with sync_playwright() as api:
 b=new(api)
 page=b.new_page(viewport={'width':820,'height':444})
 page.context.set_offline(True)
 page.add_init_script("""(()=>{
   const make=BaseAudioContext.prototype.createBuffer;
   window.bank=[];
   BaseAudioContext.prototype.createBuffer=function(...args){
     const snd=make.apply(this,args);
     if(this instanceof AudioContext && snd.numberOfChannels===2 &&
        snd.duration>.235 && snd.duration<.278)bank.push(snd);
     return snd;
   };
 })()""")
 page.goto((cwd.parent/'Flare.html').as_uri())
 page.wait_for_selector('#curtain.alive',timeout=120000)
 page.wait_for_function('bank.length===6')
 sr,keys,data=page.evaluate("""async()=>{
    const rate=bank[0].sampleRate, ctx=new OfflineAudioContext(2,Math.round(3.76*rate),rate);
    const vol=ctx.createGain(),bus=ctx.createDynamicsCompressor();
    vol.gain.value=91*.00405;bus.threshold.value=-11;bus.ratio.value=4;bus.attack.value=.0016;bus.release.value=.09;
    vol.connect(bus);bus.connect(ctx.destination);
    const keys=[0,3,4,2,5,1];
    keys.forEach((index,n)=>{
       const src=ctx.createBufferSource();src.buffer=bank[index];src.connect(vol);src.start(.12+n*.61)
    });
    const out=await ctx.startRendering(),L=out.getChannelData(0),R=out.getChannelData(1);
    const buf=new Int16Array(L.length*2);
    for(let i=0;i<L.length;i++){
      if(Math.max(Math.abs(L[i]),Math.abs(R[i]))>.999)throw Error('clip');
      buf[2*i]=Math.round(L[i]*32767);buf[2*i+1]=Math.round(R[i]*32767);
    }
    let s='',u8=new Uint8Array(buf.buffer);
    for(let i=0;i<u8.length;i+=4800)s+=String.fromCharCode(...u8.subarray(i,i+4800));
    return [rate, keys.map(n=>+bank[n].duration.toFixed(3)),btoa(s)];
 }""")
 b.close()
 assert keys==[.258,.239,.251,.247,.269,.275],keys
 raw=base64.b64decode(data)
 pcm=array('h',raw)
 assert len(pcm)==round(3.76*sr)*2
 for i in range(6):
  t=.12+i*.61
  peak=lambda a,b:max(map(abs,pcm[round(2*sr*(t+a)):round(2*sr*(t+b))]))
  assert peak(0,.033)>3200 and peak(.033,.09)>1600 and peak(.34,.49)==0
  print(i+1,keys[i],peak(0,.033),peak(.033,.09),peak(.34,.49))
 path=cwd.parent/'out'/'耀斑-菜单金属音试听.wav'
 path.parent.mkdir(exist_ok=True)
 with wave.open(str(path),'wb') as f:
  f.setparams((2,2,sr,0,'NONE','not compressed'))
  f.writeframes(raw)
 print('PASS stereo / click, tab, toggle, back, card, confirm / no clipped peaks or ringing across presses')

