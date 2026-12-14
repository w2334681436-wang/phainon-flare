import baseFace from '../art/phainon.webp';
import sunFace from '../art/khaslana.png';
const portraits = [baseFace, sunFace].map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});
import { escapeDirection, pullFalloff } from './break.js';
import { V } from './shape.js';
import { smooth, clamp, PI, TAU, dist, angle, diff } from './common.js';
import { actions, skills, chapters, baseCD, godCD } from './game.js';
import { icons } from './ui.js';
const art = {
  ...icons,
  q: 'M2 20Q18 15 21 2Q19 18 2 20ZM6 13l7-7M11 22l10-8',
  w: 'M21 10a9 9 0 0 0-17-2L2 6l1 6 6-3-3-1Q14 1 21 10ZM3 14a9 9 0 0 0 17 2l2 2-1-6-6 3 3 1Q10 23 3 14Z',
  f: 'M12 1l3 12-3 5-3-5ZM8 19l-6-3 3 5M16 19l6-3-3 5M1 23h22',
  star: 'M21 2L10 7a7 7 0 1 0 8 8L22 6M18 6l-6 6M4 16l5-3 3 5-5 1Z',
  blitz: 'M22 2Q20 22 3 22L22 2ZM4 17l1-9 7-4M19 11l-7 2 1-7',
  end: 'M2 12a10 10 0 0 0 20 0A10 10 0 0 0 2 12ZM2 22L10 10 22 2 14 14ZM3 6l3 3m12 6 3 3',
  guard: 'M3 6l9-4 9 4v6q-1 6-9 10-8-4-9-10ZM12 5v13m-5-8h10',
  dash: 'M3 7l6 5-6 5 12-5ZM11 4l11 8-11 8',
  jump: 'M12 21V4M4 12l8-9 8 9M3 21h5m8 0h5',
  lock: 'M12 1v6M1 12h6m10 0h6M12 17v6M12 4a8 8 0 1 0 .1 0M10 12l2-2 2 2-2 2Z',
};
const paths = {};
for (let i in art) paths[i] = new Path2D(art[i]);
const W = '#fff5d9',
  G = '#ffcd77',
  M = '#fff6e6bd',
  R = '#ff6e45',
  BG = '#110e16ce',
  ser = '"Songti SC","Noto Serif CJK SC",serif',
  sans = '"Microsoft Yahei",system-ui,sans-serif';
