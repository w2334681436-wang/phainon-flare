// Paused exposure. The lens is independent from the simulation's look, lock,
// hand state, energy and the phase of the attack. All images stay local.
import { clamp } from './common.js';

export class Viewfinder {
  constructor(app, refresh, save, close) {
    this.app = app;
    this.refresh = refresh;
    this.save = save;
    this.close = close;
    this.on = false;
    this.reset();
  }
  reset() {
    this.turn = this.tilt = this.roll = 0;
    this.zoom = this.exposure = 100;
    this.weapon = true;
    this.pointer = null;
    this.hidden = false;
  }
  open() {
    this.reset();
    this.on = true;
    this.build();
    this.refresh();
  }
  button(k, label) {
    return '<button type="button" data-photo="' + k + '">' + label + '</button>';
  }
  range(k, n, min, max, suffix) {
    return (
      '<label>' +
      n +
      '<input type="range" aria-label="' +
      n +
      '" data-lens="' +
      k +
      '" min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      this[k] +
      '"><output>' +
      this[k] +
      suffix +
      '</output></label>'
    );
  }
  build() {
    const downloadable = !/; wv\)/i.test(navigator.userAgent);
    const root = document.createElement('section');
    root.className = 'overlay finder';
    root.innerHTML =
      '<div class="finderPad"></div><header><b>定格取景</b><span>拖动转向　·　轻触空白隐藏工具　·　可用系统截图</span>' +
      this.button('close', '返回') +
      '</header>' +
      '<footer><div>' +
      this.range('zoom', '焦距', 65, 275, '%') +
      this.range('roll', '倾角', -30, 30, '°') +
      this.range('exposure', '曝光', 55, 148, '%') +
      '</div><nav>' +
      this.button('weapon', '隐藏手与剑') +
      this.button('reset', '复位') +
      (downloadable ? this.button('save', '保存 PNG') : '') +
      this.button('hide', '隐藏工具') +
      '</nav></footer>';
    this.app.replaceChildren(root);
    this.root = root;
    root.oninput = (e) => {
      const id = e.target.dataset.lens;
      if (!id) return;
      this[id] = Number(e.target.value);
      e.target.nextElementSibling.textContent = this[id] + (id === 'roll' ? '°' : '%');
      this.refresh();
    };
    root.onclick = (e) => {
      const key = e.target.dataset.photo;
      if (!key) return;
      if (key === 'close') {
        this.close();
        return;
      }
      if (key === 'weapon') {
        this.weapon = !this.weapon;
        e.target.textContent = this.weapon ? '隐藏手与剑' : '显示手与剑';
      }
      if (key === 'reset') {
        this.reset();
        this.build();
      }
      if (key === 'hide') {
        this.toggle();
        return;
      }
      if (key === 'save') {
        this.save();
        return;
      }
      this.refresh();
    };
    const pad = root.firstElementChild;
    pad.onpointerdown = (e) => {
      if (this.pointer) return;
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, total: 0 };
      pad.setPointerCapture(e.pointerId);
    };
    pad.onpointermove = (e) => {
      const p = this.pointer;
      if (!p || e.pointerId !== p.id) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.total += Math.abs(dx) + Math.abs(dy);
      const scale = ((2.59 / Math.max(innerHeight, innerWidth)) * 100) / this.zoom;
      this.turn += dx * scale;
      this.tilt = clamp(this.tilt - dy * scale, -2.5, 2.5);
      p.x = e.clientX;
      p.y = e.clientY;
      this.refresh();
    };
    pad.onpointerup = (e) => {
      if (e.pointerId !== this.pointer?.id) return;
      if (this.pointer.total < 7) this.toggle();
      this.pointer = null;
    };
    pad.onpointercancel = () => {
      this.pointer = null;
    };
    pad.onwheel = (e) => {
      e.preventDefault();
      this.zoom = clamp(this.zoom - 5 * Math.sign(e.deltaY), 65, 275);
      const slider = root.querySelector('[data-lens=zoom]');
      slider.value = this.zoom;
      slider.nextElementSibling.textContent = this.zoom + '%';
      this.refresh();
    };
  }
  toggle() {
    this.hidden = !this.hidden;
    this.root.classList.toggle('clean', this.hidden);
  }
}

export function stillImage(render, world, overlay) {
  const out = document.createElement('canvas');
  out.width = world.width;
  out.height = world.height;
  const ctx = out.getContext('2d', { alpha: false });
  render();
  ctx.drawImage(world, 0, 0);
  ctx.drawImage(overlay, 0, 0, out.width, out.height);
  out.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement('a');
    link.download =
      '耀斑-' +
      new Date()
        .toISOString()
        .replace(/[^0-9]/g, '')
        .slice(0, 14) +
      '.png';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 12000);
  }, 'image/png');
}
