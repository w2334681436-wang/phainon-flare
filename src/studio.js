// A separate sky plate for the archive. World meshes, live emitters and
// the battle shadow pass are intentionally outside this render subtree.
import * as T from 'three';
export function createStudio() {
  const plate=new T.Scene();
  const shader = new T.ShaderMaterial({
    depthWrite:false,depthTest:false, uniforms:{ ratio:{value:1},seconds:{value:0}},
    vertexShader:`
    varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 v;
    uniform float ratio,seconds;
    float hash(vec2 q){vec3 t=fract(vec3(q.xyx)*vec3(.1129,.1031,.1298));t+=dot(t,t.zxy+33.8);return fract((t.x+t.y)*t.z);}
    float line(float d){return 1.-smoothstep(.0,max(.00065,fwidth(d)*1.24),abs(d));}
    void main(){
      bool tall=ratio<=1.;
      vec2 p=(v-(tall?vec2(.5,.731):vec2(.679,.52)))*vec2(ratio,1.);
      p/=tall?min(.57,ratio*1.13):min(.99,ratio*.63);
      vec3 gold=vec3(.89,.675,.39);
      float r=length(p),ang=atan(p.y,p.x);
      float a=.013*seconds;
      vec3 col=mix(vec3(.027,.028,.063),vec3(.245,.291,.416),exp(-3.27*r*r-.78*r));
      float edge=r-.406;
      float ticks=pow(max(0.,cos(144.*(ang+a))),5.);
      float bands=line(r-.33)*.146 + line(edge)*.35 + line(edge-.013)*.238;
      bands+=line(edge+.04)*.19*smoothstep(-.34,.71,sin(ang*8.+.36));
      bands+=ticks*smoothstep(.386,.392,r)*(1.-smoothstep(.394,.406,r))*.4;
      vec2 q=abs(p);
      bands+=line(.7071*(q.y+q.x)-.395)*.16*smoothstep(.17,.25,min(q.x,q.y));
      float sparkle=pow(max(0.,cos(8.*ang)),480.)*exp(-abs(edge)*106.);
      col+=gold*(bands+sparkle+.07*exp(-abs(edge)*22.));
      vec2 field=p*41.+vec2(0.,-seconds*.19),id=floor(field);
      float s=hash(id);
      vec2 offset=vec2(hash(id+3.3),hash(id+1.8))*.65+.15;
      col+=gold*exp(-35.*length(fract(field)-offset))*pow(s,6.)*(.972+.5*cos(s*880.+seconds));
      float halo=length((p+vec2(0.,.362))*vec2(1.,7.5));
      col+=vec3(.46,.54,.74)*(.34*exp(-halo*6.)+.24*exp(-abs(halo-.249)*106.));
      col+=gold*.135*exp(-abs(halo-.281)*142.);
      col+=(hash(floor(gl_FragCoord.xy))-.5)*.014;
      gl_FragColor=vec4(col,1.);
    }`,
  });
  const frame=new T.Mesh(new T.PlaneGeometry(2,2),shader);
  frame.frustumCulled=false;
  plate.add(frame);
  return (renderer,camera,t)=>{
    shader.uniforms.seconds.value=t;
    shader.uniforms.ratio.value=camera.aspect;
    renderer.render(plate,camera);
  };
}
