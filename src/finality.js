// Post grading of the two mutually exclusive endings, on the game clock.
// Coordinates stay isotropic on narrow screens and ultra-wide monitors.
import * as T from 'three';
export const finale = `
uniform vec3 cinematic;
float lastSeed(vec2 q) {
 vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
vec3 finalGrade(vec3 c,bool gauntlet) {
 float t=cinematic.x,d=cinematic.y,power=cinematic.z;
 vec2 ax=vec2(texel.y/texel.x,1.);
 if(d>=0.){
   vec2 uv=st-.5;
   float noise=lastSeed(floor(st/texel)+floor(d*38.));
   float dist=length(uv);
   float jolt=exp(-d*10.)+.415*exp(-abs(d-3.04)*12.);
   float blurAmt=smoothstep(.166,.724,dist)*(.47+.38*smoothstep(2.4,3.15,d))+jolt*.34;
   vec2 r=uv*(.006+.024*jolt+.006*smoothstep(3.,4.8,d));
   vec3 v=(texture2D(src,st+r).rgb+texture2D(src,st-r).rgb+texture2D(src,st+r*2.).rgb+texture2D(src,st-r*2.).rgb)*.25;
   vec3 scene=mix(c,v,clamp(blurAmt,0.,1.));
   float l=dot(scene,vec3(.283,.625,.092));
   float steel=(l-.31)*1.17+.326;
   steel*=1.-smoothstep(.21,.92,dist)*.69;
   steel+=(noise-.5)*.041+.38*power*jolt;
   return vec3(steel)*(1.-smoothstep(4.13,4.94,d));
 }
 if(t<1.4)return c;
 vec2 uv=(st-vec2(.5,.535))*ax;
 float rad=max(.0001,length(uv)), theta=atan(uv.y,uv.x);
 float f=smoothstep(2.14,2.34,t)*(1.-smoothstep(3.07,3.76,t));
 float h=abs(uv.y-.282*uv.x);
 vec3 Au=vec3(1.,.514,.062);
 float blade=(1.-smoothstep(.0,.09,h))*exp(-h*46.)+exp(-h*10.)*.2;
 // Camera space +x is screen right. Match the wrist crossing the
 // centre at the sever cue. The leading star always travels to the left.
 float head=(2.36-t)*6.52;
 float sweep=smoothstep(-.13,.061,uv.x-head);
 float layer=gauntlet?0.:1.;
 float shock=max(t-3.12,0.);
 float impl=smoothstep(4.24,7.94,t);
 float age=clamp((t-4.18)/3.92,0.,1.);
 float confine=1.-smoothstep(3.81,4.91,t);
 if(t<4.91){
   c*=1.-.64*smoothstep(1.61,2.18,t)*(1.-smoothstep(3.06,3.73,t));
   float filaments=pow(.5+.5*cos(588.*h+sin(13.*uv.x+t*6.)*2.),12.);
   float w=.0011+f*.015*(.64+.36*sin(9.*uv.x-t*6.));
   float spike=exp(-19.*abs(uv.x-head))*exp(-4.*h);
   c+=layer*f*sweep*power*(Au*blade*(1.96+filaments)+vec3(.97,.903,.631)*2.*exp(-h/w)+spike*2.3);
   c+=layer*Au*.33*exp(-abs(h-.044-.055*shock)*480.)*f*sweep;
   float center=smoothstep(2.5,3.12,t)*(1.-smoothstep(3.46,4.46,t));
   c+=layer*center*power*exp(-rad*(29.-12.*center))*vec3(3.2,2.6,1.65);
   if(shock>0.){
     float n=lastSeed(vec2(floor(137.*theta),.2));
     float jets=pow(.5+.5*sin(theta*154.+2.4*sin(73.*theta)),10.);
     float plasma=sin(11.*theta+sin(23.*theta)*1.35+sin(41.*theta)*.33-8.*shock+rad*32.);
     float radius=shock*.97;
     float u=rad-radius*(.86+.041*plasma+.02*n);
     float wave=exp(-abs(u)*46.)+.45*exp(-abs(u-.04)*233.);
     float rim=exp(-abs(rad-radius)*200.);
     vec2 s=st-uv/ax*(.085*wave+.063*sin(92.*u)*exp(-abs(u)*8.));
     if(!gauntlet&&texture2D(distances,s).r>.19)c=mix(c,texture2D(src,s).rgb,confine*.66);
     float blast=pow(clamp(1.-rad/(.067+shock*1.86),0.,1.),1.42)*exp(-shock*2.13)*2.14;
     float rays=pow(n,5.)*.52+jets*.36+.21*plasma;
     c+=power*confine*(Au*(wave*.82+blast*(.89+rays)+rays*exp(-rad*2.4))+
        vec3(1.,.91,.79)*(rim+blast*.32+exp(-shock*8.)*.87));
   }
 } else c*=.94;
 if(age>0.){
   float col=floor(uv.x*63.);
   float row=floor(uv.y*62.);
   float ran=lastSeed(vec2(col,row));
   float height=lastSeed(vec2(col,.5));
   float p=smoothstep(.0,.47,age*1.46-.26*ran-.35*rad);
   float k=smoothstep(.11,.52,age*1.62-.15*ran-.27*height-.61*rad);
   float rot=impl*(.18+1.14*rad);
   mat2 warp=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
   vec2 loc=warp*uv;
   vec2 proj=loc*(1.+1.44*impl)+p*vec2((ran-.5)*.061,.146*(height-.5));
   vec2 noisy=vec2(.5,.535)+proj/ax;
   vec3 sampleWorld=texture2D(src,1.-abs(1.-mod(noisy,2.))).rgb;
   sampleWorld*=vec3(.87,.81,.64)*(1.-.48*smoothstep(.0,.46,age));
   float mask=1.-smoothstep(.51,.99,rad*.58+age*.59+ran*.18);
   vec2 edges=abs(fract(uv*vec2(63.,62.))-.5);
   float wire=smoothstep(.445,.5,max(edges.x,edges.y));
   float gap=smoothstep(.54,.65,k);
   float l=dot(sampleWorld,vec3(.28,.49,.23));
   vec3 hot=vec3(1.,.014,.064);
   vec3 mosaic=mix(sampleWorld,hot*(l+.11+wire*ran+.36*ran)+vec3(1.,.27,.11)*pow(ran,17.),p);
   c=mix(c,mosaic*mask,smoothstep(.0,.112,age))*(1.-gap);
   float cold=exp(-rad*4.61);
   float eventHorizon=.84*(1.-impl);
   float ring=exp(-abs(rad-eventHorizon*(1.+.049*sin(9.*theta+age*17.)))*94.);
   float lobe=sin(7.*theta+rad*11.-age*6.)+.31*sin(56.*theta+age*17.);
   float edged=exp(-abs(rad-.42*eventHorizon-.023*lobe)*38.)*gap;
   c+=hot*(ring*.39*impl+.66*cold*gap+.35*edged)*power;
   float streak=pow(lastSeed(vec2(floor(450.*theta),.5)),9.)*pow(sin(rad*8.+age*5.+lobe)*.5+.5,4.);
   c+=vec3(.48,.033,.052)*gap*streak;
   c+=gap*vec3(.45,.071,.042)*exp(-abs(loc.y)*205.)*exp(-rad*5.);
   c*=1.-smoothstep(7.38,8.46,t);
 }
 return c;
}
`;
// A separate projected debris pass keeps the faces crisp when the world collapses.
// Geometry and transforms are generated on GPU. No per-frame instance uploads.
export function brokenWorld(uniforms) {
  const geo = new T.InstancedBufferGeometry().copy(new T.BoxGeometry(1, 1, 1));
  geo.instanceCount = 3800;
  const model = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: `
 uniform vec3 cinematic;uniform vec2 texel;
 varying vec2 cell;varying float emit,lightness,shade;
 float seq(float a){return fract(sin(a*74.196)*4595.113);}
 mat2 spin(float r){return mat2(cos(r),sin(r),-sin(r),cos(r));}
 void main(){
  float id=float(gl_InstanceID)+1.;
  float seed=seq(id*1.29), v=seq(id+.29), a=seq(id*1.395)*6.283;
  float delay=seq(id+.43)*1.95;
  float q=clamp((cinematic.x-4.27-delay)/(1.49+.62*v),0.,1.);
  float dep=2.2+seq(id-.22)*33.;
  float radius=(.063+seq(1.214*id)*.96)*(.79+.49*sin(3.14159*q))*(1.-q*q);
  vec3 xyz=vec3(cos(a),sin(a)*.68,0.)*dep*radius;
  xyz.xy=spin((.36+.69*v)*q*q*4.)*xyz.xy;
  xyz.z=dep*(1.+q*.23);
  float size=mix(.0016,.024,pow(seed,5.))*dep*(1.-q*q)*smoothstep(0.,.27,q);
  vec3 b=position*vec3(1.,mix(.42,2.1,seq(id*1.236)),.77);
  vec3 n=normal;
  mat2 rx=spin(seed*8.+q*4.),ry=spin(a-1.34*q),rz=spin(.59*seed-2.*q*q);
  b.xz=rx*b.xz;b.yz=ry*b.yz;b.xy=rz*b.xy;
  n.xz=rx*n.xz;n.yz=ry*n.yz;n.xy=rz*n.xy;
  xyz+=b*size;
  gl_Position=vec4(xyz.xy*vec2(1.57*texel.x/texel.y,1.57)+vec2(0.,.07*xyz.z),.25,xyz.z);
  cell=uv;emit=smoothstep(0.,.11,q)*(1.-smoothstep(.87,1.,q));
  lightness=seq(id+.93);shade=.44+.56*dot(n,normalize(vec3(.43,.17,1.)));
 }`,
      fragmentShader: `varying vec2 cell;varying float emit,lightness,shade;
 void main(){
 vec2 edge=abs(cell-.5);
 float rim=smoothstep(.37,.496,max(edge.x,edge.y));
 vec3 c=mix(vec3(.12,.002,.019),vec3(1.05,.018,.052),clamp(shade+lightness-.57,.0,1.));
 c+=vec3(1.,.21,.16)*(rim*.57+pow(lightness,12.));
 gl_FragColor=vec4(c,emit*.95);
 }`,
    }),
  );
  model.frustumCulled = false;
  return model;
}
