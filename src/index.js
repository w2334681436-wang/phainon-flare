import {headMotion,startCharge,entranceLocked,entranceOpacity} from './charge.js';
import {MenuSound} from './menuSound.js';
import { titleScene } from './mantle.js';
import { frameFall } from './coda.js';
import { createStudio } from './studio.js';
import { Opening } from './opening.js';
import { Viewfinder, stillImage } from './photo.js';
import * as T from 'three';
import { clamp, damp, PI, TAU, smooth, dist, safeMouseDelta } from './common.js';
import { posePreview } from './codex.js';
import { lightRig } from './weather.js';

import { scenery } from './scenery.js';
import { legion } from './legion.js';
import { weapon } from './weapon.js';
import { haze } from './shape.js';
import { fx, grade } from './effects.js';
import { Hud } from './hud.js';
import { Overlay, store } from './ui.js';
import { Battle } from './game.js';
import { Score } from './audio.js';
const el = (id) => document.getElementById(id),
  loader = el('loader');
import {compactDisplay as compact, renderScale} from './quality.js';
const preferences = {
  sens: 100,
  quality: 0,
  contact: true,
  tracing: true,
  resolution: 100,
  msaa: true,
  debris: 100,
  bloom: 100,
  music: 72,
  foley: 91,
  voice: 67,
  effort: 32,
  sound: true,
  motion: true,
  lowHealth: true,
  shutter: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 38,
  light: true,
  fps: false,
  inputMode: 'auto',
  touch: compact,
  auto: compact,
  diff: 1,
  ...store.read('config', {}),
};
const opt = preferences;
if(!['auto','keyboard','touch'].includes(opt.inputMode))opt.inputMode='auto';
// A hybrid can have both a touchscreen and a mouse. Choose the primary
// pointer only for the first frame. Afterwards use deliberate activity.
let lastTouch=0, lastDevice=matchMedia('(pointer:fine)').matches?'keyboard':compact?'touch':'keyboard';
opt.touch=(opt.inputMode==='auto'?lastDevice:opt.inputMode)==='touch';
// A connected tablet can use two independent camera preferences.
function readAim(touch){
  const key=touch?'aimTouch':'aimKeyboard';
  return typeof opt[key]==='boolean' ? opt[key] : touch;
}
delete opt.assistCustom;
opt.auto=readAim(opt.touch);
for (const [k, fallback, min, max] of [
  ['quality', 0, 0, 3],
  ['resolution', 100, 50, 150],
  ['diff', 1, 0, 2],
  ['sens', 100, 1, 260],
  ['music', 72, 0, 100],
  ['foley', 91, 0, 100],
  ['voice', 67, 0, 100],
  ['effort', 32, 0, 100],
  ['debris', 100, 0, 200],
  ['shutter', 38, 0, 100],
  ['bloom', 100, 0, 200],
]) {
  const n = opt[k];
  if (!Number.isInteger(n) || n < min || n > max) opt[k] = fallback;
}
let ready = false,
  building = false;
// A renderer crash can happen before the first frame. Re-enter the same asset
// with a conservative initial framebuffer, leaving progress and audio intact.
function lowerGraphics(force = false) {
  opt.quality = force || opt.quality === 2 || opt.quality === 1 ? 1 : 2;
  opt.resolution = Math.min(opt.quality === 1 ? 76 : 100, opt.resolution);
  opt.msaa = false;
  store.write('config', opt);
}
if (location.hash === '#recover') lowerGraphics(true);
let interrupted = false,
  needsStill = false;

const dom = el('world'),
  canvas = el('hud'),
  app = el('app');
const keys = new Set(),
  pointers = new Map();
let dragging = null,
  stick = {},
  aim = {},
  mouse = false,
  right = false,
  locked = false,
  lockPending = false,
  lockRequestedAt = 0,
  nativeLocked = false,
  nativeButtons = 0,
  mousePoint = null,
  discardNextMouseDelta = true;
let shock = 0,
  zoom = 0,
  roll = 0,
  impact = 0;
let menuSound;
let music = new Score(),
  hud = new Hud(canvas),
  visual,
  renderer,
  sky,
  lightPass,
  showroom,
  studio,
  group,
  hand,
  post,
  camera,
  scene;
let ui,
  photo,
  last = 0,
  tickTime = 0,
  frames = 0,
  fps = 60,
  dpr = 1,
  perf = 1,
  clock = 0;
