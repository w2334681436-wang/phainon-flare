// Ruins of the celestial ring, three depth-separated ridges and dissolving
// ash. Using a spherical direction keeps the ring overhead when the player turns.
export const vista = `
vec3 procession(vec3 color, vec2 q,float n,float white){
  vec2 p=vec2(q.x*.716,q.y+.033);
  float a=atan(p.y,p.x),r=length(p);
  float t=time*.0034;
  float b=a*15.6+t;
  float sector=floor(b);
  float missing=hash(vec2(sector,4.315));
  float broken=smoothstep(.08,.1,fract(b))*smoothstep(.04,.06,1.-fract(b));
  vec3 light=mix(vec3(1.,.48,.12),vec3(.815,.891,1.),white);
  vec3 shade=mix(vec3(.037,.034,.054),vec3(.049,.051,.08),white);
  float high=smoothstep(.06,.27,q.y);
  float disc=.795-.038*white+.032*(missing-.54);
  float tick=fract(b*9.);
  float gap=abs(disc-r);
  float veil=smoothstep(.014,.58,missing)*broken*smoothstep(.245,.86,n+.138);
  float edge=exp(-abs(gap-.029)*350.)+.39*exp(-abs(gap-.024)*870.);
  float threads=(1.-smoothstep(.003,.044,abs(tick-.5)))*smoothstep(.021,.028,gap);
  float ring=1.-smoothstep(.027,.0285,gap);
  color=mix(color,shade+light*(.053+.35*threads)*(.36+.64*n),high*veil*ring);
  color+=light*(.155*exp(-gap*14.)+.91*edge+.19*exp(-abs(gap-.053)*500.))*high*veil;
  float band=abs(r-.893+.03*sin(a*2.+t));
  color+=light*(.481*exp(-band*640.)+.092*exp(-band*61.))*high*smoothstep(.17,.75,n);
  vec2 pos=q;
  float scroll=cameraPosition.z*.00039;
  for(int i=0;i<3;i++){
    float j=float(i);
    float x=pos.x+(cameraPosition.x/606.)*(1.+j*.22)+scroll*sin(q.x)*(1.+j*.2)+j*5.11;
    float ridge=ragged(x*(.74+.26*j));
    float steppe=abs(fract(x*(8.3+j*2.))-.5);
    float mass=.077+.229*ridge-.046*j+.052*sin(x*8.1+j)+.037*noise(vec2(x*170.,j));
    mass-=.103*exp(-3.*abs(q.x));
    float strata=mass-q.y;
    float fog=(.7+.24*n)*exp(-max(0.,strata)*7.);
    vec3 rock=shade*(.71+.21*j)+mix(vec3(.117,.094,.127),vec3(.14,.127,.173),white)*(.89-.31*j);
    rock+=light*fog*(.059+.112*n)*(.73+.4*ridge);
    float fault=pow(clamp(.6+steppe+.114*ridge,.0,1.),9.);
    rock+=light*exp(-max(.0,strata)*34.)*fault*.14;
    color+=light*(.094+.26*fault)*exp(-abs(strata)*72.);
    color=mix(color,rock,smoothstep(-.003,.001,strata));
  }
  // Receding oblique meteor trails beyond the broken ring.
  vec2 streak=vec2((q.x+.37*q.y)*16.,q.y);
  float id=floor(streak.x),dir=hash(vec2(id,11.73));
  float x=abs(fract(streak.x)-.17-dir*.66);
  float y=fract(streak.y*.79+time*(.025+.042*dir)+dir*11.2);
  float beam=exp(-x*94.)+.084*exp(-x*8.);
  color+=high*light*beam*(exp(-y*9.)+2.*exp(-y*172.))*smoothstep(.14,.56,abs(q.x))*.86;
  return color;
}
`;
