import movie from '../media/prologue.webm';
export function bytes(data) {
  const source = data.slice(data.indexOf(',') + 1);
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(source);
  const result = new Uint8Array((source.length * 3) / 4);
  let j = 0;
  for (let i = 0; i < source.length; i += 65536) {
    const part = atob(source.slice(i, i + 65536));
    for (let a = 0; a < part.length; a++) result[j++] = part.charCodeAt(a);
  }
  return result.subarray(0, j);
}
// The cover stays opaque until the first frame of the actual battlefield has been drawn.
export class Opening {
  constructor(finish, reset, canReveal = () => true) {
    this.canReveal = canReveal;
    this.finish = finish;
    this.reset = reset;
    const box = (this.box = document.createElement('section'));
    box.id = 'reel';
    box.hidden = true;
    box.innerHTML =
      '<video playsinline webkit-playsinline preload="auto" disablepictureinpicture></video><button type="button" class="continuefilm" hidden>继续播放</button><button type="button" class="cutfilm">跳过　▸▸</button><i></i>';
    document.body.append(box);
    const v = (this.v = box.firstChild);
    this.resume = box.children[1];
    this.resume.onclick = () => this.play();
    box.children[2].onclick = () => this.skip();
    v.onended = () => this.skip(true);
    v.onerror = () => this.skip();
    v.onclick = () => (v.paused ? this.play() : this.hold());
    v.onplaying = () => (this.resume.hidden = true);
    this.waiting = false;
  }
  // One local URL for the lifetime of the shell. Warming never calls play().
  prime() {
    if (this.v.src) return;
    try {
      this.v.src = URL.createObjectURL(new Blob([bytes(movie)], { type: 'video/webm' }));
      this.v.load();
    } catch {
      if (this.active) this.skip();
    }
  }
  start(opt) {
    this.close();
    this.opt = opt;
    this.active = true;
    this.phase = 0;
    this.box.hidden = false;
    this.box.className = 'project';
    this.resume.hidden = true;
    const v = this.v;
    this.prime();
    if (v.error || !v.src) return this.skip();
    if (v.currentTime) v.currentTime = 0;
    v.muted = !opt.sound;
    v.volume = 0.94;
    this.play();
  }
  play() {
    if (!this.active || this.phase) return;
    this.resume.hidden = true;
    this.v.play().catch((e) => {
      if (this.active && !this.phase) {
        if (e.name === 'NotSupportedError') this.skip();
        else this.resume.hidden = false;
      }
    });
  }
  hold() {
    if (!this.active || this.phase) return;
    this.v.pause();
    this.resume.hidden = false;
  }
  skip(completed=false) {
    if (!this.active || this.phase) return;
    this.phase = 1;
    this.box.className = 'close';
    this.resume.hidden = true;
    const v = this.v;
    let start = performance.now();
    const fade = (t) => {
      if (!this.active || this.phase !== 1) return;
      v.volume = Math.max(0, 0.94 * (1 - Math.max(0, t - start) / 440));
      if (t - start < 540) {
        this.r = requestAnimationFrame(fade);
        return;
      }
      v.pause();
      if(!this.canReveal()){
        this.r = requestAnimationFrame(fade);
        return;
      }
      this.phase = 2;
      this.finish(completed);
      this.r = requestAnimationFrame(() => {
        this.box.className = 'reveal';
        this.r = requestAnimationFrame(() => {
          this.waiting = false;
          this.timeout = setTimeout(() => this.close(), 810);
        });
      });
    };
    this.r = requestAnimationFrame(fade);
  }
  close() {
    cancelAnimationFrame(this.r);
    clearTimeout(this.timeout);
    this.active = false;
    this.box.hidden = true;
    this.v.pause();
    this.phase = 0;
    this.waiting = true;
    this.reset();
  }
}