let baseW, baseH, pixelW, pixelH;
let bossTransition = null;
const fadeOutTime=.78, blackHold=.50, fadeInTime=.78, revealAt=fadeOutTime+blackHold;
const bossFade=document.createElement('div');
bossFade.id='bossFade';bossFade.setAttribute('aria-hidden','true');document.body.appendChild(bossFade);
const transitionLocked=()=>!!bossTransition?.cut;
// Isolated DOM status button: no changes to the canvas combat hitboxes.
const fireBadge=document.createElement('div');fireBadge.id='fireBadge';fireBadge.hidden=true;
fireBadge.innerHTML='<button type="button" aria-label="焚世增益，长按或按住 B 查看" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2c1 5 5 6 6 11 1 5-2 9-6 9s-8-3-8-7c0-3 2-5 4-7 0 4 2 5 3 3 1-2 0-5 1-9Z"/></svg></button><div class="fireDetail" hidden><b>焚世</b><span>攻击伤害 +80%</span><span>破韧效率 +20%</span><span>持续至本局结束</span><span>每秒自损1点，最低20生命</span><em></em></div>';
document.body.appendChild(fireBadge);
const fireButton=fireBadge.querySelector('button'),fireDetail=fireBadge.querySelector('.fireDetail');
let fireHold=null,firePointer=null;
function showFire(on){fireDetail.hidden=!on;fireButton.setAttribute('aria-expanded',String(on));}
function resetFire(){clearTimeout(fireHold);fireHold=null;firePointer=null;showFire(false);}
fireButton.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!fireBadge.hidden)showFire(true)});
fireButton.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')showFire(false)});
fireButton.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(e.pointerType==='mouse'){showFire(true);return;}resetFire();firePointer=e.pointerId;try{fireButton.setPointerCapture(e.pointerId)}catch{}fireHold=setTimeout(()=>{if(firePointer===e.pointerId&&!fireBadge.hidden)showFire(true)},350)});
for(const event of ['pointerup','pointercancel','lostpointercapture'])fireButton.addEventListener(event,e=>{e.stopPropagation();if(e.pointerType!=='mouse')resetFire()});
for(const event of ['mousedown','mouseup','click','contextmenu'])fireButton.addEventListener(event,e=>{e.stopPropagation();e.preventDefault()});
function syncFireBadge(){
  const a=hud.buffAnchor,visible=!!(a&&ui?.page==='play'&&game.ablaze&&!photo?.on&&!ui.rite&&!entranceLocked(game.p)&&!bossTransition);
  if(fireBadge.hidden!==!visible)fireBadge.hidden=!visible;
  if(!visible){if(!fireDetail.hidden||fireHold!==null)resetFire();return;}
  fireBadge.style.left=(a.x-a.size/2)+'px';fireBadge.style.top=(a.y-a.size/2)+'px';fireBadge.style.width=a.size+'px';fireBadge.style.height=a.size+'px';
  fireBadge.classList.toggle('above',a.y>innerHeight*.55);fireBadge.classList.toggle('alignRight',a.x>innerWidth*.5);
  fireBadge.classList.toggle('protected',game.p.hp<=20);
  const status=game.p.hp<=20?'灼烧保护已生效':'自身灼烧进行中';if(fireDetail.lastElementChild.textContent!==status)fireDetail.lastElementChild.textContent=status;
}
const game = new Battle(event);
// Presentation-only hook: the deterministic battle can also run without a DOM.
game.onEntrance = () => { startCharge(game.p);clearInput();syncEntrance(); };
game.beforeDescent = () => {
  if (bossTransition) return;
  bossTransition = {age:0, cut:false, started:false};
  // Do not release movement, camera, attack or touch during the fade-out.
  music.restSong(fadeOutTime);
};
const opening = new Opening(
  () => {
    if (game.state !== 'intro') return;
    clearInput();
    music.set(opt.sound);
    game.skip();
    last = 0;
    if (ui.page === 'play') {
      draw(0, 0);
      music.step(game, true);
    }
  },
  () => (last = 0),
  () => ready && !interrupted,
);
function event(type, object) {
  if (!ui) return;
  if (type === 'intro') {
    opening.start(opt);
    return;
  }
  if (type === 'clear') {
    opening.close();
    if (!bossTransition?.cut || game.state === 'menu') {
      bossTransition = null;game.transitionLock=false;bossFade.style.opacity='0';
    }
    music.rewind();
  }
  if(type==='bank'){
    if(!store.write('sunrise',object.count))ui.local=false;
    return;
  }
  if(type==='ignite'){shock=.89;impact=.94;zoom=8.1;}
  if (type === 'save') {
    if (object.mode === 'story') {
      ui.saved = object;
      ui.local = store.write('save', object);
    }
    return;
  }
  if (type === 'state') {
    if (object.state !== 'intro' && opening.active && !opening.phase) opening.close();
    ui.state(object.state);
    if (object.state === 'boon' && !document.hidden) music.step(game, true, true);
    return;
  }
  if (type === 'clear') {
    roll = zoom = shock = impact = 0;
    haze.fault.value = haze.execution.value = haze.inferno.value = 0;
  }
  if (type === 'hit') {
    shock = Math.max(shock, object.heavy ? 0.88 : 0.51);
    impact = 0.86;
    zoom = Math.max(zoom, object.heavy ? 4.7 : 2.5);
  }
  if (type === 'swing') {
    roll = (['a', 'c', 'w', 'q'].includes(object.id) ? 1 : -1) * 0.045;
  }
  if (type === 'arc') {
    roll = -hud.sign * 0.062;
    if (object.g && ['end', 'blitz'].includes(object.id)) {
      haze.fault.value = 1;
      haze.execution.value = object.id === 'end' ? 1 : 0.73;
    }
    if (object.id === 'star') {
      haze.stormYaw.value=game.p.yaw;
      shock=Math.max(shock,.7);impact=Math.max(impact,.54);zoom=Math.max(zoom,4.25);
    }
    if (['end', 'plunge', 'f', 'e'].includes(object.id)) {
      shock = object.id === 'end' ? 1.47 : 0.87;
      zoom = 6;
      impact = 1;
    }
  }
  if(type==='plant'){shock=Math.max(shock,.59);zoom=Math.max(zoom,2.56)}
  if (type === 'meteor') {
    const cover = clamp(1 - dist(game.p, object) / 29);
    shock = Math.max(shock, (object.final ? 1.21 : object.prime ? 0.69 : 0.354) * cover);
    if (object.prime) {
      zoom = Math.max(zoom, 3.18 * cover);
      impact = Math.max(impact, 0.54 * cover);
    }
  }
  if (['ascend', 'land', 'win', 'break', 'eclipse', 'phase', 'counter', 'injury', 'sever'].includes(type)) {
    shock = 1;
    impact = 1;
    zoom = 5.1;
  }
  if (type === 'cross' || type === 'deflect') {
    shock = object.perfect ? 1.14 : 0.78;
    impact = 0.84;
    roll = (object.side || 1) * 0.045;
    zoom = 3.8;
  }
  if (type === 'crossWon' || type === 'stomp') {
    shock = 0.88;
    impact = 0.67;
    zoom = 4.27;
  }
  if (type === 'footfall' && opt.motion) {
    shock = 0.23;
    zoom = 0.73;
  }
  if (type === 'challenge') haze.fault.value = 0.86;
  if (type === 'swing' && object.id === 'star') haze.stormYaw.value = game.p.yaw;
  if (type === 'vault') {
    zoom = 13.2;
    shock = 0.48;
  }
  if (type === 'skyHit') {
    roll = 0.057 * object.side;
    impact = 0.75;
  }
  if (type === 'dash') zoom = 1.18;
  visual?.event(type, object, game);
  hud.event(type, object, game);
  music.event(type, object);
}
function syncEntrance(){
  const opacity=ui?.page==='play'?entranceOpacity(game.p):1;
  canvas.style.opacity=String(opacity);
  const pause=app.querySelector('#pause');
  if(pause){pause.style.opacity=String(opacity);pause.style.pointerEvents=opacity<1?'none':'';}
}
function clearInput() {
  resetFire();
  keys.clear();
  pointers.clear();
  stick = {};
  aim = {};
  mouse = right = false;
  nativeButtons=0;
  dragging = null;
  mousePoint = null;
  discardNextMouseDelta = true;
}
function release(keepSong = false) {
  clearInput();
  if (!keepSong) music.set(opt.sound, true);
  if (document.pointerLockElement) document.exitPointerLock?.();
  window.FlareMouse?.capture(false);
  lockPending=false;
}
function lock() {
  if (locked || opt.touch || (lockPending&&performance.now()-lockRequestedAt<1000)) return;
  try {
    lockPending = true;lockRequestedAt=performance.now();
    if(window.FlareMouse){window.FlareMouse.capture(true);return;}
    if(!canvas.requestPointerLock){lockPending=false;return;}
    let result = canvas.requestPointerLock();
    if (result?.catch)
      result.catch(() => {
        lockPending = false;mousePoint=null;discardNextMouseDelta=false;
      });
  } catch {
    lockPending = false;mousePoint=null;discardNextMouseDelta=false;
  }
}
function capture(film = false) {
  clearInput();
  music.init();
  music.set(opt.sound);
  // A menu click on a tablet can come from either device. Acquire
  // pointer lock on the first playfield mouse click on hybrid hardware.
  if(!film && !opt.touch)lock();
}
function fullscreen() {
  const document = window.frameElement?.id === 'wideGame' ? window.parent.document : window.document;
  try {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      let q =
        document.documentElement.requestFullscreen?.() ||
        document.documentElement.webkitRequestFullscreen?.();
      q?.catch?.(() => {});
    }
  } catch {}
}
let adjust;
function change(id) {
  if(id==='auto')opt[opt.touch?'aimTouch':'aimKeyboard']=opt.auto;
  music.voice = opt.voice / 100;
  music.effort = opt.effort / 100;
  if (!opt.foley || id === 'voice' || id === 'effort') music.cancelDemo();
  if (id === 'playCry' || id === 'playEffort') {
    const synth = id === 'playEffort';
    if (!opt.sound || !(synth ? opt.effort : opt.voice) || !opt.foley) return;
    music.init();
    music.sampleCry(synth);
    return;
  }
  if (id === 'music' || id === 'foley') music.mix(opt.music, opt.foley);
  if(['music','foley','sound'].includes(id))menuSound?.sync();
  if (id === 'resolution') {
    clearTimeout(adjust);
    adjust = setTimeout(resize, 130);
  }
  game.auto = opt.auto;
  store.write('config', opt);
  if (id === 'sound') {
    music.init();
    music.set(opt.sound);
    if(opt.sound)menuSound?.click('sound');
  }
  if (id === 'quality' || id === 'touch' || id === 'msaa' || id === 'contact') {
    perf = 1;
    resize();
  }
}
function resize() {
  const w = window.innerWidth,
    h = window.innerHeight;
  if (!renderer || !w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const resized = w !== baseW || h !== baseH;
  baseW = w;
  baseH = h;
  dpr = renderScale(w,h,opt,renderer.capabilities.maxTextureSize,perf);
  pixelW = Math.max(2, Math.round(w * dpr));
  pixelH = Math.max(2, Math.round(h * dpr));
  renderer.setSize(pixelW, pixelH, false);
  post.resize(
    pixelW,
    pixelH,
    opt.msaa && (opt.quality === 3 || (!compact && opt.quality === 0 && perf > 0.94)),
    opt.quality === 3 && opt.contact,
  );
  hud.resize(w, h, opt);
  hud.top = parseFloat(getComputedStyle(app).paddingTop) || 0;
  if (resized) clearInput();
  needsStill = true;
}
function lookMouse(dx,dy){
  if(discardNextMouseDelta){discardNextMouseDelta=false;return;}
  const delta=safeMouseDelta(dx,dy,opt.sens);
  if(delta)look(delta[0],delta[1]);
}
function look(dx, dy) {
  if (ui.rite || ui.page !== 'play' || !game.active || entranceLocked(game.p) || transitionLocked() || game.fall || game.clash?.sky) return;
  let p = game.p;
  if (p.lock) return;
  if(Math.abs(dx)+Math.abs(dy)>2) p.aimRest=.24;
  let coeff =
    ((opt.touch ? Math.min(0.0072, 3.91 / Math.max(innerWidth, innerHeight)) : 0.00244) * opt.sens) / 100;
  p.yaw += dx * coeff;
  p.pitch = clamp(p.pitch - dy * coeff, -1.13, 1.31);
}
const cmd = {
  KeyQ: 'q',
  KeyE: 'w',
  KeyF: 'f',
  KeyR: 'god',
  Space: 'jump',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyK: 'guard',
  KeyJ: 'atk',
  Tab: 'lock',
  KeyL: 'lock',
};
function input() {
  let x = +keys.has('KeyD') - keys.has('KeyA') + (stick.dx || 0),
    z = +keys.has('KeyW') - keys.has('KeyS') - (stick.dy || 0);
  let values = [...pointers.values()];
  return {
    x,
    z,
    run: keys.has('KeyX'),
    fire: mouse || keys.has('KeyJ') || values.includes('atk'),
    guard: right || keys.has('KeyK') || values.includes('guard'),
  };
}
function useDevice(device,manual=false) {
  if(!manual)lastDevice=device;
  const next=(opt.inputMode==='auto'?lastDevice:opt.inputMode)==='touch';
  const changed=opt.touch!==next;
  if(changed){
    clearInput();
    opt.touch=next;
    opt.auto=readAim(next);
    game.auto=opt.auto;
    if(next){if(document.pointerLockElement===canvas)document.exitPointerLock?.();window.FlareMouse?.capture(false);lockPending=false;}
    // Only the HUD needs a new layout. Reallocating render targets when
    // moving between cursor and touch is expensive on high-DPI tablets.
    if(ready){hud.resize(innerWidth,innerHeight,opt);needsStill=true}
  }
  if(manual)store.write('config',opt);
  if(changed||manual)ui.deviceLabels();
}
function controls() {
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'||e.pointerType==='pen'){
      lastTouch=performance.now();
      useDevice('touch');
    }else if(e.pointerType==='mouse'&&!e.sourceCapabilities?.firesTouchEvents)useDevice('keyboard');
  },true);
  // Ignore compatibility mouse events generated at the end of a tap.
  window.addEventListener('pointermove',e=>{
    if(opt.inputMode==='auto'&&opt.touch&&e.pointerType==='mouse'&&
      !pointers.size&&stick.id==null&&aim.id==null&&performance.now()-lastTouch>450&&
      !e.sourceCapabilities?.firesTouchEvents&&Math.abs(e.movementX)+Math.abs(e.movementY)>3)
        useDevice('keyboard');
  },true);
  document.addEventListener('pointerlockchange', () => {
    let was = locked;
    locked = nativeLocked||document.pointerLockElement === canvas;
    document.body.classList.toggle('captured', locked);
    lockPending = false;
    mousePoint=null;discardNextMouseDelta=true;
    if(locked)dragging=null;
    if (was && !locked && !opt.touch && ui.page === 'play'&&!ui.rite) ui.pause();
    if (document.pointerLockElement===canvas && (ui.page !== 'play'||opt.touch)) document.exitPointerLock?.();
  });
  document.addEventListener('pointerlockerror', () => {
    lockPending = false;mousePoint=null;discardNextMouseDelta=false;
  });
  // Native Android pointer capture is available on API 26+ even when WebView
  // cannot implement browser Pointer Lock. Keep touch and menu interactions separate.
  window.flareMouseCapture=(on)=>{
    const was=nativeLocked;nativeLocked=!!on;locked=nativeLocked||document.pointerLockElement===canvas;
    lockPending=false;mousePoint=null;discardNextMouseDelta=true;
    document.body.classList.toggle('captured',locked);
    if(!on&&was){clearInput();if(ui.page==='play'&&!opt.touch&&!ui.rite)ui.pause();}
    if(on&&(ui.page!=='play'||opt.touch))window.FlareMouse?.capture(false);
  };
  window.flareMouseInput=(dx,dy,buttons)=>{
    if(!nativeLocked||opt.touch||ui.page!=='play'||ui.rite)return;
    if(entranceLocked(game.p)||transitionLocked()||!game.active){nativeButtons=buttons;mouse=right=false;return;}
    // Relative deltas arrive once per Android display frame, not browser mouse events.
    lookMouse(dx,dy);
    const pressed=buttons&~nativeButtons;nativeButtons=buttons;
    mouse=!!(buttons&1);right=!!(buttons&2);
    if(pressed&1)game.command('atk');if(pressed&2)game.command('guard');if(pressed&4)game.command('lock');
  };
  window.addEventListener('keydown', (e) => {
    if(e.code==='KeyB'&&ui.page==='play'&&!fireBadge.hidden){e.preventDefault();showFire(true);return;}
    if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(cmd[e.code]||/^(Key[WASDXCP]|Digit[123]|Enter|Arrow.+)$/.test(e.code)))useDevice('keyboard');
    if(ui.rite){
      e.preventDefault();
      if(!e.repeat&&['Escape','Space','Enter'].includes(e.code))ui.rite.finish();
      return;
    }
    if (opening.active && game.state === 'intro') {
      e.preventDefault();
      if (!e.repeat) {
        if (['Escape', 'Space', 'Enter'].includes(e.code)) opening.skip();
        if (e.code === 'KeyP') opening.v.paused ? opening.play() : opening.hold();
      }
      return;
    }
    if (ui.page==='play' && (entranceLocked(game.p)||transitionLocked())) { e.preventDefault();return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ui.page === 'photo') {
      e.preventDefault();
      if (e.repeat) return;
      if (['Escape', 'KeyC', 'KeyP'].includes(e.code)) photo.close();
      if (e.code === 'KeyH') photo.toggle();
      return;
    }
    if (e.code === 'KeyC' && !e.repeat && (ui.page === 'play' || ui.page === 'pause')) {
      ui.pause();
      ui.click('photo');
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) ui.back();
      e.preventDefault();
      return;
    }
    if (ui.page === 'archive' && ['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      ui.click(e.code === 'ArrowRight' ? 'next' : 'prev');
      return;
    }
    if (ui.page === 'boon' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
      ui.click('boon' + game.choices[+e.code.slice(-1) - 1]);
      return;
    }
    if (ui.page === 'menu' && e.code === 'Enter' && document.activeElement === document.body) {
      ui.click('start');
      return;
    }
    if (ui.page !== 'play') return;
    if (e.code === 'KeyM') {
      opt.sound = !opt.sound;
      change('sound');
      return;
    }
    if (e.code === 'Enter' || (e.code === 'Space' && !game.active)) {
      game.skip();
      return;
    }
    if (e.code === 'KeyV') {
      fullscreen();
      return;
    }
    if (cmd[e.code] || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && cmd[e.code]) game.command(cmd[e.code]);
  });
  window.addEventListener('keyup', (e) => {keys.delete(e.code);if(e.code==='KeyB')showFire(false)});
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (ui.rite || ui.page !== 'play' || entranceLocked(game.p) || transitionLocked()) return;
    if(nativeLocked&&e.pointerType==='mouse')return;
    e.preventDefault();
    if (e.pointerType === 'touch' || e.pointerType === 'pen' || (opt.touch && e.button===0)) {
      if(e.pointerType!=='mouse'&&locked){
        const action=app.querySelector('#pause,#skip');
        const box=action?.getBoundingClientRect();
        if(box&&e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom){
          ui.click(action.dataset.a);return;
        }
      }
      if(!opt.touch)return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      const x = e.clientX,
        y = e.clientY,
        id = e.pointerId;
      if (!game.active) return;
      const hit = hud.buttons.find((b) => (x - b.x) ** 2 + (y - b.y) ** 2 < (b.r * 1.14) ** 2);
      if (hit) {
        pointers.set(id, hit.id);
        // The aiming thumb may remain held on the continuous attack button.
        if (hit.id === 'atk' && aim.id == null) aim = { id, x, y };
        game.command(hit.id);
        return;
      }
      if (x < innerWidth * 0.455 && stick.id == null) {
        stick = { id, x, y, dx: 0, dy: 0 };
      } else if (aim.id == null) aim = { id, x, y };
      return;
    }
    if (!locked) lock();
    if(locked){dragging=null;mousePoint=null;}
    else{dragging=e.pointerId;mousePoint={x:e.clientX,y:e.clientY};discardNextMouseDelta=false;}
    if (e.button === 0) {
      mouse = true;
      game.command('atk');
    }
    if (e.button === 2) {
      right = true;
      game.command('guard');
    }
    if (e.button === 1) game.command('lock');
  });
  document.addEventListener('mousemove', (e) => {
    if(locked&&!nativeLocked&&!opt.touch&&!e.sourceCapabilities?.firesTouchEvents)lookMouse(e.movementX,e.movementY);
  });
  window.addEventListener('pointermove', (e) => {
    let id = e.pointerId;
    // Without pointer lock, track this pointer's actual screen coordinates.
    // Do not reuse movementX, which can contain a stale jump after lock failure.
    if(e.pointerType==='mouse'&&!opt.touch&&!locked&&ui.page==='play'&&!ui.rite&&!e.sourceCapabilities?.firesTouchEvents){
      if(window.FlareMouse&&!entranceLocked(game.p)&&!transitionLocked())lock();
      if(lockPending){mousePoint={x:e.clientX,y:e.clientY};return;}
      if(!mousePoint){mousePoint={x:e.clientX,y:e.clientY};return;}
      const dx=e.clientX-mousePoint.x,dy=e.clientY-mousePoint.y;
      mousePoint={x:e.clientX,y:e.clientY};lookMouse(dx,dy);
      return;
    }
    if (id === stick.id) {
      let dx = e.clientX - stick.x,
        dy = e.clientY - stick.y,
        s = Math.max(hud.pad.r * 0.78, Math.hypot(dx, dy));
      stick.dx = dx / s;
      stick.dy = dy / s;
    }
    if (id === aim.id) {
      look(e.clientX - aim.x, e.clientY - aim.y);
      aim.x = e.clientX;
      aim.y = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerType === 'mouse'&&!nativeLocked) {
      if (e.button === 0) mouse = false;
      if (e.button === 2) right = false;
      if(e.buttons===0){dragging=null;mousePoint=null;}
    }
    if (stick.id === e.pointerId) stick = {};
    if (aim.id === e.pointerId) aim = {};
    pointers.delete(e.pointerId);
  };
  window.addEventListener('pointerup', up);
  canvas.addEventListener('lostpointercapture', up);
  window.addEventListener('mousedown', (e) => {
    if (nativeLocked || ui.rite || opt.touch || e.sourceCapabilities?.firesTouchEvents || ui.page !== 'play' || !locked || entranceLocked(game.p) || transitionLocked()) return;
    if (e.button === 0 && !mouse) {
      mouse = true;
      game.command('atk');
    }
    if (e.button === 2 && !right) {
      right = true;
      game.command('guard');
    }
  });
  window.addEventListener('pointercancel', up);
  window.addEventListener('mouseup', (e) => {
    if(nativeLocked)return;
    mouse=!!(e.buttons&1);right=!!(e.buttons&2);
    if(e.buttons===0){dragging=null;mousePoint=null;}
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (game.state === 'intro') opening.hold();
      else ui.pause();
      clearInput();
      if (game.state === 'boon' || ui.rite) music.set(opt.sound, true);
    } else if (game.state === 'boon' || ui.rite) {
      music.set(opt.sound);
    }
    last = 0;
  });
  window.addEventListener('blur', () => {
    if (game.state === 'intro') opening.hold();
    else ui.pause();
    clearInput();
  });
  window.addEventListener('resize', resize);
  dom.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    interrupted = true;
    ui.pause();
    lowerGraphics();
    fatal('图形渲染中断。已降低画质，重启后可从最近一波继续。');
    loader.style.pointerEvents = 'auto';
    const recover = document.createElement('button');
    recover.type = 'button';
    recover.className = 'ghost';
    recover.textContent = '重新启动';
    recover.onclick = () => location.reload();
    loader.append(recover);
  });
  dom.addEventListener('webglcontextrestored', () => location.reload());
}
function update(dt) {
  const st = game.state,
    menu = st === 'menu';
  if (ui.rite || (ui.page !== 'play' && !menu)) return 0;
  if (bossTransition) {
    const cut = bossTransition;
    cut.age += dt;
    if (!cut.cut && cut.age >= fadeOutTime) {
      // A fully opaque frame is rendered before we switch arenas.
      cut.age=fadeOutTime;cut.cut=true;game.transitionLock=true;
      clearInput();music.rewind();
    }
    if(cut.cut && !cut.started){
      if(cut.age<revealAt)return 0;
      // Start the existing descent animation together with the first reveal frame.
      cut.started=true;game.descent();
      dt=Math.min(dt,Math.max(0,cut.age-revealAt));
    }
    if (cut.age >= revealAt+fadeInTime) {
      bossTransition=null;game.transitionLock=false;clearInput();
    }
    // Before full black and throughout reveal, the simulation keeps running.
  }
  const p = game.p;
  if (menu) {
    let a = camera.aspect,
      pr = a < 1;
    p.yaw = pr ? 0 : -Math.min(0.416, a * 0.221) + Math.sin(clock * 0.23) * 0.014;
    p.pitch = pr ? -0.052 : 0.14 + Math.sin(clock * 0.55) * 0.008;
    p.z = pr ? 16 : 12.35;
    p.y = pr ? 1.05 : 1.66;
  }
  const inputFrame = entranceLocked(p)?{}:input();
  const turn = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
    up = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'));
  if (game.active && !entranceLocked(p) && !game.clash && !game.fall && (!p.lock || turn || up)) {
    if (turn || up) {p.lock = null;p.manualLock=false;p.aimRest=.26;}
    p.yaw += turn * dt * 2.6;
    p.pitch = clamp(p.pitch + up * dt * 1.73, -1.13, 1.31);
  }
  let remaining = dt,
    total = 0;
  while (remaining > 0.000001 && (ui.page === 'play' || game.state === 'menu')) {
    let step = Math.min(remaining, 1 / 90);
    remaining -= step;
    total += game.step(step, inputFrame);
  }
  if (ui.page === 'archive') posePreview(game, ui, camera.aspect, dt);
  clock += dt;
  return total;
}
let clashZoom = 0,
  clashShift = 0;
