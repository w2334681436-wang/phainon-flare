// Zephyro's root translates on a plane. Each action has a shoulder lead,
// extension, wrist follow-through and a soft release. The free hand remains
// behind the hip. The asymmetry is carried through the moving fabric.
import { clamp, lerp, smooth, damp, diff } from './common.js';
import {surfaceAt} from './impact.js';
import * as T from 'three';
const vec = (...p) => new T.Vector3(...p),
  axis = vec(1, 0, 0),
  up = vec(0, 1, 0);
const unit = (x, y, z) => vec(x, y, z).normalize();
const normal = unit(0.82, -0.79, 0.28),
  present = unit(-0.78, 0.56, 0.42);
const moves = {
  sweep: [[0.94, 0.13, -0.31], [-0.93, -0.29, 0.56], 0.91, 0.11, 1.36],
  warp: [[0.88, 0.64, -0.27], [-0.93, -0.62, 0.39], 1.29, 0.23, 1.21],
  cleave: [[0.45, 1, -0.49], [-0.41, -0.84, 0.8], 1.64, 0.57, 1.48],
  drop: [[0.31, 0.96, -0.55], [-0.1, -1, 0.17], 1.97, 0.98, 0.42],
  lunge: [[0.43, 0.03, 1], [-0.16, -0.49, 1], -0.16, 0.41, 1.56],
  bolts: [[1, 0.39, -0.48], [0.29, -0.32, 1], 0.71, 0.25, 1.27],
  judgment: [[0.14, 1, -0.21], [0.57, 0.12, 0.92], 1.86, 0.12, 1.23],
  eclipse: [[0.05, 1, -0.32], [0.13, 0.94, 0.47], 2.27, 0.09, 2.16],
  bells: [[0.84, 0.64, -0.43], [0.86, -0.53, 0.59], 0.48, 0.18, 0.61],
};
function lean(a, b, f) {
  return a.map((x, i) => lerp(x, b[i], f));
}
// Sample motion in local blade space. Turn inertia and fabric lag use
// seconds, not frame counts. Teleports don't produce spurious lean.
function inertia(a, clock) {
  const v = (a.kinematics ??= {
    x: a.x,
    y: a.y,
    z: a.z,
    face: a.face,
    t: clock,
    side: 0,
    lift: 0,
    drive: 0,
    spin: 0,
    tail: 0,
  });
  const dt = clock - v.t;
  if (dt > 0) {
    const dx = a.x - v.x,
      dz = a.z - v.z;
    const moved = dt < 0.3 && dx * dx + dz * dz < 5.76;
    const s = Math.sin(a.face),
      c = Math.cos(a.face);
    const target = (n, k) => (moved ? clamp(n / (k * dt), -1, 1) : 0);
    v.side = damp(v.side, target(c * dx - s * dz, 4.5), 10.7, dt);
    v.drive = damp(v.drive, target(s * dx + c * dz, 5.2), 9.5, dt);
    v.spin = damp(v.spin, target(diff(a.face, v.face), 2.64), 10, dt);
    v.lift = damp(v.lift, target(a.y - v.y, 7), 9, dt);
    v.tail = damp(v.tail, v.side + 0.48 * v.spin, 4.7, dt);
    Object.assign(v, { x: a.x, y: a.y, z: a.z, face: a.face, t: clock });
  }
  return v;
}
// Spine pitch at load / release, yaw, roll, knee lift, counter-arm, hem.
const style = {
  sweep: [-0.12, 0.235, 1.05, 0.27, 0.22, 0.39, 0.26],
  warp: [-0.22, 0.33, 1.18, 0.355, 0.39, 0.49, 0.52],
  cleave: [-0.34, 0.416, 0.67, 0.16, 0.3, 0.31, 0.45],
  drop: [-0.21, 0.56, 0.38, 0.14, 0.49, 0.41, 0.6],
  lunge: [0.1, 0.47, 0.68, 0.105, 0.33, 0.53, 0.72],
  bolts: [-0.13, 0.12, 0.8, 0.19, 0.12, 0.41, 0.24],
  judgment: [-0.27, 0.148, 0.51, 0.137, 0.21, 0.57, 0.4],
  eclipse: [-0.35, -0.11, 0.34, 0.146, 0.16, 0.94, 0.5],
  bells: [-0.2, 0.159, 0.56, 0.26, 0.17, 0.63, 0.34],
  duel: [-0.13, 0.23, 0.82, 0.218, 0.328, 0.38, 0.49],
};
// The gallery and the menu share a dedicated rest pose. The folded elbow
// puts the free wrist across the lumbar spine, independent of the action rig.
function regalia(a, t) {
  const breath=Math.sin(t*1.75), follow=Math.sin(t*1.75-.56);
  const aim=unit(.855,-.69+.022*follow,.134).applyAxisAngle(up,a.face);
  function apply({name:n,y}) {
    const s=n.includes('-')?-1:1,i=+n.slice(-1);
    if(n==='body') return [-.008*breath,0,0,y+.013*breath];
    if(n==='head') return [.115+.014*follow,0,0,y-.003*breath];
    if(n==='arm-1')return [.74+.012*follow,.049,-.313,y+.005*breath];
    if(n==='hand-1')return [.165,.24,1.63,y];
    if(n==='arm1')return [-.098,-.086,.345+.014*follow,y+.004*breath];
    if(n==='hand1')return [-.23+.019*follow,.065,-.083,y];
    if(n.startsWith('digit'))return [-.36-i*.092,0,(i-1.5)*.033,y];
    if(n.startsWith('leg'))return [s>0?-.063:.028,-.04*s,-.029*s,y];
    if(n.startsWith('shin'))return [s>0?.105:.058,0,.003*s,y];
    if(n.startsWith('cloth'))return [.192+.031*i+.068*Math.sin(1.67*t+s+i*.55),.097*s,
       (.046*i+.052+.045*Math.sin(1.69*t+s+i*.49))*s,y];
    if(n.startsWith('shard'))return [0,.1,.32-.227*i+.031*Math.sin(1.68*t+i*.51),y+.014*follow];
    return [.022*breath,0,0,y];
  }
  return {apply,aim,pelvis:new T.Matrix4()};
}
export function sovereign(a, t, clock) {
  if(a.regal) return regalia(a,t);
  const down=a.kneel||0, reel=a.reel||0, bow=a.bow||0, dip=a.impactDip||0, support=a.plant||0;
  const gait = inertia(a, clock);
  const flash = clamp(a.hit * 6),
    b = a.clash || 0,
    g = a.guard > 0,
    m = moves[a.move] || moves.sweep;
  const spell = ['judgment', 'eclipse', 'bells'].includes(a.move),
    z = clamp(a.strike);
  const u = b ? a.bladeTime : a.tell || 0;
  let prep = b ? smooth(u / 0.289) : smooth(u / 0.67),
    thrust = b ? smooth((u - 0.39) / 0.18) : smooth((u - 0.78) / 0.271);
  const recover = b ? smooth((u - 0.632) / 0.355) : 0;
  if (z && !b) {
    prep = 1;
    thrust = 0.94 + 0.06 * smooth((1 - z) / 0.14);
  }
  const force = b
    ? prep * (1 - recover)
    : g
      ? smooth((0.516 - a.guard) / 0.13) * smooth(a.guard / 0.112)
      : z
        ? smooth(z / 0.88)
        : prep;
  const dash = a.drift > 0 ? Math.sin((Math.PI * a.drift) / 0.46) : 0;
  const slide = clamp(a.moving) + 0.84 * dash + 0.71 * (a.dive ? 1 : 0),
    drift = Math.sin(t * 1.53);
  const beat = (a.exchange || 0) % 3;
  let wind = b
      ? [
          [0.56 * b, 0.86, 0.5],
          [0.96 * b, 0.19, 0.36],
          [0.75 * b, 0.63, 0.42],
        ][beat]
      : m[0],
    follow = b
      ? [
          [-0.67 * b, -0.49, 0.76],
          [-0.88 * b, 0.18, 0.68],
          [-0.91 * b, -0.33, 0.61],
        ][beat]
      : m[1];
  const target = g
    ? present.clone()
    : unit(...wind)
        .lerp(unit(...follow), thrust)
        .normalize();
  // Independent accents on the repeated sword waves. Keep the off hand
  // relaxed. Drive, shoulder extension and mantle trail have different peaks.
  const pulse=a.volley&&!b&&!g&&!a.stun && a.move==='bolts'
    ? Math.sin(Math.PI*clamp(a.volley/.362)**2) : 0;
  const accent=pulse*(a.recoilSide||1);
  const drive=!b&&!g&&a.move==='lunge'?Math.sin(Math.PI*clamp((a.dive||0)/.316)):0;
  const snap=!b&&!g&&a.move==='warp'?(a.side||1)*force*Math.sin(Math.PI*thrust):0;
  const aim = normal.clone().lerp(target, force).normalize();
  aim.lerp(unit(.78*(a.recoilSide||1),.203,1),.86*pulse).normalize();
  aim.lerp(unit(.06,-.11,1),.88*drive).normalize();
  aim.lerp(unit(.99,.194,-.22),reel*.81).normalize();
  aim.lerp(unit(.209,-.965,.141),support).normalize();
  aim.applyAxisAngle(up, a.face);
  const turn = .33*accent-.24*drive+.22*snap+force * (g ? -0.47 : lerp(0.53, -0.684, thrust) * (b || 1)) * (spell ? 0.37 : 1);
  const arm = g
    ? [-0.64, -0.66, 0.31]
    : lean(
        [b ? [-1.12, -0.78, -1.03][beat] : -m[2], 0.094, b ? 0.44 * b : m[3] + 0.54],
        [-(b ? 1.14 : m[4]), b ? -0.56 * b : -0.61, b ? -0.45 * b : -0.48],
        thrust,
      );
  const raise = clamp(a.descent / 5),
    tired = 0;
  const stance = style[b ? 'duel' : a.move] || style.sweep;
  const crash = a.crash || 0,
    sky = a.airborne || 0;
  const counter = g ? 0.29 : force,
    coil = counter * (1 - thrust),
    cast = counter * thrust;
  const cut = counter * 4 * thrust * (1 - thrust);
  const tuck = .124*drive+.082*pulse+counter * stance[4] + 0.25 * raise + 0.26 * crash + 0.12 * sky;
  const leanYaw = turn * (stance[2] - 1) + 0.09 * gait.spin;
  const roll = stance[3] * (coil - 0.78 * cast) * (b || 1);
  const takeoff = clamp(a.summoning || 0);
  const slideAir = Math.min(1, Math.abs(gait.side) + Math.abs(gait.drive) + 0.72 * sky);
  const hip = {
    rx: .214*drive+.078*pulse+0.114 * gait.drive + 0.094 * cast - 0.033 * coil + 0.24 * crash,
    ry: turn * 0.29 + 0.09 * gait.spin,
    rz: -.12*accent+.174*snap-0.138 * gait.side - 0.043 * gait.spin + roll * 0.34,
    dy: 0.13 * coil - 0.12 * cast - 0.066 * cut + 0.096 * Math.sin(t * 1.87) * sky,
    dx: 0.14 * gait.side + 0.062 * turn,
    dz: .24*drive-.11*pulse+0.22 * cast - 0.17 * coil,
  };
  for(const key in hip) hip[key]*=1-down;
  hip.dz-=.131*reel;
  // All body and lower-limb rotations share a pivot at the pelvis.
  const hipTilt = new T.Euler(hip.rx, hip.ry, hip.rz, 'YXZ');
  const shift = vec(0, 1.13, 0).sub(vec(0, 1.13, 0).applyEuler(hipTilt));
  const pelvis = new T.Matrix4().makeRotationFromEuler(hipTilt);
  pelvis.setPosition(shift.x + hip.dx * 0.393, shift.y + hip.dy * 0.359, shift.z + hip.dz * 0.394);

  function apply(item) {
    const n = item.name,
      s = n.includes('-') ? -1 : 1,
      i = +n.slice(-1),
      pose = [0, 0, 0];
    let [rx, ry, rz] = pose,
      Y = item.y;
    if (n === 'body') {
      rx = -0.035 + 0.041 * slide - 0.058 * force + 0.135 * thrust * force - flash * 0.054 + 0.28 * tired;
      ry = -0.202 + 0.04 * drift + turn;
      rz = 0.025 * Math.sin(t * 1.17) + dash * a.side * 0.117 - 0.063 * turn;
      Y += 0.009 * Math.sin(t * 2.07);
    } else if (n === 'head') {
      rx = 0.126 + 0.028 * Math.cos(t * 1.29) + 0.058 * force + 0.17 * tired;
      ry = 0.145 - turn * 0.78;
      rz = 0.046 + 0.043 * drift;
    } else if (n === 'arm1') {
      const P = lean([0.035 + 0.057 * drift, -0.23, 0.228 + 0.037 * drift], arm, force * (1 - 0.8 * tired));
      [rx, ry, rz] = P;
    } else if (n === 'hand1') {
      rx = -0.23 + 0.025 * drift - force * (g ? 0.85 : 0.52 - 0.29 * thrust);
      ry = -0.14 + 0.28 * thrust * force;
      rz = -0.081 - 0.082 * force;
    } else if (n === 'arm-1') {
      rx = 0.32 + 0.021 * drift + 0.093 * slide;
      ry = 0.13;
      rz = -0.155 + 0.043 * drift - 0.056 * force;
    } else if (n === 'hand-1') {
      rx = -0.165 + 0.042 * drift;
      rz = 0.43 + 0.054 * force;
      ry = -0.17;
    } else if (n.startsWith('digit')) {
      rx = -0.24 - 0.1 * i + 0.033 * Math.sin(t * 1.53 + i);
      rz = (i - 1.5) * 0.041;
    } else if (n.startsWith('leg')) {
      // A quiet contrapposto, one knee slightly lower. No gait, no straddle.
      rx = (s > 0 ? -0.125 : 0.067) + 0.033 * slide + 0.015 * Math.cos(t * 1.29 + s) - raise * 0.049;
      ry = -0.116 + s * 0.024;
      rz = -0.033 * s + 0.009 * drift;
    } else if (n.startsWith('shin')) {
      rx = (s > 0 ? 0.22 : 0.078) + 0.037 * slide + 0.021 * Math.cos(t * 1.37 + s);
      rz = 0.007 * s;
      ry = 0.022 * s;
    } else if (n.startsWith('cloth')) {
      rx = 0.186 + 0.029 * i + slide * 0.168 + 0.078 * Math.cos(1.53 * t + i * 0.74 + s) + 0.15 * force;
      ry = s * (0.077 + 0.093 * Math.sin(t * 1.46 + i)) + turn * -0.34;
      rz = s * (0.018 * i + 0.029 * Math.sin(1.8 * t + i * 0.49) + 0.145 * force);
    } else if (n === 'drape') {
      rx = 0.023 + 0.067 * drift + 0.082 * force;
      rz = -0.03 * drift;
    } else if (n.startsWith('shard')) {
      rz = .19*accent*(1-.32*i)+.083*drive*i+0.079 - 0.228 * i + 0.041 * Math.sin(1.46 * t + i) - 0.17 * turn + 0.11 * force * (1 - i * 0.54);
      ry = 0.06 + 0.089 * Math.cos(1.2 * t + i) + 0.094 * force;
      Y += 0.013 * Math.sin(t * 1.37 + i);
    }
    if (n === 'body') {
      rx += .267*drive+.144*pulse+coil * stance[0] + cast * stance[1] + 0.06 * gait.drive + 0.271 * crash - 0.065 * takeoff;
      ry += leanYaw - 0.18 * turn + 0.121 * cut * (b || 1);
      rz += roll - 0.062 * gait.side - 0.092 * gait.spin - 0.11 * flash * (b || 1) + 0.07 * crash;
    } else if (n === 'head') {
      rx -= .32*drive+.136*pulse+0.6 * (stance[0] * coil + stance[1] * cast) + 0.1 * gait.drive - 0.12 * crash;
      ry -= leanYaw + 0.08 * gait.spin;
      rz -= roll * 0.62 - 0.104 * gait.side;
    } else if (n === 'arm1') {
      rx -= .25*drive+.81*pulse+0.098 * cut + 0.115 * roll;
      rz += .32*accent+.18*snap+0.19 * cut + 0.094 * gait.side - 0.29 * crash;
    } else if (n === 'hand1') {
      rx += 0.21 * (coil - cast) - 0.22 * cut;
      ry += 0.17 * turn;
      rz -= 0.25 * roll;
    } else if (n === 'arm-1') {
      rx += -0.51 * coil + 0.42 * cast + 0.18 * gait.drive + 0.15 * turn - 0.39 * crash;
      rz -=
        stance[5] * (0.69 * coil + 0.4 * cast + 0.43 * cut) -
        0.137 * gait.side +
        0.37 * takeoff +
        0.116 * sky;
      ry -= 0.46 * turn + 0.16 * slideAir;
    } else if (n === 'hand-1') {
      rx -= 0.245 * coil + 0.067 * cut;
      rz -= 0.13 * turn + 0.27 * gait.side + 0.26 * takeoff;
    } else if (n.startsWith('digit')) {
      rx -= 0.23 * coil - 0.28 * cast + 0.09 * flash;
    } else if (n.startsWith('leg')) {
      rx += 0.18 * gait.drive - (s > 0 ? 1.01 : 0.21) * tuck - 0.11 * crash;
      ry -= 0.135 * turn;
      rz -= 0.044 * gait.side + 0.054 * roll;
    } else if (n.startsWith('shin')) {
      rx += 0.162 * slideAir + (s > 0 ? 1.47 : 0.6) * tuck + 0.24 * crash;
      rz -= gait.tail * 0.062;
    } else if (n.startsWith('cloth')) {
      rx +=
        0.14 * gait.drive +
        0.143 * Math.abs(gait.lift) +
        0.075 * Math.sin(t * 4.37 + i * 1.16) * slideAir +
        stance[6] * (0.3 * coil + 0.65 * cast + 0.51 * cut);
      rx += .318*drive+.16*pulse;
      rz -= .14*accent+.252*snap+0.24 * gait.tail + 0.19 * roll + s * 0.148 * gait.lift;
      ry -= 0.41 * turn + 0.18 * gait.spin;
    } else if (n === 'drape') {
      rx += 0.098 * slideAir + 0.247 * tuck;
      rz += -0.128 * gait.side + 0.077 * roll;
    } else if (n.startsWith('shard')) {
      rz += 0.056 * i * gait.lift - 0.116 * gait.tail + 0.136 * Math.sin(0.83 * i + 0.79) * (cast + takeoff);
      ry -= 0.29 * turn + 0.14 * slideAir;
    }
    // Weight travels from thorax to hips. The sword arm leads the fall,
    // the free arm lags. Keep one shin nearly vertical, fold the other
    // below the hips, and sweep the split cape away from the raised knee.
    if(down+support+reel>0){
      const go=(x,j,k,q=down)=>{
        rx=lerp(rx,x,q);ry=lerp(ry,j,q);rz=lerp(rz,k,q);
      };
      if(n==='body'){
        go(-.524,.216,.143,reel);
        go(.313+.212*bow+.081*dip+.008*drift,-.091,-.09,down);
      }else if(n==='head'){
        go(-.412,-.26,.073,reel);go(.14+.472*bow+.081*dip,.115,.042);
      }else if(n==='arm1'){
        go(.54,.2,.933,reel);go(-1.37-.14*bow,.019,.296,support);
      }else if(n==='hand1'){
        go(-.31,.216,-.09,reel);go(-1.04+.042*dip,-.084,-.269,support);
      }else if(n==='arm-1'){
        go(-.122,-.022,-.666,reel);go(-.842,-.066,-.137);
      }else if(n==='hand-1'){
        go(-.77,-.21,.532);
      }else if(n.startsWith('leg')){
        go(s<0?-1.52:-.034,s<0?-.134:.102,s<0?-.137:.142);
      }else if(n.startsWith('shin')){
        go(s<0?1.54:1.554,.017*s,.023*s);
      }else if(n.startsWith('cloth')){
        go(.62+.093*i+.073*Math.sin(t*2.94+i),s*.32,s*(.51-.055*i));
      }else if(n==='drape'){
        go(-.254,.117,.758);
      }else if(n.startsWith('shard')){
        go(-.22,.086,-.235*i+.029*Math.sin(t*3+i));
      }
    }
    return [rx, ry, rz, Y];
  }
  return { apply, aim, pelvis };
}
const orientation = new T.Quaternion(),
  anchor = vec(),
  scale = vec();
