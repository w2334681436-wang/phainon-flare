// The supplied still is sampled on the celestial sphere. Only the sky window
// is visible. No overlays, player's silhouette or subtitles from the still.
import * as THREE from 'three';
import { vista } from './horizon.js';
import image from '../art/nanook.webp';
export const skyPicture = new THREE.TextureLoader().load(image);
skyPicture.anisotropy = 4;
export const firmament = `
uniform sampler2D field,portrait;
uniform float time,sun,danger,dawn,revelation,singularity,descent,flare,judgement,inferno,stormYaw,wild;
varying vec3 dir;
#define PI 3.14159265
float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.117,.131,.151));v+=dot(v,v.yzx+23.19);return fract((v.x+v.y)*v.z);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){
 mat2 m=mat2(.81,.58,-.58,.81);
 return .54*noise(p)+.26*noise(m*p*2.12)+.14*noise(p*4.01)+.06*noise(m*p*8.12);
}
float ragged(float x){return .51*noise(vec2(x*8.1,.92))+.29*noise(vec2(x*22.,.56))+.2*noise(vec2(x*62.,.13));}
${vista}
vec3 horizon(vec2 q, vec2 uv, float n){
 float k=1.-smoothstep(.06,.55,q.y);
 vec3 c=vec3(.031,.034,.046)+vec3(.116,.119,.146)*(n+.19)*(.76+k);
 c+=vec3(.133,.144,.156)*pow(k,2.)*(.46+n);
 c+=vec3(.135,.087,.019)*exp(-abs(q.y-.42)*5.)*n;
 float r1=ragged(q.x);
 for(int i=0;i<4;i++){
  float j=float(i);
  float u=q.x+j*.283;
  float y=.144+.226*j+.135*sin(u*2.75+j)-.228*r1;
  float gap=abs(q.y-y+.126*ragged(u*.46));
  float shape=smoothstep(.53,.9,sin(q.x*4.72+j*.43-1.036)*.42+.38+.3*noise(vec2(u*9.,8.)));
  c+=vec3(1.,.493,.096)*shape*(.52*exp(-gap*43.)+1.3*exp(-gap*324.));
 }
 // An angular, torn aperture. Gold radiance, windblown umbra and the
 // illuminated cloud banks occupy three different depths in the valley.
 float distanceToRift=clamp(cameraPosition.z/411.,0.,1.);
 // The image is angular, high above the cloud bank. Far less parallax
 // than the intervening ash, with a separate lens for the last cut.
 vec2 sky=q+vec2(cameraPosition.x/(1810.+cameraPosition.z),0.);
 float scale=mix(1.33+.091*distanceToRift,1.004,revelation);
 sky.x*=scale;
 sky.y=.44+(sky.y-mix(.51+.012*distanceToRift,.488,revelation))*scale;
 sky.y+=.081*(1.-cos(sky.x*1.6));
 
 vec2 t=vec2(.503+sky.x/2.61,.209+(.44-sky.y)/1.073);
 float wind=time*.014;
 float ash=fb(vec2(q.x*3.7+wind+cameraPosition.x*.007,q.y*8.6+n*.96+cameraPosition.z*.004));
 float wisps=fb(q*vec2(7.55,20.2)+vec2(-wind*2.,ash*2.5));
 float frag=.044*(fb(sky*16.)-.5)+.014*(noise(sky*88.)-.5);
 float crest=.572+.046*sin(sky.x*4.7)+.092*(ragged(1.66*sky.x)-.49)-.21*pow(abs(sky.x),1.48);
 float base=.049+.137*abs(sky.x)+.07*(ash-.5)+.052*sin(3.5*sky.x)+.06*(wisps-.5);
 base-=.081*exp(-sky.x*sky.x*5.8);
 float border=min(crest-sky.y,sky.y-base)+frag;
 border=min(border,.895-abs(sky.x)+.33*(n-.48));
 float veilBase=1.-smoothstep(.05,.39,sky.y);
 float frame=smoothstep(-.009,.012+.086*veilBase,border);
 // Two scales of edge light. Preserve a thin hot edge on small displays.
 float edgeWidth=clamp(fwidth(border)*.57,.0014,.007);
 float cutEdge=abs(border);
 float glow=exp(-cutEdge*17.);
 float glint=exp(-cutEdge/(.0035+edgeWidth));
 vec2 texUV=vec2(clamp(t.x,.105,.88),clamp(1.-t.y,.261,.969));
 vec3 figure=texture2D(portrait,texUV).rgb;
 vec3 fire=vec3(1.,.469,.108);
 // Use the artwork's almond-shaped opening. The black eyelid and face
 // never receive the concentrated emissive component, even at the finale.
 vec2 aperture=vec2(abs(t.x-.50635)-.0339,t.y-.2118);
 float eyes=1.-smoothstep(.68,1.19,length(aperture/vec2(.0153,.0117)));
 float iris=eyes*smoothstep(.365,.811,figure.g)*smoothstep(.42,.835,figure.r);
 float metal=smoothstep(.715,.975,figure.r)*smoothstep(.31,.77,figure.g);
 float emblem=metal*(1.-eyes)*smoothstep(.265,.53,t.y);
 float channel=metal*(1.-eyes)*smoothstep(.07,.19,abs(t.x-.503));
 float rhythm=.94+.06*sin(time*1.72-t.y*13.+sky.x*.8);
 float halo=0.;
 if(frame>.0001){
    vec3 soft=textureLod(portrait,texUV,4.15).rgb;
    halo=smoothstep(.56,.92,soft.r)*smoothstep(.37,.65,soft.g)*smoothstep(.31,.52,t.y);
 }
 figure=figure*vec3(.949,.853,.747)+vec3(.016,.018,.027);
 figure+=vec3(1.,.755,.339)*iris*.52;
 figure+=vec3(1.,.615,.174)*(.14*halo+.275*emblem+.119*channel)*rhythm;
 figure+=fire*.054*metal;
 float veil=smoothstep(.49,.86,ash*.45+.55*wisps+.36*max(.0,.31-q.y))*(1.-.89*exp(-abs(q.x)*4.6));
 // Dust and intermittent near-cloud occlusion dissolve the lower contour.
 float haze=clamp(.151+.39*veilBase+.26*veil+.112*wisps-.125*revelation,.06,.86);
 haze*=1.-.72*iris-.34*emblem;
 vec3 litCloud=c+fire*(.093+.22*wisps)*exp(-abs(sky.y-.19)*4.5);
 figure=mix(figure,litCloud,haze);
 c=mix(c,figure,frame);
 float facet=.73+.29*wisps+.22*noise(sky*vec2(47.,23.));
 float inner=exp(-cutEdge*59.)*smoothstep(-.009,.002,border);
 c+=(vec3(1.,.739,.349)*glint*1.02+fire*(.294*glow+.255*inner))*facet*(1.-.52*veilBase);
 float dustBand=exp(-abs(sky.y-base-.02)*6.8)*smoothstep(.34,.71,.53*ash+.47*wisps);
 c=mix(c,litCloud,clamp(dustBand*(.66-.25*emblem),0.,1.));
 float fog=clamp(.86-3.7*q.y+1.21*(ash-.35)+.53*(wisps-.5),0.,1.);
 float shafts=pow(.51+.48*sin(q.x*63.+noise(vec2(2.,q.x*39.))*19.-q.y*14.),6.);
 vec3 fumes=vec3(.056,.061,.086)+vec3(.22,.197,.183)*(.86*ash+.52*wisps);
 fumes+=fire*(.089+.12*shafts)*glow;
 c=mix(c,fumes,clamp((.96*fog+veil*.61)*(1.-frame*(.35*emblem+.55*iris)),.0,.974));
 c+=fire*exp(-abs(q.x)*2.7)*exp(-abs(q.y-.23)*8.)*(.126+shafts*.074);
 return c;
}
float stars(vec2 q,float scale,float offset){
 vec2 uv=q*scale+offset,tile=floor(uv),f=fract(uv)-.5;
 float id=hash(tile);
 vec2 p=f-vec2(hash(tile+52.),hash(tile+111.))*.64+.32;
 float bright=pow(id,13.)*(.64+.36*sin(id*1634.+time*1.88));
 float star=exp(-130.*length(p))*2.76;
 if(id>.979)star+=exp(-15.*length(p))*(1.2+2.53*exp(-240.*min(abs(p.x),abs(p.y))));
 return bright*star;
}
vec3 polar(vec2 q,float n){
 vec2 pos=(q-vec2(0.,.438))*.681;
 pos.x*=.893;
 float r=length(pos),a=atan(pos.y,pos.x);
 float k=1.+.22*judgement;
 float radius=r/k;
 float whirl=a+log(.024+radius)*4.47+time*.096;
 float vortex=a+log(.04+radius)*7.12+time*.136;
 float edge=radius-.012*sin(3.*a+time*.152)-.006*cos(a*5.-time*.67);
 float plasma=fb(vec2(cos(whirl),sin(whirl))*(4.2+6.*radius));
 float wisp=fb(vec2(cos(vortex),sin(vortex))*(8.+15.*edge)+vec2(time*.033,.0));
 float hair=sin(551.*edge+7.*sin(8.*whirl)+wisp*42.);
 float corona=abs(radius-.224);
 float caustic=abs(edge-.238-.023*wisp);
 float plume=exp(-caustic*9.2);
 vec3 tint=vec3(.985,.963,1.);
 vec3 c=vec3(.034,.037,.064)+vec3(.158,.127,.13)*n;
 c+=vec3(.827,.789,.733)*pow(plume,1.4)*(.35+plasma+.6*wisp+.097*hair);
 c+=tint*(.49+.48*plasma)*exp(-corona*65.)+tint*exp(-abs(radius-.197)*681.)*.59;
 c+=tint*.3*exp(-abs(edge-.305+.057*wisp)*144.)*(.19+.85*plasma);
 c+=vec3(.841,.844,.954)*(.51+.27*sin(a*14.))*exp(-abs(radius-.386)*731.);
 c+=vec3(.894,.826,.726)*exp(-abs(radius-.431)*428.)*pow(plasma,2.3);
 float lat=pos.y-pos.x*.216+.016*sin(5.*pos.x);
 float bend=.018*wisp+.037*exp(-abs(pos.x)*3.)+.193*pow(max(0.,1.-3.3*abs(pos.x)),2.);
 float jet=abs(lat+bend+.042*plasma);
 float lens=abs(jet-.011-.012*plasma-.012*exp(-abs(pos.x)*8.));
 c+=tint*(.188*exp(-jet*11.)+.34*exp(-lens*56.)+.461*exp(-jet*231.))*(.48+.72*n)*(.41+.73*plasma);
 c+=tint*.095*pow(abs(cos(a*37.+sin(a*10.)+time*.088)),32.)*plume;
 float gal=stars(q,78.,11.)+.86*stars(q,151.,23.)+.51*stars(q,38.,9.);
 c+=tint*gal*(.35+.88*plume);
 c=mix(vec3(.014,.017,.027)+.024*tint*n+.053*plume*tint*plasma+gal*.098,c,smoothstep(.138,.213,radius));
 c+=tint*(judgement*.71+descent)*exp(-abs(pos.x)*116.);
 c+=vec3(.619,.558,.515)*exp(-7.18*max(0.,q.y))*(.74+n*.83)+tint*judgement*.11;
 float longitude=q.x+.012*sin(time*.31);
 float intensity=.32+.61*(.5+.5*sin(27.*q.x+time*.64));
 float f1=abs(fract(longitude*1.564+.024)-.5);
 float f2=abs(fract(longitude*3.117+.267)-.5);
 float ray=(exp(-f1*22.)+exp(-f1*182.)+exp(-f2*55.)*.26)*intensity;
 c+=vec3(1.,.728,.37)*ray*exp(-abs(q.y)*2.36)*1.79;
 float crease=abs(.776*pos.y-.134*pos.x+.039*ragged(pos.x)-.073);
 c+=vec3(1.,.72,.347)*(.4*exp(-crease*22.)+.73*exp(-crease*378.))*smoothstep(.39,.55,r)*(n+.15);
 return c;
}
void main(){
 vec3 ray=normalize(dir);vec2 q=vec2(atan(ray.x,-ray.z),asin(clamp(ray.y,-1.,1.)));
 vec2 uv=vec2(.5,.16)+q/vec2(6.2831853,2.);
 vec3 fieldval=texture2D(field,uv+vec2(time*.00072,.12)).rgb;
 float n=fb(q*vec2(3.7,7.2)+vec2(time*.037,fieldval.g*.45+time*.0064));
 vec3 c=vec3(.0);
 if(singularity<1.)c=horizon(q,uv,n);
 if(singularity>0.)c=mix(c,polar(q,n),singularity);
 c=procession(c,q,n,singularity);
 c+=descent*vec3(1.,.79,.387)*(.117*exp(-abs(q.x)*4.)+.65*exp(-abs(q.x)*82.)+exp(-abs(q.x)*448.));
 c+=vec3(.12,.069,.022)*sun;
 float a=atan(q.y-.46,q.x);
 float rad=length(vec2(q.x,q.y-.46));
 float shaft=pow(max(0.,cos(37.*a+.34*time+3.*sin(a*9.))),6.);
 c+=sun*vec3(.91,.49,.049)*(.16+.51*shaft)*exp(-abs(rad-.309)*19.);
 c+=sun*vec3(1.,.82,.36)*exp(-abs(rad-.32)*588.)*(.83+.21*cos(44.*a));


 if(inferno>0.001){
  float az=q.x-stormYaw;
  vec2 sky=vec2(atan(sin(az),cos(az)),q.y-.713);
  sky.x*=.69;
  float R=length(sky);
  float azim=atan(sky.y,sky.x);
  float curls=fb(sky*5.74+time*.271);
  float curl=azim+log(.05+R)*1.54+time*.38+.33*curls;
  vec2 drift=vec2(sin(curl),cos(curl))*(.87+5.*R);
  float vapour=fb(drift*1.64+time*.13);
  float brume=fb(drift*4.56+vapour*1.92-time*.31);
  float d=R+.114*(vapour-.54)+.083*(brume-.6)+.11*(curls-.52);
  float ribbon=exp(-abs(d-.413)*24.)*.96;
  float torn=exp(-abs(d-.436+.054*brume)*213.);
  float front=.23+.41*brume+.63*vapour;
  float halo=exp(-abs(d-.415)*6.41);
  float core=exp(-d*4.06);
  float gap=abs(sky.y*.93-sky.x*.41+.098*(vapour-.56));
  float sunburst=exp(-gap*74.)*2.67*core;
  vec3 storm=vec3(.037,.008,.062)+vec3(.34,.212,.49)*pow(vapour,2.4)+vec3(.13,.052,.121)*brume;
  storm+=vec3(.84,.088,.013)*core*(.61+brume);
  storm+=vec3(.883,.19,.031)*(ribbon*front+halo*(.64*brume+.192));
  storm+=vec3(1.,.53,.035)*(torn+.39*ribbon+.24*halo+.65*core+sunburst)*front;
  storm+=vec3(1.,.688,.121)*pow(max(0.,brume-.582)*2.36,2.)*halo;
  storm+=vec3(.97,.746,.41)*stars(sky,44.,50.)*(1.+halo*2.);
  storm+=vec3(.42,.086,.015)*exp(-3.35*abs(q.y));
  c=mix(c,storm,inferno*(.98-.44*smoothstep(.72,1.43,R)));
 }
 if(wild>.001){
    float plume=fb(q*vec2(21.,9.3)+vec2(.33*time,-1.06*time)+n*1.91);
    float fold=fb(q*vec2(4.,5.)+vec2(.04*time,-.24*time)+plume*.59);
    float edge=exp(-abs(q.y-.05-.19*fold-.095*plume)*8.);
    vec3 band=vec3(1.,.235,.013)*edge*(.19+plume*.72)
       +vec3(1.,.43,.041)*smoothstep(.653,.872,plume)*edge*.78;
    c=mix(c,c*vec3(1.05,.69,.63)+band+vec3(.23,.044,.012)*fold,wild);
 }
 // The final stroke tears apart the view of Nanook.
 float segment=q.y-.47-q.x*.398;
 float slice=abs(segment);
 float glowRift=exp(-slice*56.);
 if(flare>.001||dawn>.001){
   float cut=smoothstep(.0,.34,dawn);
   float spread=.005*flare+.163*cut*(.53+.47*ragged(q.x+.022));
   float x=q.x+.037*cut*sign(segment);
   float fractal=.04*ragged(x*3.)+.014*ragged(x*24.);
   float opening=slice-spread*14.*fractal;
   vec3 blue=vec3(.39,.67,1.)+vec3(.99,.48,.121)*exp(-slice*17.);
   c=mix(c,blue,1.-smoothstep(.0,.006,opening));
   c+=vec3(.971,.762,.346)*exp(-abs(opening)*269.)*min(1.,flare*1.84+cut);
   c+=vec3(.867,.927,1.)*stars(vec2(q.x,q.y-1.6*dawn),48.,12.)*(2.31*glowRift+3.24*cut);
 }
 c+=vec3(1.,.788,.255)*flare*(.22+1.24*glowRift);
 c=mix(c,vec3(.235,.328,.53)+vec3(.92,.554,.26)*exp(-max(0.,q.y)*4.3)+c*.094,dawn);
 gl_FragColor=vec4(c,1.);
}`;
