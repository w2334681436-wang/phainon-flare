// World area light. Depth is orthographic over an 80 m square, 182 m deep.
// A coarse search estimates the average blocker distance, which controls
// the penumbra. The receiver normal offset is applied in world space.
export const softShade = `
uniform sampler2D actorDepth;
uniform mat4 lightMatrix;
uniform float shadowTexel,fidelity;
uniform vec3 keyLight;
float actorShadow(vec3 p){
 if(fidelity<1.)return 1.;
 vec3 v=(lightMatrix*vec4(p,1.)).xyz*.5+.5;
 float fade=smoothstep(.0,.035,min(min(v.x,v.y),1.-max(v.x,v.y)));
 if(fade<.001||v.z<=.0||v.z>1.)return 1.;
 float o=0.;float z=v.z-(.00016+.63*shadowTexel);
 if(fidelity<2.5){
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 off=vec2(float(i),float(j))*shadowTexel*1.24;
   o+=step(z, texture2D(actorDepth,v.xy+off).r);
  }
  return 1.-.66*(1.-o/9.)*fade;
 }
 const mat2 spiral=mat2(-.737369,.67549,-.67549,-.737369);
 vec2 axis=vec2(.837,.547);
 float separation=0.,count=0.;
 for(int i=0;i<9;i++){
  vec2 off=axis*shadowTexel*float(i)*.975;
  float dz=z-texture2D(actorDepth,v.xy+off).r;
  if(dz>.0){ separation+=dz; count++; }
  axis=spiral*axis;
 }
 if(count<.5) return 1.;
 float width=clamp(.91*shadowTexel+.054*182./80.*separation/count,shadowTexel,11.4*shadowTexel);
 for(int i=0;i<17;i++){
  vec2 off=axis*width*sqrt(float(i)*.0625);
  float d=texture2D(actorDepth,v.xy+off).r;
  o+=smoothstep(-.000071,.000071,d-z);
  axis=spiral*axis;
 }
 return 1.-.723*(1.-o/17.)*fade;
}`;
