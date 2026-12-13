export const fogShader = `
uniform float singularity;
float h21(vec2 p){
 vec3 v=fract(p.xyx*vec3(.11369,.1328,.10491));v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float vnoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);
}
vec3 fogLight(vec3 dir){
 float ins=pow(max(0.,dot(dir,normalize(vec3(.0,.255,-1.)))),6.);
 vec3 amber=vec3(.105,.11,.147)+vec3(.263,.174,.125)*ins;
 vec3 polar=vec3(.159,.163,.208)+vec3(.655,.536,.487)*ins;
 return mix(mix(amber,polar,singularity),vec3(.87,.68,.48),dawn);
}
vec3 haze(vec3 col,vec3 pos,float dist){
 vec3 dir=normalize(pos-cameraPosition),f=fogLight(dir);
 float s0=exp(-max(0.,dist-7.)*.0093);
 vec3 c=mix(f,col,s0);
 if(dist<16.)return c;
 vec2 v=pos.xz*.065+vec2(.0,time*.078);
 float n=vnoise(v)+.42*vnoise(v*2.7-vec2(.3,.16)*time)+.175*vnoise(v*6.7+time*.06);
 float r=length(pos.xz-cameraPosition.xz);float low=1.-smoothstep(4.,24.,pos.y+6.5-8.*n);
 float far=smoothstep(22.,93.,dist);
 // Sample stacked dust densities in three-dimensional world space.
 vec3 ray=pos-cameraPosition;
 float column=.0;
 if(dist>12.) for(int i=0;i<5;i++){
   float k=(float(i)+.37)*.2;
   vec3 hit=cameraPosition+ray*k;
   vec2 q=hit.xz*vec2(.056,.094)+vec2(.044,-.022)*time;
   float bank=vnoise(q+hit.y*.062);
   float puff=vnoise(q*2.9+bank*1.6+vec2(time*.053,-time*.031)+hit.y*.19);
   column+=smoothstep(.28,.76,bank*.64+puff*.47)*exp(-max(0.,hit.y)*.29)*k;
 }
 c=mix(c,f*.62+vec3(.034,.036,.044)*column,clamp(column*.23*smoothstep(12.,56.,dist),.0,.74));
 float veil=clamp((.44+n*.61)*far*low*(.64+.58*smoothstep(29.,55.,r)),0.,.975);
 vec3 smoke=mix(vec3(.033,.037,.058),vec3(.182,.171,.19),.54*n);
 smoke=mix(smoke,vec3(.278,.247,.254)*(.62+.64*n),singularity);
 smoke+=vec3(.111,.091,.079)*smoothstep(31.,97.,dist)*(.34+.66*n);
 float shaft=pow(max(0.,dot(dir,normalize(vec3(-.31,.29,-1.)))),16.);
 c+=vec3(.16,.084,.028)*shaft*column*.37*smoothstep(14.,53.,dist);
 return mix(c,smoke,veil*(1.-.81*dawn));
}
`;
