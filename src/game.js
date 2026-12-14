import {advanceCharge,entranceLocked} from './charge.js';
import { brace,braceDuration,blastRange,attract } from './break.js';
import { defeat, sink } from './coda.js';
import { arrival, orbit, hitBeat, returnFlight, touchdown, beatCenter, beatPhase } from './duelsky.js';
import { rain, advanceMeteor } from './impact.js';
// Simulation is deterministic for a given sequence of inputs and random numbers.
// No browser or renderer dependencies. Units are metres, radians and seconds.
import {
  clamp,
  TAU,
  PI,
  lerp,
  smooth,
  damp,
  dist,
  diff,
  angle,
  rnd,
  height,
  foes,
  arena,
  course,
  span,
  trailStart,
} from './common.js';
export const chapters = [
  ['第一道裂口', 'gghghgghsgghhgsgghghsgghhsgg', 19, 24, '冲向金色界标　·　每次释放小技能积累一枚火种。'],
  ['天幕倾斜', 'shggfgsgfhgfshggfhggshsgfgghhgggss', 21, 26, '空中袭击来临。迎着弹道格反，或侧身闪开。'],
  [
    '重铠踏地',
    'ghbshfgmhsfghbmsgsgghbggfhhggbfghghsmhhg',
    23,
    28,
    '巨型黑甲出现。避开砸击，再追击暴露的侧翼。',
  ],
  [
    '毁灭的足音',
    'hsfbmghssbhfghsgbfsmgsghhgggfhmghgffshgggmbggsh',
    25,
    31,
    '术者开始封锁地面。用冲刺穿过怪群。',
  ],
  [
    '直面星神',
    'hsgmbhfsghbfmghssghfbmgghbfsggghmsbfghgghhhsgbmghggfgghg',
    28,
    34,
    '清除最后一股黑潮。纳努克正注视着你。',
  ],
];
const names = { h: 'hound', g: 'guard', s: 'spider', f: 'fly', b: 'brute', m: 'mage' };
export const difficulties = [
  ['旅人', 0.78, 0.57, 1.23],
  ['逐火', 1, 1, 1],
  ['无赦', 1.28, 1.46, 0.8],
];
import { deal, traits } from './blessings.js';
export { traits };
export const moves = {
  a: [0.345, 0.36, 31, 4.5, 1.39],
  b: [0.35, 0.34, 35, 4.7, 1.47],
  c: [0.415, 0.41, 45, 5.4, 0.83],
  d: [0.45, 0.45, 51, 4.9, 2.12],
  e: [0.605, 0.49, 83, 5.5, 1.6],
  rush: [0.38, 0.31, 66, 6.4, 1.16],
  plunge: [0.56, 0.51, 92, 6, PI],
  q: [0.61, 0.42, 151, 34, 0.94],
  w: [0.73, 0.36, 86, 8.4, PI],
  f: [0.78, 0.55, 137, 10, 1.16],
  star: [1.16, 0.555, 48, 148, PI],
  blitz: [0.86, 0.23, 102, 155, PI],
  end: [1.55, 0.59, 922, 155, PI],
  parry: [0.44, 0.18, 97, 7, PI],
};
export const skills = [
  ['创世', '天裁'],
  ['回旋', '焚诏'],
  ['裂地', '终击'],
  ['变身', '神厄'],
];
export const actions = {
  sweep: ['弧月横扫', '退出圆环，或在刃光触身时格反', 1.04, 0.69],
  drop: ['白昼坠击', '冲出落点，跳过后续冲击波', 1.61, 1.12],
  warp: ['瞬移挥斩', '注意白影落点，向侧后方闪避', 1.42, 0.73],
  lunge: ['贯星', '横向闪出冲锋路径', 1.18, 0.83],
  bolts: ['白色剑气', '侧移穿过刃间空隙，或正面格反', 1.03, 1.31],
  bells: ['引力脉冲', '跳过扩散的白色圆环', 1.16, 1.31],
  judgment: ['坠星', '远离地面的冲击区', 1.3, 1.19],
  cleave: ['十字切断', '闪出两条交叉的刃线', 1.07, 0.99],
  eclipse: ['白洞', '逆着引力跑出爆破圈', 3.68, 1.56],
};
const script = [
  ['bolts', 'warp', 'sweep', 'drop', 'lunge', 'bells', 'judgment'],
  ['warp', 'cleave', 'eclipse', 'judgment', 'drop', 'bolts', 'lunge', 'bells', 'sweep'],
  ['eclipse', 'warp', 'bolts', 'cleave', 'bells', 'warp', 'judgment', 'lunge', 'drop', 'sweep'],
];
export const baseCD = [5.5, 8, 10.5],
  godCD = [4.8, 7.4, 0];
const inPlay = (x) => x === 'wave' || x === 'boss' || x === 'breath';
const unit = (a, d) => [Math.sin(a) * d, -Math.cos(a) * d];
function bound(a, max = arena) {
  let d = Math.hypot(a.x, a.z);
  if (d > max) {
    a.x *= max / d;
    a.z *= max / d;
  }
}
function tick(o, fields, dt) {
  for (let i = 0; i < fields.length; i++) {
    const k = fields[i];
    o[k] = Math.max(0, o[k] - dt);
  }
}
function makePlayer() {
  return {
    x: 0,
    z: 9,
    y: 0,
    vy: 0,
    air: 0,
    glide: 0,
    sprint: 0,
    running: 0,
    yaw: 0,
    pitch: 0.046,
    hp: 200,
    max: 200,
    energy: 0,
    ruin: 0,
    ruinHits: 0,
    reprisal: 0,
    fury: 0,
    finish: false,
    god: 0, // Seconds left, independent of attack count.
    hover: 0,
    get divine() {
      return this.god > 0 || this.finish;
    },
    transform: 0,
    dashN: 2,
    dashMax: 2,
    dash: 0,
    dashVisual: 0,
    dashCD: 0,
    dashDir: 0,
    inv: 0,
    perfect: 0,
    cd: [0, 0, 0],
    hit: 0,
    brace: 0,
    guard: false,
    parry: 0,
    block: 0,
    step: 0,
    speed: 0,
    sway: 0,
    flight: 0,
    flowTime: 0,
    forward: 0,
    kx: 0,
    kz: 0,
    attack: null,
    combo: 0,
    gap: 0,
    chain: 0,
    best: 0,
    chainTime: 0,
    lock: null, manualLock:false, aimRest:0,
    queue: null,
    airLock: 0,
  };
}
export const validFullDeck = save => save.perfectMode===true && Array.isArray(save.boons)
  && save.boons.length===traits.length && traits.every((_,i)=>save.boons.includes(i));
