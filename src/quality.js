import auto from '../art/mode-auto.webp';
import flow from '../art/mode-flow.webp';
import balance from '../art/mode-balance.webp';
import max from '../art/mode-max.webp';

export const presets = ['自适应','流畅','均衡','极致'];
const captures = [auto,flow,balance,max];
export const compactDisplay=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1;

// Keep the actual render limit and the menu estimate on the same path.
export function renderScale(w,h,opt,limit=Infinity,perf=1){
  const q=opt.quality;
  const factor=[compactDisplay?1.24:1.33,.79,1.21,2.5][q];
  const cap=[compactDisplay?1260000:2304000,650000,1650000,8294400][q];
  return Math.min(Math.min(devicePixelRatio||1,factor)*opt.resolution*.01,
                  Math.sqrt(cap/(w*h)),limit/Math.max(w,h))*(q===0?perf:1);
}
function explain(opt){
  const q=opt.quality;
  let s=[
    '随帧率调节渲染比例，保留动态投影。',
    '简化投影与反射，关闭辉光和多重采样。',
    '动态投影、地形遮蔽和白洞倒影。',
    ['高精度投影',opt.tracing&&'混合光追',opt.contact&&'接触阴影',opt.msaa&&'多重采样'].filter(Boolean).join('、')+'。'
  ][q];
  if(q!==1&&!opt.bloom)s+='辉光已关闭。';
  return s;
}
export function previewTemplate(q){
  return '<section class="qualityView"><div class="presets" aria-label="选择画面精度">'+
    presets.map((n,i)=>'<button data-a="preset'+i+'" aria-pressed="'+(q===i)+'">'+n+'</button>').join('')+
    '</div><div class="sample"><div class="qShot"><img class="current" alt="所选画质的游戏实景"><img alt="" class="ref">'+
    '<span class="qReference"></span><span class="qName"></span><i></i>'+
    '<input aria-label="滑动画质对比分界线" type="range" class="split" min="0" max="100" value="29"></div>'+
    '<div class="qCaption"><b class="qSize"></b><div class="qInfo"></div><small>同机位实拍 · 滑动对比默认效果</small></div></div></section>';
}
export function updateEstimate(root,opt){
  const box=root.querySelector('.qualityView');
  if(!box)return;
  const scale=renderScale(innerWidth,innerHeight,opt);
  box.querySelector('.qSize').textContent=(opt.quality===0?'动态上限约 ':'渲染约 ')+Math.round(innerWidth*scale)+' × '+Math.round(innerHeight*scale);
  box.querySelector('.qInfo').textContent=explain(opt);
}
export function setupPreview(root,opt){
  const box=root.querySelector('.qualityView');
  if(!box)return;
  const q=opt.quality,ref=q===1?3:1;
  box.querySelector('.current').src=captures[q];
  box.querySelector('.ref').src=captures[ref];
  box.querySelector('.qReference').textContent=presets[ref];
  box.querySelector('.qName').textContent=presets[q];
  const slider=box.querySelector('.split');
  slider.oninput=()=>{
    box.style.setProperty('--split',slider.value+'%');
    box.querySelector('.qReference').hidden=slider.value<19;
    box.querySelector('.qName').hidden=slider.value>76;
    slider.setAttribute('aria-valuetext',presets[ref]+slider.value+'%，'+presets[q]+(100-slider.value)+'%');
  };
  slider.oninput();
  updateEstimate(root,opt);
}
