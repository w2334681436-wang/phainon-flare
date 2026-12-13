// All choreography is sampled from simulation time. The landing branch
// and the ground duel share one reach, brace and recovery timeline.
import {smooth, clamp, dist, arena, angle,diff} from './common.js';
export const braceDuration=2.48;
export const blastRange=20;
export const pullFalloff=10;
const ramp=(t,start,end)=>smooth((t-start)/(end-start));
export function brace(a,t,fromAir=false){
  const u=fromAir?t*braceDuration/2.34:t;
  a.reel=ramp(u,0,.191)*(1-ramp(u,.191,.56));
  a.kneel=ramp(u,.175,.827)*(1-ramp(u,1.622,braceDuration));
  a.plant=ramp(u,.244,.76)*(1-ramp(u,1.66,2.26));
  a.impactDip=ramp(u,.712,.855)*(1-ramp(u,.855,1.083));
  a.bow=ramp(u,.169,.918)*(1-ramp(u,1.441,2.19));
}
// The inner disk and the ten-metre falloff move with Zephyro. A dash
// resists most of the pull. Walking away too early can draw you back in.
export function attract(q,p,dt,difficulty) {
  const r=dist(q,p), age=clamp(1-q.life/q.dur);
  const f=1-ramp(r,q.r,q.r+pullFalloff);
  const force=(4.05+3.48*age**1.56)*[.83,1,1.135][difficulty];
  const delta=Math.min(Math.max(0,r-4.48),force*f*dt*(p.dash?.11:1));
  if(delta>0){
    p.x+=(q.x-p.x)*(delta/r);
    p.z+=(q.z-p.z)*(delta/r);
  }
  q.pull=f*(.33+.67*age);
}
// When an outward route runs into the arena wall, indicate the nearer
// open tangent. Works in both free look and target lock.
export function escapeDirection(q,p){
  const dir=angle(q,p), b=Math.hypot(q.x,q.z), r=q.r+2.25;
  if(b+r<arena-1||b<.1)return dir;
  const inward=angle(q,{x:0,z:0});
  const max=Math.acos(clamp((b*b+r*r-(arena-1.8)**2)/(2*b*r),-1,1));
  const yaw=inward+clamp(diff(dir,inward),-max,max);
  return angle(p,{x:q.x+Math.sin(yaw)*r,z:q.z-Math.cos(yaw)*r});
}