export function poseBlade(item, direction, size, alpha, a) {
  anchor.setFromMatrixPosition(item.m);
  // Solve the plant against the deformed terrain, then hold the same
  // point in world space through the weight shift and initial push-up.
  // Do not extend toward terrain while descending through the air.
  const w=(a.plant||0)*smooth(1-(a.airborne||0)*14)*smooth((4.43-anchor.y+surfaceAt(anchor.x,anchor.z))/.23);
  let length=size;
  if(w<.998) a.bracePin=null;
  if(w>0){
    const L=1.571*size, theta=a.face+2.597;
    let end=a.bracePin;
    if(!end){
      end=vec();
      let h=anchor.y-surfaceAt(anchor.x,anchor.z);
      for(let j=0;j<4;j++){
        const spread=Math.sqrt(Math.max(.005,L*L-h*h));
        end.x=anchor.x+Math.sin(theta)*spread;
        end.z=anchor.z+Math.cos(theta)*spread;
        end.y=surfaceAt(end.x,end.z)-.008;
        h=anchor.y-end.y;
      }
      if(w>=.998) a.bracePin=end.clone();
    }
    length=lerp(size,clamp(anchor.distanceTo(end)/1.571,.946*size,1.042*size),w);
    direction.lerp(end.clone().sub(anchor).normalize(),w).normalize();
    alpha=lerp(alpha,1,w);
  }
  orientation.setFromUnitVectors(axis, direction);
  if (!item.bladeQ) item.bladeQ = orientation.clone();
  item.bladeQ.slerp(orientation, alpha);
  item.m.compose(anchor, item.bladeQ, scale.set(length,size,size));
}