export class Battle {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.difficulty = 1;
    this.auto = false;
    this.castCredit=0;
    this.menu();
  }
  menu() {
    this.state = 'menu';
    this.clock = 0;
    this.elapsed = 0;
    this.t = 0;
    this.stop = 0;
    this.slow = 0;
    this.p = makePlayer();
    this.p.z = 12;
    this.p.y = 1.73;
    this.p.pitch = 0.133;
    this.p.yaw = -0.32;
    this.mobs = [];
    this.zones = [];
    this.bullets = [];
    this.meteors = [];
    this.boons = [];
    this.perfectMode = false;
    this.ablaze=false;
    this.burnTick=0;
    this.ignitedAt=null;
    this.embers=0;
    this.summonCards = false;
    this.revived = false;
    this.shadow = 0;
    this.choices = [];
    this.swaps = [];
    this.reserve = [];
    this.road = null;
    this.wave = 0;
    this.boss = null;
    this.kills = 0;
    this.evades = 0;
    this.clash = null;
    this.clashes = 0;
    this.clashRounds=0;this.clashWins=0;this.runCasts=0;this.partialStats=false;
    this.fall = this.approach = this.airRecord = null;
    this.parries = 0;
    this.total = 0;
    this.nextId = 0;
    this.killingBlow=false;
    this.severed = false;
    this.nova = false;
    this.erase = false;
    this.knock = null;
    this.buzz = 0;
    this.dawn = 0;
    this.danger = 0;
    this.previewSword = null;
    this.lesson = null;
    this.practiceHits = 0;
    this.preview = this.add('boss', 0, -5);
    this.preview.face = 0;
    this.preview.born = 2;
    this.preview.y = 0.43;
    this.emit('clear', {});
  }
  set auto(v){
    this._auto=!!v;
    if(this.p && !this._auto && !this.p.manualLock && !this.clash && !this.fall)this.p.lock=null;
  }
  get auto(){return this._auto}
  get active() {
    return inPlay(this.state);
  }
  get godMax() {
    return this.has(2) ? 25 : 20;
  }
  get diff() {
    return difficulties[this.difficulty];
  }
  has(i) {
    return this.boons.includes(i);
  }
  enter(state) {
    this.state = state;
    this.clock = 0;
    this.emit('state', { state });
  }
  resetEntities() {
    this.mobs = [];
    this.boss = null;
    this.zones = [];
    this.bullets = [];
    this.meteors = [];
    this.emit('clear', {});
  }
  start(mode = 'story', difficulty = 1, save = null, perfectMode = false) {
    this.menu();
    this.difficulty = difficulty;
    this.mode = mode;
    this.ablaze=save?.ablaze===true;
    this.embers=this.ablaze?10:this.castCredit;
    if(this.ablaze)this.ignitedAt=-6;
    this.resetEntities();
    this.elapsed = 0;
    this.p.z = 9;
    this.p.yaw = 0;
    this.p.pitch = 0.02;
    this.perfectMode=save ? validFullDeck(save) : perfectMode===true;
    if(!save && this.perfectMode){
      this.boons=traits.map((_,index)=>index);
      this.enhance();
      this.summonCards=true;
    }
    if (save) {
      this.kills = save.kills;
      this.total = save.total;
      this.elapsed = save.elapsed;
      this.parries = save.parries;
      this.clashes = save.clashes ?? 0;
      this.clashRounds=save.clashRounds??0;this.clashWins=save.clashWins??0;this.runCasts=save.runCasts??0;
      this.partialStats=save.partialStats===true||save.clashRounds==null||save.runCasts==null;
      this.evades = save.evades;
      this.boons = [...save.boons];
      this.revived = !!save.revived;
      this.enhance();
      this.p.best = save.best;
      this.p.ruin = save.ruin ?? 0;
      this.p.ruinHits=Number.isInteger(save.ruinHits)?clamp(save.ruinHits,0,3):0;
      this.p.god = clamp(save.god ?? 0, 0, this.godMax);
      this.p.energy = this.p.god ? 0 : clamp(save.energy ?? 0, 0, 12);
      if (save.wave >= 5 && mode !== 'endless') this.descent();
      else this.begin(save.wave);
    } else if (mode === 'duel') {
      this.p.energy = 12;
      this.descent();
    } else if (mode === 'endless') {
      this.p.energy = 12;
      this.begin(0);
    } else {
      this.p.pitch = 0.4;
      this.enter('intro');
      this.emit('intro', {});
    }
    if (this.p.divine) this.p.hover = 0.86;
    this.p.y = height(this.p.x, this.p.z) + 1.71 + this.p.hover;
  }
  // A drill uses the normal combat simulation with a single selected action.
  // Restarting a drill never overwrites the campaign checkpoint.
  rehearse(lesson = 'cross', difficulty = 1, perfectMode=false) {
    this.start('duel', difficulty,null,perfectMode);
    this.mode = 'drill';
    this.saved = null;
    this.lesson = lesson;
    this.embers=lesson==='furnace'?9:0;
    this.skip();
    const a = this.boss,
      p = this.p;
    const d = lesson === 'cross' ? 4.7 : ['still','furnace'].includes(lesson) ? 10 : lesson === 'sweep' ? 5.5 : 13;
    Object.assign(a, {
      z: p.z - d,
      y: height(a.x, p.z - d),
      cd: 0.95,
      guardDelay: 0,
      turn: 1,
      evadeCd: 99,
    });
    p.pitch = 0.167;
    this.emit('notice', {
      text:
        lesson === 'furnace' ? '焚世试炼　·　释放第十次终结技'
          : lesson === 'still'
          ? '自由试招　·　火种自动充满'
          : lesson === 'cross'
            ? '点攻击起手，松开后按提示逐次点按'
            : '练习　·　' + actions[lesson][0],
    });
  }
  savePoint(w) {
    let { kills, total, parries, evades, difficulty, elapsed, mode, boons } = this;
    this.saved = {
      wave: w,
      kills,
      total,
      parries,
      evades,
      clashes: this.clashes,
      clashRounds:this.clashRounds,clashWins:this.clashWins,runCasts:this.runCasts,partialStats:this.partialStats,
      difficulty,
      elapsed,
      mode,
      boons: [...boons],
      perfectMode: this.perfectMode,
      ablaze: this.ablaze,
      revived: this.revived,
      best: this.p.best,
      energy: this.p.energy,
      ruin: this.p.ruin,
      ruinHits:this.p.ruinHits,
      god: this.p.god,
    };
    this.emit('save', this.saved);
  }
  retry() {
    if (this.mode === 'drill') {
      this.rehearse(this.lesson, this.difficulty,this.perfectMode);
      return;
    }
    let s = this.saved;
    if (s) this.start(s.mode, s.difficulty, s);
    else this.start(this.mode, this.difficulty,null,this.perfectMode);
  }
  enhance() {
    const p = this.p;
    p.max = 200 + (this.has(4) ? 60 : 0);
    p.hp = p.max;
    p.dashMax = p.dashN = this.has(5) ? 3 : 2;
  }
  redraw(i) {
    if (
      this.state !== 'boon' ||
      !Number.isInteger(i) ||
      i < 0 ||
      i > 2 ||
      this.swaps[i] ||
      !this.reserve.length
    )
      return false;
    this.choices[i] = this.reserve.pop();
    this.swaps[i] = true;
    return true;
  }
  choose(n) {
    if (this.state !== 'boon' || !this.choices.includes(n)) return;
    this.boons.push(n);
    this.enhance();
    this.begin(this.wave + 1);
  }
  gain(n) {
    let p = this.p;
    if (!p.divine && !p.transform) {
      let old = p.energy;
      p.energy = clamp(old + n, 0, 12);
      if (old < 12 && p.energy >= 12) this.emit('charged', {});
    }
  }
  rewardDefence(kind){
    const before=this.p.energy;
    this.gain(1);
    if(this.p.energy>before)this.emit('ember',{kind,count:this.p.energy});
  }
  heal(n) {
    this.p.hp = Math.min(this.p.hp + n, this.p.max);
  }
  begin(index) {
    const endless = this.mode === 'endless';
    const [name, pool, first, max, hint] = chapters[Math.min(4, index)];
    const through = this.road?.open && this.wave + 1 === index;
    this.wave = index;
    if (this.mode === 'story') {
      const start = trailStart(index),
        end = start - span,
        p = this.p;
      this.road = {
        start,
        end,
        gate: { x: course(end), z: end },
        front: 0,
        open: false,
        burst: 0,
        breach: 0,
        contactX: 0,
      };
      // Only entering from the title/checkpoint establishes a spawn point.
      // Crossing a seam keeps position, view, air velocity and sprint intact.
      if (!through) {
        p.z = start;
        p.x = course(start);
        p.y = height(p.x, p.z) + 1.71 + p.hover;
        p.yaw = index ? angle(p, { z: start - 27, x: course(start - 27) }) : 0;
        p.pitch = index ? 0.07 : 0.148;
      }
      p.lock = null;p.manualLock=false;
    }
    this.pool = pool + (endless && index > 4 ? 'gmbh'.repeat(Math.min(10, index - 4)) : '');
    this.waveTotal = this.pool.length;
    this.spawned = 0;
    this.cleared = 0;
    this.max = Math.min(36, max + (endless ? 2 : 0));
    this.spawnTimer = 2.32;
    this.column = this.p.yaw;
    this.savePoint(index);
    this.enter('wave');
    this.emit('chapter', {
      name: endless ? '不熄之潮' : name,
      hint: endless ? '本轮敌人强化 ' + Math.round(index * 12) + '%' : hint,
      index,
    });
    for (let j = 0; j < (this.road ? 10 + index : first); j++) this.spawn(j);
  }
  constrain(a) {
    if (!this.road) {
      bound(a, a === this.p ? arena : arena - 0.3);
      return;
    }
    const r = this.road,
      edge = a === this.p ? 46 : 54;
    const player = a === this.p;
    const stop =
      player && r.open && r.breach >= 0.68
        ? r.end - 3.9
        : r.end + (player ? 1.23 : Math.max(1.38, a.k.r + 0.75));
    if (player && !r.open && a.z < stop) {
      r.contactX = a.x;
      if (a.dash > 0) {
        a.dash = 0;
        r.burst = 1;
        this.emit('gateHit', { x: a.x, y: a.y, z: r.end });
      } else if (r.burst < 0.1) r.burst = 0.45;
    }
    a.z = clamp(a.z, stop, r.start + 11);
    a.x = clamp(a.x, course(a.z) - edge, course(a.z) + edge);
  }
  advanceFront(alive, dt) {
    const r = this.road;
    r.front = Math.max(r.front, r.start - this.p.z);
    this.spawnTimer -= dt;
    if (this.spawned >= this.waveTotal || alive >= this.max) return;
    // A reserve holds the next crest until the front reaches it.
    const gate = (this.spawned / this.waveTotal) * 65 - 9;
    if (r.front < gate || (this.spawnTimer > 0 && alive > 0)) return;
    const n = Math.min(8 + this.wave, this.max - alive, this.waveTotal - this.spawned);
    for (let i = 0; i < n; i++) this.spawn();
    this.spawnTimer = 1.34;
  }
  spawn(j = -1) {
    const p = this.p;
    if (this.road) {
      const r = this.road,
        i = this.spawned,
        rank = i / this.waveTotal;
      const z = Math.max(r.end + 2, r.start - 19 - 57 * rank + rnd(-3, 3));
      const sign = (i % 2) * 2 - 1,
        side = i % 4 !== 0 && i % 5 !== 1;
      const x = course(z) + sign * (side ? rnd(30, 42) : rnd(1, 11));
      const unit = this.add(names[this.pool[this.spawned++]], x, z);
      unit.falling = true;
      unit.post = z;
      unit.lane = course(z) + sign * rnd(1, 5);
      unit.pursuit = i < 5 || rank < 0.14;
      unit.scout = unit.pursuit;
      unit.face = PI - angle(unit, { x: unit.lane, z: z + 9 });
      this.emit('spawn', unit);
      return;
    }
    const r = rnd(61, 70.5);
    let a = this.column + (j >= 0 ? ((j % 3) - 1) * 0.32 + rnd(-0.116, 0.116) : rnd(-0.165, 0.165));
    let pos = { x: r * Math.sin(a), z: -r * Math.cos(a) };
    if (dist(pos, p) < 40) {
      pos.x *= -1;
      pos.z *= -1;
    }
    const unit = this.add(names[this.pool[this.spawned++]], pos.x, pos.z);
    unit.falling = true;
    this.emit('spawn', unit);
  }
  add(type, x, z) {
    const k = foes[type],
      scale = this.mode === 'endless' ? 1 + 0.12 * this.wave : 1;
    const hp = Math.round(
      k.hp * this.diff[1] * scale * (type === 'boss' ? 1 : 1.01 + Math.min(this.wave, 4) * 0.105),
    );
    const a = {
      id: ++this.nextId,
      type,
      x,
      z,
      y: height(x, z),
      k,
      seed: rnd(0, 10),
      hp,
      max: hp,
      step: rnd(0, 6),
      face: 0,
      cd: rnd(0.76, 1.56),
      born: 0,
      hit: 0,
      dead: 0,
      kx: 0,
      kz: 0,
      stun: 0,
      tell: 0,
      wind: 0,
      strike: 0,
      moving: 0,
      evadeCd: 4.7,
      drift: 0,
      dive: 0,
      side: Math.random() < 0.5 ? -1 : 1,
      phase: 1,
      move: null,
      guard: 0,
      clash: 0,
      clashCD: 0,
      guardDelay: 1.24,
      descent: 0,
      turn: 0,
      break: 0,
      blink: 0,
      leap: 0,
    };
    a.face = PI - angle(a, this.p);
    this.mobs.push(a);
    return a;
  }
  descent() {
    const walked = this.road?.open;
    this.resetEntities();
    this.road = null;
    this.wave = 5;
    const p = this.p;
    if (!walked) {
      p.x = 0;
      p.z = 11;
      p.y = height(0, 11) + 1.71;
      p.yaw = 0;
      p.pitch = 0.56;
      p.air = p.vy = p.glide = 0;
    }
    p.lock = null;p.manualLock=false;
    p.attack = null;
    p.queue = null;
    p.dash = p.dashVisual = 0;
    p.hp = p.max;
    if (this.mode !== 'story') p.energy = 12;
    p.reprisal = p.fury = 0;
    p.finish = false;
    if (this.mode !== 'story') p.god = 0;
    p.transform = 0;
    if (!walked) {
      p.hover = p.divine ? 0.86 : 0;
      p.y += p.hover;
    }
    p.cd = [0, 0, 0];
    p.dashN = p.dashMax;
    p.dashCD = 0;
    p.kx = p.kz = 0;
    p.inv = 0;
    this.savePoint(5);
    this.enter('descent');
    const b = this.add('boss', 0, -5);
    this.boss = b;
    this.approach = {
      x: p.x,
      z: p.z,
      yaw: angle(p, b),
      alt: height(b.x, b.z) + 13.7,
      cloud: height(b.x, b.z) + 31.4,
    };
    b.y = this.approach.cloud;
    b.born = 2;
    b.face = Math.atan2(p.x - b.x, p.z - b.z);
    b.cd = 1.27;
    this.emit('descend', b);
  }
  skip() {
    if (this.state === 'intro') {
      this.p.pitch = 0.034;
      this.begin(0);
      this.onEntrance?.();
    } else if (this.state === 'descent') {
      this.clock = 5.15;
      this.advanceStory(0);
    } else if (this.state === 'defeat') {
      this.enter('lost');
    } else if (this.state === 'ending') {
      this.dawn = 1;
      this.enter('won');
    }
  }
  advanceStory(dt) {
    const t = this.clock,
      p = this.p,
      b = this.boss;
    if (this.state === 'intro') {
      p.pitch = lerp(0.43, 0.034, smooth((t - 0.5) / 2.8));
      p.z = 12 - 3 * smooth(t / 3.35);
      p.y = height(0, p.z) + 1.71;
      if (t > 24.05) this.skip();
    } else if (this.state === 'descent') {
      arrival(this, dt);
    } else if (this.state === 'ending') {
      p.pitch = damp(p.pitch, 0.458 - .18 * smooth((t-3.01)/1.34), 3.7, dt);
      p.yaw += diff(0, p.yaw) * (1 - Math.exp(-4.2 * dt));
      this.dawn = smooth((t - 2.4) / 2.47);
      if (t >= 2.36 && !this.severed) {
        this.severed = true;
        this.emit('sever', { x: p.x, y: p.y + 4.26, z: p.z - 11.5 });
      }
      if (t > 3.13 && !this.nova) {
        this.nova = true;
        this.emit('supernova', p);
      }
      if (t > 4.34 && !this.erase) {
        this.erase = true;
        this.emit('erase', p);
      }
      if (t > 8.72) this.enter('won');
    } else if (
      this.state === 'breath' &&
      (this.road ? this.road.breach >= 1.18 && p.z <= this.road.end + 0.03 : t > 2.6) &&
      !this.meteors.length
    ) {
      if (this.wave === 4 && this.mode !== 'endless') {
        // The browser can cover the scene change; headless simulation stays immediate.
        if (this.beforeDescent) this.beforeDescent();
        else this.descent();
      }
      else if (!this.perfectMode && (this.wave === 1 || this.wave === 3) && this.boons.length < 2) {
        deal(this);
        this.enter('boon');
      } else this.begin(this.wave + 1);
    }
  }
  track(max = 92, cone = PI) {
    let best = null,
      least = 1e6,
      p = this.p;
    for (const a of this.mobs) {
      if (a.dead || a.hp <= 0) continue;
      const d = dist(p, a),
        t = Math.abs(diff(angle(p, a), p.yaw));
      if (t > cone || d > max + a.k.r) continue;
      let s = d * (1 + t * 0.45) + t * 2.2 - (a === p.lock ? 2 : 0);
      if (s < least) {
        best = a;
        least = s;
      }
    }
    return best;
  }
  command(key) {
    if (!this.active || this.fall) return;
    const p = this.p;
    if(entranceLocked(p))return;
    if (this.clash) {
      const d = this.clash;
      if ((key === 'atk' || key === 'guard') && !d.contact && !d.result && d.t > 0.025) {
        const offset = d.t - d.len * d.center;
        d.result =
          key !== d.need
            ? '错招'
            : offset < -d.window
              ? '过早'
              : offset > d.window * 0.63
                ? '过晚'
                : Math.abs(offset) < 0.061
                  ? '完美'
                  : '接招';
        d.won = d.result === '接招' || d.result === '完美';
      }
      if (d.sky || key !== 'dash' || p.dashN < 1 || p.finish) return;
      this.releaseClash('exit');
    }
    if (key === 'lock') {
      p.lock = p.lock ? null : this.track(130);
      p.manualLock=!!p.lock;
      if(!p.lock)p.aimRest=.8;
      this.emit('notice', { text: p.lock ? '锁定 · ' + p.lock.k.name : '自由视角' });
      return;
    }
    if (p.transform > 0 || p.finish) return;
    if (this.state === 'breath' && ['god', 'q', 'w', 'f'].includes(key)) return;
    if (key === 'god') {
      if (p.energy < 12 || p.god) return;
      p.energy = 0;
      p.transform = 1.46;
      p.god = this.godMax;
      p.finish = false;
      p.ruin = Math.min(7, p.ruin + 2 + (this.has(2) ? 2 : 0));
      if(p.ruin===7)p.ruinHits=0;
      p.inv = 2.3;
      p.attack = null;
      p.queue = null;
      p.cd = [0, 0, 0];
      p.dash = p.dashVisual = 0;
      p.guard = false;
      p.dashN = p.dashMax;
      if (this.has(0)) this.heal(p.max * 0.35);
      this.emit('transform', p);
      this.countUltimate();
      return;
    }
    if (key === 'jump' && !p.air && !p.vy && (!p.attack || 'abcde'.includes(p.attack.id))) {
      p.attack = null;
      p.vy = p.god ? 12.82 : 7.69;
      p.glide = 0;
      this.emit('jump', p);
      return;
    }
    if (key === 'dash') {
      if (p.dashN <= 0 || p.dash > 0.025 || p.attack?.id === 'end') return;
      const x = this.inputs?.x || 0,
        z = this.inputs?.z || 0;
      p.dashDir = p.yaw + Math.atan2(x, x === 0 && z === 0 ? -1 : z);
      p.inv = Math.max(0.315, p.inv);
      p.dash = 0.218;
      p.dashVisual = .54;
      p.perfect = 0.223;
      p.dashN--;
      p.attack = null;
      p.queue = null;
      p.brace = 0;
      if (p.dashCD <= 0) p.dashCD = this.has(5) ? 1.54 : 2.12;
      this.emit('dash', p);
      return;
    }
    if (key === 'guard') {
      if (p.brace || p.attack?.id === 'end' || p.dash) return;
      p.parry = 0.235;
      p.brace = 0.57;
      p.block = 0.31;
      p.attack = null;
      p.queue = null;
      this.emit('guard', p);
      return;
    }
    if (['atk', 'q', 'w', 'f'].includes(key)) {
      const j = ['q', 'w', 'f'].indexOf(key);
      if (j >= 0 && p.cd[j] > 0.24) return;
      if (j === 0 && p.god && !p.ruin && !p.attack) {
        this.emit('notice', { text: '毁伤不足　·　先用强化普攻或焚诏' });
        return;
      }
      if (!p.queue || key !== 'atk')
        p.queue = {
          key,
          time: key === 'atk' ? 0.24 : Math.max(0.47, (p.attack?.dur || 0) - (p.attack?.time || 0) + 0.12),
        };
    }
  }
  swing(key) {
    const p = this.p,
      g = p.divine;
    let id = key;
    if (key === 'atk') {
      if (!g && p.air > 0.32 && !p.airLock) {
        id = 'plunge';
        p.airLock = 0.74;
      } else if (p.dash > 0.02 || p.perfect > 0) {
        id = 'rush';
        p.dash = 0;
      } else {
        id = 'abcde'[p.combo];
        p.combo = (p.combo + 1) % 5;
      }
      p.gap = 1.07;
    } else if (key !== 'parry') {
      let i = ['q', 'w', 'f'].indexOf(key);
      if (p.cd[i] > 0) return false;
      if (g) id = ['star', 'blitz', 'end'][i];
      p.cd[i] = (g ? godCD : baseCD)[i] * (this.has(3) ? 0.72 : 1);
      if (id === 'star' && !p.ruin) {
        p.cd[0] = 0;
        return true;
      }
      if (id === 'end') {
        p.god = 0;
        p.inv = 1.85;
        p.finish = true;
      }

      if (id === 'blitz') p.inv = Math.max(0.15, p.inv);
    }
    const [len, at] = moves[id],
      dur = len * (g && key === 'atk' ? 1.21 : 1);
    p.attack = { id, dur, at, time: 0, hit: false, g, seq: Math.random() };
    p.guard = false;
    p.block = 0;
    if (id === 'plunge') p.vy = -5;
    if (g && p.air > 0.17) {
      p.glide = Math.max(0.66, len * 0.92);
      if (p.vy < 0) p.vy = Math.max(-0.26, p.vy * 0.095);
    }
    this.emit('swing', p.attack);
    return true;
  }
  stepPlayer(dt, input) {
    const p = this.p;
    tick(p, ['inv', 'perfect', 'dash', 'dashVisual', 'hit', 'brace', 'block', 'parry', 'chainTime', 'gap', 'airLock'], dt);
    p.glide = Math.max(0, p.glide - dt);
    if (!p.gap) p.combo = 0;
    if (p.chainTime === 0) p.chain = 0;
    if (p.dashN < p.dashMax) {
      p.dashCD = Math.max(0, p.dashCD - dt);
      if (!p.dashCD) {
        p.dashN++;
        if (p.dashN < p.dashMax) p.dashCD = this.has(5) ? 1.54 : 2.12;
      }
    } else p.dashCD = 0;
    for (let i = 0; i < 3; i++) p.cd[i] = Math.max(0, p.cd[i] - dt);
    if (p.reprisal > 0) {
      p.reprisal = Math.max(0, p.reprisal - dt);
      if (!p.reprisal) this.retaliate();
    }
    // Expiry schedules one finisher, allowing an in-flight strike to finish.
    // Movie, transformation, hit stop, clash and between-stage menus don't
    // advance the clock. The same time base is used by the cooldowns.
    if (p.god > 0 && !p.finish && this.state !== 'breath') {
      p.god = Math.max(0, p.god - dt);
      if (p.god <= 1e-7) {
        p.god = 0;
        p.finish = true;
        p.queue = null;
      }
    }
    if (p.finish && !p.attack) {
      p.queue = null;
      this.swing('f');
    }
    if (p.lock && (p.lock.dead || p.lock.hp <= 0)) {p.lock=null; p.manualLock=false}
    p.aimRest=Math.max(0,(p.aimRest||0)-dt);
    const x = input.x || 0,
      z = input.z || 0,
      d = Math.max(1, Math.hypot(x, z));
    if (p.queue) {
      if ((p.queue.time -= dt) < 0) p.queue = null;
    }
    // A follow-up consumes only recovery, never a pending damage event.
    // Keep the last pose until the next wind-up. Link conditions also cover
    // one-shot taps from the touchscreen buffered before the window opens.
    const old=p.attack;
    if(old && old.hit && !p.finish && !this.clash && !p.guard && !p.dash &&
      ['a','b','c','d','e','rush','q','w','f','plunge'].includes(old.id)){
      const k=p.queue?.key ?? (input.fire&&!input.guard?'atk':null);
      const ready=k==='atk' || (!!k && p.cd[['q','w','f'].indexOf(k)]<=0);
      old.link=ready;
      const cutoff=old.id==='e'||old.id==='f'||old.id==='plunge'?.798:
        old.id==='c'||old.id==='q'?.726:old.id==='w'?.682:.658;
      if(ready && old.time>=old.dur*cutoff && !(p.god&&k==='q'&&!p.ruin)){
        if(this.swing(k))p.queue=null;
      }
    }
    if (!p.attack && p.dash <= 0.07) {
      if (p.queue) {
        if (this.swing(p.queue.key)) p.queue = null;
      } else if (
        input.fire &&
        !input.guard &&
        p.block < 0.03 &&
        (p.air > 0.32 || p.vy <= 0) &&
        (!p.god || this.mobs.some((a) => !a.dead))
      )
        this.swing('atk');
    }
    const act = p.attack;
    // No passive camera tug on mouse. A touch drag temporarily overrides
    // steering. Manual lock always wins until the target dies or is released.
    const wants=!!((act&&!act.hit)||input.fire);
    let aim=p.lock || (this.auto && !p.aimRest && this.state!=='breath' ?
      this.track(wants?18:7.4, wants?(this.road?1.21:2.25):.8):null);
    p.assist=aim;
    if (aim) {
      const a = diff(angle(p, aim), p.yaw),
        D = dist(p, aim);
      const H = Math.min(aim.k.h * 0.65, aim.type === 'boss' ? 3.73-1.65*(aim.kneel||0) : 2.06);
      p.yaw += a * (1 - Math.exp(-dt * (p.lock ? 12 : wants?15:5)));
      p.pitch = damp(
        p.pitch,
        clamp(Math.atan2(aim.y + H - p.y, Math.max(3, D)), p.air > 0.46 ? -0.89 : -0.28, 0.67),
        6,
        dt,
      );
    }
    p.guard = !!(input.guard || p.block) && !p.attack && !p.dash;
    p.guardAge = p.guard ? (p.guardAge || 0) + dt : 0;
    p.rebound = Math.max(0, (p.rebound || 0) - dt * 4.8);
    const striding =
      !p.divine &&
      Math.hypot(x, z) > 0.83 &&
      !p.guard &&
      (!act || (this.road && z > 0.4 && act.id !== 'end')) &&
      !p.dash;
    p.sprint = striding ? Math.min(1, p.sprint + dt * 1.25) : Math.max(0, p.sprint - dt * 4);
    p.running = damp(p.running, input.run && striding ? 1 : smooth((p.sprint - 0.24) / 0.68), 13, dt);
    let speed =
      (p.divine ? 13.7 : 6.82) *
      (1 + 0.47 * p.running) *
      (p.guard ? 0.49 : act?.id === 'end' ? 0.085 : act ? (this.road && z > 0 ? 0.98 : 0.87) : 1);
    const ca = Math.cos(p.yaw),
      sa = Math.sin(p.yaw);
    let vx = ((sa * z + ca * x) * speed) / d,
      vz = ((-ca * z + sa * x) * speed) / d;
    if (p.dash) {
      [vx, vz] = unit(p.dashDir, p.divine ? 34 : 26.7);
    }
    p.speed = damp(p.speed, Math.min(1, Math.hypot(vx, vz) / 6.83), 12, dt);
    p.sway = damp(p.sway, x, 9, dt);
    p.forward = damp(p.forward, z, 11, dt);
    const flying = p.divine && !p.finish && !p.guard && !p.attack && !p.dash;
    p.flight = damp(p.flight, flying ? Math.min(1, Math.hypot(x, z)) : 0, flying ? 6.8 : 14.5, dt);
    p.flowTime += dt * (3.71 + 1.64 * p.flight);
    const stepOld = p.step;
    if (!p.divine) p.step += dt * p.speed * (10.5 + 3.4 * p.running);
    if (
      !p.divine &&
      !p.air &&
      !p.dash &&
      p.speed > 0.45 &&
      Math.floor(p.step / PI) > Math.floor(stepOld / PI)
    )
      this.emit('step', p);
    p.x += (vx + p.kx) * dt;
    p.z += (vz + p.kz) * dt;
    p.kx *= Math.exp(-10 * dt);
    p.kz *= Math.exp(-10 * dt);
    p.vy -= 19.5 * dt;
    if (p.god && p.glide > 0 && p.air > 0.0 && p.vy < 0) p.vy = Math.max(p.vy, -0.69);
    p.air += p.vy * dt;
    if (p.air < 0) {
      if (p.vy < -7) this.emit('footfall', p);
      p.air = p.vy = p.glide = 0;
    }
    if (act) {
      // Absorb the impulse in the sword arm, keep the feet and the view live.
      const resistance=act.pressure>0?Math.min(dt,act.pressure):0;
      act.pressure=Math.max(0,(act.pressure||0)-dt);
      act.time += dt-resistance*.39;
      const u = act.time / act.dur;
      if (!act.hit && u >= act.at) {
        act.hit = true;
        this.resolve(act);
      }
      if (this.clash) return;
      if (u >= 1) {
        p.attack = null;
        if (act.id === 'end' && p.divine) {
          p.god = 0;
          p.finish = false;
          p.energy = 0;
          p.queue = null;
          p.cd = [0, 0, 0];
          this.emit('revert', p);
        }
      }
    }
    for (const a of this.mobs) {
      if (a.dead || a.born < 0.41 || (p.dash && a !== this.boss)) continue;
      let d = dist(a, p) || 0.001,
        min = a === this.boss ? 4.48 : a.k.r + 0.84;
      if (d < min) {
        const push = (min - d) / d;
        p.x += (p.x - a.x) * push;
        p.z += (p.z - a.z) * push;
      }
    }
    this.constrain(p);
    p.hover = damp(p.hover, p.divine ? 0.86 + 0.05 * Math.sin(this.t * 2.9) : 0, p.divine ? 10.4 : 6.5, dt);
    const base = height(p.x, p.z),
      rise = p.hover;
    const support = p.divine
      ? 0.52 * base +
        0.12 *
          (height(p.x - 1.5, p.z) + height(p.x + 1.5, p.z) + height(p.x, p.z - 1.5) + height(p.x, p.z + 1.5))
      : base;
    p.y = damp(p.y, support + 1.71 + p.air + rise, p.divine && !p.air ? 12 : 25, dt);
  }
  blockStart(a, perfect = false) {
    const p = this.p;
    if (this.clash || !a || a.dead || a.stun || a.clashCD > 0 || this.state !== 'boss') return false;
    this.clash = {
      i: 0,
      t: 0,
      len: this.mode === 'drill' ? 1.06 : 0.865 - 0.037 * this.difficulty,
      need: perfect ? 'atk' : 'guard',
      results: [],
      result: '',
      won: false,
      window: this.mode === 'drill' ? 0.244 : [0.216, 0.171, 0.132][this.difficulty],
      contact: false,

      success: 0,
      perfect,
      side: a.side,
    };
    if (this.has(11)) this.clash.window *= 1.35;
    this.clash.center=beatCenter(this.clash);
    p.queue = p.attack = null;
    p.guard = false;
    p.block = p.parry = 0;
    p.inv = 0.51;
    p.dash = p.dashVisual = 0;
    this.clash.previousLock=p.lock===a && !!p.manualLock;
    p.lock = a;
    a.guard = 0;
    a.clashCD = 7.38;
    a.wind = a.strike = a.tell = 0;
    a.move = null;
    a.face = PI - angle(a, p);
    a.cd = 1.41;
    a.clash = a.side;
    a.bladeTime = 0;
    this.bullets = this.bullets.filter((b) => b.owner !== a);
    this.zones = this.zones.filter((q) => q.owner !== a || q.kind === 'ring');
    this.stop = 0.046;
    this.emit('cross', { side: a.side, a, i: -1, perfect });
    return true;
  }
  releaseClash(result) {
    const p = this.p,
      a = this.boss;
    p.manualLock=!!this.clash?.previousLock;
    p.lock=p.manualLock?a:null;
    this.clash = null;
    p.queue = p.attack = null;
    p.guard = false;
    if (!a) return;
    a.clash = a.strike = a.tell = 0;
    a.guard = 0;
    a.cd = 1.17;
    a.move = null;
    if(result==='win'||result==='lose'){this.clashRounds++;if(result==='win')this.clashWins++;}
    if (result === 'win') {
      this.clashes++;
      if (this.has(11)) p.cd = [0, 0, 0];
      p.inv = 0.67;
      // The winning riposte starts the break after damage. A swing
      // crossing the posture threshold already breaks him in hurt().
      this.slow = 0.32;
      this.emit('crossWon', a);
      this.hurt(a, p.god ? 525 : 318, 9, p);
      if (!a.dead && !a.stun) this.shatter(a);
    }
    if (result === 'lose') {
      p.inv = p.perfect = p.parry = 0;
      this.damage(29, a, false);
      this.emit('crossLost', a);
    }
  }
  duelBeat(dt, input) {
    const a = this.boss,
      p = this.p,
      d = this.clash;
    if (!a || a.dead || this.state !== 'boss') {
      this.releaseClash('cancel');
      return;
    }
    d.t += dt;
    if (d.sky) orbit(this, d, dt);
    p.yaw += diff(angle(p, a), p.yaw) * (1 - Math.exp(-dt * 19));
    p.pitch = damp(p.pitch, Math.atan2(a.y + 3.49 - p.y, dist(a, p)), 11, dt);
    p.inv = 0.49;
    if (!p.attack)
      p.attack = {
        id: d.side === 1 ? 'bindA' : 'bindB',
        time: 0,
        dur: d.len,
        at: 0.58,
        hit: false,
        g: !!p.god,
      };
    let u = beatPhase(d);
    p.attack.time = u*d.len;
    if (!d.rush && u > 0.338) {
      this.emit('crossAir', { i: d.i, side: d.side, attack: d.need === 'atk', a });
      d.rush = true;
    }
    a.clash = d.side;
    a.bladeTime = u;
    a.tell = smooth(u / 0.56) * (1 - smooth((u - 0.54) / 0.25));
    a.strike = Math.sin(PI * smooth((u - 0.54) / 0.46));
    if (!d.contact && d.t >= d.len*d.center && (d.result || d.t >= d.len*d.center + d.window*.63)) {
      d.contact = true;
      const precise = d.result === '完美',
        success = d.won;
      if (!d.result) d.result = '未出招';
      d.results.push(success);
      if (success) {
        d.success++;
        if (!d.sky) a.break += (precise ? 19 : 10)*this.breakMultiplier;
      }
      if (d.sky) hitBeat(this, d);
      this.stop = precise ? 0.063 : success ? 0.048 : 0.043;
      this.buzz = 0.147;
      this.buzzSide = d.side;
      p.attack.hit = true;
      this.emit('cross', { a, side: d.side, i: d.i, perfect: precise, miss: !success });
    }
    if (u >= 1) {
      p.attack = null;
      if (++d.i >= (d.sky ? 12 : 3)) {
        if (d.sky) {
          returnFlight(this, d);
          return;
        }
        this.releaseClash(d.success >= 2 ? 'win' : 'lose');
        return;
      }
      d.side *= -1;
      if (d.sky) {
        d.need = d.sequence[d.i];
        d.len =
          [1.13, 0.88, 0.76, 0.86, 0.69, 0.74, 0.86, 0.67, 0.76, 0.66, 0.625, 0.81][d.i] -
          0.039 * (this.difficulty - 1);
      } else {
        d.need = d.i === 1 ? (d.need === 'guard' ? 'atk' : 'guard') : a.side === 1 ? 'atk' : 'guard';
        d.len -= this.mode === 'drill' ? 0.06 : 0.079;
      }
      d.center=beatCenter(d);
      d.result = '';
      d.won = false;
      d.t = 0;
      d.contact = d.rush = false;
    }
  }
  sunWave(id,ruinStrike) {
    const p = this.p;
    const v = 26.4,
      yaw = p.yaw,
      [vx, vz] = unit(yaw, v),
      tilt = { a: -0.26, b: 0.34, c: 0.04, d: -0.18, e: 0.54, rush: 0.036 }[id] ?? 0.14;
    const wave = {
      x: p.x,
      z: p.z,
      y: p.y - 0.3,
      launch: p.y - 0.3,
      vx,
      vz,
      tilt,
      age: 0,
      owner: p,
      blade: true,
      golden: true,
      ruinStrike,
      hit: new Set(),
      width: id === 'e' ? 3.64 : 2.55,
      damage: id === 'e' ? 136 : 83,
    };
    this.bullets.push(wave);
    this.emit('solar', wave);
  }
  // A blade and its projectile share one credit; multi-target hits count once.
  creditRuin(strike){
    const p=this.p;
    if(!strike||strike.counted||!p.god||!p.divine)return;
    strike.counted=true;
    if(p.ruin>=7){p.ruinHits=0;return;}
    if(++p.ruinHits>=4){p.ruinHits=0;p.ruin=Math.min(7,p.ruin+1);}
  }
  retaliate() {
    const p = this.p;
    if (!p.fury) return;
    const m = 1 + 0.2 * p.fury;
    p.fury = p.reprisal = 0;
    let targets = this.mobs.filter((a) => !a.dead);
    for (const a of targets) {
      this.emit('feather', a);
      this.hurt(a, 76 * m, 8, p);
    }
    for (let i = 0; i < 4; i++) {
      targets = targets.filter((a) => !a.dead);
      if (!targets.length) break;
      const a = targets[Math.floor(Math.random() * targets.length)];
      this.emit('feather', a);
      this.hurt(a, 53 * m, 4, p);
    }
    this.emit('arc', { id: 'blitz', hits: targets.length, g: true });
    this.stop = Math.max(this.stop, 0.074);
  }
  resolve(act) {
    const p = this.p,
      { id, g } = act,
      [, , damage, R, cone] = moves[id];
    if (g && p.reprisal) this.retaliate();
    if (!this.active) return;
    if (!g && ['q', 'w', 'f'].includes(id) && this.state !== 'breath') this.gain(1);
    if (!g && id === 'q') {
      const primary = this.track(R, cone);
      let hits = 0;
      if (primary) {
        for (const a of this.mobs)
          if (!a.dead && dist(a, primary) < 5.54 + a.k.r) {
            this.hurt(a, a === primary ? damage : damage * 0.4, 7, p);
            hits++;
          }
        this.emit('blast', primary);
        if(this.boss)this.stop=.047;
        else act.pressure=.056;
      }
      this.emit('arc', { id, g, hits });
      return;
    }
    if (id === 'star') {
      const spent = Math.min(4, p.ruin);
      p.ruin -= spent;

      const targets = this.mobs.filter((a) => !a.dead);
      rain(this, spent, targets);
      if (spent === 4 && targets.length) {
        for (const a of targets) {
          this.hurt(a, Math.max(61, 428 / targets.length), 9, p);
          this.emit('feather', a);
        }
      }
      this.emit('arc', { id, g, hits: targets.length });
      return;
    }
    if (id === 'blitz') {
      const targets = this.mobs.filter((a) => !a.dead);
      p.ruin = Math.min(7, p.ruin + (this.boss&&targets.includes(this.boss)?2:targets.length));
      if(p.ruin===7)p.ruinHits=0;
      p.fury = 1;
      p.reprisal = 1.01;
      for (const a of targets) {
        a.cd = 0;
        if (a.wind > 0) a.wind = Math.min(0.52, a.wind);
      }
      this.emit('challenge', p);
      return;
    }
    const enhanced = g && ['a', 'b', 'c', 'd', 'e', 'rush', 'plunge', 'parry'].includes(id);
    const ruinStrike=enhanced&&id!=='parry'?{counted:false}:null;
    if (g && ('abcde'.includes(id) || id === 'rush')) this.sunWave(id,ruinStrike);
    const prime = enhanced ? this.track(R + 3.21, cone + 0.44) : null;
    let hits = 0;
    for (const a of this.mobs) {
      if (a.dead || a.born < 0.18) continue;
      const d = dist(p, a),
        extra = enhanced ? 3.21 : 0,
        alpha = Math.abs(diff(angle(p, a), p.yaw));
      if (d <= R + a.k.r + extra && alpha <= cone + (enhanced ? 0.44 : 0) + Math.min(0.45, a.k.r / d)) {
        if (
          a === this.boss &&
          !a.stun &&
          ('abcde'.includes(id) || id === 'rush' || id === 'parry') &&
          d <= 9.35
        ) {
          const clashWindow =
            ['sweep', 'warp', 'lunge', 'cleave'].includes(a.move) && a.wind > 0 && a.wind < 0.215;
          if ((a.guard > 0 || clashWindow) && this.blockStart(a, id === 'parry' || clashWindow)) {
            this.bullets = this.bullets.filter((q) => !q.golden || q.age > 0.03);
            return;
          }
        }
        if (a === this.boss && a.drift > 0.16 && ['a', 'b', 'c', 'd', 'e'].includes(id)) continue;
        const force = id === 'w' || id === 'parry' || id === 'e' || id === 'plunge' ? 10 : 3.5;
        const beforeDamage=this.total;
        this.hurt(
          a,
          damage * (enhanced ? (a === prime ? 3.05 : 1.87) : 1) * (id === 'rush' && this.has(5) ? 1.5 : 1),
          force,
          p,
        );
        if(this.total>beforeDamage)this.creditRuin(ruinStrike);
        hits++;
      }
    }

    if(hits){
      if(this.boss||id==='end'||id==='parry'){
        this.stop=Math.max(this.stop,id==='end'?.105:id==='parry'?.056:id==='f'||id==='e'?.054:.027);
      } else act.pressure=['f','e','plunge'].includes(id)?.071:.039;
    }
    this.emit('arc', { id, g, hits });
  }
  // The bank survives returning to the title, replacing a campaign and
  // swapping between modes. A checkpoint only remembers its own active fire.
  countUltimate() {
    this.runCasts++;
    if(this.ablaze)return;
    const lesson=this.mode==='drill';
    this.embers=Math.min(10,this.embers+1);
    if(this.embers===10){
      this.ablaze=true;
      this.ignitedAt=this.t;
      this.burnTick=0;
      this.emit('ignite',this.p);
    }
    if(lesson)return;
    this.castCredit=this.ablaze?0:this.embers;
    this.emit('bank',{count:this.castCredit});
    if(this.saved){
      this.saved.ablaze=this.ablaze;
      if(this.ablaze)this.emit('save',this.saved);
    }
  }
  get breakMultiplier(){return this.ablaze?1.20:1}
  get fireAge(){return this.ablaze?Math.max(0,this.t-this.ignitedAt):0}
  get heat(){
    if(!this.ablaze||['lost','won','menu','defeat'].includes(this.state))return 0;
    const fade=this.state==='ending'?1-smooth((this.clock-1.15)/1.24):1;
    return fade*smooth((this.fireAge-.041)/.427);
  }
  // No hit pause, camera impulse, energy, invincibility, chain or stun
  // from passive damage. Reuse the existing kill, phase and revival paths.
  burnStep(dt){
    if(!this.ablaze || (this.state!=='boss' && this.state!=='wave') ||
       this.clash||this.fall||this.p.transform)return;
    this.burnTick+=dt;
    while(this.burnTick>=1-1e-7){
      this.burnTick=Math.max(0,this.burnTick-1);
      for(const a of this.mobs){
        if(!a.dead && a.hp>0) this.hurt(a,a===this.boss?36:4,0,this.p,true);
      }
      if(this.state==='ending')return;
      // Self-burning stops at 20 HP, never heals a player already below it.
      if(this.p.hp>20){
        this.p.hp=Math.max(20,this.p.hp-1);
        this.emit('cinder',this.p);
      }
    }
  }
  hurt(a, n, force, from, passive=false) {
    if (a.dead || a.hp <= 0) return;
    const p = this.p,
      b = a.type === 'boss';
    const power =
      (this.has(1) ? 1.24 : 1) *
      (this.has(7) && a.hp < 0.4 * a.max ? 1.55 : 1) *
      (this.has(8) ? 1 + 0.02 * Math.min(15, p.chain) : 1) *
      (this.shadow > 0 ? 1.45 : 1);
    const baseAmount=n*power*(b && a.stun > 0 ? 1.53 : 1);
    const amount = passive ? n : Math.round(baseAmount * (this.ablaze?1.80:1));
    const floor = b
      ? a.phase === 1
        ? Math.floor(a.max * 0.672)
        : a.phase === 2
          ? Math.floor(a.max * 0.3)
          : 0
      : 0;
    const dmg = Math.min(a.hp - floor, amount);
    if (dmg <= 0) return;
    this.total += dmg;
    a.hp -= dmg;
    if (b && this.mode === 'drill' && a.hp <= floor) a.hp = a.max;
    if(!passive){
    a.hit = 0.131;
    p.chain++;
    p.chainTime = 2.92;
    p.best = Math.max(p.chain, p.best);
    const ang = angle(from, a);

    this.emit('hit', { a, dmg, meteor: !!from.impact, heavy: force > 7, crit: b && a.stun > 0 });
    if (!b) {
      const f = force * (a.type === 'brute' ? 0.27 : 1);
      [a.kx, a.kz] = unit(ang, f);
      if (f >= 8 && a.type !== 'brute') {
        a.wind = a.tell = 0;
        a.stun = 0.42;
        a.cd = 0.69;
      }
    } else {
      if (!a.stun) {
        a.break += Math.round(baseAmount) * 0.035 * this.breakMultiplier;
        if (a.break >= 100 && a.hp > 0) this.shatter(a);
      }
    }
    }
    if (a.hp > 0) return;
    a.dead = 0.0001;
    a.tell = a.wind = 0;
    this.kills++;
    this.cleared++;
    if (!passive && this.road && p.running > 0.49) {
      if (p.dashCD > 0) p.dashCD = Math.max(0.001, p.dashCD - 0.25);
    }
    if (p.lock === a) {p.lock=null;p.manualLock=false;}

    this.emit('kill', a);
    if (b) {
      p.inv = 8;
      this.killingBlow=p.attack?.id==='end';
      p.attack = null;
      p.god = p.transform = 0;
      p.finish = false;
      p.speed = 0;
      this.zones = [];
      this.bullets = [];
      this.meteors = [];
      this.slow = 0;
      this.stop = 0.14;
      this.enter('ending');
      this.emit('win', a);
    }
  }
  shatter(a) {
    a.break = 0;
    a.guard = a.descent = 0;
    this.zones = this.zones.filter((z) => z.owner !== a);
    this.bullets = this.bullets.filter((b) => b.owner !== a);
    a.wind = a.tell = a.strike = 0;
    a.stun = a.stunDuration = braceDuration;
    a.cd = braceDuration + .49;
    a.planted = false;
    a.bracePin=null;
    a.leap=0;
    a.kx=a.kz=0;
    brace(a,0);
    a.move = null;
    a.drift = a.dive = 0;
    this.emit('break', a);
  }
  damage(n, a, allow = true) {
    const p = this.p;
    if (!this.active || this.state === 'breath') return;
    if (p.inv > 0) {
      if (p.perfect) {
        p.perfect = 0;
        this.slow = 0.52;
        this.evades++;
        if (this.has(10)) {
          this.shadow = 5;
          p.dashN = Math.min(p.dashMax, p.dashN + 1);
          if (p.dashN === p.dashMax) p.dashCD = 0;
        }

        p.inv = 0.48;
        if (this.has(3)) p.cd = [0, 0, 0];
        this.emit('perfect', p);
        this.rewardDefence('dodge');
      }
      return;
    }
    const front = !a || Math.abs(diff(angle(p, a), p.yaw)) < 1.92;
    if (allow && front && p.parry > 0) {
      this.parries++;
      this.rewardDefence('parry');

      p.inv = 0.62;
      p.parry = 0;
      this.stop = 0.105;
      this.slow = 0.21;
      p.guard = false;
      if (a && a.k && !a.dead) {
        if (a === this.boss) {
          a.break += 29*this.breakMultiplier;
          if (a.break >= 100) this.shatter(a);
        } else {
          a.stun = 1.26;
          a.cd = 1.54;
        }
        if (dist(a, p) > 7) this.hurt(a, 84, 8, p);
      }
      if (a === this.boss && a && dist(a, p) <= 8.8 && this.blockStart(a, true)) return;
      this.swing('parry');
      this.emit('counter', p);
      return;
    }
    const guard = allow && front && p.guard;
    let d = n * this.diff[2] * (guard ? 0.23 : 1) * (p.god ? 0.48 : 1) * (this.has(4) ? 0.88 : 1);
    if (p.reprisal) d *= 0.60; // E grants 40% reduction during its existing active window
    p.hp = Math.max(0, p.hp - d);
    if (this.mode === 'drill') {
      if (!guard) this.practiceHits++;
      if (!p.hp) {
        p.hp = p.max;
        this.emit('notice', { text: '练习继续　·　生命已恢复' });
      }
    }
    p.hit = guard ? 0.132 : 0.36;
    p.inv = guard ? 0.24 : 0.48;
    if (!guard) p.chain = p.chainTime = 0;

    let dir = a ? angle(p, a) : p.yaw;
    [p.kx, p.kz] = unit(dir, guard ? -1 : -5.3);
    if (guard) p.rebound = 1;
    this.emit('injury', { dir, guard, d });
    this.mortal();
  }
  mortal() {
    const p=this.p;
    if (p.hp <= 0 && this.has(6) && !this.revived) {
      this.revived = true;
      p.hp = p.max * 0.5;
      p.inv = 3;
      p.hit = 0;
      p.kx = p.kz = 0;
      this.emit('revival', p);
      this.emit('notice', { text: '万敌 · 不死狮心　无敌 3 秒' });
      // A spent life remains spent when retrying this same checkpoint.
      if (this.saved) {
        this.saved.revived = true;
        this.emit('save', this.saved);
      }
      return;
    }
    if (p.hp <= 0) {
      defeat(this);
    }
  }
  shoot(a, rot = 0, speed = 10) {
    let yaw = angle(a, this.p) + rot,
      [vx, vz] = unit(yaw, speed);
    this.bullets.push({
      x: a.x,
      z: a.z,
      y: a.y + (a === this.boss ? 3.4 : 1.84),
      vx,
      vz,
      age: 0,
      owner: a,
      blade: a === this.boss,
      tilt: rot * 0.75 + 0.11 * a.side,
      damage: a === this.boss ? 17 : a.k.damage,
    });
    this.emit('shoot', a);
  }
  zone(kind, x, z, r, dur, n, owner, other = {}) {
    this.zones.push({ kind, x, z, r, life: dur, dur, n, owner, ...other });
  }
  hazards(dt) {
    const p = this.p;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      let b = this.bullets[i];
      if (!b) continue;
      b.age += dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (this.road && !this.road.open && b.z <= this.road.end) {
        this.road.burst = 1;
        this.road.contactX = b.x;
        this.emit('gateHit', { x: b.x, y: b.y, z: this.road.end });
        this.bullets.splice(i, 1);
        continue;
      }
      if (b.golden) {
        const u = b.age / 0.782,
          d = Math.hypot(b.vx, b.vz);
        b.y = lerp(b.launch, height(b.x, b.z) + 1.164, smooth(u * 1.7));
        for (const a of this.mobs) {
          if (a.dead || b.hit.has(a.id)) continue;
          const x = a.x - b.x,
            z = a.z - b.z;
          if (
            Math.abs(b.vx * x + b.vz * z) > d * (a.k.r + 0.47) ||
            Math.abs(b.vx * z - b.vz * x) > d * (a.k.r + b.width)
          )
            continue;
          b.hit.add(a.id);
          if (a.guard > 0 && a === this.boss) {
            this.emit('deflect', a);
            a.break += 5*this.breakMultiplier;
            continue;
          }
          const beforeDamage=this.total;
          this.hurt(a, b.damage * (this.has(9) ? 1.35 : 1), 4, p);
          if(this.total>beforeDamage)this.creditRuin(b.ruinStrike);
          if (!this.active) return;
        }
        if (u >= 1) this.bullets.splice(i, 1);
        continue;
      }
      b.y = damp(b.y, height(b.x, b.z) + 1.42, 2.5, dt);
      const d = Math.hypot(b.vx, b.vz) || 1,
        dx = p.x - b.x,
        dz = p.z - b.z;
      if (
        (b.blade
          ? Math.abs(dx * b.vx + dz * b.vz) < d * 0.71 && Math.abs(dz * b.vx - dx * b.vz) < d * 2.05
          : dist(b, p) < 1.14) &&
        p.air < 1.33
      ) {
        this.damage(b.damage, b.owner);
        this.emit('pop', b);
        this.bullets.splice(i, 1);
      } else if (b.age > 5) this.bullets.splice(i, 1);
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      let m = this.meteors[i];
      if (!m) continue;
      if (advanceMeteor(m, dt)) {
        this.meteors.splice(i, 1);
        this.emit('meteor', m);
        for (const a of this.mobs) {
          if (a.dead) continue;
          const r = dist(m, a),
            reach = m.impact + a.k.r;
          if (r >= reach) continue;
          const amp =
            (m.final ? 3.17 : m.prime ? 1.63 : 1) * (0.62 + 0.38 * smooth((reach - r) / (reach * 0.48)));
          this.hurt(a, (a === this.boss ? 39 : 93) * amp * (this.has(9) ? 1.45 : 1), m.prime ? 11 : 6, m);
          if (!this.active) return;
        }
      }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const q = this.zones[i];
      if (!q) continue;
      q.life -= dt;
      if(q.kind==='gravity'){
        const b=q.owner;
        if(!b || b.dead || b.stun || b.move!=='eclipse' || b!==this.boss){
          this.zones.splice(i,1);
          continue;
        }
        q.x=b.x; q.z=b.z;
        // One source of timing for visuals, countdown, interruption and damage.
        q.life=b.wind;
        if(q.life>0){
          attract(q,p,dt,this.difficulty);
          this.constrain(p);
        }
      }
      if (q.kind === 'ring') {
        q.r = (q.dur - q.life) * 11;
        if (!q.done && Math.abs(dist(p, q) - q.r) < 0.76) {
          if (p.air < 0.62) this.damage(q.n, q.owner, false);
          q.done = true;
        }
      }
      if (q.life > 0) continue;
      this.zones.splice(i, 1);
      if (q.kind === 'feather') {
        let found = 0;
        for (const a of this.mobs)
          if (!a.dead && dist(a, p) < q.r) {
            this.hurt(a, 37, 3, p);
            if (found++ < 4) this.emit('feather', a);
          }
      } else if (q.kind === 'fire' || q.kind === 'gravity') {
        const inside = dist(q,p)<q.r;
        if(inside) this.damage(q.n, q.owner, false);
        if(q.kind==='gravity'){
          q.y=height(q.x,q.z);
          q.inside=inside;
          this.emit('eclipse',q);
        } else this.emit('burn', q);
      } else if (q.kind === 'volley') {
        if (q.owner && !q.owner.dead && !q.owner.stun) {
          // Articulate each volley on its own release, even at low frame rates.
          q.owner.volley=.362;
          q.owner.recoilSide=q.rot ? -1 : 1;
          for (let j = -1; j <= 1; j++) this.shoot(q.owner, j * 0.63 + q.rot, 15.6);
        }
      } else if (q.kind === 'echo') this.zone('ring', q.x, q.z, 0, 5, 21, q.owner);
    }
  }
  mobAI(a, dt, d, yaw) {
    const k = a.k,
      p = this.p;
    if (this.road && !a.pursuit) {
      const dz = p.z - a.post;
      if (dz < 14 || d < 14 || a.hp < a.max) a.pursuit = true;
      else {
        const q = { x: a.lane, z: a.post + 5.1 },
          v = angle(a, q),
          D = dist(a, q);
        const drive = clamp((D - 1) / 3);
        a.face += diff(PI - v, a.face) * (1 - Math.exp(-dt * 18)) * drive;
        a.moving = damp(a.moving, drive, 9, dt);
        a.step += dt * 12 * a.moving;
        a.x += Math.sin(v) * dt * drive * 7.91;
        a.z -= Math.cos(v) * dt * drive * 7.91;
        return;
      }
    }
    let move = 0,
      strafe = 0;
    if (a.wind > 0) {
      a.wind = Math.max(0, a.wind - dt);
      a.tell = 1 - a.wind / k.wind;
      if (a.wind <= 0) {
        if (this.p.reprisal) this.p.fury++;
        a.strike = 1;
        a.tell = 0;
        a.cd = k.cd * rnd(0.82, 1.18);
        const arc = Math.abs(diff(yaw, a.aim));
        if (a.type === 'fly') {
          this.shoot(a, 0, 10.6);
          if (this.wave >= 3) {
            this.shoot(a, 0.24, 9.9);
            this.shoot(a, -0.24, 9.9);
          }
        } else if (a.type === 'mage') {
          this.emit('cast', a);
        } else {
          const lunge = a.type === 'hound' || a.type === 'spider';
          if (lunge) {
            [a.kx, a.kz] = unit(a.aim, 10);
            a.leap = 0.39;
          }
          if (d < k.reach + 0.63 && arc < (a.type === 'brute' ? 1.67 : 1.04)) this.damage(k.damage, a);
          if (a.type === 'brute') {
            this.zone('ring', a.x, a.z, 0, 1.18, 9, a);
            this.emit('stomp', a);
          }
          this.emit('enemyArc', a);
        }
      }
    } else if (a.strike < 0.21) {
      const ranged = a.type === 'fly' || a.type === 'mage';
      if (d <= k.reach && a.cd <= 0) {
        a.wind = k.wind;
        a.aim = yaw;
        this.emit('tell', a);
        if (a.type === 'mage') this.zone('fire', p.x, p.z, 3.25, k.wind, k.damage, a);
      } else {
        if (d > (ranged ? k.reach * 0.67 : k.reach * 0.74)) move = k.spd;
        else if (ranged && d < 6) move = -k.spd * 0.69;
        if ((ranged || a.type === 'spider') && d < 14) strafe = a.side * k.spd * 0.54;
        else if (!move) strafe = a.side * k.spd * 0.42;
      }
    }
    if (move > 0 && d > 13) {
      const slope = smooth((d - 13) / 23);
      move += slope * (a.falling ? 6.78 + 0.43 * a.seed : 4.79);
      strafe += a.side * slope * Math.cos(a.seed + this.t * 2.4) * 1.15;
    }
    if (this.road && a.pursuit && a.z - p.z > 8 && move > 0) {
      // Trailing units use the outer lane to overtake, instead of pulling
      // the player back to the previous ridge to hunt down a straggler.
      const rear = smooth((a.z - p.z - 8) / 14);
      move = Math.max(move, (p.divine ? 18.7 : 15.3) * rear);
      strafe += a.side * 2.2 * rear;
    }
    if (d < 16) a.falling = false;
    if (a.falling && move > 0 && k.spd < 4.4) move *= 1.079;
    a.moving = damp(a.moving, (Math.abs(move) + Math.abs(strafe)) / k.spd, 12, dt);
    a.step += dt * (5 + k.spd * 1.2) * a.moving;
    a.x += (Math.sin(yaw) * move + Math.cos(yaw) * strafe) * dt;
    a.z += (-Math.cos(yaw) * move + Math.sin(yaw) * strafe) * dt;
  }
  bossAI(a, dt, d, yaw) {
    const p = this.p,
      phase = a.hp <= a.max * 0.3 ? 3 : a.hp <= a.max * 0.672 ? 2 : 1;
    if (this.lesson === 'still'||this.lesson==='furnace') {
      a.moving = 0;
      a.face = PI - yaw;
      return;
    }
    if (this.mode === 'drill') {
      a.evadeCd = 99;
      if (this.lesson === 'cross') {
        a.clashCD = Math.min(a.clashCD, 0.82);
        a.guardDelay = 0;
      } else a.guardDelay = 99;
    }
    a.clashCD = Math.max(0, a.clashCD - dt);
    a.guardDelay = Math.max(0, a.guardDelay - dt);
    if (a.guard > 0) {
      a.guard = Math.max(0, a.guard - dt);
      a.moving = 0;
      a.face = PI - yaw;
      if (!a.guard) {
        a.guardDelay = 2.16;
        a.cd = 0.09;
      }
      return;
    }
    if (a.dive > 0) {
      a.dive = Math.max(0, a.dive - dt);
      const t = smooth(1 - a.dive / 0.316);
      a.x = lerp(a.originX, a.destX, t);
      a.z = lerp(a.originZ, a.destZ, t);
      a.leap = a.dive;
      return;
    }
    if (a.drift > 0) {
      a.drift = Math.max(0, a.drift - dt);
      const t = smooth(1 - a.drift / 0.46);
      a.x = lerp(a.originX, a.destX, t);
      a.z = lerp(a.originZ, a.destZ, t);
      a.leap = a.drift * 0.82;
      return;
    }
    a.evadeCd = Math.max(0, a.evadeCd - dt);
    if (phase > a.phase) {
      a.phase = phase;
      a.turn = 0;
      a.break = 0;
      a.wind = a.tell = 0;
      a.cd = 0.92;
      a.descent = 0;
      this.zones = this.zones.filter((z) => z.owner !== a);
      this.danger = phase === 2 ? 0.53 : 1;
      this.emit('phase', a);
    }
    if (a.wind > 0) {
      a.wind = Math.max(0, a.wind - dt);
      a.tell = 1 - a.wind / a.windMax;
      if (a.move === 'drop') {
        const s = smooth(a.tell / 0.5),
          h = smooth((a.tell - 0.56) / 0.44);
        a.descent = Math.max(0, (s - h) * 6.74);
        a.x = lerp(a.originX, a.destX, smooth(a.tell));
        a.z = lerp(a.originZ, a.destZ, smooth(a.tell));
      }
      // Arc around the player during the drawn volley. Integrate an eased
      // displacement so the last shot leaves from the visible release point.
      // Gravity, ring and cross telegraphs remain anchored to their centres.
      if(a.move==='bolts' && this.mode!=='drill'){
        const slide=3.87*a.side*(smooth(a.tell)-smooth(a.tell-dt/a.windMax));
        a.x+=Math.cos(yaw)*slide;
        a.z+=Math.sin(yaw)*slide;
        a.aim=angle(a,p);
        a.face+=diff(PI-a.aim,a.face)*(1-Math.exp(-14*dt));
        a.descent=.84*Math.sin(PI*smooth(a.tell));
      }
      if (a.move === 'warp' && !a.appeared && a.tell > 0.42) {
        this.emit('warp', a);
        a.x = a.destX;
        a.z = a.destZ;
        a.y = height(a.x, a.z);
        a.aim = angle(a, p);
        a.face = PI - a.aim;
        a.appeared = true;
        this.emit('warp', a);
      }
      a.moving = damp(a.moving, 0, 14, dt);
      if (a.wind === 0) {
        if (this.p.reprisal) this.p.fury++;
        a.strike = 1;
        a.tell = 0;
        let id = a.move;
        a.cd = actions[id][3] + 0.48 - (phase - 1) * 0.11;
        const dx = p.x - a.x,
          dz = p.z - a.z,
          cs = Math.cos(a.aim),
          sn = Math.sin(a.aim),
          u = dx * sn - dz * cs,
          v = dx * cs + dz * sn;
        if (id === 'drop') {
          a.y = height(a.x, a.z);
          a.descent = 0;
          this.emit('stomp', a);
          if (dist(p, a) < 6.24 && p.air < 1.69) this.damage(28, a, false);
          this.zone('ring', a.x, a.z, 0, 4, 15, a);
        }
        if (id === 'warp' && d <= 8.18 && u > 0 && Math.abs(v) < 4.16) this.damage(31, a);
        if (id === 'sweep' && d <= 7.42) this.damage(26, a);
        if (id === 'lunge') {
          if (u >= -1.1 && u < a.range + 1.3 && Math.abs(v) < 2.14) this.damage(28, a);
          const travel = Math.max(0, a.range - 7.04);
          a.originX = a.x;
          a.originZ = a.z;
          a.destX = a.x + sn * travel;
          a.destZ = a.z - cs * travel;
          a.dive = 0.316;
        }
        if (id === 'cleave' && (Math.abs(v) < 1.77 || Math.abs(u) < 1.77)) this.damage(31, a, false);
        if (id === 'bolts')
          for (let i = 0; i < phase + 1; i++)
            this.zone('volley', a.x, a.z, 0, 0.452 * i, 17, a, { rot: (i % 2) * 0.224 });
        if (id === 'bells') {
          this.zone('ring', a.x, a.z, 0, 5, 21, a);
          for (let j = 1; j < phase; j++) this.zone('echo', a.x, a.z, 0, 1.11 * j, 21, a);
        }
        this.emit('bossArc', { a, id });
      }
    } else if (a.strike < 0.13) {
      let list = script[phase - 1],
        id =
          this.mode === 'drill'
            ? this.lesson === 'cross'
              ? 'sweep'
              : this.lesson
            : list[a.turn % list.length];
      if (
        !a.guardDelay &&
        !a.clashCD &&
        a.cd > 0.102 &&
        p.attack &&
        !p.attack.hit &&
        d < 8.6 &&
        p.air < 1.7 &&
        ('abcde'.includes(p.attack.id) || p.attack.id === 'rush') &&
        a.turn > 0
      ) {
        a.guard = 0.516;
        a.guardDelay = 4.21;
        a.move = null;
        this.emit('raiseGuard', a);
        return;
      }
      if (a.evadeCd <= 0 && p.attack && d < 8.4 && a.cd > 0.09 && a.turn > 0) {
        // A visible sidestep with a short, interruptible recovery, not a teleport.
        const len = phase === 3 ? 6.55 : 4.92,
          side = a.side;
        let dest = { x: a.x + Math.cos(yaw) * len * side, z: a.z + Math.sin(yaw) * len * side };
        if (Math.hypot(dest.x, dest.z) > arena - 2) {
          dest.x = a.x - Math.cos(yaw) * len * side;
          dest.z = a.z - Math.sin(yaw) * len * side;
        }
        bound(dest, arena - 2);
        a.originX = a.x;
        a.originZ = a.z;
        a.destX = dest.x;
        a.destZ = dest.z;
        a.drift = 0.46;
        a.evadeCd = 7.05 - phase * 0.79;
        a.cd = Math.max(a.cd, 0.81);
        this.emit('sidestep', a);
        return;
      }
      if (a.cd <= 0 && !(id === 'sweep' && d > 6.45)) {
        if (id === 'drop') {
          const target = { x: p.x - Math.sin(yaw) * 2.7, z: p.z + Math.cos(yaw) * 2.7 };
          bound(target, arena - 1.5);
          a.originX = a.x;
          a.originZ = a.z;
          a.destX = target.x;
          a.destZ = target.z;
        }
        if (id === 'warp') {
          const turn = p.yaw + 1.12 * a.side;
          const [dx, dz] = unit(turn, 6.68),
            target = { x: p.x + dx, z: p.z + dz };
          if (Math.hypot(target.x, target.z) > arena - 1) {
            target.x = p.x - dx;
            target.z = p.z - dz;
          }
          bound(target, arena - 0.4);
          a.destX = target.x;
          a.destZ = target.z;
          a.appeared = false;
        }
        a.move = id;
        a.aim = yaw;
        a.range = Math.min(23, d + 2.4);
        a.wind = a.windMax = actions[id][2] - (phase - 1) * 0.052;
        a.turn++;
        a.side *= -1;
        if (id === 'judgment') {
          for (let i = 0; i < 4 + phase * 2; i++) {
            let [u, v] = unit((i * TAU) / (3 + phase * 2) + a.seed, i === 0 ? 0 : 6.28);
            this.zone('fire', p.x + u, p.z + v, 3.22, a.wind + i * 0.092, 24, a);
          }
        }
        if (id === 'eclipse') {
          this.zone('gravity',a.x,a.z,blastRange,a.wind,52,a);
        }
        this.emit('bossTell', a);
      } else {
        let f = d > 5.03 ? 1 : d < 4.47 ? -0.68 : 0,
          h = a.side * (phase === 3 ? 2.4 : 1.22);
        a.x += dt * (Math.sin(yaw) * f * 5.21 + Math.cos(yaw) * h);
        a.z += dt * (-Math.cos(yaw) * f * 5.21 + Math.sin(yaw) * h);
        a.step += dt * 5.6;
        a.moving = damp(a.moving, Math.max(0.24, Math.abs(f)), 9, dt);
      }
    }
  }
  stepEnemy(a, dt) {
    const p = this.p;
    if (a.dead) {
      a.dead += dt;
      a.x += a.kx * dt;
      a.z += a.kz * dt;
      a.kx *= Math.exp(-4 * dt);
      a.kz *= Math.exp(-4 * dt);
      if (a.type === 'fly' || a.type === 'mage') a.y -= dt * (4 + 5 * a.dead);
      else a.y -= dt * Math.max(0, a.dead - 0.29) * 2.42;
      return;
    }
    a.born += dt;
    tick(a, ['cd', 'hit', 'stun', 'leap'], dt);
    if(a === this.boss && a.stunDuration){
      const age = a.stunDuration-a.stun;
      brace(a,age);
      if(age>=.784&&!a.planted){
        a.planted=true;
        this.emit('plant',a);
      }
      if(!a.stun) a.stunDuration=0;
    }
    if(a.volley)a.volley=Math.max(0,a.volley-dt);
    a.strike = Math.max(0, a.strike - dt * (a === this.boss ? 2.12 : 3.11));
    if (a.born < 0.58) return;
    const d = dist(a, p),
      yaw = angle(a, p);
    if (!a.stun) {
      if (!a.wind && a.strike < 0.35) a.face += diff(PI - yaw, a.face) * (1 - Math.exp(-dt * 11));
      if (a === this.boss) this.bossAI(a, dt, d, yaw);
      else this.mobAI(a, dt, d, yaw);
    } else a.moving = 0;
    a.x += a.kx * dt;
    a.z += a.kz * dt;
    a.kx *= Math.exp(-8 * dt);
    a.kz *= Math.exp(-8 * dt);
    for (let b of this.mobs) {
      if (a === b || b.dead) continue;
      let dx = a.x - b.x,
        dz = a.z - b.z,
        min = (a.k.r + b.k.r) * 1.15,
        dd = dx * dx + dz * dz;
      if (dd < min * min) {
        let s = Math.sqrt(dd) || 0.001,
          f = ((min - s) / s) * Math.min(dt * 6, 1);
        a.x += dx * f;
        a.z += dz * f;
      }
    }
    this.constrain(a);
    a.y = damp(
      a.y,
      height(a.x, a.z) + a.descent + (a.leap ? 0.52 * Math.sin((PI * a.leap) / 0.39) : 0),
      19,
      dt,
    );
  }
  step(dt, input = {}) {
    this.inputs = input;
    if (this.state === 'boon' || this.state === 'lost' || this.state === 'won') return 0;
    if (this.state === 'defeat') return sink(this, dt);
    this.buzz = Math.max(0, this.buzz - dt);
    if (this.stop > 0) {
      this.stop = Math.max(0, this.stop - dt);
      return 0;
    }
    let p = this.p;
    if (this.fall) {
      this.elapsed += dt;
      this.t += dt;
      touchdown(this, dt);
      return dt;
    }
    if (this.clash) {
      this.t += dt * 0.56;
      this.elapsed += dt;
      this.duelBeat(dt, input);
      return dt * 0.86;
    }
    if (p.transform > 0) {
      p.transform = Math.max(0, p.transform - dt);
      this.t += dt * 0.38;
      let up = smooth((1 - p.transform / 1.46 - 0.14) / 0.68);
      const h = 0.86 * up;
      p.y += h - p.hover;
      p.hover = h;
      if (!p.transform) {
        this.emit('ascend', p);
        for (let a of this.mobs) if (!a.dead && dist(a, p) < 10) this.hurt(a, 88, 17, p);
      }
      return dt * 0.42;
    }
    let ds = dt * (this.slow > 0 ? 0.26 : p.attack?.id === 'end' ? 0.16 : 1);
    this.slow = Math.max(0, this.slow - dt);
    this.t += ds;
    this.clock += ds;
    if (this.road) {
      this.road.burst = Math.max(0, this.road.burst - 1.74 * ds);
      if (this.road.open) this.road.breach += ds;
    }
    if (this.state === 'menu') {
      this.preview.y = 0.32 + 0.33 * Math.sin(this.t);
      return ds;
    }
    if (!this.active || this.state === 'breath') {
      this.advanceStory(ds);
      if (this.state === 'ending' && this.boss) this.stepEnemy(this.boss, ds * 0.49);
      if (!this.active || this.clash) return ds;
    }
    this.elapsed += dt;
    if (this.shadow > 0) this.shadow = Math.max(0, this.shadow - dt);
    if (this.mode === 'drill') {
      if (!p.divine && !p.transform) p.energy = 12;
      for (let i = 0; i < 3; i++) p.cd[i] = Math.max(0, p.cd[i] - dt * 1.75);
    }
    this.burnStep(ds);
    if(!this.active)return ds;
    this.stepPlayer(dt, advanceCharge(p,dt,input));
    if (!this.active || this.clash) return ds;
    for (const a of this.mobs) {
      this.stepEnemy(a, ds);
      if (!this.active || this.clash) return ds;
    }
    this.mobs = this.mobs.filter((a) => a.dead < 0.646);
    this.hazards(ds);
    if (!this.active) return ds;
    if (this.state === 'wave') {
      let alive = this.mobs.reduce((s, a) => s + (!a.dead ? 1 : 0), 0);
      if (this.road && this.spawned < this.waveTotal) {
        this.advanceFront(alive, ds);
      } else if (this.spawned < this.waveTotal) {
        this.spawnTimer -= ds;
        if (alive < this.max && (this.spawnTimer <= 0 || (!alive && this.spawnTimer < 0.92))) {
          const n = Math.min(
            this.waveTotal - this.spawned,
            this.max - alive,
            6 + Math.min(5, Math.floor(this.wave / 2)),
          );
          this.column = p.yaw + (Math.random() > 0.5 ? 1 : -1) * rnd(0.33, 1.13);
          for (let i = 0; i < n; i++) this.spawn();
          this.spawnTimer = 1.92;
        }
      } else if (!alive) {
        if (this.road) {
          const r = this.road;
          r.open = true;
          r.breach = 0;
          r.gate = { x: course(r.end - 7), z: r.end - 7 };
          this.emit('breach', r);
        }
        this.zones = [];
        this.bullets = [];
        // Let scheduled impacts complete on this terrace before opening the next.
        // No new casts are queued between fronts. Attacks and traversal still work.
        p.queue = null;
        this.heal(35 * this.diff[3]);

        p.cd = [0, 0, 0];
        this.enter('breath');
        this.emit('rest', p);
      }
    }
    return ds;
  }
}
