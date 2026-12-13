import * as T from 'three';

// A coarse interior never changes the 240 edge intervals of a patch.
// Fans connect all of those intervals to the centre of the boundary cell.
// The fine interior uses the same diagonal as the collision field.
export function gridPattern(stride, s) {
  const out = [],
    step = stride;
  for (let j = 0; j < 60; j += s)
    for (let i = 0; i < 60; i += s) {
      const a = i + j * step,
        b = a + step * s,
        c = b + s,
        d = a + s;
      if (s === 1 || (i !== 0 && j !== 0 && i + s < 60 && j + s < 60)) {
        out.push(a, b, d, b, c, d);
        continue;
      }
      const mid = a + (step + 1) * (s / 2);
      function edge(first, last, inc, split) {
        if (split) for (let i = 0; i < s; i++) out.push(first + inc * i, first + inc * (i + 1), mid);
        else out.push(first, last, mid);
      }
      edge(a, b, step, i === 0);
      edge(b, c, 1, j + s === 60);
      edge(c, d, -step, i + s === 60);
      edge(d, a, -1, j === 0);
    }
  return Uint32Array.from(out);
}
export function terrainPatches(scene, plane, floor, nx, nz) {
  const tiles = [],
    p = plane.attributes.position,
    normal = plane.attributes.normal;
  const patterns = [1, 2, 4, 6, 10].map((s) => gridPattern(nx + 1, s));
  const point = new T.Vector3();
  for (let j = 0; j < nz; j += 60)
    for (let i = 0; i < nx; i += 60) {
      const offset = j * (nx + 1) + i;
      const bounds = new T.Box3();
      for (let z = 0; z <= 60; z++)
        for (let x = 0; x <= 60; x++)
          bounds.expandByPoint(point.fromBufferAttribute(p, offset + z * (nx + 1) + x));
      const hull = bounds.getBoundingSphere(new T.Sphere());
      const mesh = new T.Mesh(new T.BufferGeometry(), floor);
      mesh.name = 'terrace';
      scene.add(mesh);
      tiles.push({ mesh, hull, offset, levels: [], level: -1 });
    }
  return (cam) => {
    const eye = cam.position,
      zoom = Math.max(0.34, Math.tan((cam.fov * Math.PI) / 360) / 0.664);
    for (const t of tiles) {
      const d = eye.distanceTo(t.hull.center);
      const inside = d - t.hull.radius;
      t.mesh.visible = inside < cam.far;
      if (!t.mesh.visible) continue;
      const metric = inside * zoom;
      const n = metric < 25 ? 0 : metric < 46 ? 1 : metric < 73 ? 2 : metric < 105 ? 3 : 4;
      if (t.level === n) continue;
      if (!t.levels[n]) {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', p);
        geo.setAttribute('normal', normal);
        const tpl = patterns[n],
          a = new Uint32Array(tpl.length);
        for (let k = 0; k < tpl.length; k++) a[k] = tpl[k] + t.offset;
        geo.setIndex(new T.BufferAttribute(a, 1));
        geo.boundingSphere = t.hull;
        t.levels[n] = geo;
      }
      t.mesh.geometry = t.levels[n];
      t.level = n;
    }
  };
}
// Partition the non-indexed debris by world position. All passes share
// immutable positions / normals / tint. Offscreen columns submit no vertices.
export function districts(scene, g, material) {
  const p = g.attributes.position,
    blocks = new Map(),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const id = Math.floor(p.getX(i) / 54) * 128 + Math.floor(p.getZ(i) / 56);
    let block = blocks.get(id);
    if (!block) {
      block = { indices: [], box: new T.Box3() };
      blocks.set(id, block);
    }
    block.indices.push(i, i + 1, i + 2);
    for (let j = 0; j < 3; j++) block.box.expandByPoint(v.fromBufferAttribute(p, i + j));
  }
  for (let b of blocks.values()) {
    let part = new T.BufferGeometry();
    for (let k in g.attributes) part.setAttribute(k, g.attributes[k]);
    part.setIndex(new T.BufferAttribute(Uint32Array.from(b.indices), 1));
    part.boundingSphere = b.box.getBoundingSphere(new T.Sphere());
    const e = new T.Mesh(part, material);
    e.name = 'columns';
    e.layers.enable(1);
    scene.add(e);
  }
}