function draw(dt, ds) {
  if (game.state === 'menu' && ui.page !== 'archive' && !(__TEST__ && game.cover)) return;
  needsStill = false;
  const p = game.p,
    t = game.t,
    menu = game.state === 'menu',
    aspect = camera.aspect,
    act = p.attack;
  const motion = opt.motion ? 1 : 0;
  let holding = !!p.transform,
    forming = holding ? 1 - p.transform / 1.46 : 0;
  const strike = act ? Math.sin((PI * act.time) / act.dur) : 0;
  let god = p.divine ? (holding ? smooth(forming * 2) : 1) : 0;
  haze.time.value = t;
  haze.wild.value=menu?0:game.heat;
  haze.breakout.value=game.heat*(1-smooth((game.fireAge-.45)/1.02));
  haze.galleryLight.value = +(menu && ui.page==="archive");
  haze.ascension.value = forming;
  const progress = 1 - clamp(p.dash / 0.218),
    heading = p.dashDir - p.yaw;
  const surge = p.dash ? smooth(progress / 0.213) * (1 - smooth((progress - 0.457) / 0.543)) : 0;
  const rush =
    motion *
    (surge + (game.clash?.sky ? game.clash.zoom || 0 : 0) +
      (p.divine ? 0.096 : 0.061) * p.speed +
      0.49 * Math.exp(-Math.abs(forming - 0.54) * 17) * (holding ? 1 : 0));
  const speed = haze.velocity.value;
  speed.z = damp(speed.z, rush, rush > speed.z ? 47 : 16, dt);
  if (game.clash?.sky) { speed.x = 0; speed.y = 1; }
  if (p.dash) {
    speed.x = Math.sin(heading);
    speed.y = Math.cos(heading);
  }
  if (menu || photo?.on || !motion) speed.set(0, 0, 0);
  haze.sun.value = game.previewSword?.divine ? 1 : god;
  haze.danger.value = game.danger;
  let charging = act?.id === 'end' && !act.hit,
    raining = act?.id === 'star' || game.meteors.length > 0;
  haze.intensity.value = opt.light ? 1 : 0.28;
  haze.inferno.value = damp(haze.inferno.value, +raining, raining ? 8.1 : 3.68, dt);
  haze.execution.value = damp(haze.execution.value, 0, 6.21, dt);
  haze.fault.value = damp(
    haze.fault.value,
    charging ? 0.81 : p.reprisal ? 0.38 : 0,
    charging ? 8.11 : 4.45,
    dt,
  );
  // The enlarged Nanook composition is already set while the boss scene masks the sky.
  haze.revelation.value = game.wave===5 && game.mode!=='endless' ? 1 : 0;
  haze.singularity.value =
    game.state === 'descent'
      ? smooth((game.clock - 0.16) / 2.81)
      : game.state === 'boss'
        ? 1
        : game.state === 'ending'
          ? 1 - smooth(game.clock / 1.52)
          : 0;
  haze.descent.value = game.state === 'descent' ? 1 - smooth((game.clock - 2.9) / 2) : 0;
  haze.judgement.value = game.boss?.move === 'eclipse' ? game.boss.tell : 0;
  haze.flare.value = game.state === 'ending' ? Math.exp(-Math.abs(game.clock - 2.36) * 2) : 0;
  haze.dawn.value = game.dawn;
  shock = damp(shock, 0, 10, dt);
  zoom = damp(zoom, 0, 10, dt);
  impact = damp(impact, 0, 9, dt);
  roll = damp(roll, 0, 8, dt);
  let shake = motion * (shock * 0.026);
  let j = Math.sin(clock * 143),
    k = Math.cos(clock * 103);
  const sway = motion * p.speed * (p.divine ? 0 : 1);
  camera.position.set(
    p.x + shake * j + 0.038 * Math.cos(p.yaw) * Math.sin(0.5 * p.step) * sway,
    p.y + Math.cos(p.step) * (0.013 + 0.016 * p.running) * sway + shake * k,
    p.z + 0.038 * Math.sin(p.yaw) * Math.sin(0.5 * p.step) * sway,
  );
  clashZoom = damp(clashZoom, game.clash ? 1 : 0, game.clash ? 21 : 13, dt);
  const follow = game.clash ? Math.max(0, dist(p, game.boss) - 3.84) * (game.clash.sky ? 0.053 : 0.42) : 0;
  clashShift = damp(clashShift, follow, game.clash ? 17 : 11, dt);
  if (menu) clashZoom = clashShift = 0;
  if (clashShift > 0.0001 && motion) {
    const v = clashShift;
    camera.position.x += Math.sin(p.yaw) * v;
    camera.position.z -= Math.cos(p.yaw) * v;
  }
  const proximity = game.boss && game.state === 'boss' ? clamp((11 - dist(p, game.boss)) / 5) : 0;
  let casting = act?.id === 'star' ? 0.328 * Math.sin((PI * act.time) / act.dur) : 0;
  let bladeRoll = act ? Math.sin((act.time / act.dur) * TAU) * 0.032 : 0;
  let down =
    act && ['end', 'f', 'e', 'plunge'].includes(act.id) ? Math.sin((TAU * act.time) / act.dur) * 0.042 : 0;
  camera.rotation.set(
    p.pitch +
      (game.clash?.sky ? 0.112 * clashZoom : 0) +
      motion * (down + casting + 0.113 * Math.sin(PI * forming) * Math.sin(6.28 * forming)) +
      shake * j,
    -p.yaw + shake * k,
    (roll +
      (p.airRoll || 0) +
      bladeRoll -
      p.sway * 0.025 -
      0.066 * speed.z * speed.x +
      0.009 * sway * Math.sin(0.5 * p.step) +
      0.072 * Math.sin(PI * forming)) *
      motion +
      shake * j,
    'YXZ',
  );
  camera.fov =
    (menu ? (aspect < 1 ? 74 : 64) : aspect < 1 ? 80 : 67) +
    motion * (zoom - Math.sin(forming * PI) * 12 - strike * (act?.id === 'end' ? 14 : 2.5)) +
    motion * (p.airRise ? 10 * Math.sin(p.airRise * PI) : 0) +
    god * 3 +
    speed.z * 13.5 +
    motion * (p.running * 4.3 - (game.clash?.sky ? 1.5 : 6) * clashZoom) +
    proximity * 9;
  if (game.buzz > 0 && motion) {
    const u = 0.147 - game.buzz,
      amp = Math.exp(-20 * u) * game.buzzSide;
    camera.rotation.z += amp * 0.041 * Math.sin(125 * u);
    camera.rotation.x += amp * 0.026 * Math.sin(166 * u);
    camera.position.y += amp * 0.072 * Math.sin(142 * u);
    camera.fov -= 3.1 * amp * Math.sin(119 * u);
  }
  if(motion)headMotion(camera,p);
  if (game.state === 'defeat') frameFall(camera, game, motion);
  if (game.state === 'ending') {
    const n = Math.max(0, game.clock - 3.13);
    camera.fov += motion * (14 * Math.sin(Math.min(1, n / 0.92) * PI) + 5.4 * smooth((game.clock - 4) / 3));
    camera.rotation.z +=
      motion * (0.066 * Math.sin(23 * n) * Math.exp(-2.68 * n) + 0.202 * smooth((game.clock - 4.16) / 3.71));
  }
  if (photo?.on) {
    camera.rotation.y -= photo.turn;
    camera.rotation.x = clamp(camera.rotation.x + photo.tilt, -1.55, 1.55);
    camera.rotation.z += (photo.roll * PI) / 180;
    camera.fov = clamp((camera.fov * 100) / photo.zoom, 16, 103);
  }
  camera.updateProjectionMatrix();
  if(menu && ui.page==='archive'){
    // Off-centre projection keeps the model upright even on ultra-wide screens.
    camera.projectionMatrix.elements[8]=aspect<=1?0:-.358;
    camera.projectionMatrix.elements[9]=aspect<=1?-.462:-.04;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  camera.updateMatrixWorld();
  const units = game.mobs;
  if (game.state === 'ending' && game.boss?.dead >= 0.646) group([], t);
  else group(units, t);
  haze.worldFromRig.value.copy(camera.matrixWorld);
  if (menu && ui.page==='archive') {
    haze.fidelity.value=0;
    haze.keyLight.value.set(-.52,.71,.46).normalize();
    haze.fault.value=haze.execution.value=haze.inferno.value=0;
    haze.emitters?.value.forEach(e=>e.w=0);
    post.begin();
    studio(renderer,camera,t);
    renderer.render(showroom,camera);
  } else {
    sky(t, camera);
    visual.update(game, ds, camera, opt);
    lightPass(p, opt.quality, game.state, camera, opt.tracing);
    post.begin();
    renderer.render(scene, camera);
  }
  post.foreground();
  if (!photo?.on || photo.weapon) hand.draw(renderer, game, aspect, t, ds, impact, camera, motion);
  post.end(
    opt.light ? impact : 0,
    opt.quality !== 1 && (opt.quality !== 0 || perf >= 0.69) ? opt.bloom / 100 : 0,
    photo?.on ? photo.exposure / 100 : 1,
    game,
    opt,
    camera, photo?.on||ui.page!=='play'?0:dt,
  );
  hud.draw(game, camera, visual, opt, stick, dt, fps, !locked, photo?.on);
  syncEntrance();syncFireBadge();
  const fadeAge=bossTransition?.age??0;
  bossFade.style.opacity=String(bossTransition?smooth(fadeAge/fadeOutTime)*(1-smooth((fadeAge-revealAt)/fadeInTime)):0);
}
function frame(now) {
  if (game.state === 'menu' && ui.page !== 'archive') {
    last = 0;
    requestAnimationFrame(frame);
    return;
  }
  if (interrupted) return;
  if(ui.rite || (opening.active && opening.waiting)) {
    if (ui.rite && !document.hidden) music.step(game, true, true);
    last = 0;
    requestAnimationFrame(frame);
    return;
  }
  if (needsStill && !document.hidden && ui.page !== 'play' && game.state !== 'menu') {
    draw(0, 0);
  }
  const delta = last ? (now - last) * 0.001 : 1 / 60;
  if (!document.hidden && (ui.page === 'play' || game.state === 'menu')) {
    if (game.state === 'menu' && last && delta < 0.032) {
      requestAnimationFrame(frame);
      return;
    }
    const dt = clamp(delta, 0.001, 0.084);
    let ds = update(dt);
    draw(dt, ds);
    frames++;
    tickTime += Math.min(delta, 0.3);
    if (tickTime >= 1.6) {
      fps = Math.round(frames / tickTime);
      frames = 0;
      tickTime = 0;
      if (opt.quality === 0 && game.active && fps > 1) {
        const next = clamp(perf + (fps < 37 ? -0.095 : fps > 56 ? 0.042 : 0), 0.565, 1);
        if (next !== perf) {
          perf = next;
          resize();
        }
      }
    }
    if (!bossTransition || bossTransition.started) music.step(game, ui.page === 'play');
  } else if (ui.page === 'boon' && !document.hidden) {
    music.step(game, true, true);
  }
  last = now;
  requestAnimationFrame(frame);
}
function fatal(msg) {
  if(opening.active) opening.close();
  loader.style.display = 'flex';
  loader.style.opacity = 1;
  loader.querySelector('span').textContent = msg;
  loader.querySelector('i').style.display = 'none';
  loader.style.pointerEvents = 'auto';
  if (!interrupted && !loader.querySelector('button')) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ghost';
    back.textContent = '返回主界面';
    back.onclick = () => location.reload();
    loader.append(back);
  }
}
async function start() {
  try {
    const ctx = dom.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!ctx) {
      fatal(
        '需要支持 WebGL 2 的浏览器。请将文件下载到设备后，用开启硬件加速的 Chrome、Edge 或 Safari 打开。',
      );
      return;
    }
    renderer = new T.WebGLRenderer({ canvas: dom, context: ctx, alpha: false });
    renderer.autoClear = false;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(67, 1, 0.055, 198);
    post = grade(renderer);
    resize();
    sky = scenery(scene, renderer, compact);

    showroom = new T.Scene();
    scene.add(showroom);
    group = legion(showroom);
    studio = createStudio();
    lightPass = lightRig(scene, renderer);
    hand = weapon();
    visual = fx(scene, compact && opt.quality !== 3);
    ready = true;
    building = false;
    loader.style.opacity = '0';
    loader.style.pointerEvents = 'none';
    setTimeout(() => {
      if (!interrupted) loader.style.display = 'none';
    }, 480);
    if (__TEST__) {
      window.test = {
        opening,
        game,
        ui,
        opt,
        hud,
        camera,
        music,
        renderer,
        resize,
        input,
        frames(n = 1, step = 1 / 60) {
          let total = 0;
          for (let i = 0; i < n; i++) total += update(step);
          draw(Math.min(total, 0.18), Math.min(total, 0.18));
        },
        stepEffects(dt, input = {}) {
          let total = 0,
            rem = dt;
          while (rem > 1e-6) {
            const step = Math.min(rem, 1 / 90);
            total += game.step(step, input);
            rem -= step;
          }
          camera.position.set(game.p.x, game.p.y, game.p.z);
          camera.rotation.set(game.p.pitch, -game.p.yaw, 0, 'YXZ');
          camera.updateMatrixWorld(true);
          visual.update(game, total, camera, opt);
          hud.toast = null;
          const raining = game.p.attack?.id === 'star' || game.meteors.length > 0;
          haze.inferno.value = damp(haze.inferno.value, +raining, raining ? 8.1 : 3.68, dt);
          haze.execution.value = damp(haze.execution.value, 0, 6.21, dt);
        },
        recordStep(dt) {
          draw(dt, update(dt));
          music.step(game, true);
        },
        draw(delta=0) {
          draw(delta, delta);
        },
      };
      if (location.hash !== '#run') return;
    }
    requestAnimationFrame(frame);
  } catch (e) {
    console.error(e);
    fatal('无法初始化画面。请使用支持 WebGL 2 的系统浏览器打开。');
  }
}
// The menu never depends on creating a WebGL context. Build the scene once,
// in response to the first action that requires a real camera.
function prepare(action) {
  if (ready) return false;
  if (building) return true;
  building = true;
  opening.prime();
  // A campaign click is itself the media gesture. Let it call play()
  // synchronously and build the battle under the opaque reel.
  const coldStory=action==='start' && ui.mode===0;
  if(action!=='archive')menuSound.sync(false);
  if (action !== 'archive' && !coldStory) music.init();
  loader.style.cssText = 'display:flex;pointer-events:auto;opacity:1';
  loader.querySelector('span').textContent = action === 'archive' ? '正在打开图鉴' : '正在展开翁法罗斯的天幕';
  requestAnimationFrame(() =>
    requestAnimationFrame(async () => {
      await start();
      if (ready && !interrupted && !coldStory) ui.click(action);
    }),
  );
  return !coldStory;
}
function shell() {
  requestAnimationFrame(() => opening.prime());
  game.auto = opt.auto;
  const bank=store.read('sunrise',0);
  game.castCredit=Number.isInteger(bank)&&bank>=0&&bank<10?bank:0;
  music.on = opt.sound;
  music.voice = opt.voice / 100;
  music.effort = opt.effort / 100;
  music.mix(opt.music, opt.foley);
  menuSound=new MenuSound(music,opt);
  photo = new Viewfinder(
    app,
    () => {
      needsStill = true;
    },
    () => stillImage(() => draw(0, 0), dom, canvas),
    () => {
      photo.on = false;
      photo.root = null;
      ui.page = 'pause';
      ui.render();
      needsStill = true;
    },
  );
  ui = new Overlay(app, game, opt, { capture, release, menuTrack:front=>menuSound.sync(front),full: fullscreen, change, photo, prepare, device:()=>useDevice(lastDevice,true),clean:()=>{clearInput();last=0},chime:k=>music.event(k,{}) });
  menuSound.listen(app,ui);
  controls();
  window.flareResume=()=>{
    menuSound.background(false);
    if (game.state === 'boon' || ui.rite) music.set(opt.sound);
  };
  window.flarePause = () => {
    menuSound.background(true);
    if (game.state === 'intro') {
      opening.hold();
      return;
    } else if (ui.page === 'play') ui.pause();
    clearInput();
    music.set(opt.sound, true);
  };
  window.flareBack = () => {
    if (game.state === 'intro') {
      opening.skip();
      return true;
    }
    if (ui.page === 'menu') return false;
    ui.back();
    return true;
  };
  ui.render();

  loader.style.display = 'none';
  if (__TEST__) requestAnimationFrame(start);
  if(!__TEST__||location.hash==='#title')titleScene(el('curtain'),ui,opt);

}
shell();
