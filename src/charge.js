// The opening glide uses the ordinary locomotion, surface and footstep simulation.
// Opening movement owns the controls until the cinematic and HUD reveal finish.
import {smooth,clamp} from './common.js';
export const entranceDuration=2.68, revealDuration=.48;
export const entranceLocked=p=>p.entrance!=null||(p.entranceReveal!=null&&p.entranceReveal<1);
export const entranceOpacity=p=>p.entrance!=null?0:smooth(p.entranceReveal??1);
export function startCharge(p) {
  p.entrance=0;p.entranceReveal=0;
  p.speed=p.running=p.sprint=1;
  p.pitch=-.285;p.yaw=-.143;
}
export function advanceCharge(p,dt,input) {
  if(p.entrance==null){
    if(!entranceLocked(p))return input;
    p.entranceReveal=clamp(p.entranceReveal+dt/revealDuration);
    return {};
  }
  p.inv=Math.max(p.inv,.2);
  const t=p.entrance+=dt;
  const lift=smooth((t-.19)/.96),settle=smooth((t-1.25)/1.44);
  p.pitch=-.285+.761*lift-.366*settle;
  p.yaw=-.143+.173*smooth(t/1.02)-.054*smooth((t-1.)/1.64);
  if(t>=entranceDuration)p.entrance=null;
  return {run:true,z:1-smooth((t-2.22)/.46)};
}
export function headMotion(cam,p,cinema=false) {
  const t=p.entrance;
  if(t==null||t<=0)return;
  const peak=Math.sin(Math.PI*clamp((t-.175)/1.04));
  const foot=Math.sin(p.step*.5-.3);
  const bow=1-smooth((t-.05)/1.02);
  const fade=cinema?1:1-smooth((t-1.69)/.99);
  cam.position.y+=(-.374*bow+.03*Math.cos(p.step-.13)+.035*peak)*fade;
  cam.position.x+=foot*.054*fade;
  cam.rotation.z+=fade*(.117*bow-.053*peak+.022*foot);
  cam.rotation.x+=.009*fade*Math.sin(p.step+.24);
  cam.fov+=fade*(9*bow-11*smooth((t-.42)/.91));
}