export class Hud {
  constructor(canvas) {
    this.node = canvas;
    this.ctx = canvas.getContext('2d');
    this.pos = V();
    this.buttons = [];
    this.msg = null;
    this.flare = this.burst = this.impact = this.shade = this.red = this.slash = this.sweep = this.catch = 0;
    this.hint = '';
    this.chapter = null;
    this.toast = null;
    this.textDir = 0;
    this.dir = 0;
    this.sign = 1;
    this.touch = null;
    this.buffAnchor=null;this.lowShade=0;this.coolPrev=[];this.coolPulse=[];this.coolForm=null;
  }
  resize(w, h, opt) {
    const d = Math.min(2, devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.node.width = Math.round(w * d);
    this.node.height = Math.round(h * d);
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    this.portrait = w / h < 1;
    this.touch = opt.touch;
    this.unit = this.portrait ? clamp(w / 442, 0.7, 1.39) : clamp(Math.min(w / 863, h / 449), 0.69, 1.66);
    this.u = opt.touch ? this.unit : clamp(Math.min(w / 1210, h / 686), 0.69, 1.72);
    this.safeX = Number.parseFloat(getComputedStyle(document.getElementById('app')).paddingLeft) || 0;
    const s = this.unit,
      pr = this.portrait,
      X = w - this.safeX,
      Y = h - Math.max(7, this.safeX * 0.24);
    this.buttons = [];
    const a = (id, x, y, r) => this.buttons.push({ id, x: X - x * s, y: Y - y * s, r: r * s });
    a('atk', 85, 88, 45);
    a('dash', 45, 177, 31);
    a('jump', 29, 27, 22);
    a('guard', 176, 47, 27);
    a('q', pr ? 202 : 250, pr ? 120 : 105, 30);
    a('w', pr ? 173 : 206, pr ? 191 : 171, 30);
    a('f', pr ? 138 : 137, pr ? 258 : 228, 30);
    a('god', pr ? 51 : 53, pr ? 281 : 267, 36);
    a('lock', pr ? 259 : 302, pr ? 209 : 42, 21);
    this.pad = {
      x: (pr ? 83 : 105) * s + this.safeX,
      y: Y - (pr ? 92 : 105) * s,
      r: (pr ? 55 : 64) * s,
    };
  }
  event(k, d) {
    const show = (t, c = G, time = 1.54) => {
      this.toast = { text: t, col: c, t: time, d: time };
    };
    if (k === 'clear') {
      this.red =
        this.shade =
        this.burst =
        this.impact =
        this.sweep =
        this.flare =
        this.slash =
        this.catch =
          0;
      this.msg = this.toast = this.chapter = this.earned = null;
      this.lowShade=0;this.coolPrev=[];this.coolPulse=[];this.coolForm=null;this.buffAnchor=null;
    }
    if (k === 'chapter') {
      this.chapter = { ...d, t: 3.15 };
      this.toast = null;
    }
    if (k === 'hit') {
      this.impact = 1;
      this.catch = 0.18;
    }
    if (k === 'cross') {
      this.sweep = 0.88;
      this.cutColor = d.miss ? 'red' : 'silver';
      this.deg = d.side * 0.599;
      this.sign = d.side;
      this.impact = 0.92;
      this.catch = 0.19;
      this.toast = null;
      if (d.perfect) this.flare = 0.26;
    }
    if(k==='ignite')show('焚 世　·　第十次终结技', '#ffba63',3.1);
    if(k==='ember')this.earned={...d,t:1.21};
    if (k === 'crossWon') show('拼刀制胜　·　架势重创', G, 1.36);
    if (k === 'crossLost') show('失衡　·　松开后按提示单点', W, 1.29);
    if (k === 'challenge') show('灾厄　·　弑魂焚诏', G, 1.06);
    if (k === 'swing' && d.id === 'star') show('支柱　·　死星天裁', W, 1.26);
    if (k === 'swing' && d.id === 'end') show('最后一击', W, 1.17);
    if (k === 'notice') show(d.text);
    if (k === 'charged') show(this.touch ? '火种已满　·　轻触日轮' : '火种已满　·　按 R 变身', G, 2.3);
    if (k === 'injury') {
      this.red = d.guard ? 0.24 : 0.71;
      this.dir = d.dir;
    }
    if (k === 'perfect' || k === 'counter') {
      this.flare = 0.66;
      show(k === 'perfect' ? '极 限 闪 避' : '完 美 格 反', W, 1.1);
    }
    if (k === 'break') {
      this.flare = 0.71;
      show('架 势 击 破　·　追 击', G, 1.73);
    }
    if (k === 'phase') {
      this.flare = 0.68;
      show(d.phase === 2 ? '第二阶段　·　瞬灭' : '第三阶段　·　白洞', G, 1.87);
    }
    if (k === 'land' || k === 'ascend' || k === 'win') {
      this.flare = 1;
      this.burst = 1;
    }
    if (k === 'sever') {
      this.flare = 0.41;
      this.slash = 0.52;
      this.burst = 1;
    }
    if (k === 'transform') {
      this.toast = null;
      this.chapter = null;
    }
    if (k === 'rest') show('黑潮止息　·　生命恢复', G, 2.11);
    if (k === 'arc') {
      this.sweep = d.id === 'star' || d.id === 'end' ? 0 : 1;
      this.cutColor = d.g ? (['blitz', 'end'].includes(d.id) ? 'red' : 'gold') : 'blue';
      this.sign = ['a', 'q', 'w', 'rush', 'end'].includes(d.id) ? -1 : 1;
      this.deg = ['f', 'e', 'plunge'].includes(d.id)
        ? 1.36
        : ['c', 'parry'].includes(d.id)
          ? -0.18
          : this.sign * 0.34;
      if (d.id === 'end') {
        this.slash = 0; // The depth-tested cut lives in the world pass.
        this.flare = 0.91;
        this.burst = 1;
      }
    }
  }
  mark(x, z) {
    const a = this.pos.set(x[0], x[1], x[2]).project(z);
    if (a.z > 1 || a.z < -1 || Math.abs(a.x) > 1.2 || Math.abs(a.y) > 1.2) return null;
    return [(a.x * 0.5 + 0.5) * this.w, (0.5 - 0.5 * a.y) * this.h];
  }
  draw(game, camera, fx, opt, stick, dt, fps, nolock, photo = false) {
    const g = game,
      p = g.p,
      b = g.boss,
      c = this.ctx,
      w = this.w,
      h = this.h,
      u = this.u,
      pr = this.portrait,
      t = g.t,
      X = w / 2,
      Y = h / 2,
      phone = opt.touch,
      mar = this.safeX + (phone ? 18 : 31) * u;
    const cut = ['intro', 'ending', 'descent'].includes(g.state),
      ready = p.energy >= 12;
    c.clearRect(0, 0, w, h);
    this.buffAnchor=null;
    if (
      g.state === 'defeat' ||
      g.state === 'lost' ||
      g.state === 'won' ||
      (g.state === 'ending' && g.clock > 3.14)
    )
      return;
    if (g.state === 'menu') return;
    const rect = (x, y, a, b, col) => {
      c.fillStyle = col;
      c.fillRect(x, y, a, b);
    };
    const txt = (s, x, y, size = 15, k = W, align = 'center', font = sans, bold = 500, shadow = true) => {
      c.font = bold + ' ' + size + 'px ' + font;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillStyle = k;
      if (shadow) {
        c.shadowColor = '#0a0201';
        c.shadowBlur = 4;
        c.shadowOffsetY = 1.5;
      }
      c.fillText(s, x, y);
      if (shadow) {
        c.shadowBlur = c.shadowOffsetY = 0;
      }
    };
    const circle = (x, y, r, col, l = 1, a = 0, v = TAU, f = false) => {
      c.beginPath();
      c.arc(x, y, Math.max(0.01, r), a, v);
      if (f) {
        c.fillStyle = col;
        c.fill();
      } else {
        c.strokeStyle = col;
        c.lineWidth = l;
        c.stroke();
      }
    };
    const poly = (pts, col, l = 1, fill = false) => {
      c.beginPath();
      for (let i = 0; i < pts.length; i += 2) {
        if (!i) c.moveTo(pts[i], pts[i + 1]);
        else c.lineTo(pts[i], pts[i + 1]);
      }
      if (fill) {
        c.fillStyle = col;
        c.fill();
      } else {
        c.strokeStyle = col;
        c.lineWidth = l;
        c.stroke();
      }
    };
    const symbol = (id, x, y, r, col = W, width = 1.65) => {
      c.save();
      c.translate(x, y);
      c.scale(r / 24, r / 24);
      c.translate(-12, -12);
      c.strokeStyle = col;
      c.lineWidth = width;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.stroke(paths[id]);
      c.restore();
    };
    const diamond = (x, y, r, col, fill = false) =>
      poly([x, y - r, x + r, y, x, y + r, x - r, y, x, y - r], col, 1.12, fill);
    const bar = (x, y, W, H, u, col, bg = '#150e15c9') => {
      rect(x - 1, y - 1, W + 2, H + 2, bg);
      rect(x, y, W * clamp(u), H, col);
    };
    const glow = (x, y, r, a, b) => {
      let f = c.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, a);
      f.addColorStop(1, b);
      return f;
    };
    const fade = (x, y, c0, c1) => {
      let a = c.createLinearGradient(0, x, 0, y);
      a.addColorStop(0, c0);
      a.addColorStop(1, c1);
      return a;
    };
    for (let [k, r] of [
      ['red', 2.24],
      ['impact', 6.4],
      ['flare', 2.9],
      ['slash', 1.48],
      ['sweep', 3.64],
      ['burst', 1.72],
      ['catch', 1],
    ])
      this[k] = Math.max(0, this[k] - dt * r);
    if(this.earned&&(this.earned.t-=dt)<0)this.earned=null;
    if (this.chapter && (this.chapter.t -= dt) < 0) this.chapter = null;
    if (this.toast && (this.toast.t -= dt) < 0) this.toast = null;
    c.save();
    if (this.sweep) {
      c.save();
      c.translate(X, Y);
      c.rotate(this.deg);
      c.globalCompositeOperation = 'lighter';
      let f = this.sweep;
      const red = this.cutColor === 'red',
        sky = this.cutColor === 'blue',
        clash = this.cutColor === 'silver';
      const cold = red ? '#fe043580' : sky ? '#164affd0' : clash ? '#e2d5ffb1' : '#ff691281';
      const edge = red ? '#ff315c' : clash ? '#dcebff' : '#ffe363';
      c.globalAlpha = f * (opt.light ? 0.89 : 0.4);
      let curve = (j, off = 0) => {
        const v = j * 2 - 1;
        const bend = 0.14 - 0.35 * f - 0.111 * Math.pow(v - 0.12, 2) + 0.038 * v;
        return [v * Math.max(0.64 * w, 0.61 * h), bend * h + off * h * (1 - 0.78 * v * v)];
      };
      let layer = (a, b, col, opacity) => {
        c.globalAlpha = f * opacity * (opt.light ? 1 : 0.42);
        const pts = [];
        for (let j = 0; j <= 48; j++) pts.push(...curve(j / 48, a));
        for (let j = 48; j >= 0; j--) pts.push(...curve(j / 48, b));
        poly(pts, col, 1, true);
      };
      layer(-0.044, 0.048, cold, 0.52);
      layer(-0.013, 0.019, cold, 0.54);
      layer(-0.032, -0.007, edge, 0.49);
      layer(-0.021, -0.014, '#fffede', 1);
      layer(0.047, 0.05, edge, 0.92);
      layer(0.011, 0.012, '#fff0ed', 0.78);
      layer(0.07, 0.072, cold, 0.66);
      for (let j = 0; j < 26; j++) {
        const at = (j + 0.3 + this.sign * 0.55 * f) / 26;
        let [x, y] = curve(at, 0.048);
        let len = (0.46 + 0.3 * Math.cos(j * 2.35 + f * 6)) * h * 0.022;
        if (red) {
          rect(x, y, len * 1.56, len * 0.64, '#fd1d53');
          rect(x - len * 0.39, y + len * 1.34, len * 3, len * 0.21, '#ffc2d8');
        } else {
          poly(
            [
              x - len * 2,
              y,
              x - 0.27 * len,
              y - 0.28 * len,
              x,
              y - len,
              x + 0.28 * len,
              y - 0.29 * len,
              x + len * 2,
              y,
              x + 0.28 * len,
              y + 0.26 * len,
              x,
              y + len,
              x - 0.31 * len,
              y + 0.27 * len,
            ],
            edge,
            1,
            true,
          );
          diamond(x, y, len * 0.51, W, true);
        }
      }
      if (clash) {
        c.rotate(-this.deg * 2.34);
        layer(-0.026, 0.01, '#ffbd60', 0.65);
        layer(-0.012, -0.003, '#fff8d0', 1);
      }
      c.restore();
    }
    if (this.burst || p.transform) {
      c.save();
      c.translate(X, Y);
      c.globalAlpha = clamp(this.burst * 0.61 + Math.min(p.transform, 1) * 0.47);
      for (let i = 0; i < 48; i++) {
        let ang = i * 2.401 + t * 0.13,
          L = 1.21 - ((t * 2 + i * 0.141) % 1) * 0.42,
          F = L - 0.087 - 0.19 * (i % 5) * 0.2;
        let a = Math.sin(ang) * X * 1.2,
          b = Math.cos(ang) * Y * 1.2;
        poly([L * a, L * b, F * a, F * b], i % 2 ? '#ffe295b0' : '#ffffff8c', 1 + (i % 3));
      }
      c.restore();
    }
    if (p.divine || p.transform) {
      const k = p.transform ? 1 - p.transform / 1.46 : 1;
      c.save();
      c.globalAlpha = k;
      rect(0, 0, w, h, fade(0, h * 0.39, '#ff9d2845', '#ff9d2800'));
      rect(0, 0, w, h, fade(h, h * 0.6, '#ffa82d45', '#ffb92c00'));
      for (let i of [0, 1]) {
        c.save();
        if (i) {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        for (let j = 0; j < 6; j++)
          poly(
            [0, h * (0.18 + j * 0.087), u * (8 + j * 3), h * (0.33 + j * 0.067), 0, h * (0.55 + j * 0.074)],
            '#ffdd8875',
            1.1,
            true,
          );
        c.restore();
      }
      c.restore();
    }
    // Persistent low-HP vignette, independent of the transient injury flash.
    // The gradient reaches full strength at the MIDPOINT of every screen edge,
    // not just the corners. Keep the central aiming area transparent.
    const hpRatio=clamp(p.hp/Math.max(1,p.max));
    const lowEnabled=opt.lowHealth!==false&&!photo&&!cut&&!p.transform&&g.active;
    const lowTarget=lowEnabled&&hpRatio<.25? .24+.65*clamp((.25-hpRatio)/.25):0;
    this.lowShade+=(lowTarget-this.lowShade)*(1-Math.exp(-Math.max(0,dt)*6));
    if(this.lowShade>.003&&!photo&&!cut&&!p.transform&&opt.lowHealth!==false){
      c.save();
      c.globalCompositeOperation='source-over';
      c.globalAlpha=this.lowShade;
      c.translate(X,Y);c.scale(X,Y);
      const edge=c.createRadialGradient(0,0,0,0,0,1);
      edge.addColorStop(0,'#960b0e00');
      edge.addColorStop(.53,'#960b0e00');
      edge.addColorStop(.70,'#960b0e38');
      edge.addColorStop(.86,'#a00c12a6');
      edge.addColorStop(1,'#a30b12f2');
      rect(-1,-1,2,2,edge);
      c.restore();
    }
    if (this.red) {
      c.save();
      c.globalAlpha = this.red * (opt.light ? 1 : 0.55);
      rect(0, 0, w, h, glow(X, Y, Math.max(X, Y) * 1.11, '#b8080000', '#c71507d9'));
      c.translate(X, Y);
      c.rotate(this.dir - p.yaw);
      poly([-23 * u, -95 * u, 0, -111 * u, 23 * u, -95 * u, 0, -100 * u], R, 1, true);
      c.restore();
    }
    if (this.flare > 0) {
      c.globalAlpha = this.flare * (opt.light ? (this.slash ? 0.149 : 0.297) : 0.047);
      rect(0, 0, w, h, '#fff1bd');
      c.globalAlpha = 1;
    }
    if (photo) {
      c.restore();
      return;
    }
    if (cut || p.transform) {
      const tr = p.transform > 0;
      let ht = h * (tr ? 0.11 : 0.084);
      rect(0, 0, w, ht, '#100c10ed');
      rect(0, h - ht, w, ht, '#100c10ed');
      if (tr) {
        c.save();
        let k = 1 - p.transform / 1.46;
        c.globalAlpha = Math.sin(k * PI);
        c.translate(X, Y);
        for (let j = 0; j < 6; j++) {
          let a = (0.23 + 0.24 * k + j * 0.04) * Math.min(w, h);
          circle(0, 0, a, j % 2 ? G : '#fff8c567', j % 2 ? 1.2 : 3, t + j, t + j + 4.75);
        }
        for (let i = 0; i < 68; i++) {
          let ang = i * 2.41 + t,
            r =
              (k < 0.49 ? 1 - k * 1.7 : k * 1.9 - 0.79) *
              (0.24 + 0.36 * (((i * 37) % 21) / 21)) *
              Math.max(w, h);
          diamond(Math.cos(ang) * r, Math.sin(ang) * r, u * (2 + (i % 5)), i % 2 ? W : G, true);
        }
        c.restore();
        txt('卡 厄 斯 兰 那', X, h * 0.784, u * 28, G, 'center', ser, 700);
        if (opt.light) {
          c.globalAlpha = 0.8 * Math.max(0, 1 - Math.abs(k - 0.49) * 9);
          rect(0, 0, w, h, W);
          c.globalAlpha = 1;
        }
      } else {
        let line =
          g.state === 'intro'
            ? g.clock < 1.68
              ? '翁法罗斯　/　最后的逐火之旅'
              : '跨过黑潮，直面「毁灭」。'
            : g.state === 'descent'
              ? g.clock > 2.93
                ? '十二拍交锋　·　八胜击落焚风'
                : '焚　风'
              : g.clock < 2.36
                ? '纳努克。'
                : '我为你带来毁灭了！';
        if (g.state === 'descent')
          txt(
            g.clock > 2.93 ? '滑标进入色带时　单点攻击或格挡' : '绝 灭 大 君　 /　 Z E P H Y R O',
            X,
            h * 0.722,
            13 * u,
            G,
            'center',
            ser,
            600,
          );
        txt(
          line,
          X,
          h * 0.806,
          Math.min(w / (line.length + 2), u * (g.state === 'descent' ? 34 : 20)),
          W,
          'center',
          ser,
          700,
        );
      }
      c.restore();
      return;
    }
    rect(0, 0, w, Math.min(h * 0.22, 143 * u), fade(0, h * 0.2, '#110c12b9', '#110c1200'));
    rect(0, h * 0.74, w, h * 0.26, fade(h, h * 0.74, '#130d1491', '#130d1400'));
    // Enemy markers, attack cues and damage readouts.
    for (let a of g.mobs)
      if (!a.dead) {
        const r = dist(p, a),
          ang = diff(angle(p, a), p.yaw);
        let pos = this.mark([a.x, a.y + a.k.h + 0.28, a.z], camera);
        let on = pos && pos[0] > 0 && pos[0] < w;
        if (on && a !== b) {
          let [x, y] = pos,
            size = u * clamp(66 - r * 1.55, 31, 64);
          if (!a.tell && a === p.lock && y > 44 * u)
            txt(a.k.name, x, y - 26 * u, 13 * u, W, 'center', ser, 700);
          if (a.hp < a.max || a === p.lock || a.tell)
            bar(x - size / 2, y, size, 3.3 * u, a.hp / a.max, a.tell ? R : '#ff9956');
          if (a === p.lock) diamond(x, y - 11 * u, 6 * u, W);
          if (a.tell) {
            let cy = y - (p.lock === a ? 32 : 16) * u;
            circle(x, cy, 11 * u, BG, 1, 0, TAU, true);
            circle(x, cy, 11 * u, '#ff6a35', 2.6 * u, -PI / 2, -PI / 2 + TAU * a.tell);
            txt('!', x, cy, 16 * u, W, 'center', ser, 700);
          }
        } else if (!on && r < 25) {
          c.save();
          c.translate(X, Y);
          c.rotate(ang);
          let s = (a.tell ? 104 : 116) * u;
          poly(
            [-7 * u, -s, 0, -s - 10 * u, 7 * u, -s, 0, -s - 3 * u],
            a.tell ? '#ff6341' : '#ffdda2b9',
            1,
            true,
          );
          c.restore();
        }
      }
    for (let n of fx.numbers) {
      let loc = this.mark([n.x + n.t * n.q * 2, n.y + n.t * 1.33, n.z], camera);
      if (loc) {
        c.globalAlpha = clamp(2.5 - n.t * 3.4);
        txt(
          n.d,
          loc[0],
          loc[1] - 18 * u,
          (n.crit ? 25 : n.d > 95 ? 23 : 17) * u * (1 + 0.39 * Math.max(0, 1 - n.t * 6)),
          n.crit ? G : W,
          'center',
          'Georgia',
          700,
        );
      }
    }
    c.globalAlpha = 1;
    // Reticle and directional threats.
    c.save();
    c.translate(X, Y);
    c.shadowBlur = 3;
    c.shadowColor = '#140811';
    for (let j = 0; j < 4; j++) {
      c.rotate(PI * 0.5);
      poly([0, 5 * u, 0, 10 * u], W, 1.45 * u);
      if (this.catch) poly([7 * u, 7 * u, 15 * u, 15 * u], G, 2.6 * u);
    }
    diamond(0, 0, 2.2 * u, p.lock || (game.auto && p.assist) ? G : W, true);
    if (p.guard) circle(0, 0, 18 * u, p.parry ? G : M, 1.5 * u);
    c.restore();
    if (p.glide > 0 && p.divine && p.air > 0.04) {
      const k = clamp(p.glide / 0.66);
      for (let sign of [-1, 1]) {
        c.save();
        c.translate(X, Y + 26 * u);
        c.scale(sign * u, u);
        poly([4, 0, 16 + 17 * k, -2.2, 9, 1], G, 1, true);
        poly([11, 3, 21 + 20 * k, -1.2, 14, 4], W, 1, true);
        c.restore();
      }
    }
    for (const zone of g.zones) {
      if (zone.kind !== 'gravity') continue;
      const margin=dist(p,zone)-zone.r, inside=margin<0, pulling=margin<pullFalloff;
      const ang=diff(escapeDirection(zone,p),p.yaw);
      const color=inside?'#ffb38d':'#ffe2a1';
      const shift=Math.min(h*.184,94*u);
      const marker=shift*.59;
      if(pulling){
        c.save();
        c.translate(X,Y);
        c.rotate(ang);
        const push=-marker+3*u*Math.sin(zone.life*16);
        c.translate(0,push);
        poly([-11*u,6*u,0,-9*u,11*u,6*u,0,1*u],color,1,true);
        poly([-8*u,12*u,0,4*u,8*u,12*u,0,9*u],W,1,true);
        c.restore();
      }
      const zoneText=(inside?'向外冲刺  '+Math.ceil(-margin)+' m':pulling?'仍受引力  '+Math.ceil(pullFalloff-margin)+' m':'已脱离引力')+'   ·   '+zone.life.toFixed(1)+' s';
      const len=Math.min(w*.68,229*u);
      rect(X-len/2,Y+shift-16*u,len,30*u,'#0b0b15de');
      rect(X-len/2,Y+shift+13*u,len*zone.life/zone.dur,2*u,color);
      txt(zoneText,X,Y+shift-1*u,Math.min(14*u,len/14),color,'center',sans,650);
    }
    if (p.chain >= 3) {
      let x = w - 41 * u - this.safeX,
        y = (phone ? 128 : 177) * u + (pr ? 55 : 0);
      txt(p.chain, x, y, 32 * u, G, 'right', 'Georgia', 700);
      txt('连击', x, y + 23 * u, 12 * u, W, 'right');
      bar(x - 44 * u, y + 37 * u, 44 * u, 2.5 * u, p.chainTime / 2.92, G);
    }
    const top = this.top || 0,
      fy = Math.max(26 * u, 22) + top;
    let left = mar + 4 * u;
    if (!b) {
      txt(
        g.mode === 'endless'
          ? '无尽黑潮  /  ' + (g.wave + 1)
          : '第 ' + (g.wave + 1) + ' / 5 段　' + (chapters[g.wave]?.[0] || ''),
        left,
        fy,
        (phone ? 15 : 18) * u,
        W,
        'left',
        ser,
        700,
      );
      txt('击破  ' + g.cleared + ' / ' + g.waveTotal, left, fy + 24 * u, 13 * u, G, 'left');
    }
    if (g.road && (g.state === 'wave' || g.state === 'breath')) {
      const r = g.road,
        L = g.mobs.filter((a) => !a.dead),
        remain = Math.ceil(Math.max(0, p.z - r.end));
      const seek = g.spawned === g.waveTotal && L.length > 0 && (remain < 15 || L.length <= 2);
      const aim = seek ? L.sort((a, b) => dist(a, p) - dist(b, p))[0] : r.gate;
      const turn = diff(angle(p, aim), p.yaw);
      const cy = pr ? fy + 137 * u : fy + (phone ? 49 : 60) * u;
      const xx = X + clamp(turn / 0.99, -1, 1) * Math.min(w * 0.21, 220 * u);
      const col = seek ? '#ffa085' : r.open ? '#ffe19d' : remain <= 23 ? '#ff7a80' : G;
      c.save();
      c.translate(xx, cy);
      c.rotate(turn);
      poly([-8 * u, 5 * u, 0, -8 * u, 8 * u, 5 * u, 0, 1 * u], col, 1, true);
      c.restore();
      const label =
        (r.open
          ? r.breach < 0.68
            ? '解除封锁  '
            : g.wave === 4
              ? '走向焚风  '
              : '向前突破  '
          : seek
            ? '追击  '
            : remain <= 23
              ? '数据封锁  '
              : L.length === 0
                ? '推进  '
                : '前线  ') +
        (seek ? Math.ceil(dist(p, aim)) : remain) +
        ' m';
      txt(label, xx, cy + 18 * u, 13 * u, col, 'center', sans, 650);
      const width = Math.min(w * 0.28, phone ? 167 * u : 226 * u);
      rect(left, fy + 37 * u, width, 2.5 * u, '#fff6db42');
      rect(left, fy + 37 * u, width * clamp((r.start - p.z) / (r.start - r.end)), 2.5 * u, G);
    }
    const bx = phone ? left : mar + 87 * u,
      by = phone ? fy + (!b ? 50 : 1) * u : h - 66 * u,
      ww = (phone ? (pr ? 159 : 193) : 255) * u;
    if (!phone) {
      const hx = bx - 46 * u,
        hy = by - 3 * u,
        r = 35 * u,
        face = portraits[+!!p.divine];
      circle(hx, hy, r + 1.6 * u, '#201c23', 1, 0, TAU, true);
      circle(hx, hy, r + 1.8 * u, G, 1.11 * u, -1.3, 3.71);
      circle(hx, hy, r + 4 * u, '#eadccd80', 0.94 * u, 2.04, 5.03);
      c.save();
      circle(hx, hy, r, '#22212b', 1, 0, TAU, true);
      c.clip();
      if (face.naturalWidth)
        c.drawImage(
          face,
          ...(p.divine ? [288, 259, 131, 131] : [146, 34, 178, 178]),
          hx - r,
          hy - r,
          2 * r,
          2 * r,
        );
      c.fillStyle = p.divine ? '#fabc4d2a' : '#28244631';
      c.fillRect(hx - r, hy - r, 2 * r, 2 * r);
      c.restore();
      diamond(hx - r * 0.86, hy + r * 0.55, 7 * u, W, true);
      diamond(hx - r * 0.86, hy + r * 0.55, 4 * u, BG, true);
    }
    let ratio = p.hp / p.max;
    if (!phone)
      txt(
        p.divine ? '神厄  /  KHASLANA' : '白厄  /  PHAINON',
        bx,
        by - 19 * u,
        15.6 * u,
        W,
        'left',
        ser,
        600,
      );
    txt(Math.ceil(p.hp) + ' / ' + p.max, bx + ww, by - 14 * u, 12.6 * u, W, 'right', 'Georgia', 600);
    bar(bx, by, ww, phone ? 5 * u : 7 * u, ratio, ratio < 0.3 ? R : '#bdf9ec');
    const n = 12,
      value = p.divine ? (n * p.god) / game.godMax : p.energy;
    for (let j = 0; j < n; j++) {
      let x = bx + (j * ww) / n;
      bar(x, by + 11 * u, ww / n - 2 * u, 4.4 * u, clamp(value - j), p.divine ? '#fff8a8' : G);
    }
    const stateText = p.divine
      ? (p.finish ? '终击' : p.god.toFixed(1) + ' s') + '   毁伤 ' + p.ruin + '/7'+(p.ruin<7?' · '+(p.ruinHits||0)+'/4':'')
      : '火种 ' + p.energy + '/12';
    txt(stateText, bx, by + 30 * u, phone ? 11.4 * u : 13 * u, p.divine ? '#fff7cf' : G, 'left', sans, 600);
    if(g.ablaze||g.embers>0){
      const x=phone&&b?bx:bx+ww,y=phone&&!b?fy+24*u:by-(phone?13:33)*u;
      const align=phone&&b?'left':'right';
      c.save();
      if(g.ablaze){
        c.shadowColor='#ff5600';c.shadowBlur=8;
        rect(bx,by+4*u,ww*ratio,1.5*u,'#ff7c40');
        const size=Math.max(25,24*u);
        this.buffAnchor={x:align==='left'?x+size/2:x-size/2,y:y-size*.05,size};
      }else if(!phone||!b){
        txt('终结技  '+g.embers+'/10',x,y,phone?10.4*u:12*u,g.embers===9?'#ff984e':G,align,sans,600);
      }else{
        txt('终结技  '+g.embers+'/10',bx+ww,by+41*u,10.2*u,G,'right',sans,600);
      }
      c.restore();
    }
    if(this.earned&&!p.divine){
      const age=1.21-this.earned.t;
      c.save();c.globalAlpha=clamp(this.earned.t*4);
      const s=this.earned.kind==='dodge'?'完美闪避':'完美格反';
      const len=122*u,cy=by+(50-4*smooth(age*3))*u;
      rect(bx-3*u,cy-9*u,len,19*u,'#170d09b5');
      txt(s+'　火种 +1',bx+3*u,cy,12*u,'#ffe18f','left',sans,700);
      c.restore();
    }
    if (p.divine) {
      let sx = pr ? X : phone ? X : bx + 158 * u,
        sy = phone ? h - 25 * u : by + 31 * u;
      for (let j = 0; j < 7; j++)
        diamond(
          sx + (j - 3) * 11 * u,
          sy,
          4.7 * u,
          j < p.ruin ? (p.ruin >= 4 ? '#fff2ad' : G) : '#ffc55697',
          j < p.ruin,
        );
    }
    for (let j = 0; j < p.dashMax; j++)
      bar(
        bx + ww - (j + 1) * 32 * u,
        by + 25 * u,
        28 * u,
        3 * u,
        j < p.dashN ? 1 : j === p.dashN ? 1 - p.dashCD / (g.has(5) ? 1.54 : 2.12) : 0,
        '#c5efff',
      );
    if (b) {
      let bw = Math.min(w * (pr ? 0.81 : phone ? 0.39 : 0.494), 650 * u),
        y = pr ? fy + 85 * u : fy;
      txt(
        g.mode === 'drill'
          ? '演武　/　' + (actions[g.lesson]?.[0] || (g.lesson === 'cross' ? '剑刃交锋' : g.lesson==='furnace'?'焚世试炼':'自由试招'))
          : '✧　 焚风　/　ZEPHYRO　 ✧',
        X,
        y,
        17.5 * u,
        W,
        'center',
        ser,
        700,
      );
      bar(X - bw / 2, y + 16 * u, bw, 6 * u, b.hp / b.max, '#e54a49');
      for (let m of [0.3, 0.672]) rect(X - bw / 2 + bw * m - 1, y + 15 * u, 2, 9 * u, BG);
      bar(X - bw / 2, y + 26 * u, bw, 3.4 * u, b.stun > 0 ? b.stun / (b.stunDuration||2.48) : b.break / 100, b.stun ? G : W);
      for (let side of [-1, 1]) {
        const x = X + side * (bw / 2 + 7 * u);
        diamond(x, y + 19 * u, 6 * u, G, true);
        diamond(x, y + 19 * u, 3 * u, BG, true);
        poly([x, y + 19 * u, x + side * 50 * u, y + 19 * u], G, 1);
        poly(
          [
            x + side * 8 * u,
            y + 19 * u,
            x + side * 16 * u,
            y + 13 * u,
            x + side * 13 * u,
            y + 19 * u,
            x + side * 16 * u,
            y + 25 * u,
          ],
          G,
          1,
          true,
        );
      }
      if (g.fall) {
        const rec = g.airRecord,
          word = rec.result > 0 ? '击落焚风' : rec.result < 0 ? '被焚风击落' : '势均力敌';
        txt(
          word + '　·　' + rec.wins + ' / 12',
          X,
          Y + 42 * u,
          22 * u,
          rec.result < 0 ? '#ff907d' : G,
          'center',
          ser,
          700,
        );
        if (g.fall.landed && rec.bonus)
          txt('额外伤害　' + rec.bonus, X, Y + 70 * u, 16 * u, W, 'center', sans, 700);
      } else if (g.clash) {
        const beat = g.clash,
          m = clamp(beat.t / beat.len);
        const yp = Y + (pr ? 100 : 68) * u,
          guard = beat.need === 'guard',
          lit = guard ? '#92e6ff' : '#ffd073';
        const span = Math.min(124 * u, w * 0.294),
          low = beat.center - beat.window / beat.len,
          high = beat.center + (0.63 * beat.window) / beat.len;
        const mid = X - span,
          ok = m >= low && m <= high,
          col = beat.result ? (beat.won ? '#fff3ab' : '#ff7b67') : lit;
        c.save();
        let fade = c.createLinearGradient(X - span * 1.58, 0, X + span * 1.58, 0);
        for (let k of [0, 0.25, 0.5, 0.75, 1])
          fade.addColorStop(k, k === 0 || k === 1 ? '#0a0b1000' : '#060712de');
        rect(X - span * 1.58, yp - 26 * u, span * 3.16, 84 * u, fade);
        const key = guard ? (phone ? '点盾键' : '右键 / K') : phone ? '点剑键' : '左键 / J';
        const next = beat.sky && beat.i < 11 ? beat.sequence[beat.i + 1] : null;
        const msg = beat.result
          ? beat.result + (next ? '   ›   下拍' + (next === 'guard' ? '格挡' : '出剑') : '')
          : (guard ? '格挡' : '出剑') + '   ' + key + (beat.sky ? (ok ? '　现在' : '') : '');
        txt(msg, X, yp - 5 * u, 20 * u, col, 'center', ser, 700);
        rect(mid, yp + 14 * u, 2 * span, 3 * u, '#fff8df69');
        rect(mid + low * 2 * span, yp + 10 * u, (high - low) * 2 * span, 11 * u, lit);
        rect(mid + beat.center * 2 * span - 1, yp + 7 * u, 2, 17 * u, W);
        const x = mid + m * 2 * span;
        diamond(x, yp + 15 * u, 9 * u, '#100e1b', true);
        diamond(x, yp + 15 * u, 7 * u, ok ? W : col, true);
        if (beat.sky) {
          const caption = '天穹交锋　' + (beat.i + 1) + ' / 12　　胜 ' + beat.success + '　·　8 胜击落';
          const veil = c.createLinearGradient(X - 168 * u, 0, X + 168 * u, 0);
          for (let i of [0, 0.22, 0.78, 1])
            veil.addColorStop(i, i === 0 || i === 1 ? '#07061100' : '#070611c9');
          rect(X - 168 * u, y + 36 * u, 336 * u, 27 * u, veil);
          txt(caption, X, y + 49 * u, 13.6 * u, W, 'center', ser, 700);
          if (beat.contact) {
            rect(X - 52 * u, yp - 51 * u, 104 * u, 25 * u, '#070611c9');
            txt(
              (beat.won ? '焚风' : '白厄') + '  −' + beat.lastLoss,
              X,
              yp - 38 * u,
              15 * u,
              beat.won ? G : '#ff8375',
              'center',
              sans,
              700,
            );
          }
        }
        for (let j = 0; j < (beat.sky ? 12 : 3); j++) {
          const xx = beat.sky ? X + span * ((j - 5.5) / 5.9) : X - span + (j * 19 + 6) * u;
          diamond(
            xx,
            yp + 39 * u,
            5 * u,
            j < beat.results.length ? (beat.results[j] ? G : '#fa6253') : W,
            j < beat.results.length,
          );
          if (j === beat.i) circle(xx, yp + 39 * u, 8 * u, col, 1.2 * u);
        }
        if (!beat.sky)
          txt(
            beat.result
              ? beat.won
                ? '命中  ' + beat.success + ' / 2'
                : '下一拍松开再点'
              : ok
                ? '现在点按'
                : '滑标入色带时点按',
            X + 26 * u,
            yp + 39 * u,
            13.8 * u,
            ok ? col : W,
            'center',
            sans,
            600,
          );
        c.restore();
      } else if (b.guard > 0)
        txt('焚风架剑　·　近身攻击可拼刀', X, y + 50 * u, 15 * u, W, 'center', ser, 700);
      else if (!b.wind && !b.stun)
        for (let j = 0; j < 3; j++)
          diamond(
            X + (j - 1) * 18 * u,
            y + 43 * u,
            5 * u,
            j >= b.phase - 1 ? G : '#dccba9ab',
            j >= b.phase - 1,
          );
      if (b.stun > 0) {
        txt((b.stun>1.85?'失衡　':b.stun>.85?'跪地 · 易伤　':'起身　') + b.stun.toFixed(1) + ' s', X, y + 50 * u, 15.5 * u, G, 'center', sans, 700);
      }
      if (b.wind > 0 && b.move) {
        const [n, hint] = actions[b.move];
        txt(
          n + '　·　' + hint,
          X,
          y + 53 * u,
          Math.min(16 * u, w / 23),
          b.move === 'eclipse' ? '#ffd5a5' : '#ffdfbb',
          'center',
          sans,
          600,
        );
        bar(X - bw * 0.28, y + 68 * u, bw * 0.56, 3 * u, b.tell, R);
      }
    }
    if (!b || !phone) {
      const rad = (phone ? 35 : 46) * u,
        xx = b ? mar + rad : w - mar - rad - 38,
        yy = phone ? fy + rad * 0.52 : fy + rad * 0.54;
      circle(xx, yy, rad, '#120e15a8', 1, 0, TAU, true);
      circle(xx, yy, rad, '#f5dc9b82');
      circle(xx, yy, rad * 0.52, '#f5dc9b3b');
      poly([xx - 3 * u, yy + 3 * u, xx, yy - 5 * u, xx + 3 * u, yy + 3 * u], W, 1, true);
      for (let a of g.mobs)
        if (!a.dead) {
          let d = rad * clamp(dist(a, p) / 82, 0.1, 0.906),
            a0 = angle(p, a) - p.yaw;
          diamond(
            xx + Math.sin(a0) * d,
            yy - Math.cos(a0) * d,
            (a.tell ? 4.2 : 2.85) * u,
            a.tell ? W : '#ff8542',
            true,
          );
        }
    }
    if (b && !phone) {
      txt(g.mode === 'drill' ? '演武场' : '耀斑', mar, fy + 107 * u, 16 * u, W, 'left', ser, 700);
      rect(mar, fy + 122 * u, 166 * u, 1, '#ead7ae8a');
      txt(
        g.mode === 'drill'
          ? '受击 ' + g.practiceHits + '　拼刀胜出 ' + g.clashes
          : g.clash?.sky
            ? '每拍单点　·　败者扣血'
            : '与焚风 · ZEPHYRO 决战',
        mar,
        fy + 141 * u,
        13 * u,
        W,
        'left',
        ser,
        500,
      );
    }
    if (this.chapter && !b && g.state === 'wave') {
      let { t, hint } = this.chapter;
      c.globalAlpha = clamp(t * 1.4);
      txt(
        hint,
        X,
        pr ? fy + 127 * u : phone ? fy + 9 * u : fy + 16 * u,
        Math.min((phone ? 14 : 16) * u, w / (pr ? 23 : 41)),
        W,
        'center',
        ser,
        600,
      );
      c.globalAlpha = 1;
    }
    if (this.toast && !g.clash && !(g.mode === 'drill' && b?.wind)) {
      let k = this.toast;
      c.globalAlpha = clamp(k.t * 2.1);
      txt(k.text, X, Y + (pr ? -137 : 79) * u, (phone ? 15.5 : 18) * u, k.col, 'center', sans, 600);
      c.globalAlpha = 1;
    }
    if (phone && !g.clash?.sky && !g.fall) {
      let { x, y, r } = this.pad;
      if (stick?.id != null) {
        x = stick.x;
        y = stick.y;
      }
      circle(x, y, r, '#140d143c', 1, 0, TAU, true);
      circle(x, y, r, '#ffe8bf80', 1.25 * u);
      for (let j = 0; j < 4; j++)
        circle(x, y, r * 0.84, '#f8e2bc9e', 2 * u, j * PI * 0.5 - 0.22, j * PI * 0.5 + 0.22);
      let dx = stick?.dx || 0,
        dy = stick?.dy || 0;
      circle(x + dx * r * 0.63, y + dy * r * 0.63, r * 0.39, '#ffe8bd61', 1, 0, TAU, true);
      circle(x + dx * r * 0.63, y + dy * r * 0.63, r * 0.39, '#fff4dcad');
    }
    const buttons = phone
      ? this.buttons
      : ['q', 'w', 'f', 'god'].map((id, i) => ({
          id,
          x: w - mar - u * (310 - 87 * i),
          y: h - 83 * u,
          r: (i === 3 ? 33 : 27) * u,
        }));
    const form=!!p.divine;
    if(this.coolForm!==form){this.coolPrev=p.cd.slice();this.coolPulse=[0,0,0];this.coolForm=form;}
    for(let j=0;j<3;j++){
      this.coolPulse[j]=Math.max(0,(this.coolPulse[j]||0)-dt);
      if(this.coolPrev[j]>0&&p.cd[j]<=0)this.coolPulse[j]=.25;
      this.coolPrev[j]=p.cd[j];
    }
    for (let { x, y, r, id } of buttons) {
      if (g.fall || (g.clash?.sky && id !== 'guard' && id !== 'atk')) continue;
      const i = ['q', 'w', 'f', 'god'].indexOf(id);
      let key =
        i === 3
          ? 'sun'
          : i >= 0
            ? p.divine
              ? ['star', 'blitz', 'end'][i]
              : id
            : id === 'atk'
              ? 'blade'
              : id;
      let cool =
        i === 3 ? 0 : i >= 0 ? p.cd[i] : id === 'dash' && !p.dashN ? p.dashCD : id === 'guard' ? p.brace : 0;
      const star=i===0&&form,empty=star&&!p.ruin,full=star&&p.ruin>=4&&!cool;
      const on =
        full || (i === 3 && (ready || p.divine)) ||
        (id === 'lock' && p.lock) ||
        (g.clash
          ? id === g.clash.need && !g.clash.contact
          : (id === 'guard' && p.guard) || (id === 'atk' && p.attack));
      if (g.clash && id === g.clash.need) {
        const beat = g.clash,
          live = beat.t >= beat.len*beat.center-beat.window && beat.t <= beat.len*beat.center+.63*beat.window && !beat.contact;
        circle(x, y, r * (live ? 1.12 : 1.27), id === 'guard' ? '#8fecff' : G, live ? 4 * u : 1.3 * u);
        cool = 0;
      }
      if (on) circle(x, y, r * 1.51, glow(x, y, r * 1.52, '#ffbf4ca4', '#ffac2800'), 1, 0, TAU, true);
      circle(x, y, r, BG, 1, 0, TAU, true);
      circle(x, y, r, on ? G : i === 3 ? '#ffd57973' : '#fff2ccaa', on ? 2.1 * u : 1.25 * u);
      if (!phone) {
        circle(x, y, r + 3.4 * u, on ? G : '#ffeac790', 0.94 * u, 3.15, 5.99);
        diamond(x, y - r - 3.4 * u, 3.5 * u, on ? G : W, true);
      }
      if(i>=0&&i<3&&cool){
        const max=(form?godCD:baseCD)[i]*(g.has(3)?.72:1);
        if(max>0)circle(x,y,r*.89,'#e5c280bc',2*u,-PI/2,-PI/2+TAU*clamp(1-cool/max));
      }
      if(i>=0&&i<3&&!cool&&!empty&&this.coolPulse[i]>0){
        c.save();c.globalAlpha=.6*this.coolPulse[i]/.25;circle(x,y,r+3*u,G,2*u);c.restore();
      }
      if (i === 3)
        circle(
          x,
          y,
          r * 0.887,
          G,
          2.45 * u,
          -PI / 2,
          -PI / 2 + TAU * (p.divine ? p.god / game.godMax : p.energy / 12),
        );
      c.globalAlpha = cool ? 0.26 : empty ? .34 : 1;
      symbol(
        key,
        x,
        y - (phone && i >= 0 ? 0.225 * r : 0),
        r * (i < 0 ? 1.08 : phone ? 0.775 : 0.98),
        on || i === 3 ? G : W,
      );
      c.globalAlpha = 1;
      if (i >= 0) {
        if (phone)
          txt(
            i === 3 && p.divine ? (p.finish ? '终击' : Math.ceil(p.god) + '秒') : star&&!cool?(empty?'缺毁伤':Math.min(4,p.ruin)*16+'陨石'):skills[i][+!!p.divine],
            x,
            y + r * 0.513,
            11.75 * u,
            G,
            'center',
            sans,
            600,
          );
        else {
          txt(['Q', 'E', 'F', 'R'][i], x, y - r - 16 * u, 14.5 * u, W, 'center', 'Georgia', 700);
          txt(skills[i][+!!p.divine], x, y + 47 * u, 14.5 * u, on ? G : W, 'center', ser, 600);
          if(star&&!cool)txt(empty?'毁伤不足':Math.min(4,p.ruin)*16+' 颗陨石',x,y+63*u,10.5*u,full?G:M,'center',sans,600);
        }
      }
      if (cool)
        txt(
          cool < 1 ? cool.toFixed(1) : Math.ceil(cool),
          x,
          y - (phone ? 3 : 0),
          18 * u,
          W,
          'center',
          'Georgia',
          700,
        );
      if (phone && id === 'dash')
        for (let j = 0; j < p.dashMax; j++)
          diamond(
            x + (j - (p.dashMax - 1) / 2) * 10 * u,
            y + r * 0.56,
            3.4 * u,
            j < p.dashN ? G : M,
            j < p.dashN,
          );
    }
    if (!phone && w / h > 1.48 && g.elapsed < 12)
      txt(
        nolock ? '拖动转向　·　J 连斩　·　Tab 锁定' : 'Shift 闪避　 ·　右键 格反　 ·　Tab 锁定',
        X,
        h - 32 * u,
        12.5 * u,
        M,
      );
    if (opt.fps) txt(fps + ' FPS', X, h - 12 * u, 12 * u, G);
    c.restore();
  }
}
