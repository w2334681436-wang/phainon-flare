// A single foreground surface draws the dust from all twelve cards. The
// cards themselves remain live, so names and crests stay sharp on tablets.
import {traits,symbol} from './blessings.js';
import {seed,clamp,lerp,smooth,TAU} from './common.js';
const {sin,cos,PI}=Math;
const ease=(t,a,b)=>smooth((t-a)/(b-a));
const tint=id=>'#'+traits[id][4];
function halo(c,x,y,r,color,opacity){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(.22,color+'91');light.addColorStop(1,color+'00');
  c.globalAlpha=opacity;c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
}
function spark(c,x,y,r,k,col){
  c.fillStyle=col;c.globalAlpha=clamp(k);c.beginPath();
  c.moveTo(x,y-r);c.lineTo(x+r*.125,y-r*.1);c.lineTo(x+r*.72,y);
  c.lineTo(x+r*.125,y+r*.1);c.lineTo(x,y+r);c.lineTo(x-r*.125,y+r*.1);
  c.lineTo(x-r*.72,y);c.lineTo(x-r*.125,y-r*.1);c.closePath();c.fill();
}
export class Inheritance {
  constructor(app,id,motion,done,chime){
    this.done=done;this.id=id;this.all=id===null;
    this.duration=this.all?5.47:2.06;
    this.motion=motion;this.chime=chime;
    const stage=this.stage=document.createElement('section');
    stage.id='rite';
    if(this.all){
      stage.innerHTML='<div class="honours"><header>十二黄金裔</header>'+
        traits.map(([name,,domain],i)=>'<article data-gift="'+i+'" style="--tone:'+tint(i)+'" class="sigil"><b>'+domain+'</b>'+symbol(i)+'<strong>'+name+'</strong></article>').join('')+
        '<p>完美白厄　·　十二赐福</p></div><canvas></canvas><button type="button" class="skiprite">跳过　›</button>';
      if(document.pointerLockElement)stage.lastChild.textContent='空格跳过';
      stage.lastChild.onclick=()=>this.finish();
    }else{
      const draw=app.querySelector('.draw');
      stage.innerHTML='<canvas></canvas><div class="ingot" style="color:'+tint(id)+'">'+traits[id][0]+'　·　'+traits[id][3]+'</div>';
      stage.prepend(draw);
      for(const el of draw.querySelectorAll('button'))el.tabIndex=-1;
      this.labels=draw.querySelectorAll('header,footer,.reroll');
    }
    document.body.append(stage);
    const rng=seed(456+Number(id));
    this.pieces=Array.from(stage.querySelectorAll(this.all?'.sigil':'.oracle'),(el,i)=>{
      const index=this.all?i:+el.dataset.a.slice(4);
      const count=this.all?93:index===id?384:126;
      const dust=Array.from({length:count},()=>[rng(),rng(),rng(),rng(),rng()]);
      return {el,i,index,col:tint(index),dust};
    });
    this.sky=stage.querySelector('canvas');
    this.ctx=this.sky.getContext('2d');
    this.start=0;this.t=0;this.next=0;
    const tick=now=>{
      if(!this.done)return;
      const step=this.start?Math.max(0,Math.min(.09,.001*(now-this.start))):0;
      this.start=now;
      if(!document.hidden&&!this.hold)this.t+=step;
      if(this.t>=this.duration){this.finish();return;}
      this.paint(this.t);
      this.raf=requestAnimationFrame(tick);
    };
    this.paint(0);
    this.raf=requestAnimationFrame(tick);
  }
  finish(){
    if(!this.done)return;
    cancelAnimationFrame(this.raf);
    const done=this.done;this.done=null;
    this.stage.remove();
    done();
  }
  layout(W,H){
    const d=Math.min(2,devicePixelRatio,2160/Math.max(W,H));
    this.W=W;this.H=H;
    this.sky.width=Math.round(W*d);this.sky.height=Math.round(H*d);
    this.ctx.setTransform(d,0,0,d,0,0);
    const cols=W/H>1.24?6:W/H>.839?4:3,rows=12/cols;
    const w=Math.min(.885*W/(cols+.105*(cols-1)),.655*H/(1.42*rows+.14*(rows-1))),h=w*1.42;
    for(const p of this.pieces){
      const {el,i}=p;
      if(this.all){
        p.w=w;p.h=h;p.x=W/2+(i%cols-(cols-1)/2)*w*1.105;
        p.y=H*.466+(Math.floor(i/cols)-(rows-1)/2)*h*1.098;
        Object.assign(el.style,{width:w+'px',height:h+'px',left:(p.x-w*.5)+'px',top:(p.y-h*.5)+'px',
          fontSize:clamp(w/8.3,9,21)+'px'});
      }else{
        el.style.transform='none';
        const r=el.getBoundingClientRect();
        p.w=r.width;p.h=r.height;p.x=r.left+r.width/2;p.y=r.top+r.height/2;
      }
    }
  }
  paint(t){
    const c=this.ctx,W=innerWidth,H=innerHeight,all=this.all;
    if(!c||W===0||H===0)return;
    if(this.W!==W||this.H!==H)this.layout(W,H);
    if(t>=this.next&&this.next!==Infinity){
      this.chime?.(this.next?'receive':'unseal');
      this.next=this.next?Infinity:all?3.32:.91;
    }
    this.stage.style.opacity=1-ease(t,this.duration-.39,this.duration);
    const u=Math.min(W,H),cx=W*.5,cy=H*(all?.864:.869),pulse=ease(t,all?2.42:.32,all?4.5:1.58);
    if(!all){
      const f=1-ease(t,0,.246);
      for(const el of this.labels)el.style.opacity=f;
      this.stage.lastChild.style.opacity=ease(t,.34,.74);
    }
    c.clearRect(0,0,W,H);c.globalCompositeOperation='lighter';
    for(let i=0;i<134;i++){
      const x=W*((i*.61803)%1),y=H*((.9+i*.7548-.015*t)%1);
      spark(c,x,y,u*(.0016+(i%6)*.00067),.32+.26*sin(i*4+t*1.83),'#ffdc96');
    }
    const r=u*(.027+.014*pulse);
    for(const p of this.pieces)this.drawCard(p,c,t,cx,cy,u);
    for(let j=0;j<3;j++){
      c.strokeStyle=j===2?'#ffb355':'#ffedb9';c.lineWidth=.72+j*.33;
      c.globalAlpha=.57+.24*sin(j+t);
      c.beginPath();c.arc(cx,cy,r*(1+j*.31),t*(j+1),t*(j+1)+TAU*(j?.72:1));c.stroke();
    }
    for(let i=0;i<12;i++){
      const a=i*PI/6-PI/2;
      spark(c,cx+cos(a)*r*1.64,cy+sin(a)*r*1.64,r*(.16+.072*sin(t*6+i)),.78,tint(i));
    }
    halo(c,cx,cy,r*(2.7+2*pulse),'#ff982c',.38+.38*pulse);
    const spike=1+.166*sin(9*t)+1.46*ease(t,this.duration-.76,this.duration-.33);
    spark(c,cx,cy,r*1.36*spike,1,'#fff2c1');
    c.save();c.translate(cx,cy);c.scale(6.4,.22);spark(c,0,0,r*2.1*spike,.82,'#ffe4a9');c.restore();
  }
  drawCard(p,c,t,cx,cy,u){
    const {el,i,index,col,w,h}=p,chosen=this.all||index===this.id;
    const off=this.all?.136*i:0, enter=this.all?ease(t,off,off+.568):1;
    const at=this.all?2.476+i*.084:chosen?.562:.038;
    const age=t-at, duration=this.all?.796:chosen?.716:.417;
    const dissolve=clamp(age/duration), hot=ease(age,-.39,-.06)*(1-dissolve);
    const move=1-enter, lift=ease(t,0,.41);
    const x=p.x+(this.all?(i%2?-1:1)*move*this.W*.965:chosen?(cx-p.x)*lift*.47:0),
      y=p.y+(this.all?(i%3-1)*this.H*.814*move+sin(t*2.8+i)*h*.016:chosen?-.056*h*lift:0);
    const zoom=this.all?.83+.17*enter:chosen?1+.041*lift:1-.086*dissolve;
    el.style.opacity=String(enter*(1-(chosen?0:dissolve)));
    el.style.transform='perspective(1400px) translate3d('+(x-p.x)+'px,'+(y-p.y)+'px,0) rotateY('+move*(i%2?78:-78)+'deg) rotateZ('+move*(i%2?-21:21)+'deg) scale('+zoom+')';
    el.style.zIndex=chosen?'2':'1';
    el.style.filter=chosen?'brightness('+(1+hot*1.22)+') drop-shadow(0 0 '+hot*17+'px '+col+'b3)':'saturate('+(1-dissolve)+')';
    if(enter<=0)return;
    const path=[];
    for(let j=0;j<=20;j++){
      const swell=sin(PI*dissolve)*(.058*sin(j*735+i*83)+.024*cos(18*t+5*j));
      path.push(5*j+'% '+clamp(100*(1-dissolve+swell),0,100)+'%');
    }
    el.style.clipPath=dissolve?'polygon(0 0,100% 0,'+path.reverse().join(',')+')':'none';
    if(age<0){
      if(hot>0)halo(c,x,y,w*.74,col,hot*.26);
      if(this.all&&enter<1)spark(c,x,y,w*.74,enter,col);
      return;
    }
    if(age>duration+.89)return;
    const yy=y+h*zoom*(.5-dissolve);
    if(dissolve<1){
      c.strokeStyle=col;c.lineWidth=1.36;c.globalAlpha=.76;
      c.beginPath();
      for(let j=0;j<=20;j++)c.lineTo(x+(j/20-.5)*w*zoom,yy+sin(PI*dissolve)*h*zoom*(.058*sin(j*735+i*83)+.024*cos(18*t+5*j)));
      c.stroke();
      if(chosen)halo(c,x,yy,w*.52,col,.54*sin(PI*dissolve));
    }
    const stream=clamp((age-.096)/(duration+.657));
    if(chosen&&stream>0&&stream<1){
      const sweep=sin(stream*PI), dir=x<cx?-1:1;
      for(let j=0;j<3;j++){
        c.beginPath();
        c.moveTo(x+w*(j-1)*.2,yy);
        c.bezierCurveTo(x+dir*u*.163,yy+u*.152,cx-dir*u*(.169-.02*j),cy-u*.082,cx,cy);
        c.globalAlpha=.52*sweep;c.strokeStyle=col;c.lineWidth=(j===1?2.1:.6)*sweep;c.stroke();
      }
    }
    for(const [a,b,d,e,k] of p.dust){
      const f=(age-b*duration)/(chosen?.48+.34*k:.283+.211*k);
      if(f<=0||f>=1)continue;
      const x0=x+w*zoom*(a-.5),y0=y+h*zoom*(.5-b);
      const wing=sin(PI*f),reach=chosen?f*f:0;
      const amp=this.motion?1:.28;
      const dx=chosen?(x<cx?-1:1)*.195*cos(PI*f)+(e-.5)*.25:(e-.5)*.24;
      const X=lerp(x0,cx,reach)+wing*u*dx*amp;
      const Y=lerp(y0,cy,reach)+wing*u*((d-.5)*.18-.079)*amp;
      const size=(.00116+.0038*e)*u;
      c.globalAlpha=clamp(wing*1.32);c.fillStyle=d<.23?'#fff4df':col;
      if(k>.82)spark(c,X,Y,size*2.1,wing,col);
      else c.fillRect(X,Y,size,size*(d+.54));
      if(chosen&&f>.43){
        c.globalAlpha=wing*.67;c.strokeStyle=col;c.lineWidth=Math.max(.62,size*.38);
        c.beginPath();c.moveTo(X,Y);c.lineTo(lerp(X,cx,.106*f),lerp(Y,cy,.106*f));c.stroke();
      }
    }
  }
}
