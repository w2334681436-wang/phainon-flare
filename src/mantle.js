// The foyer uses an independent front ortho camera. Only the volcanic plate is
// static. This pass does not initialize combat, warm its framebuffers, or take focus.
import * as T from 'three';
import {rig} from './legion.js';
import {seed} from './common.js';

function mantle(canvas,ctx){
  const renderer=new T.WebGLRenderer({canvas,context:ctx,alpha:true,premultipliedAlpha:false});
  renderer.setClearColor(0,0);
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-6,6,8,0,.1,45);
  const actor={x:0,y:0,z:0,seed:0,face:0,regal:true,born:7,hit:0,dead:0,step:0,preview:true,phase:1,side:1};
  const time={value:0},density={value:1};
  const skin=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{t:time},
    vertexShader:`attribute vec4 tint;varying vec3 N,P;varying vec4 C;
    void main(){C=tint; P=(instanceMatrix*vec4(position,1.)).xyz;
     N=mat3(instanceMatrix)*normal;
     gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`varying vec3 N,P;varying vec4 C;uniform float t;
    void main(){
     vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
     float rim=pow(1.-abs(n.z),3.),sheen=pow(max(0.,dot(n,normalize(vec3(-.62,.23,.78)))),23.);
     float day=dot(n,normalize(vec3(-.45,.8,.37)))*.41+.61;
     vec3 col=C.rgb*mix(vec3(.48,.47,.59),vec3(1.025,1.005,.98),day);
     col+=vec3(.86,.92,1.)*(rim*.88+.43*sheen);
     float back=pow(max(0.,dot(n,normalize(vec3(.64,.67,-.41)))),3.);
     col+=back*vec3(.95,.72,.46)+C.rgb*C.a*.465;
     col=min(col,vec3(.774))+vec3(.255)*(1.-exp(-max(col-.774,0.)*3.62));
     float scatter=sin(P.x*2.4+P.y*3.3-t*2.)*.5+.5;
     col+=vec3(.53,.69,1.)*scatter*rim*.51;
     gl_FragColor=vec4(col,1.);}`
  });
  const rigged=rig(scene,'boss',skin,true);
  const rand=seed(901);
  function film(w,h,x,y,z,fragment,opacity,order){
    const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,uniforms:{t:time,k:{value:opacity}},
    vertexShader:`varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:'varying vec2 q;uniform float t,k;void main(){'+fragment+'}'});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    mesh.position.set(x,y,z);mesh.renderOrder=order;scene.add(mesh);return mesh;
  }
  const shadow=film(7.1,.86,0,.41,1.,'gl_FragColor=vec4(.033,.018,.035,k*exp(-dot(q,q)*4.));',.9,1);
  film(10.6,10.5,0,4.26,-2.,`float f=exp(-4.9*dot(q,q))*(.9+.1*sin(t*2.));
   float beam=exp(-32.*abs(q.x+.013*sin(t+q.y)))*.35;
   gl_FragColor=vec4(.83,.87,1.,(f+beam)*(1.-smoothstep(.67,1.,abs(q.y)))*k);`,.61,2);
  film(6.7,1.,0,.61,1.1,`float a=exp(-abs(length(q)-.71)*30.)*(.46+.36*sin(atan(q.y,q.x)*4.+t*1.9));
    gl_FragColor=vec4(.98,.91,.82,k*(a+.33*exp(-dot(q,q)*2.)));`,.92,3);
  // Twin-edged white plasma ribbons. All trails test against the figure's
  // depth, so each can pass in front of the robes and then behind them.
  const positions=[],indices=[];
  for(let j=0;j<22;j++){
    for(let i=0;i<=86;i++){
      let idx=positions.length/3;
      for(let side of [-1,1])positions.push(i/86,side,j);
      if(i)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1);
    }
  }
  const strip=new T.BufferGeometry();
  strip.setAttribute('position',new T.Float32BufferAttribute(positions,3));strip.setIndex(indices);
  const wake=new T.Mesh(strip,new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,
    uniforms:{t:time},vertexShader:`uniform float t;varying vec4 u;
    void main(){
      float i=position.z,j=floor(i/2.),fine=mod(i,2.),s=position.x;
      float base=fract(t*(.086+.008*mod(j,4.))+j*.3819);
      float a=j*4.739+t*(.47+.06*mod(j,4.))+s*(2.26+.71*sin(j))+.033*fine;
      float y=.21+base*6.96+s*(.78+.34*cos(j))+sin(a*1.9+t*.78)*.21;
      float r=1.44+.96*(1.-base)+.37*cos(3.*a-.7*t)+.1*fine;
      float edge=pow(max(0.,sin(s*3.14159)),.65);
      vec3 p=vec3(cos(a)*r,y+.34*sin(a)+.12*fine,sin(a)*r);
      float w=(.245-.195*fine)*edge;
      p.xy+=vec2(-.33*cos(a),1.)*position.y*w;
      u=vec4(s,position.y,edge*smoothstep(0.,.15,base)*(1.-smoothstep(.76,1.,base)),fine);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:`varying vec4 u;uniform float t;
    void main(){float v=abs(u.y); float f=exp(-v*15.)+.29*exp(-v*3.8)+.18*pow(1.-v,1.45);
      f+=.14*exp(-abs(u.y-.38-.087*sin(t*2.+u.x*8.))*21.);
      gl_FragColor=vec4(mix(vec3(1.,.99,.97),vec3(.55,.71,1.),v),min(.91,f*u.z*(.84-.44*u.w)));}`}));
  wake.frustumCulled=false;wake.renderOrder=4;scene.add(wake);
  const dots=new T.BufferGeometry();
  dots.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1044},rand),3));
  const ash=new T.Points(dots,new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{t:time,scale:density},
    vertexShader:`uniform float t,scale;varying float k;
     void main(){float u=fract(position.y+t*(.08+position.x*.14)),a=position.z*46.+t*.63+u*1.6;
      float r=.66+position.x*position.x*3.18;
      vec3 p=vec3(cos(a)*r,u*8.17+.3,r*sin(a));
      k=sin(3.14159*u)*(.49+.51*sin(t*3.1+a));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=max(2.,scale*(1.6+10.*pow(position.z,7.)));}`,
    fragmentShader:`varying float k;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(.92,.96,1.,k*(exp(-1.6*length(p))*.51+1.-smoothstep(.09,.96,p.x*2.2+p.y)));}`}));
  ash.frustumCulled=false;ash.renderOrder=5;scene.add(ash);
  let w=0,h=0;
  return t=>{
    if(innerWidth!==w||innerHeight!==h){
      w=innerWidth;h=innerHeight;
      const a=w/h,v=a<=1, zoom=v?.435:Math.min(.725,a*.53);
      const vh=6.2/zoom,vw=vh*a,mid=v?.497:(a>1.48?.671:.665),cy=v?.312:.488;
      const ratio=Math.min(2,Math.max(1.12,devicePixelRatio),Math.sqrt(3420000/(w*h)));
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
      density.value=ratio*h/vh/81;
      cam.position.set(0,0,17);
      Object.assign(cam,{left:-vw*mid,right:vw*(1-mid),top:4.03+vh*cy,bottom:4.03-vh*(1-cy)});
      cam.updateProjectionMatrix();
    }
    time.value=t;
    actor.y=.052+.155*Math.sin(t*1.29)+.056*Math.sin(.7*t);
    shadow.scale.x=1.-actor.y*.55;
    rigged.draw(actor,t);rigged.commit();
    renderer.render(scene,cam);
  };
}

export function titleScene(host,ui,opt){
  let canvas,draw,last=-1,stamp=0,pending=false,lost=false;
  function run(now) {
    pending=false;
    if(document.hidden||ui.page!=='menu'||lost)return;
    if(!draw){
      canvas=document.createElement('canvas');canvas.id='throne';
      const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
      if(!ctx){lost=true;return}
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();host.classList.remove('alive');lost=true});
      canvas.addEventListener('webglcontextrestored',()=>{lost=false;resume()});
      try{draw=mantle(canvas,ctx);host.appendChild(canvas)}
      catch(e){lost=true;console.warn('菜单模型暂不可用',e);return}
    }
    if(last<0||now-last>32){
      stamp+=last<0?.016:Math.min(.1,(now-last)/1000);
      draw(stamp+1.8);last=now;host.classList.add('alive');
    }
    pending=true;requestAnimationFrame(run);
  }
  function resume(){
    if(!pending&&!lost&&ui.page==='menu'){last=-1; pending=true;requestAnimationFrame(run)}
  }
  new MutationObserver(resume).observe(ui.app,{childList:true});
  document.addEventListener('visibilitychange',resume);
  setTimeout(resume,128);
}
