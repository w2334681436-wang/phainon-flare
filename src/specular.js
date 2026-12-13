// Capped distance grid (-7.5…7.5 mm) in the gloved fist's frame. Trace the
// seams between fingers without depending on which side faces the camera.
export const probe = `
#ifdef HAND
uniform mat4 worldFromRig,reflector;
uniform mat3 localFromRig;
uniform highp sampler3D handField;
uniform sampler2D lavaSurface,topography,mirror;
uniform float fidelity;
uniform vec3 keyLight;
float gripVisibility(vec3 q,vec3 d){
  vec3 start=(q*1000.+vec3(118.,142.,98.))/2.25+.5;
  if(any(lessThan(start,vec3(0.)))||any(greaterThan(start,vec3(108.))))return 1.;
  float at=2.1,vis=1.;
  for(int i=0;i<26;i++){
    vec3 uv=(start+d*at)/108.;
    if(any(lessThan(uv,vec3(.01)))||any(greaterThan(uv,vec3(.99))))break;
    float h=(texture(handField,uv).x-.5)*6.6667;
    if(h<.06)return .22;
    vis=min(vis,5.8*h/(at+.4));
    at+=clamp(.64*h,.27,2.0);
  }
  return mix(.22,1.,vis);
}
// A secondary ray on polished surfaces can leave the screen and intersect
// the valley. Resolve its bounce using the emission map from the main pass.
vec3 handRadiance(vec3 ro,vec3 rd,float rough){
  vec3 env=vec3(.06,.074,.109);
  vec3 hue=mix(vec3(1.,.472,.122),vec3(.81,.875,1.),singularity);
  if(rd.y<.25){
    float ray=.12;
    for(int i=0;i<32;i++){
      vec3 q=ro+rd*ray;
      vec2 uv=((q.xz+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.);
      float h=q.y-textureLod(topography,uv,0.).x;
      if(h<.021){
        vec3 p=textureLod(lavaSurface,q.xz*.054,rough*2.3+log2(1.+ray*.6)).rgb;
        float hot=min(1.,p.y*1.92+p.z*.24);
        return vec3(.16,.141,.121)*p.r+hot*mix(vec3(1.3,.17,.018),hue,singularity)*exp(-.042*ray);
      }
      if(ray>31.)break;
      ray+=max(.031+.03*ray,min(h*.54,2.1));
    }
  }
  vec4 p=reflector*vec4(rd.x,-rd.y,rd.z,0.);
  vec2 tc=p.xy/max(p.w,.001)*.5+.5;
  float weight=smoothstep(.0,.17,min(min(tc.x,tc.y),min(1.-tc.x,1.-tc.y)))*step(.01,p.w);
  vec2 tip=vec2(.015,.011)*rough;
  vec3 blur=texture2D(mirror,tc).rgb*.5+.25*(texture2D(mirror,tc+tip).rgb+texture2D(mirror,tc-tip).rgb);
  env=mix(env,blur,weight);
  float h=clamp(dot(keyLight,rd),.0,1.);
  return env+hue*(.51*pow(h,8.)+1.48*pow(h,81.));
}
vec3 coat(vec3 c,vec3 W,vec3 v,vec3 n,vec3 pigment,float shine,float alloy,float fabric,float textureRough){
  if(fidelity<2.5)return c;
  vec3 wp=(worldFromRig*vec4(W,1.)).xyz;
  vec3 wn=normalize(mat3(worldFromRig)*n);
  vec3 eye=mat3(worldFromRig)*v;
  float metal=clamp(.66*alloy+.6*(1.-fabric)+.45*step(.09,localP.y),0.,1.);
  float rough=clamp(.16+.24*(1.-textureRough)+.27*(1.-metal),.12,.82);
  float edge=pow(1.-clamp(dot(v,n),.0,1.),4.);
  float occ=1.;
  #ifndef OPEN
    vec3 fill=normalize(.45*keyLight+mat3(worldFromRig)*vec3(-.52,.65,.65));
    occ=gripVisibility(localP+localFromRig*n*.00165,normalize(localFromRig*(transpose(mat3(worldFromRig))*fill)));
  #endif
  float sunDot=max(0.,dot(wn,keyLight));
  float highlight=min(2.5,lobe(wn,eye,keyLight,rough));
  vec3 keyTint=mix(vec3(1.,.57,.246),vec3(.82,.913,1.),singularity);
  vec3 coatTint=mix(vec3(.79,.86,1.),vec3(.99,.733,.368),alloy);
  vec3 col=c*(.827+.157*sunDot)*(.61+.39*occ);
  col+=keyTint*(.149*sunDot+.206*highlight)*(.148+pigment)*occ;
  if(metal>.1||edge>.1){
    vec3 radiance=handRadiance(wp,reflect(-eye,wn),rough);
    col+=(.082+.191*metal+.28*edge)*radiance*coatTint;
  }
  col+=bounceLight(wp,wn,eye)*(.143+.21*edge+.12*metal);
  return mix(col,c,clamp(shine,.0,1.));
}
#endif
`;
