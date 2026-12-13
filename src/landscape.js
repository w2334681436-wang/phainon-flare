// A file URL cannot assume permission to lock the physical screen.
// A single landscape browsing context preserves CSS, canvas and hit testing.
function mountWideGame() {
  const content = '<!doctype html>' + document.documentElement.outerHTML;
  const frame = document.createElement('iframe');
  frame.id = 'wideGame';
  frame.title = document.title;
  frame.allowFullscreen = true;
  frame.style.cssText = 'position:fixed;top:0;left:0;display:block;border:0;transform-origin:0 0;background:#110e13';
  function fit() {
    const w = innerWidth, h = innerHeight;
    frame.style.width = Math.max(w,h)+'px';
    frame.style.height = Math.min(w,h)+'px';
    frame.style.transform = h>w ? 'translateX('+w+'px) rotate(90deg)' : 'none';
  }
  fit();
  addEventListener('resize',fit);
  document.addEventListener('fullscreenchange',()=>{
    fit();
    if(document.fullscreenElement) {
      try { screen.orientation?.lock?.('landscape')?.catch(()=>{}); } catch {}
    }
  });
  frame.srcdoc = content;
  document.body.replaceChildren(frame);
}
