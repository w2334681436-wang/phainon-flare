import {presets,previewTemplate,setupPreview,updateEstimate} from './quality.js';
import { Inheritance } from './inheritance.js';
import {validFullDeck} from './game.js';
import {entranceLocked} from './charge.js';
import { cards, symbol, compendium } from './blessings.js';
import { archive, archivePage, display } from './codex.js';
import { difficulties, traits, chapters, actions } from './game.js';
export const icons = {
  flame: 'M12 2c1 5 5 6 6 11 1 5-2 9-6 9s-8-3-8-7c0-3 2-5 4-7 0 4 2 5 3 3 1-2 0-5 1-9Z',
  sun: 'M12 0v24M0 12h24M4 4l16 16M4 20L20 4 M12 2l6 10-6 10-6-10Z M12 6a6 6 0 1 0 .01 0',
  sound: 'M2 9h4l5-5v16l-5-5H2ZM15 8q4 4 0 8M18 4q8 8 0 16',
  mute: 'M2 9h4l5-5v16l-5-5H2ZM16 9l6 6m0-6-6 6',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  tune: 'M2 6h6m4 0h10M2 18h10m4 0h6M8 4h4v4H8zM12 16h4v4h-4z',
  close: 'M5 5l14 14M5 19L19 5',
  book: 'M12 6Q7 3 2 4v15q6-1 10 2 4-3 10-2V4q-5-1-10 2v15M6 8l3 1m6 0 3-1',
  blade: 'M20 2l-1 6L9 17l-3-3L16 3ZM3 11l9 9M2 22l5.5-6',
  pause: 'M8 4v16m8-16v16M6 4v16m12-16v16',
  hour: 'M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4',
};
const ico = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
  icons[k] +
  '"/></svg>';
const btn = (id, name, c = 'ghost') =>
  '<button type="button" class="' + c + '" data-a="' + id + '">' + name + '</button>';
const icon = (id, k, name) =>
  '<button type="button" class="icon" aria-label="' +
  name +
  '" title="' +
  name +
  '" data-a="' +
  id +
  '">' +
  ico(k) +
  '</button>';
const modal = (t, en, body, wide = false, close = true) =>
  '<section class="overlay modal"><div class="panel ' +
  (wide ? 'wide' : '') +
  '"><header class="head"><div><small>' +
  en +
  '</small><h2>' +
  t +
  '</h2></div>' +
  (close ? icon('back', 'close', '返回') : '') +
  '</header>' +
  body +
  '</div></section>';
const modes = ['story', 'duel', 'endless', 'drill'],
  modeNames = ['耀斑战役', '焚风决斗', '无尽黑潮', '演武场'];
