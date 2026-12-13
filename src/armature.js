// View-space sword arm. The grip may roll through a half-turn, the elbow may not.
// Radii, attachment and rest axis correspond to the loft in hands.js.
import * as T from 'three';
import {Form,V} from './shape.js';
import {surface} from './atelier.js';
import {clamp,TAU} from './common.js';
const root=V(.047,-.077,.024), axis=V(.255,-.340,.372), span=axis.length();
const unit=axis.clone().normalize(),down=V(0,-1,0);
const origin=new T.Matrix4().makeTranslation(-root.x,-root.y,-root.z);
export function upperSleeve(g) {
  const suit=g?0x262342:0x181724, metal=g?0xffc929:0xe9ce8c, edge=g?0xfff3a5:0xfff0c4;
  const f=new Form();
  // The elbow shell overlaps both segments. The shoulder end lies behind the near plane.
  f.shape('ball',0,0,0,.115,.112,.106,suit);
  const point=(u,v,raise=0)=>{
    const a=u*TAU,band=Math.exp(-(((v-.14)/.042)**2));
    const r=.095+.019*v+.018*Math.sin(Math.PI*v)+.009*band+.004*Math.sin(14*a+v*8)*Math.exp(-8*v)+raise;
    return [r*Math.cos(a),-v,r*.96*Math.sin(a)];
  };
  surface(f,44,42,point,(u,t)=>t>.111&&t<.164?metal:t>.48&&!g?0xeee9de:suit,.07);
  for(let j=0;j<3;j++) surface(f,14,24,(u,v)=>point(.303+j/3+.033*(u-.5)+v*.113,.035+.65*v,.005+.008*Math.sin(u*Math.PI)),(u,v)=>u<.22||u>.78?edge:metal,.19);
  return f.geo();
}
export function viewArm(){
  const pivot=V(),target=V(),aim=V(),shoulder=V(),joint=V(),bend=new T.Quaternion(),roll=new T.Quaternion();
  const align=new T.Matrix4(), cuff=new T.Matrix4(),upper=new T.Matrix4();
  const direction=V(),bulk=V(),spin=new T.Quaternion(),inverse=new T.Matrix4();
  const rest=V(.33,-.54,.50).normalize();
  const base=new T.Quaternion().setFromUnitVectors(unit,rest);
  return {cuff,upper,pivot,joint,shoulder,
    solve(grip,aspect) {
      grip.updateMatrix();
      const scale=grip.scale.x, fit=Math.min(1,aspect/1.34)**.84;
      inverse.copy(grip.matrix).invert();
      pivot.copy(root).applyMatrix4(grip.matrix);
      const inside=clamp(.46-pivot.x);
      // Outside-in bend. Follow the hand part of the way across the chest.
      shoulder.set(.412*fit,-.43*scale,.124);
      target.set(.54*fit+.165*pivot.x-.18*inside,-.605*scale+.133*pivot.y,-.135);
      aim.subVectors(target,pivot).normalize();
      joint.copy(pivot).addScaledVector(aim,span*1.117*scale);
      bend.setFromUnitVectors(rest,aim).multiply(base);
      roll.setFromAxisAngle(aim,clamp(-grip.rotation.z*.24,-.42,.42));
      bend.premultiply(roll);
      align.compose(pivot,bend,bulk.setScalar(scale));
      cuff.copy(inverse).multiply(align).multiply(origin);
      direction.subVectors(shoulder,joint);
      const l=direction.length();
      spin.setFromUnitVectors(down,direction.normalize());
      upper.compose(joint,spin,bulk.set(scale,l+.12,scale)).premultiply(inverse);
    }};
}
