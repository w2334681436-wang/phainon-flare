// Split the normalized depth range between the first-person rig and the world.
// This keeps a single resolved depth texture and prevents the sword from
// occluding the world geometrically in the AO pass. Units are camera metres.
export const contacts = `
uniform sampler2D distances;
uniform vec2 texel;
uniform float contactsOn;
float linearDepth(float z,bool rig){
  vec2 clip=rig?vec2(.025,6.):vec2(.055,198.);
  float d=rig?z/.18:(z-.20)/.8;
  return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
}
float obscurance(vec2 uv){
  float z=texture2D(distances,uv).r;
  if(z>.99935)return 0.;
  bool localRig=z<.19;
  float depth=linearDepth(z,localRig);
  float range=localRig?.046:min(.672,.235+depth*.025);
  // Sampling radius projects with depth and scales with vertical resolution.
  float screenRadius=clamp(.62*range/(texel.y*depth),2.12,28.);
  float ink=0.,ao=0.;
  float turn=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))*.61;
  vec2 axis=vec2(cos(turn),sin(turn));
  const mat2 turnStep=mat2(-.737368878,.675490294,-.675490294,-.737368878);
  for(int i=0;i<8;i++){
    float r=(float(i)+.5)*.125;
    vec2 dd=texel*axis*(1.+r*r*screenRadius);
    float l=texture2D(distances,uv-dd).r, h=texture2D(distances,uv+dd).r;
    float dl=(l<.19)==localRig?depth-linearDepth(l,localRig):0.;
    float dh=(h<.19)==localRig?depth-linearDepth(h,localRig):0.;
    float slope=depth*max(1.,r*r*screenRadius)*texel.y*1.31;
    // Opposed samples cancel the slope of a flat surface. Close creases and
    // small depth discontinuities retain contact shadows; silhouettes do not bleed.
    vec2 delta=vec2(dl,dh);
    vec2 valid=1.-smoothstep(vec2(range*.45),vec2(1.65*range),abs(delta));
    vec2 cone=delta*inversesqrt(delta*delta+vec2(slope*slope));
    ao+=max(0.,dot(cone,valid)-.054)*(.99-.32*r);
    if(i<3)ink+=max(0.,max(dl*valid.x,dh*valid.y)/(range+slope));
    axis=turnStep*axis;
  }
  return min(.39,ao*.046+ink*.084)*(localRig?1.:1.-smoothstep(17.,42.,depth));
}
`;
