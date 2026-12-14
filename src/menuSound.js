import coronation from '../media/corona.mp3';
import {seed} from './common.js';
import {bytes} from './opening.js';

// The button is built out of two separate transients. The heavier plate
// bottoms out first, followed by the smaller return and a short metal tail.
// All samples are made locally, then reused even when the menu is rebuilt.
const variants={
  act:[1.02,.052,.87,.99],accept:[.81,.069,1.12,1.09],
  return:[1.15,.041,.76,.86],tab:[1.19,.033,.68,.73],
  toggle:[.93,.045,.88,.86],card:[.895,.063,.96,.94]
};
function latch(c,kind){
  const [pitch,gap,travel,weight]=variants[kind],rand=seed(185+kind.length*97);
  const hz=c.sampleRate;
  const clip=c.createBuffer(2,Math.round(hz*(.206+gap)),hz);
  const L=clip.getChannelData(0),R=clip.getChannelData(1);
  function knock(offset,rate,amp,low,pan){
    const begin=Math.round(offset*hz),body=low?.99:.66;
    let lp=0,mid=0,s=0;
    const modes=[[124,.041,.39*body],[297,.024,.22],[637,.034,.163],[1111,.021,.137],
      [2195,.021,.118],[3637,.029,.057],[6143,.016,.035]];
    for(let i=0;i<Math.floor(hz*.189);i++){
      const t=i/hz,white=2*rand()-1;
      lp+=.121*(white-lp);mid+=.53*(white-mid);
      const impulse=Math.min(1,t*2900)*Math.exp(-t*316);
      const scrape=(mid-lp)*(.29*Math.exp(-t*119)+.81*impulse);
      let y=scrape+(white-mid)*impulse*.157;
      for(const [f,tau,level] of modes){
        const freq=f*rate*(1+.043*Math.exp(-t*433));
        y+=level*Math.sin(6.283185*freq*t)*Math.exp(-t/tau);
      }
      const transient=.61*body*Math.sin(6.283185*(60*rate*t+.44*(1-Math.exp(-t*652))))*Math.exp(-t*62);
      const hit=Math.tanh((y+transient)*1.58)*amp*Math.min(1,t*11524)*Math.min(1,(.189-t)*100);
      const k=begin+i;
      L[k]+=hit*(1-pan);R[k]+=hit*(1+pan);
      s+=.24*(hit-s);
      const lag=Math.floor(.013*hz);
      if(k+lag<R.length){R[k+lag]+=s*.11;L[k+lag]+=s*.063}
    }
  }
  knock(.001,pitch,.68*weight,true,-.053);
  knock(.014,pitch*1.66,.121,false,.007);
  knock(gap,pitch*1.34,.52*travel,false,.078);
  return clip;
}
function classify(k){
  if(/^(start|continue|startAgain|retry|resume|play_|save)/.test(k))return 'accept';
  if(/^(home|back|close|prev|reset)/.test(k))return 'return';
  if(/^(boon|redraw)/.test(k))return 'card';
  if(/^(level|mode[0-9]|preset|quality|input|next|summary)/.test(k))return 'tab';
  if(/^(sound|auto|light|motion|fps|msaa|tracing|contact|perfectMode|spin|detail|weapon)/.test(k))return 'toggle';
  return 'act';
}
export class MenuSound{
  constructor(score,opt){
    this.score=score;this.opt=opt;
    this.bank=new Map();this.volume=-1;this.last=-99;
    this.front=false;this.awake=true;this.waiting=false;
    this.el=new Audio();
    this.el.loop=false;this.el.preload='auto';this.el.setAttribute('playsinline','');
    this.didSkipLead=false;
    this.el.addEventListener('loadedmetadata',()=>this.skipLead());
    this.el.addEventListener('ended',()=>{
      if(this.front&&this.volume>0&&this.awake&&this.opt.sound&&!document.hidden){
        this.seekLoopStart();this.play();
      }
    });
    this.el.setAttribute('aria-label','日冕 · 主界面配乐');
    this.el.src=URL.createObjectURL(new Blob([bytes(coronation)],{type:'audio/mpeg'}));
    this.init();
    const unlock=()=>this.unlock();
    for(const e of ['pointerdown','touchend','keydown'])document.addEventListener(e,unlock,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>this.sync());
    window.addEventListener('pagehide',()=>this.background(true));
    window.addEventListener('pageshow',()=>this.background(false));
  }
  init(){
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C||this.c||this.error)return;
    try{
      const c=this.score.ctx||new C();
      this.c=this.score.menuCtx=c;
      const chan=this.channel=c.createGain(),effects=this.effects=c.createGain();
      chan.gain.value=0;
      const bus=c.createDynamicsCompressor();bus.threshold.value=-11;bus.ratio.value=4;
      bus.attack.value=.0016;bus.release.value=.09;
      this.stream=c.createMediaElementSource(this.el);this.stream.connect(chan);
      chan.connect(bus);effects.connect(bus);bus.connect(c.destination);
      for(const kind of Object.keys(variants))this.bank.set(kind,latch(c,kind));
    }catch(e){this.error=true;this.el.pause()}
  }
  unlock(){
    if(!this.c||this.error||!this.opt.sound)return;
    if(this.c.state==='suspended'||this.c.state==='interrupted')this.c.resume().catch(()=>{});
    if(this.front&&this.volume>0&&this.el.paused)this.play();
  }
  skipLead(){
    if(this.didSkipLead||!Number.isFinite(this.el.duration))return;
    this.didSkipLead=true;
    if(this.el.duration>3.05){
      try{this.el.currentTime=3;}catch{this.didSkipLead=false;}
    }
  }
  seekLoopStart(){
    if(Number.isFinite(this.el.duration)&&this.el.duration>3.05){
      try{this.el.currentTime=3;return true;}catch{}
    }
    return false;
  }
  play(){
    if(this.waiting||!this.el.paused||this.error)return;
    this.skipLead();
    if(this.didSkipLead&&Number.isFinite(this.el.duration)&&this.el.duration>3.05&&this.el.currentTime>=this.el.duration-.05)this.seekLoopStart();
    this.waiting=true;
    const reset=()=>{this.waiting=false};
    try{Promise.resolve(this.el.play()).then(reset,reset)}catch{reset()}
  }
  background(value){
    this.awake=!value;
    this.sync();
  }
  sync(front=this.front){
    this.front=front;
    if(!this.c||this.error)return;
    const opt=this.opt,c=this.c,t=c.currentTime;
    const enabled=opt.sound&&this.awake&&!document.hidden;
    this.effects.gain.setTargetAtTime(enabled?opt.foley*.00405:0,t,.012);
    const volume=enabled&&front?opt.music*.0059:0;
    if(this.volume===volume)return;
    const gain=this.channel.gain,prev=Math.max(0,gain.value),old=this.volume;
    this.volume=volume;
    clearTimeout(this.park);
    gain.cancelScheduledValues(t);gain.setValueAtTime(prev,t);
    const length=volume>0?(old>0?.075:old<0?1.15:.76):front?.15:.41;
    if(volume>0)this.play();
    for(let i=1;i<=10;i++){
      const v=i/10;gain.linearRampToValueAtTime(prev+(volume-prev)*v*v*(3-2*v),t+length*v);
    }
    if(volume<=0){
      const stop=()=>{if(!this.volume)this.el.pause()};
      if(c.state!=='running'||document.hidden||!this.awake||old<0)stop();
      else this.park=setTimeout(stop,length*1000+14);
    }
  }
  click(k){
    if(!this.c||this.error||!this.opt.sound||!this.opt.foley||document.hidden||!this.awake)return;
    this.unlock();
    const c=this.c,kind=classify(k),t=c.currentTime;
    const source=c.createBufferSource(), trim=c.createGain();
    source.buffer=this.bank.get(kind);
    source.playbackRate.value=.975+.05*Math.random();
    trim.gain.value=t-this.last<.078?.64:1;
    this.last=t;
    source.connect(trim);trim.connect(this.effects);
    source.addEventListener('ended',()=>{source.disconnect();trim.disconnect()},{once:true});
    source.start();
  }
  listen(root,ui){
    // Only actual menu activations. Neither the fight canvas, HUD,
    // cutscene controls nor a range input creates a mechanical impact.
    root.addEventListener('click',e=>{
      if(ui.page==='play')return;
      const button=e.target.closest('button,summary,a');
      if(!button||button.disabled||button.getAttribute('aria-disabled')==='true')return;
      const k=button.dataset.a||button.dataset.photo||(button.tagName==='SUMMARY'?'summary':'link');
      if(k==='sound')return; // change() plays the acknowledgement after unmuting
      this.click(k);
    },true);
  }
}

