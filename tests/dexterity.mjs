// Sanity checks for the posed finger rig, independent of antialiasing or HDR.
import {rays,fingerPose} from '../src/dexterity.js';
import {Vector3} from 'three';
import assert from 'node:assert/strict';
const fingers=fingerPose(),bind=new Vector3();
const a=new Vector3(),b=new Vector3(),n=new Vector3(),m=new Vector3();
let largest=0,min=99,contact=99,speed=0,prior;
for(let i=0;i<=256;i++){
  const flex=.105+.937*i/256;
  fingers.update(flex);
  const ps=fingers.points;
  for(const [k,ray] of rays.entries()){
    const row=ps[k];
    bind.fromArray(ray).multiplyScalar(.001);
    for(let j=0;j<3;j++){
      const matrix=fingers.bones[1+k*3+j];
      assert(Math.abs(matrix.determinant()-1)<.000001);
      largest=Math.max(largest,n.copy(bind).applyMatrix4(matrix).distanceTo(row[j]));
      bind.y+=ray[3+j]*.001;
      largest=Math.max(largest,n.copy(bind).applyMatrix4(matrix).distanceTo(row[j+1]));
      if(j>0 && k<4){
        const x=a.subVectors(row[j],row[j-1]);
        const y=b.subVectors(row[j+1],row[j]);
        assert(x.angleTo(y)<1.85,'finger hyperflexion');
        assert(n.crossVectors(x,y).x<0,'backward flexion');
      }
    }
    if(!i)assert(row[3].y>row[0].y);
    if(i===256 && k<4){
      assert(row[3].z<-.026 && row[3].z>-.04,'tips against palm');
      assert(row[3].y<.024);
    }
    if(prior)for(let j=0;j<4;j++)speed=Math.max(speed,prior[k][j].distanceTo(row[j]));
  }
  if(!i)assert(ps[4][3].x>ps[0][3].x && ps[0][0].x>ps[3][0].x,'left handedness');
  prior=ps.map(row=>row.map(p=>p.clone()));
  const t=ps[4];
  let gap=100;
  for(let r=0;r<4;r++)for(let j=0;j<3;j++)for(let k=0;k<3;k++){
    for(let s=0;s<=12;s++)for(let h=0;h<=12;h++){
      n.lerpVectors(t[j],t[j+1],s/12);
      m.lerpVectors(ps[r][k],ps[r][k+1],h/12);
      gap=Math.min(gap,n.distanceTo(m));
    }
  }
  min=Math.min(gap,min);if(i===256)contact=gap;
}
assert(largest<1e-8 && speed<.004,'pivot drift or discontinuity');
assert(min>.024 && contact<.033,'thumb clearance and opposition');
console.log('PASS 257 poses / 15 bones, handedness, constant lengths, bend direction, finger contact and smoothness');
console.log('Max pivot drift',largest,'m. Largest step',speed*1000,'mm. Minimum centreline distance',min*1000,'mm. At grip',contact*1000,'mm.');

