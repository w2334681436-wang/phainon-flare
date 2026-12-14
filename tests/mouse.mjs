import assert from 'node:assert/strict';
import {safeMouseDelta} from '../src/common.js';
assert.deepEqual(safeMouseDelta(12,-6,100),[12,-6]);
assert.deepEqual(safeMouseDelta(0,0,100),[0,0]);
assert.equal(safeMouseDelta(241,0,100),null);
assert.equal(safeMouseDelta(0,-300,100),null);
assert.equal(safeMouseDelta(NaN,1,100),null);
for(const sensitivity of [1,50,100,180,260]){
  const d=safeMouseDelta(240,90,sensitivity);
  assert(d);
  assert(Math.hypot(...d)*.00244*sensitivity/100<=.140000001,'single-event turn exceeds safety bound');
  assert(Math.abs(d[0]/d[1]-240/90)<1e-9,'mouse direction changed');
}
console.log('PASS mouse delta validation, spike rejection, direction preservation and per-event turn bound');