export const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t) % 60).padStart(2, '0');
export const store = {
  read(key, d = null) {
    try {
      return JSON.parse(localStorage.getItem('phainon.flare.advance.' + key)) ?? d;
    } catch {
      return d;
    }
  },
  write(key, obj) {
    try {
      localStorage.setItem('phainon.flare.advance.' + key, JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  },
};
export class Overlay {
  constructor(app, game, opt, callbacks) {
    this.app = app;
    this.game = game;
    this.opt = opt;
    this.call = callbacks;
    this.page = 'menu';
    this.mode = 0;
    this.diff = opt.diff ?? 1;
    this.saved = store.read('save');
    const v = this.saved;
    if (
      !v ||
      !Array.isArray(v.boons) ||
      !Number.isInteger(v.wave) ||
      v.wave < 0 ||
      v.wave > 5 ||
      !Number.isInteger(v.difficulty) ||
      !difficulties[v.difficulty] ||
      ((v.boons.length > 2 || v.perfectMode) && !validFullDeck(v)) ||
      new Set(v.boons).size !== v.boons.length ||
      !v.boons.every((k) => Number.isInteger(k) && traits[k])
    )
      this.saved = null;
    if (this.saved) {
      for (const key of [
        'elapsed',
        'kills',
        'total',
        'parries',
        'clashes',
        'evades',
        'best',
        'ruin',
        'god',
        'energy',
      ])
        if (!Number.isFinite(v[key]) || v[key] < 0) v[key] = 0;
      v.ruin = Math.min(7, Math.trunc(v.ruin));
    }
    this.panel = '';
    this.local = true;
    this.entry = 0;
    window.addEventListener('resize',()=>{if(this.page==='settings')updateEstimate(this.app,this.opt)});
    this.autoSpin=true;
    this.spin = 0;
    this.drag = null;
    app.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('orbit')) {
        this.drag = { id: e.pointerId, x: e.clientX };
        e.target.setPointerCapture(e.pointerId);
      }
    });
    app.addEventListener('pointermove', (e) => {
      if (this.drag?.id === e.pointerId) {
        if(this.autoSpin && Math.abs(e.clientX-this.drag.x)>0){
          this.autoSpin=false;
          this.app.querySelector('[data-a=spin]').textContent='自动旋转';
        }
        this.spin += (e.clientX - this.drag.x) * 0.013;
        this.drag.x = e.clientX;
      }
    });
    const end = (e) => {
      if (e.pointerId === this.drag?.id) this.drag = null;
    };
    app.addEventListener('pointerup', end);
    app.addEventListener('pointercancel', end);
    app.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a) this.click(a);
    });
    app.addEventListener('input', (e) => {
      const id = e.target.dataset.range;
      if (id) {
        this.opt[id] = Number(e.target.value);
        e.target.nextElementSibling.textContent = e.target.value + '%';
        this.call.change(id);
        if(id==='resolution'||id==='bloom')updateEstimate(this.app,this.opt);
        if (id === 'foley' || id === 'effort') {
          const e = this.app.querySelector('[data-a="playEffort"]');
          if (e)
            e.textContent =
              (this.opt.sound && this.opt.effort && this.opt.foley ? '依次试听' : '已静音') + '　›';
        }
        if (id === 'foley' || id === 'voice') {
          const b = this.app.querySelector('[data-a="playCry"]');
          if (b)
            b.textContent =
              (this.opt.sound && this.opt.voice && this.opt.foley ? '依次试听' : '已静音') + '　›';
        }
      }
    });
  }
  deviceLabels(){
    const opt=this.opt;
    const hint=this.app.querySelector('.menuFoot small');
    if(hint)hint.textContent=opt.touch?'左侧移动　·　右侧转向　·　长按连斩':'WASD 移动　·　鼠标转向　·　长按左键连斩';
    const label=this.app.querySelector('.deviceName');
    if(label)label.textContent=opt.touch?'触屏':'键鼠';
    for(const b of this.app.querySelectorAll('[data-device]'))b.setAttribute('aria-pressed',String(b.dataset.device===opt.inputMode));
    const assist=this.app.querySelector('[data-a=auto]');
    if(assist){assist.textContent=(opt.auto?'开':'关')+'　›';assist.setAttribute('aria-pressed',String(opt.auto))}
  }
  menu() {
    return (
      '<section class="menu overlay"><div class="brand">' +
      ico('sun') +
      'PHAINON　 /　 FAN GAME</div><div class="toolbar">' +
      icon('sound', this.opt.sound ? 'sound' : 'mute', '声音') +
      icon('full', 'expand', '全屏') +
      icon('settings', 'tune', '设置') +
      '</div><aside class="sunriseBank'+(this.game.castCredit===9?' imminent':'')+'" aria-label="焚世开启进度"><span class="sunriseLabel">'+ico('flame')+'焚世进度</span><strong>'+this.game.castCredit+' / 10</strong><div class="sunriseMeter" aria-hidden="true">'+Array.from({length:10},(_,i)=>'<i'+(i<this.game.castCredit?' class="lit"':'')+'></i>').join('')+'</div><span>'+(this.game.castCredit===9?'下一次变身将开启焚世':'距离焚世还需 '+(10-this.game.castCredit)+' 次')+'</span></aside><div class="main"><div class="logo"><h1>耀斑 · 逐日</h1></div>' +
      btn('start', ico('blade') + ['踏入黑潮', '迎战焚风', '迎击黑潮', '选择练习'][this.mode], 'start') +
      '<div class="row selectors">' +
      btn('modes', modeNames[this.mode] + '<span>›</span>', '') +
      btn('diff', difficulties[this.diff][0] + '<span>›</span>', '') +
      '<button type="button" role="checkbox" data-a="perfectMode" aria-checked="'+(this.opt.perfectMode===true)+'" title="新征战开局获得全部十二份赐福，跳过两轮选卡"><i></i>完美白厄</button>'+
      '</div>' +
      (this.saved
        ? btn(
            'continue',
            (this.saved.perfectMode?'续战 · 完美　/　':'继续征战　·　') + (this.saved.wave === 5 ? '焚风' : chapters[this.saved.wave]?.[0]),
            'continue',
          )
        : '') +
      '</div><div class="menuFoot"><div class="footButtons">' +
      btn('guide', ico('book') + '　战技谱', '') +
      btn('archive', ico('sun') + '　图鉴', '') +
      btn('history', ico('hour') + '　战绩', '') +
      '</div><small>' +
      (this.opt.touch ? '左侧移动　·　右侧转向　·　长按连斩' : 'WASD 移动　·　鼠标转向　·　长按左键连斩') +
      '</small></div></section>'
    );
  }
  render() {
    const g = this.game,
      opt = this.opt,
      p = g.p;
    let html = '';
    document.body.classList.toggle('lobby', g.state === 'menu' && this.page !== 'archive');
    document.body.classList.toggle('play', this.page === 'play');
    if (this.page === 'play')
      html = ['descent', 'intro', 'ending', 'defeat'].includes(g.state)
        ? '<button id="skip" data-a="skip">跳过　›</button>'
        : '<button id="pause" class="icon" data-a="pause" title="暂停 (P)" aria-label="暂停">' +
          ico('pause') +
          '</button>';
    if (this.page === 'menu') html = this.menu();
    if (this.page === 'archive') html = archivePage(this.entry,this.autoSpin);
    if (this.page === 'pause') {
      html = modal(
        '征途暂停',
        'PAUSED',
        '<p>' +
          modeNames[modes.indexOf(g.mode)] +
          '　/　' +
          g.diff[0] +
          '　/　' +
          clock(g.elapsed) +
          '　/　' +
          g.kills +
          ' 击破</p>' +
          '<p class="fireCount">'+(g.ablaze?'焚世 · 已点燃　｜　攻击伤害 +80%　｜　破韧 +20%　｜　自损止于 20 生命':'终结技累计　'+g.embers+' / 10　·　第十次点燃战场')+'</p>'+
          (g.mode === 'drill'
            ? '<p>受击 ' +
              g.practiceHits +
              ' 次　·　拼刀胜出 ' +
              g.clashes +
              ' 次</p>' +
              btn('lesson', '切换练习', 'item')
            : '') +
          (g.boons.length
            ? '<div class="gift-list">' +
              g.boons
                .map(
                  (i) =>
                    '<span style="color:#' +
                    traits[i][4] +
                    '">' +
                    symbol(i) +
                    traits[i][0] +
                    ' · ' +
                    traits[i][3] +
                    (i === 6 && g.revived ? '（已使用）' : '') +
                    '</span>',
                )
                .join('') +
              '</div>'
            : '') +
          btn('resume', '返回战场', 'start') +
          '<div class="row">' +
          btn('settings', '设置') +
          btn('guide', '战技谱') +
          btn('photo', '取景') +
          btn('full', '全屏') +
          '</div><div class="row">' +
          btn('retry', g.mode === 'drill' ? '重置练习' : '重试本轮') +
          btn('home', '回到标题') +
          '</div>' +
          (this.local ? '' : '<p>浏览器禁止存档，本次进度仅在当前页面有效。</p>'),
        false,
        false,
      );
    }
    if (this.page === 'lesson') {
      const options = [
        ['furnace','焚世试炼','从 9 / 10 开始，按下变身点燃全场。独立计数。'],
        ['still', '自由试招', '静止目标，练习连击与变身。'],
        ['cross', '剑刃交锋', '起手攻击后松开。滑标进入色带再按提示单点，三拍赢两拍。'],
        ...Object.entries(actions).map(([key, [name, hint]]) => [key, name, hint]),
      ];
      html = modal(
        '演武场',
        'PRACTICE',
        '<p>重复练习一项招式。火种自动充满，技能冷却加快，生命耗尽后恢复，练习不计入战绩。</p><div class="lessons">' +
          options
            .map(([id, name, hint]) =>
              btn(
                'play_' + id,
                '<strong>' + name + '</strong><p>' + hint + '</p>',
                'item ' + (g.lesson === id ? 'selected' : ''),
              ),
            )
            .join('') +
          '</div>',
        true,
      );
    }
    if (this.page === 'settings') {
      const row = (k, n, t) => '<div class="line"><span>' + n + '</span>' + btn(k, t + '　›', '') + '</div>';
      const slider = (k, n, min = 30, max = 180) =>
        '<div class="line"><label>' +
        n +
        '</label><input aria-label="' +
        n +
        '" type="range" data-range="' +
        k +
        '" min="' +
        min +
        '" max="' +
        max +
        '" value="' +
        opt[k] +
        '"><output>' +
        opt[k] +
        '%</output></div>';
      html = modal(
        '设置',
        'OPTIONS',
          '<div class="devices"><div>操作方式 <small>当前 · <span class="deviceName">'+(opt.touch?'触屏':'键鼠')+'</span></small></div><div class="deviceTabs" role="group" aria-label="操作方式">'+
          ['auto','keyboard','touch'].map((v,i)=>'<button type="button" data-device="'+v+'" data-a="input'+i+'" aria-pressed="'+(opt.inputMode===v)+'">'+['自动','键鼠','触屏'][i]+'</button>').join('')+'</div></div>'+
          '<div class="aimLine"><span>自动索敌</span><small>触屏默认开，键鼠默认关。分别记忆。</small>'+
          '<button data-a="auto" aria-pressed="'+opt.auto+'">'+(opt.auto?'开':'关')+'　›</button></div>'+
          row('quality', '画面精度', presets[opt.quality]) +
          previewTemplate(opt.quality) +
          slider('resolution', '渲染比例', 50, 150) +
          slider('bloom', '辉光强度', 0, 160) +
          slider('shutter', '动态模糊', 0, 100) +
          '<small class="shutterNote">转身与冲刺时增强速度感。设为 0 关闭，界面始终清晰。</small>' +
          slider('debris', '粒子密度', 20, 180) +
          row('msaa', '多重采样抗锯齿', opt.msaa ? '开' : '关') +
          row('tracing', '混合光线追踪（极致画质）', opt.tracing ? '开' : '关') +
          row('contact', '接触阴影（极致画质）', opt.contact ? '开' : '关') +
          slider('sens', '视角灵敏度') +
          row('sound', '音乐与音效', opt.sound ? '开' : '关') +
          slider('music', '配乐音量', 0, 100) +
          '<small class="shutterNote">主界面《日冕》　·　战斗《耀斑》</small>' +
          slider('foley', '战斗音量', 0, 100) +
          slider('voice', '原片喊声', 0, 100) +
          row('playCry', '白厄 · 战斗语音', opt.sound && opt.voice && opt.foley ? '依次试听' : '已静音') +
          slider('effort', '合成发力声', 0, 100) +
          row('playEffort', '白厄 · 短促发力', opt.sound && opt.effort && opt.foley ? '依次试听' : '已静音') +
          row('motion', '镜头震动', opt.motion ? '开' : '关') +
          row('lowHealth', '低生命暗红边缘', opt.lowHealth ? '开' : '关') +
          row('light', '强闪光', opt.light ? '开' : '减弱') +
          row('fps', '帧率统计', opt.fps ? '显示' : '隐藏') +
          '<p>极致画质支持地形射线反射、握剑手自阴影和动态投影，最高约 830 万像素。若掉帧可先降低渲染比例，再关闭混合光追。流畅模式关闭辉光、反射与多重采样。战斗含高亮闪烁，可减弱强闪光。</p>' +
          (navigator.userAgent.includes('FlareShell/')&&g.state==='menu'?
            '<div class="line patch"><span>离线内容</span><a href="flare-update://choose">导入新版网页</a><a href="flare-update://reset">还原内置版</a></div>':'')+
          btn('resetConfig', '重置画质、音量和灵敏度') +
          btn('back', '完成', 'start'),
      );
    }
    if (this.page === 'guide') {
      html = modal(
        '战技谱',
        'FIELD GUIDE',
        '<div class="help"><div><h3>白厄　/　逐火救世，行则将至</h3><p><b>鼠标左键或 J</b>　按住五连斩。冲刺中攻击使出追刺，跳起后攻击下劈。常态普攻不增加火种。完美格反、完美闪避每次各获得 1 枚火种，最多 12 枚。神厄期间不储存火种。</p><p><b>Q · 黎明创世，地辟天开</b>　对正面目标及邻近敌人发动扩散斩。冷却 5.5 秒。</p><p><b>E · 回旋　 F · 裂地</b>　近身突围或向前重劈。冷却分别为 8 秒和 10.5 秒。战斗中每次施放 Q、E 或 F 至出招点，获得 1 枚火种。</p><p><b>R · 变身</b>　集齐 12 枚火种变身，重置冷却并悬浮疾行 20 秒。只按战斗时间衰减，连击不扣时间。选择风堇的赐福后，每次开大恢复 35% 生命。</p><h3>第十次终结技　/　焚世</h3><p>每次用满十二火种变身，累计一次。战役、决斗与无尽黑潮共用进度。第十次变身点燃整个战场，神厄结束后火焰仍保留，直至本局结束。主动攻击增伤 80%，破韧效率提高 20%（独立于增伤）。战斗中每秒自损 1 点，生命降至 20 点后停止自损；敌人灼烧不变，黑潮每名敌人损失 4 点，焚风损失 36 点。敌方攻击仍可致死。点燃后新开的对局从零计数。演武场不影响正式进度。</p><h3>神厄　/　卡厄斯兰那</h3><p><b>普攻 · 创生</b>　血棘渡亡。挥出射程约 21 米的金色剑气。每累计命中四刀获得 1 点毁伤，同一刀的剑刃和剑气、多目标不重复计数，挥空不计。最多 7 点，退出变身保留。变身后跳得更高，空中连击可延缓下落。</p><p><b>Q · 支柱</b>　死星天裁。冷却 4.8 秒，消耗 1 至 4 点毁伤，每点降下 16 颗陨星。分批轰击敌群、两翼与远处高地，最后一颗引发大范围爆炸。消耗 4 点时追加全场伤害。</p><p><b>E · 灾厄</b>　弑魂焚诏。冷却 7.4 秒，获得等于敌人数量的毁伤（对焚风固定获得2点），催促敌方行动，技能期间额外减伤40%。随后向全场反击并追加 4 次随机打击。</p><p><b>F · 最后一击</b>　提前发动裂天一斩并退出变身。倒计时归零也会自动发动。</p></div><div><h3>闪避与格反</h3><p><b>WASD</b> 移动，持续移动自动奔跑，按 X 加速起跑。鼠标转向。未捕获鼠标时可按住拖动或使用方向键。<b>Tab</b> 锁定，<b>P</b> 暂停，<b>C</b> 定格取景，<b>Enter</b> 跳过过场。</p><p>触屏默认自动索敌，键鼠默认手动瞄准。在设置中可分别调整。手动转向时暂缓辅助。</p><p>触屏左侧拖动移动，右侧滑动转向。准星键锁定，长按剑键连斩，手指在剑键上拖动可边打边转向。解除锁定后可自由调整视角。</p><p><b>Shift</b> 向移动方向闪避，原地按向后闪。即将受击时闪避可进入慢动作。</p><p><b>右键</b> 或盾键防御。刚举剑时能格反正面攻击和剑气。<b>空格</b> 跳过地面脉冲。</p><h3>焚风　/　白洞</h3><p>近身攻击焚风的格挡，或迎着挥斩出剑可触发拼刀。拼刀时先松开，等滑标进入色带，按提示单点出剑（左键 / J）或格挡（右键 / K）。每拍只判第一次按下，三拍赢两拍即可反击，焚风会后仰并单膝撑剑。趁他起身前继续攻击。击中白线重创架势，失误过多会受伤，也可消耗闪避脱身。</p><p>长条白光标记瞬移落点。十字切断无法格挡，白洞会持续把你拉向焚风。沿箭头跑出 20 米爆破圈，30 米外完全脱离引力，保持距离直到引爆。锁定时可按住后退，配合闪避挣脱。白色架势条满后焚风短暂破防。</p><p>演武场可选静止目标、拼刀或焚风的九种招式。练习时暂停可切换项目。</p><p>战役沿金色路标连续推进五段。后备敌群会据守坡顶，前进才能引出下一批。冲锋击破可加速闪避充能。第二、四段后可选强化，每段自动存档。也可从标题菜单直接挑战焚风。</p><p>本作是《崩坏：星穹铁道》非官方同人游戏。战斗节奏、数值及胜负分支按即时动作玩法改编。</p><details><summary>脚步声来源</summary><p>congusbongus · Footsteps on different surfaces<br>opengameart.org/content/footsteps-on-different-surfaces</p><p>swuing · footstep-concrete.wav<br>freesound.org/s/38873 · CC BY 3.0<br>creativecommons.org/licenses/by/3.0/</p><p>Ali_6868 · Gravel Footsteps<br>freesound.org/people/Ali_6868/packs/21608 · CC0</p><p>游戏中进行了变速、滤波、混音和转码。</p></details></div></div>' +
          btn('back', '返回', 'ghost'),
        true,
      );
    }
    if (this.page === 'modes' || this.page === 'diff') {
      const md = this.page === 'modes';
      html = modal(
        md ? '选择战场' : '选择难度',
        md ? 'GAME MODE' : 'DIFFICULTY',
        (md ? modeNames : difficulties.map((d) => d[0]))
          .map((n, i) =>
            btn(
              (md ? 'mode' : 'level') + i,
              '<strong>' +
                n +
                '</strong><p>' +
                (md
                  ? [
                      '越过五波黑潮，迎战焚风，向天裂中的纳努克举剑。',
                      '跳过黑潮，带着 12 点火种直接挑战三阶段首领。',
                      '敌人源源不断地变强。看看你能守住多少波。',
                      '练习变身、拼刀或焚风指定招式。自动补充火种，倒下自动恢复。',
                    ]
                  : [
                      '敌人生命和攻击降低，适合熟悉招式。',
                      '完整战斗节奏。留意红色预警，善用格反。',
                      '敌人更强，恢复减少，考验闪避时机。',
                    ])[i] +
                '</p>',
              'item ' + ((md ? this.mode : this.diff) === i ? 'selected' : ''),
            ),
          )
          .join(''),
      );
    }
    if (this.page === 'boon') {
      html = cards(g, this.swapped ?? -1);
      this.swapped = -1;
    }
    if (this.page === 'history') {
      let h = store.read('records', []);
      html = modal(
        '战绩',
        'CHRONICLE',
        (h.length
          ? h
              .map(
                (r) =>
                  '<div class="line"><span>' +
                  r.name +
                  ' · ' +
                  r.level +
                  '</span><span>' +
                  r.result +
                  '　' +
                  r.kills +
                  ' 击破　' +
                  clock(r.time) +
                  '</span></div>',
              )
              .join('')
          : '<p>尚无结算记录。</p>') +
          '<p>最近八场战绩保存在本机。</p>' +
          btn('back', '返回'),
      );
    }
    if (this.page === 'lost' || this.page === 'won') {
      let won = this.page === 'won';
      let stats = [
        ['用时', clock(g.elapsed)],
        ['击破', g.kills],
        ['连击', p.best],
        ['格反', g.parries],
        ['拼刀制胜', g.clashes],
        ['极闪', g.evades],
        ['总伤害', Math.round(g.total).toLocaleString('zh-CN')],
        [g.partialStats?'续战后拼刀胜率':'拼刀胜率',g.clashRounds?Math.round(1000*g.clashWins/g.clashRounds)/10+'%':'—'],
        [g.partialStats?'续战后终结技':'终结技次数',g.runCasts],
        ['剩余生命',Math.max(0,Math.ceil(p.hp))],
      ];
      html = modal(
        won ? '耀斑 · 终幕' : '余烬未熄',
        won ? 'SOLAR FLARE' : 'FALLEN',
        '<p>' +
          (won
            ? '焚风的白洞熄灭。最后一道剑光穿过天裂，直指毁灭星神纳努克。'
            : g.mode === 'endless'
              ? '守住了 ' + g.wave + ' 波黑潮。'
              : g.boss
                ? '焚风剩余生命 ' + Math.ceil((g.boss.hp / g.boss.max) * 100) + '%。看准红色预警再闪避。'
                : '在第 ' + (g.wave + 1) + ' 波倒下。用回旋解围。积攒 12 点火种后再变身。') +
          '</p>' +
          '<div class="stats battleStats">' +
          stats.map(([t, n]) => '<span><b>' + n + '</b>' + t + '</span>').join('') +
          '</div>' +
          btn(
            won || g.mode === 'endless' ? 'startAgain' : 'retry',
            won || g.mode === 'endless' ? '再战一次' : '从本轮重试',
            'start',
          ) +
          '<div class="row">' +
          btn('home', '回到标题') +
          '</div>',
        false,
        false,
      );
    }
    if (this.page === 'guide')
      html = html.replace(
        '<div class="help">',
        '<p class="fireCount">终结技累计　'+this.game.castCredit+' / 10　·　演武场可直接试放</p>'+compendium() +
          '<div class="help"><div><h3>高空交锋　/　十二拍</h3><p>焚风悬停后，白厄自动跃起。每次碰撞都会震开双方，再次逼近时松开按键。滑标进入色带时，按提示单点攻击或格挡。每拍败者扣血，8 胜以上击落焚风，5 至 7 胜双方平稳回落，4 胜以下被击落。地面拼刀三拍赢两拍。</p></div><div><h3>封锁与赐福</h3><p>清空本段后越过数据墙，沿金色箭头前进。第 2、4 段出口各选一次赐福。每个卡位可刷新一次，数字键 1 至 3 可直接选取。标题页勾选「完美白厄」，新开局即可获得全部十二份赐福，跳过两轮选卡。续战保留原存档中的赐福。</p></div>',
      );
    const front=['menu','modes','diff','history','archive','lesson'].includes(this.page)||
      (['guide','settings'].includes(this.page)&&this.panel==='menu');
    this.call.menuTrack?.(front);
    this.app.innerHTML = html;
    if(this.page==='settings')setupPreview(this.app,this.opt);
  }
  state(s) {
    if (s === 'menu') return;
    if(this.game.summonCards && (s==='wave'||s==='descent')){
      this.game.summonCards=false;
      this.absorb(null);
    }
    if (['lost', 'won', 'boon'].includes(s)) {
      this.call.release(s === 'boon');
      this.page = s;
      if (s !== 'boon') {
        let g = this.game,
          a = store.read('records', []);
        a.unshift({
          name: modeNames[modes.indexOf(g.mode)],
          level: g.diff[0]+(g.perfectMode?' · 完美':''),
          result: s === 'won' ? '通关' : '倒下',
          kills: g.kills,
          time: g.elapsed,
        });
        store.write('records', a.slice(0, 8));
        if (g.mode === 'story' && s === 'won') {
          this.saved = null;
          store.write('save', null);
        }
      }
    }
    this.render();
  }
  absorb(id) {
    if(this.rite)return;
    const g=this.game;
    if(id!==null){
      if(g.state!=='boon'||!g.choices.includes(id))return;
      this.page='play';
      this.call.capture();
    }
    const done=()=>{
      this.rite=null;
      this.call.clean?.();
      if(id!==null && g.state==='boon')g.choose(id);
      if(document.hidden)this.pause();
    };
    this.rite=new Inheritance(this.app,id,this.opt.motion!==false,done,this.call.chime);
  }
  pause() {
    if(this.rite)return;
    if (this.page !== 'play') return;
    this.page = 'pause';
    this.call.release();
    this.render();
  }
  back() {
    if(this.rite){this.rite.finish();return}
    if (this.page === 'photo') {
      this.call.photo.close();
      return;
    }
    if (this.page === 'archive') {
      this.page = 'menu';
      this.game.menu();
      this.render();
      return;
    }
    if (this.page === 'play') this.pause();
    else if (this.page === 'pause') this.click('resume');
    else if (!['lost', 'won', 'boon', 'menu'].includes(this.page)) {
      this.page = this.panel || 'menu';
      this.render();
    }
  }
  click(k) {
    if(this.rite)return;
    if(this.page==='play'&&this.game.transitionLock)return;
    if(/^input[012]$/.test(k)){
      this.opt.inputMode=['auto','keyboard','touch'][+k.slice(-1)];
      this.call.device();
      return;
    }

    if(k.startsWith('boon')){this.absorb(Number(k.slice(4)));return}
    if(k==='perfectMode'){
      this.opt.perfectMode=!this.opt.perfectMode;
      this.call.change('perfectMode');
      const choice=this.app.querySelector('[data-a=perfectMode]');
      choice?.setAttribute('aria-checked',String(this.opt.perfectMode));
      return;
    }
    const opt = this.opt,
      g = this.game;
    if (
      (k === 'archive' ||
        k === 'continue' ||
        k.startsWith('play_') ||
        (k === 'start' && modes[this.mode] !== 'drill')) &&
      this.call.prepare?.(k)
    )
      return;
    if (k.startsWith('redraw')) {
      const slot = Number(k.slice(6));
      if (g.redraw(slot)) {
        this.swapped = slot;
        this.render();
      }
      return;
    }
    if (this.page==='archive' && (k==='spin'||k==='front')) {
      this.drag=null;
      this.autoSpin=k==='spin' && !this.autoSpin;
      if(k==='front') this.spin=0;
      this.app.querySelector('[data-a=spin]').textContent=this.autoSpin?'暂停旋转':'自动旋转';
      return;
    }
    if (k === 'detail' && g.previewSword) {
      const item = g.previewSword;
      item.detail = !item.detail;
      this.spin = -0.19;
      this.app.querySelector('#detail').textContent = item.detail ? '查看全剑' : '查看手甲';
      return;
    }
    if (k === 'blades') {
      this.entry = this.entry >= 7 ? 0 : 7;
      k = 'archive';
    }
    if (k === 'archive' || k === 'next' || k === 'prev') {
      this.page = 'archive';
      this.entry =
        (this.entry + archive.length + (k === 'next' ? 1 : k === 'prev' ? -1 : 0)) % archive.length;
      this.drag = null;
      this.spin = -0.18;
      this.autoSpin=true;
      display(g, this.entry);
      this.render();
      return;
    }
    if ((k === 'start' && modes[this.mode] === 'drill') || k === 'lesson') {
      this.panel = this.page;
      this.page = 'lesson';
      this.render();
      return;
    }
    if (k.startsWith('play_')) {
      this.call.capture();
      this.page = 'play';
      g.rehearse(k.slice(5),this.diff,opt.perfectMode);
      this.render();
      return;
    }
    if (k === 'skip') {
      g.skip();
      return;
    }
    if (k === 'pause') {
      if(entranceLocked(g.p))return;
      this.pause();
      return;
    }
    if (k === 'back') {
      this.back();
      return;
    }
    if (k === 'photo' && this.page === 'pause') {
      this.page = 'photo';
      this.call.photo.open();
      return;
    }
    if (k === 'full') {
      this.call.full();
      return;
    }
    if (k === 'playCry' || k === 'playEffort') {
      this.call.change(k);
      return;
    }
    if (k === 'resetConfig') {
      this.opt.lowHealth = true;
      this.opt.voice = 67;
      this.opt.effort = 32;
      this.opt.sens = 100;
      this.opt.resolution = 100;
      this.opt.bloom = 100;
      this.opt.debris = 100;
      this.opt.shutter = matchMedia('(prefers-reduced-motion: reduce)').matches?0:38;
      this.opt.msaa = true;
      this.opt.contact = true;
      this.opt.tracing = true;
      this.opt.music = 72;
      this.opt.foley = 91;
      this.opt.quality = 0;
      this.call.change('music');
      this.call.change('quality');
      this.render();
      return;
    }
    if (k === 'home') {
      this.page = 'menu';
      this.call.release();
      g.menu();
      this.render();
      return;
    }
    if (['start', 'resume', 'retry', 'continue', 'startAgain'].includes(k)) {
      this.page = 'play';
      this.call.capture(
        (k === 'start' && modes[this.mode] === 'story') || (k === 'startAgain' && g.mode === 'story'),
      );
      if (k === 'start') g.start(modes[this.mode],this.diff,null,opt.perfectMode);
      if (k === 'retry') g.retry();
      if (k === 'continue' && this.saved) g.start('story', this.saved.difficulty, this.saved);
      if (k === 'startAgain') g.start(g.mode,g.difficulty,null,g.perfectMode);

      this.render();
      return;
    }
    if (['guide', 'history', 'settings', 'diff', 'modes'].includes(k)) {
      this.panel = this.page;
      this.page = k;
    } else if (k.startsWith('mode')) {
      this.mode = +k.slice(-1);
      this.page = 'menu';
    } else if (k.startsWith('level')) {
      this.diff = opt.diff = +k.slice(-1);
      this.page = 'menu';
      this.call.change('diff');
    } else if (k in opt || /^preset[0-3]$/.test(k)) {
      const preset=k.startsWith('preset')?+k.slice(-1):null;
      if(preset!==null)k='quality';
      opt[k] = k === 'quality' ? (preset??((opt[k]+1)%4)) : !opt[k];
      this.call.change(k);
      if (this.page === 'settings') {
        const y = this.app.querySelector('.panel').scrollTop;
        if(k==='quality'){
          const view=this.app.querySelector('.qualityView');
          view.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===opt.quality)));
          this.app.querySelector('[data-a=quality]').textContent=presets[opt.quality]+'　›';
          setupPreview(this.app,opt);
        }else this.render();
        this.app.querySelector('.panel').scrollTop = y;
        return;
      }
    }
    this.render();
  }
}
