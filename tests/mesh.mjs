import { Form } from '../src/shape.js';
import { zephyro } from '../src/zephyro.js';
import { beast, biped } from '../src/antimatter.js';
for (const type of ['hound', 'guard', 'fly', 'spider', 'mage', 'brute', 'boss']) {
  const list = [];
  function part(name, parent, x, y, z) {
    let f = new Form();
    list.push([name, f]);
    return f;
  }
  (type === 'boss' ? zephyro : ['hound', 'spider', 'fly'].includes(type) ? beast : biped)(part, type);
  let count = 0;
  for (const [name, f] of list) {
    count += f.pos.length / 9;
    for (const [k, v] of Object.entries(f.geo().attributes))
      if (!v.array.every(Number.isFinite)) throw Error(type + name + k);
  }
  console.log(type, list.length, Math.round(count));
}
import { sleeve, forged } from '../src/weapon.js';
import { volume } from '../src/hands.js';
for (let divine of [false, true]) {
  for (let which of ['right', 'left', 'release', 'sword']) {
    const hand =
      which === 'sword'
        ? forged(divine)
        : sleeve(new Form(), which === 'left' ? -1 : 1, divine, which === 'left' || which === 'release');
    let n = hand.pos.length / 9;
    for (const [k, v] of Object.entries(hand.geo().attributes))
      if (!v.array.every(Number.isFinite)) throw Error(which + k);
    console.log(divine ? 'Khaslana' : 'Phainon', which, n);
  }
}
console.log('sdf voxels', volume().data.length);
