import track from '../media/flare.mp3';
import { bytes } from './opening.js';
import { samples } from './samples.js';
// Compact, offline recordings layered over an adaptive score and sub bass.
export class Score {
  constructor() {
    this.ctx = null;
    this.clips = {};
    this.voice = 0.67;
    this.effort = 0.32;
    this.effortIndex = 0;
    this.pulseIndex = 0;
    this.fading = false;
    this.gateTarget = 0;
    this.request = 0;
    this.cryIndex = 0;
    this.chosen = 0;
    this.on = true;
    this.offset = 0.68;
    this.last = {};
    this.stone=0;this.foot=1;this.silenceAt=0;this.parkTask=null;
    this.duck = 0;
    this.next = 0;
    this.mix(72, 91);
  }
  async sampleCry(synth = false) {
    const turn = ++this.request;
    const id = synth ? 'effort' + ((this.effortIndex++ % 3) + 1) : 'cry' + ((this.cryIndex++ % 4) + 1);
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.clips[id]) await this.decoding?.[id];
    const gain = synth ? this.effort : this.voice;
    if (turn !== this.request || !this.on || !this.clips[id] || !gain || !this.fxVolume) return;
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = this.clips[id];
    g.gain.value = (synth ? 0.72 : 0.45) * gain * this.fxVolume;
    s.connect(g);
    g.connect(ctx.destination);
    try {
      this.demo?.stop();
    } catch {}
    this.demo = s;
    s.start();
  }
  cancelDemo() {
    ++this.request;
    try {
      this.demo?.stop();
    } catch {}
    this.demo = null;
  }
  mix(music, foley) {
    this.bgVolume = music * 0.01;
    this.fxVolume = foley * 0.01;
    if (this.ctx && this.band) {
      this.band.gain.setTargetAtTime(this.bgVolume, this.ctx.currentTime, 0.028);
      this.effects.gain.setTargetAtTime(this.fxVolume, this.ctx.currentTime, 0.028);
    }
  }
  init() {
    if (!window.AudioContext && !window.webkitAudioContext) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const c = (this.ctx = this.menuCtx || new (window.AudioContext || window.webkitAudioContext)());
      if(c.state!=='running')c.resume().catch(()=>{});
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -17;
      comp.ratio.value = 6;
      comp.connect(c.destination);
      this.master = c.createGain();
      this.master.gain.value = this.on ? 0.61 : 0;
      this.master.connect(comp);
      this.band = c.createGain();
      this.effects = c.createGain();
      this.band.gain.value = this.bgVolume;
      this.effects.gain.value = this.fxVolume;
      this.fader = c.createGain();
      this.band.connect(this.fader);
      // Keep pause automation independent of ducking, master effects and
      // the volume slider. A pause during a hit can never unmute the tail.
      this.gate=c.createGain();
      this.gate.gain.value=0;
      this.fader.connect(this.gate);
      this.gate.connect(comp);
      // Compressed source is decoded once. Cursors survive audio suspension and wave choices.
      this.loading = c
        .decodeAudioData(bytes(track).buffer)
        .then((data) => {
          this.song = data;
        })
        .catch(() => {
          this.error = true;
        });
      this.effects.connect(this.master);
      const buf = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
        v = buf.getChannelData(0);
      for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
      const delay = c.createDelay(),
        send = c.createGain(),
        fade = c.createGain();
      delay.delayTime.value = 0.126;
      send.gain.value = 0.128;
      fade.gain.value = 0.36;
      send.connect(delay);
      delay.connect(fade);
      fade.connect(delay);
      delay.connect(this.master);
      this.send = send;
      for (const [id, url] of Object.entries(samples)) {
        const bits = Uint8Array.from(atob(url.substring(url.indexOf(',') + 1)), (s) => s.charCodeAt(0));
        (this.decoding ??= {})[id] = c
          .decodeAudioData(bits.buffer)
          .then((clip) => {
            this.clips[id] = clip;
          })
          .catch(() => {});
      }
    } catch {
      this.ctx = null;
    }
  }
  set(enabled, paused = false) {
    this.cancelDemo();
    this.on = enabled;
    this.paused = paused;
    if (!enabled || paused) this.restSong(paused?.44:.21);
    if (this.ctx)
      this.master.gain.setTargetAtTime(enabled && !paused ? 0.61 : 0, this.ctx.currentTime, 0.036);
  }
  recording(id, amp, pitch = 1, delay = 0, echo = false) {
    const c = this.ctx,
      clip = this.clips[id];
    if (!c || !clip || !this.on) return false;
    const src = c.createBufferSource(),
      volume = c.createGain();
    src.buffer = clip;
    src.playbackRate.value = /^(cry|effort)/.test(id) ? 1 : pitch * (0.964 + 0.072 * Math.random());
    volume.gain.value = amp;
    src.connect(volume);
    const pan = c.createStereoPanner();
    pan.pan.value = this.pan || 0;
    volume.connect(pan);
    pan.connect(this.effects);
    if (echo) this.returnSend(volume, this.effects);
    src.start(c.currentTime + delay);
    return true;
  }
  returnSend(source, bus) {
    const send = this.ctx.createGain();
    send.gain.value = bus.gain.value;
    source.connect(send);
    send.connect(this.send);
  }
  note(f, to, d, v, kind = 'sine', when = 0, fade = 0.006, echo = false) {
    const c = this.ctx;
    if (!c || !this.on) return;
    let t = c.currentTime + when,
      b = c.createGain(),
      s,
      src;
    if (kind === 'noise') {
      s = c.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      src = c.createBiquadFilter();
      src.type = 'bandpass';
      src.Q.value = 0.72;
      s.connect(src);
    } else {
      s = c.createOscillator();
      s.type = kind;
      src = s;
    }
    src.frequency.setValueAtTime(f, t);
    src.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + d * 0.81);
    const g = b.gain;
    g.setValueAtTime(0.00001, t);
    g.exponentialRampToValueAtTime(v, t + Math.min(fade, d * 0.45));
    g.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(b);
    const bus = this.effects;
    b.connect(bus);
    if (echo) this.returnSend(b, bus);
    s.start(t);
    s.stop(t + d + 0.03);
  }
  ramp(target,dt){
    this.gateTarget=target;
    const g=this.gate.gain,t=this.ctx.currentTime;
    const now=Math.max(0,Math.min(.61,g.value));
    g.cancelScheduledValues(t);g.setValueAtTime(now,t);
    for(let i=1;i<=12;i++){
      const f=i/12;
      g.linearRampToValueAtTime(now+(target-now)*f*f*(3-2*f),t+dt*f);
    }
  }
  restSong(duration=.44) {
    if(!this.player||this.silenceAt)return;
    this.ramp(0,duration);
    const stopAt=this.silenceAt=this.ctx.currentTime+duration;
    const park=()=>{
      if(this.silenceAt!==stopAt||!this.player)return;
      const left=stopAt-this.ctx.currentTime;
      if(left>.002){
        this.parkTask=setTimeout(park,Math.max(20,left*1000));
        return;
      }
      this.stopSong();
    };
    this.parkTask=setTimeout(park,duration*1000+5);
  }
  stopSong() {
    clearTimeout(this.parkTask);
    if (!this.player) return;
    const t=this.ctx.currentTime,cut=this.silenceAt?Math.min(t,this.silenceAt):t;
    this.offset=(this.offset+Math.max(0,cut-this.since))%this.song.duration;
    this.player.stop(t);this.player.disconnect();
    this.player=null;this.silenceAt=0;this.gateTarget=0;
    this.gate.gain.cancelScheduledValues(t);this.gate.gain.setValueAtTime(0,t);
  }
  fadeOut(seconds) {
    if (this.fading || !this.ctx || !this.fader) return;
    this.fading = true;
    const t = this.ctx.currentTime,
      v = this.fader.gain,
      value = v.value;
    v.cancelScheduledValues(t);
    v.setValueAtTime(value, t);
    v.setTargetAtTime(0, t, seconds);
  }
  rewind() {
    this.fading = false;
    this.nextEffort = 0;
    this.nextCry = 0;
    this.prevCry = 0;
    this.stopSong();
    this.offset = 0.68;
    this.last = {};
  }
  step(g, playing, choosing = false) {
    const c = this.ctx;
    const target = .61 * (choosing || g.state === 'boon' ? .68 : 1);
    if (
      !c ||
      !this.song ||
      !playing ||
      this.paused ||
      !this.on ||
      ['intro', 'menu', 'lost', 'won'].includes(g.state)
    ) {
      this.restSong();
      return;
    }
    if (g.state === 'defeat' || (g.state === 'ending' && g.clock > 5.82)) {
      this.fadeOut(g.state === 'defeat' ? 0.365 : 0.57);
      if (g.state === 'defeat' && g.clock > 2.77) this.stopSong();
      return;
    }
    if(this.silenceAt){
      clearTimeout(this.parkTask);
      if(this.silenceAt<=c.currentTime)this.stopSong();
      else{
        // Resume in the middle of a fade using the same source and cursor.
        this.silenceAt=0;
        this.ramp(target,.49);
        return;
      }
    }
    if (this.player) {
      if (this.gateTarget !== target) this.ramp(target,.38);
      return;
    }
    this.fading = false;
    this.player = c.createBufferSource();
    this.player.buffer = this.song;
    this.player.loop = true;
    this.player.connect(this.band);
    this.since = c.currentTime;
    this.player.start(this.since, this.offset);
    this.ramp(target,.55);
    this.fader.gain.cancelScheduledValues(this.since);
    this.fader.gain.setValueAtTime(0.01, this.since);
    this.fader.gain.linearRampToValueAtTime(0.89, this.since + 0.21);
  }
  punch(amount, d) {
    if (this.fading) return;
    const c = this.ctx,
      t = c.currentTime,
      g = this.fader.gain;
    if (t < this.duck && amount < 0.5) return;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.89 - amount, t, 0.008);
    g.setTargetAtTime(0.89, t + d * 0.37, d * 0.42);
    this.duck = t + d * 0.5;
  }
  event(k, o) {
    if (k === 'lose') this.fadeOut(0.365);
    if (!this.ctx || !this.on || this.paused || !this.fxVolume) return;
    const t = this.ctx.currentTime,
      lock = (n) => {
        if (t - (this.last[k] ?? -99) < n) return true;
        this.last[k] = t;
        return false;
      };
    const n = this.note.bind(this),
      rec = this.recording.bind(this);
    this.pan = 0;
    const slice = (id, amp, rate, side = 0, l = 0, natural = false) => {
      this.pan = -0.47 * side;
      rec('air' + id, amp, rate, l);
      this.pan = 0.47 * side;
      rec('air' + (id === 7 ? 9 : 7), amp * 0.48, rate * 0.82, l + 0.049);
      this.pan = 0;
      if(!natural){
        n(1550 * rate, 145, 0.24, 0.32 * amp, 'noise', l, 0.046);
        n(275 * rate, 43, 0.27, 0.42 * amp, 'noise', l + 0.033, 0.041);
      }
    };
    const crunch = (amp, w = 0.35, l = 0) => {
      n(163, 35, w, amp * 0.8, 'sine', l, 0.003);
      n(810, 62, w * 0.83, amp * 0.73, 'noise', l, 0.003);
      n(3900, 570, 0.098, amp * 0.58, 'noise', l, 0.002);
      n(121, 34, w * 1.58, amp * 0.36, 'noise', l + 0.029, 0.015, true);
    };
    const blast = (amp, d = 0.8) => {
      crunch(amp * 0.94, d * 0.57);
      n(1353, 112, d, 0.67 * amp, 'noise', 0.015, 0.006, true);
      n(191, 48, 1.7 * d, amp * 0.94, 'noise', 0.074, 0.039, true);
      n(63, 26, 1.2 * d, amp * 0.58, 'sine', 0.036, 0.04);
      rec('hit4', amp * 0.81, 0.37, 0.037, true);
    };
    const metal = (i, v = 1, rate = 1, l = 0) => rec('hit' + (i % 6), v, rate, l, true);
    const shout = (index, power = 1, delay = 0) => {
      if (!this.voice || !this.clips['cry' + index] || t < (this.nextCry ?? 0)) return;
      this.pan = 0;
      if (rec('cry' + index, this.voice * power, 1, delay, true)) {
        this.nextEffort = t + delay + (index === 4 ? 2.84 : 1.61);
        this.nextCry = t + delay + (index === 4 ? 4.7 : 2.62);
        this.punch(0.24, 0.45);
      }
    };
    const effort = (delay = 0) => {
      if (!this.effort || t < (this.nextEffort || 0)) return;
      this.pan = 0;
      if (rec('effort' + (1 + (this.pulseIndex++ % 3)), this.effort * 1.39, 1, delay)) {
        this.nextEffort = t + delay + 1.82;
        this.nextCry = Math.max(this.nextCry || 0, t + delay + 0.43);
      }
    };
    switch (k) {
      case 'swing': {
        const seq = [
          'a',
          'b',
          'c',
          'd',
          'e',
          'rush',
          'plunge',
          'q',
          'w',
          'f',
          'blitz',
          'star',
          'parry',
          'end',
        ];
        const i = Math.max(0, seq.indexOf(o.id)),
          side = i % 2 === 0 ? 1 : -1;
        slice(
          [1, 9, 6, 7, 10, 4][i % 6],
          i > 3 ? 0.98 : 0.83,
          (o.g ? 0.76 : 1) * [1.03, 1.16, 0.9, 1.1, 0.72, 0.94][i % 6],
          side,
          Math.max(0, o.at * o.dur - 0.142),
        );
        // Keep the five-hit chain clear. The cry follows the wind-up, just ahead of impact.
        if (i === 2) effort(Math.max(0, o.at * o.dur - 0.147));
        if (i >= 4) {
          let id =
            o.id === 'end'
              ? 4
              : ['star', 'blitz', 'plunge'].includes(o.id)
                ? 2
                : ['rush', 'q', 'w'].includes(o.id)
                  ? 3
                  : 1;
          if (id === this.prevCry && id < 4) id = (id % 3) + 1;
          if (t >= (this.nextCry ?? 0)) {
            this.prevCry = id;
            shout(id, id === 4 ? 0.9 : 1.1, Math.max(0, o.at * o.dur - (id === 4 ? 0.8 : 0.26)));
          }
        }
        if (o.g || i > 5) n(172, 1130, o.dur * 0.65, 0.42, 'noise', 0, o.dur * 0.27);
        if (o.id === 'end' || o.id === 'star') {
          this.punch(0.39, 0.6);
          for (let j = 0; j < 6; j++) n(500 + 160 * j, 73, 0.124, 0.176, 'noise', j * 0.047, 0.003);
          n(58, 137, 0.74, 0.51, 'triangle', 0, 0.29);
        }
        break;
      }
      case 'arc':
        if(o.id==='star'){
          this.punch(.47,.79);crunch(.57,.72,.013);
          n(2560,94,.181,.36,'noise',0,.008);blast(.58,1.3); break;
        }
        if (o.id === 'end') {
          this.punch(0.58, 0.85);
          blast(1.18, 1.4);
          slice(10, 1.3, 0.51, 1);
          crunch(0.74, 0.5, 0.155);
        } else if (['plunge', 'q', 'w', 'e', 'f', 'blitz'].includes(o.id)) {
          slice(6, 0.75, 0.7, -1);
          crunch(0.65);
          this.punch(0.23, 0.25);
          if (o.id === 'blitz') metal(1, 0.8, 0.61);
        } else if (o.g) n(1024, 43, 0.55, 0.46, 'noise', 0, 0.021, true);
        break;
      case 'hit':
        if (lock(0.061)) break;
        this.pan = (Math.random() - 0.5) * 0.47;
        metal(++this.chosen % 6, o.heavy ? 1.06 : 0.78, o.heavy ? 0.65 : 0.85);
        crunch(o.heavy ? 0.94 : 0.64, o.heavy ? 0.39 : 0.252);
        this.punch(0.18, 0.149);
        break;
      case 'kill':
        if (!lock(0.129)) {
          n(1321, 67, 0.44, 0.47, 'noise', 0.01, 0.014, true);
          rec('air10', 0.36, 0.58, 0.062);
        }
        break;
      case 'crossAir':
        slice(o.attack ? 4 : 7, 0.67, 0.98 + (o.i % 4) * 0.079, o.side,0,true);
        slice(o.attack ? 9 : 1, 0.44, 1.21, -o.side, 0.062,true);
        break;
      case 'cross':
        if (!o.miss && (o.i === 1 || o.i === 7)) effort();
      // fall through to the contact layers
      case 'counter':
      case 'deflect':
        this.punch(0.4, 0.37);
        this.pan = (o.side || 1) * 0.26;
        metal([0, 3, 2, 5, 1][((o.i ?? -1) + 1) % 5], 1.43, o.miss ? 0.61 : o.perfect ? 1.09 : 0.88);
        this.pan *= -1;
        metal(4, 0.72, 0.68, 0.031);
        slice(9, 0.66, 0.73, o.side || 1, 0.013,k==='cross');
        if(k!=='cross')crunch(o.miss ? 0.81 : 0.72, 0.3);
        break;
      case 'crossLost':
      case 'injury':
        if (o.guard) {
          metal(5, 1, 0.85);
          crunch(0.45);
        } else {
          crunch(0.95, 0.47);
          rec('hit2', 0.65, 0.47);
        }
        this.punch(0.31, 0.36);
        break;
      case 'guard':
      case 'raiseGuard':
        metal(1, 0.5, 0.86);
        slice(4, 0.38, 1.35);
        break;
      case 'plant':
        this.punch(.19,.23);
        metal(4,.89,.62);
        blast(.29,.77);
        break;
      case 'crossWon':
      case 'break':
      case 'sever':
      case 'win':
        this.punch(0.49, 0.68);
        blast(0.96, 1.16);
        metal(0, 1.08, 0.73, 0.052);
        slice(6, 0.86, 0.48, 1, 0.12);
        break;
      case 'perfect':
      case 'dash':
      case 'warp':
      case 'sidestep':
        slice(k === 'warp' ? 10 : 1, 0.83, k === 'dash' ? 1.15 : 0.58, o.side || -1);
        n(343, 42, 0.4, 0.54, 'noise', 0.04, 0.026, true);
        if (k === 'perfect') this.punch(0.41, 0.56);
        break;
      case 'step': {
        if(o.divine || lock(.109))break;
        this.foot*=-1;
        this.pan=.143*this.foot;
        let next=(this.stone+1+Math.floor(Math.random()*5))%6;
        this.stone=next;
        const speed=Math.max(0,Math.min(1,o.running||0));
        rec('stone'+next,.47+.19*speed,.893+.096*speed);
        break;
      }
      case 'jump':
        if(o.divine)rec('air7',.32,.63);
        else rec('stone6',.35,1.12);
        break;
      case 'footfall':
        if(o.divine)rec('air10',.4,.56);
        else{
          rec('stone7',.85,.92);
          rec('stone'+((this.stone+2)%6),.241,.84,.056);
        }
        break;
      case 'vault':
        shout(2, 1.13);
        this.punch(0.39, 0.48);
        slice(6, 0.83, 0.52);
        n(81, 882, 0.99, 0.33, 'noise', 0, 0.48, true);
        break;
      case 'skyHit':
        if (o.won && (o.count === 5 || o.count === 11)) shout(o.count === 5 ? 1 : 3, 0.92);
        if (o.won) metal(2, 0.48, 0.96 + o.count * 0.027, 0.061);
        else metal(4,.65,.68);
        break;
      case 'revival':
        this.punch(0.54, 0.54);
        metal(3, 0.83, 0.68);
        blast(0.86, 0.86);
        break;
      case 'gateHit':
        if (lock(0.18)) break;
        metal(2, 0.58, 0.65);
        n(210, 50, 0.18, 0.25, 'noise');
        break;
      case 'breach':
        this.punch(0.33, 0.4);
        metal(3, 0.62, 0.73);
        slice(6, 0.63, 1.12, 1, 0.15);
        n(150, 1250, 0.48, 0.27, 'noise', 0.1, 0.47, true);
        break;
      case 'unseal':
        n(73,325,.54,.21,'noise',0,.53,true);
        slice(6,.36,1.15);
        break;
      case 'receive':
        n(360,83,.61,.18,'noise',0,.36,true);
        metal(3,.27,.91,.021);
        this.punch(.26,.33);
        break;
      case 'ignite':
        n(122,37,1.46,.33,'sine',.41,.47);
        n(145,1200,1.76,.32,'noise',.24,.42,true);
        blast(.74,.81,.58);metal(3,.28,.73,.46);
        this.punch(.48,.62);
        break;
      case 'charged':
      case 'challenge':
      case 'revert':
      case 'transform':
      case 'descend':
        slice(10, 0.61, 0.52);
        n(89, 345, 1.2, 0.4, 'noise', 0, 0.48, true);
        n(40, 67, 1.53, 0.34, 'sine', 0, 0.42);
        if (k === 'transform') this.punch(0.37, 0.63);
        break;
      case 'meteor':
      case 'burn':
      case 'stomp':
      case 'eclipse':
      case 'phase':
      case 'ascend':
      case 'land':
        if (k === 'meteor' && !o.prime && lock(0.124)) break;
        if (k === 'meteor') {
          this.pan = Math.sin(o.x) * 0.45;
          blast(o.final ? 1.1 : o.prime ? 0.84 : 0.43, o.prime ? 1.04 : 0.54);
          this.punch(o.final ? 0.5 : 0.18, o.prime ? 0.54 : 0.18);
        } else {
          if(k==='eclipse'){
            blast(.68,.62,.13);metal(3,.36,.57,.077);
          }
          blast(0.94, 1.21);
          this.punch(0.39, 0.49);
        }
        break;
      case 'enemyArc':
      case 'shoot':
      case 'cast':
      case 'solar':
      case 'feather':
        if (!lock(0.085)) slice(7, k === 'enemyArc' ? 0.23 : 0.37, 0.94);
        break;
      case 'bossTell':
        n(153, 1811, 0.86, 0.43, 'noise', 0, 0.34, true);
        metal(3, 0.42, 0.56);
        if (o.move === 'eclipse') {
          this.punch(0.34, 0.68);
          n(49, 24, 1.78, 0.56, 'triangle', 0, 0.15);
          rec('air4', 0.65, 0.32, 0.12);
        }
        if (o.move === 'bells' || o.move === 'judgment')
          for (let i = 0; i < 4; i++) metal(2, 0.32, 0.52 + i * 0.122, i * 0.099);
        if (o.move === 'warp') {
          slice(6, 0.62, 1.48, o.side);
          slice(1, 0.73, 0.63, -o.side, 0.22);
        }
        break;
      case 'bossArc':
        slice(10, 1.08, 0.69, o.a?.side || 1);
        if (o.id === 'cleave' || o.id === 'warp') {
          slice(4, 0.76, 1.15, -o.a.side, 0.072);
          metal(1, 0.56, 1.17, 0.086);
        }
        if (o.id === 'lunge') {
          n(2352, 108, 0.39, 0.52, 'noise', 0, 0.065);
          metal(5, 0.89, 1.08);
        }
        if (o.id === 'bells') metal(3, 1.2, 0.39);
        if (o.id === 'bolts')
          for (let i = -1; i <= 1; i++) slice(7, 0.47, 0.87 + i * 0.14, i, 0.065 * (i + 1));
        crunch(0.61);
        break;
      case 'supernova':
        this.punch(0.53, 0.73);
        blast(1.18, 1.68);
        n(8200, 120, 1.41, 0.39, 'noise', 0.067, 0.038, true);
        n(94, 29, 2.27, 0.64, 'sine', 0.02, 0.01);
        break;
      case 'erase':
        n(420, 44, 2.77, 0.31, 'noise', 0, 0.05, true);
        for (let i = 0; i < 26; i++) {
          this.pan = Math.sin(i * 4.14) * 0.7;
          const delay = 0.044 * i + 0.0024 * i * i;
          n(3700 - 110 * i, 155 + i * 10, 0.086, 0.17 * (1 - i / 31), 'noise', delay, 0.002);
        }
        n(71, 24, 2.91, 0.26, 'sine', 0.07, 0.51);
        break;
      case 'fallThud':
        crunch(0.62, 0.61);
        n(85, 32, 0.78, 0.31, 'noise', 0, 0.02, true);
        break;
      case 'unarmed':
        this.pan = -0.26;
        metal(3, 0.68, 0.64);
        metal(1, 0.28, 0.71, 0.173);
        n(2743, 168, 0.23, 0.18, 'noise', 0.03, 0.009);
        break;
      case 'lose':
        blast(0.7, 1.4);
        break;
    }
  }
}
