// All distances in metres. The first pass descends through a relief tile. A
// second ray traverses the full 3D valley even outside the viewport. Visible
// objects and distant sky are captured by the auxiliary reflected camera.
export const groundTransport = `
float strata(vec2 st){
  vec3 face=texture2DLodEXT(field,st,0.).rgb;
  return .70*face.x+.19*texture2DLodEXT(field,st*4.56,0.).r+.11*(1.-face.g);
}
vec2 relief(vec2 st, vec3 V,float d){
  if(fidelity<1.5||d>29.)return st;
  float layer=1., count=fidelity>2.5?24.:10.;
  vec2 stepUV=V.xz*(.00438/(max(.23,V.y)*count))*(1.-smoothstep(12.,29.,d));
  vec2 q=st;
  float delta=1.,last=1.;
  for(int i=0;i<24;i++){
    last=delta; delta=layer-strata(q);
    if(delta<.0)break;
    layer-=1./count;q-=stepUV;
  }
  return q+stepUV*clamp(-delta/max(.00001,last-delta),0.,1.);
}
vec3 granular(vec2 st,vec3 N,float dist){
  float dx=.00047;
  vec2 dh=vec2(strata(st-vec2(dx,0.))-strata(st+vec2(dx,0.)),strata(st-vec2(0.,dx))-strata(st+vec2(0.,dx)));
  return normalize(N+vec3(dh.x,0.,dh.y)*.94*(1.-smoothstep(4.,34.,dist)));
}
float traceRock(vec3 ro,vec3 rd){
  float td=.109,prev=.0;
  for(int i=0;i<44;i++){
     vec3 hit=ro+rd*td;
     float dz=hit.y-top(hit.xz);
     if(dz<-.012){
       for(int j=0;j<5;j++){
          float h=(prev+td)*.5;vec3 q=ro+rd*h;
          if(q.y<top(q.xz))td=h;else prev=h;
       }
       return td;
     }
     if(td>48.||hit.y>26.)break;
     prev=td;
     td+=max(.067+.079*td,min(dz*.52,3.27));
  }
  return -1.;
}
vec3 ironSky(vec3 ro,vec3 rd,vec3 norm,float rough,vec3 eye,float veil){
 float ty=traceRock(ro,rd), wetness=pow(1.-rough,2.);
 float f=.068+.932*pow(1.-clamp(dot(eye,norm),0.,1.),5.);
 if(ty>0.){
   vec3 pos=ro+ty*rd;
   vec2 tc=pos.xz*.054;
   vec3 rock=texture2D(field,tc).rgb;
   float glaze=rock.g*smoothstep(.22,.52,texture2D(field,tc*.38).r);
   vec3 emission=vec3(1.,.11,.023)*glaze*2.5+vec3(.106,.105,.128)*rock.r;
   return emission*(.11+f)*(.24+wetness)*exp(-ty*.074);
 }
 vec3 look=vec3(rd.x,-rd.y,rd.z);
 vec4 h=reflector*vec4(look,0.);
 vec2 tc=h.xy/max(.001,h.w)*.5+.5;
 float ok=smoothstep(.0,.13,min(min(tc.x,1.-tc.x),min(tc.y,1.-tc.y)));
 vec2 shift=vec2(.001,.007)*rough;
 vec3 r=texture2D(mirror,tc).rgb*.4+.3*(texture2D(mirror,tc+shift).rgb+texture2D(mirror,tc-shift).rgb);
 return r*ok*veil*(.08+.76*wetness)*(.064+f)*(.94-.59*singularity);
}
`.replace(/texture2DLodEXT/g, 'textureLod');
