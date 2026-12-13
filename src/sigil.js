import * as T from 'three';
import {PI,TAU,seed,smooth,clamp} from './common.js';

// Instrumented in rig space so moving the camera never detaches the spell
// from the glove. Release is synchronized to combat's actual impact frame.
export function redSigil(scene) {
  const hub=new T.Group(), local=new T.Vector3(), matrix=new T.Object3D(),rand=seed(736);
  hub.visible=false;hub.name='天裁';scene.add(hub);
  const count=156;
  const cubes=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
    new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;varying vec3 tint;varying float side;
    void main(){
      st=uv;tint=instanceColor;
      side=.57+.43*abs(dot(normalize(mat3(instanceMatrix)*normal),normalize(vec3(.45,.76,.47))));
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 st;varying vec3 tint;varying float side;
    void main(){vec2 q=abs(st-.5)*2.;float edge=smoothstep(.74,.94,max(q.x,q.y));
     gl_FragColor=vec4(tint*side+vec3(.43,.069,.109)*edge,.94);}`}),count);
  cubes.frustumCulled=false;cubes.renderOrder=19;hub.add(cubes);
  const data=[];
  for(let i=0;i<count;i++){
    cubes.setColorAt(i,new T.Color().setHex([0xff1225,0xb40421,0xf1031a,0xff3c70,0xffcec8,0x740620][i%6]));
    data.push([rand()*TAU,rand(),.52+rand()*.61,rand()*.6-.3,.0025+Math.pow(rand(),3)*.013]);
  }
  const energy={value:0},tick={value:0},after={value:0};
  const seal=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{energy,tick,after},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float energy,tick,after;
      float ring(float d,float w){return exp(-abs(d)*w);}
      void main(){
        float r=length(v);if(r>.99)discard;
        float a=atan(v.y,v.x)+tick*3.1;
        float rad=max(.017,.139*energy);
        float bits=smoothstep(-.55,-.42,sin(a*7.));
        float stepR=length(floor(v*46.+.5)/46.);
        float circle=bits*ring(r-rad,357.)+.39*ring(r-rad*.95,103.);
        circle+=.77*ring(stepR-1.43*rad,128.)*step(.11,cos(19.*a-12.*tick));
        float flare=ring(abs(v.x)+.036*abs(v.y),212.)+.87*ring(abs(v.y)+.029*abs(v.x),164.);
        float pulse=after>0.?ring(r-.93*pow(after,.59),81.)*(1.-after):0.;
        vec2 grid=floor(v*32.);
        vec2 partial=fract(v*32.);
        float bit=fract(sin(dot(grid,vec2(8.37,37.36)))*854.8);
        float track=max(ring(partial.x-.5,18.),ring(partial.y-.5,17.))*step(.63,bit);
        float code=track*exp(-2.9*r)*smoothstep(.02,.15,r);
        float streak=.39*pow(.5+.5*cos(16.*a-8.*r),18.)*exp(-r*5.2);
        float field=1.21*exp(-r*9.2)+.27*exp(-r*4.)+circle+1.71*pulse+1.89*code;
        float core=2.7*exp(-r*28.)+.98*flare+.74*pulse+.28*circle+streak+code;
        vec3 c=vec3(1.,.006,.087)*field+vec3(1.,.58,.66)*core;
        gl_FragColor=vec4(c,energy*(1.-smoothstep(.6,.95,r)));}`}));
  seal.renderOrder=18;hub.add(seal);
  const center=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffeed6,transparent:true,depthWrite:false}));
  center.material.blending=T.AdditiveBlending;center.renderOrder=20;hub.add(center);
  return function update(left,a) {
    hub.visible=!!(a&&a.id==='star'&&left?.visible);
    if(!hub.visible)return 0;
    const u=a.time/a.dur,q=clamp(u/a.at),burst=clamp((u-a.at)/.35);
    const gather=smooth(q/.54);
    const tighten=smooth((q-.72)/.265);
    const flash=Math.exp(-burst*6.2)*(a.hit?1:0);
    const f=gather*(1.-smooth((burst-.17)/.78));
    if(!f){hub.visible=false;return 0;}
    local.set(-.004,.021-.002*tighten,-.056+.017*tighten-.132*smooth((burst-.027)*3.6));
    hub.position.copy(local.multiply(left.scale).applyQuaternion(left.quaternion)).add(left.position);
    hub.scale.copy(left.scale);
    const size=.513-.28*tighten+Math.sqrt(burst)*.65;
    seal.scale.setScalar(size);
    tick.value=a.time;after.value=burst;
    energy.value=f*( .90+.29*q-.85*tighten+1.05*flash);
    center.rotation.set(q*3.,q*6.,.51);
    center.scale.setScalar(f*(.008+.003*q)*(1.-tighten)+flash*.012);
    const shrink=(1.-.93*tighten)*(1.-.54*q);
    for(let i=0;i<count;i++){
      const [phase,offset,rad,depth,edge]=data[i];
      const travel=(offset+1.31*q)%1;
      const radius=burst>0?(.019+(.185+.33*offset)*Math.pow(burst,.62)):
        (.043+(1.-travel)**2*.315*rad)*shrink;
      const theta=phase+q*(i%2?-1:1)*2.34;
      const step=burst>0?.008:.004;
      const x=Math.round(Math.cos(theta)*radius/step)*step,y=Math.round(Math.sin(theta)*radius/step)*step;
      const z=depth*radius*.67;
      const w=f*edge*(burst>0?1.12:.65)*(burst>0?(1.-burst):(.25+Math.sin(PI*travel)*.76))*(1.-.37*tighten+.71*flash);
      matrix.position.set(x,y,z);
      matrix.scale.set(w*(i%8===0?3.7:1),w*(i%5===0?3.:1),w);
      matrix.rotation.set((.063+burst)*theta,.14*phase+burst*4.,i%3?0:theta);
      matrix.updateMatrix();cubes.setMatrixAt(i,matrix.matrix);
    }
    cubes.instanceMatrix.needsUpdate=true;
    return f*(.32+q*.365+flash*.46);
  };
}
