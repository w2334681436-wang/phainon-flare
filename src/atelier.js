// Parametric surfaces lofted between measured cross-sections. Each part is
// baked once. At runtime joints transform full parts, never screen-space art.
import { V } from './shape.js';
const tau = Math.PI * 2;
export function surface(f, nu, nv, at, color, shine = 0) {
  const p = [],
    nn = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(at(i / nu, j / nv));
  const row = nu + 1,
    du = V(),
    dv = V(),
    x = V();
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      let k = j * row + i;
      du.fromArray(p[k + (i < nu ? 1 : 0)]).sub(x.fromArray(p[k - (i ? 1 : 0)]));
      dv.fromArray(p[k + (j < nv ? row : 0)]).sub(x.fromArray(p[k - (j ? row : 0)]));
      nn[k] = du.cross(dv).normalize().toArray();
    }
  f.patchNormals ??= [];
  const n = [];
  f.patchNormals.push([f.pos.length, n]);
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      let k = j * row + i,
        u = (i + 0.5) / nu,
        v = (j + 0.5) / nv,
        c = typeof color === 'function' ? color(u, v) : color,
        l = typeof shine === 'function' ? shine(u, v) : shine;
      f.tri(p[k], p[k + 1], p[k + row], c, l).tri(p[k + 1], p[k + row + 1], p[k + row], c, l);
      n.push(...nn[k], ...nn[k + 1], ...nn[k + row], ...nn[k + 1], ...nn[k + row + 1], ...nn[k + row]);
    }
  return f;
}
export function curve(keys, t) {
  let q = Math.min(0.9999999, Math.max(0, t)) * (keys.length - 1),
    j = q | 0,
    r = q - j,
    a = keys[Math.max(0, j - 1)],
    b = keys[j],
    c = keys[j + 1],
    d = keys[Math.min(keys.length - 1, j + 2)];
  return Array.from({ length: Math.max(a.length, b.length, c.length, d.length) }, (_, i) => {
    const w = a[i] ?? 0,
      x = b[i] ?? 0,
      y = c[i] ?? 0,
      z = d[i] ?? 0;
    return (
      0.5 * (2 * x + (y - w) * r + (2 * w - 5 * x + 4 * y - z) * r * r + (3 * (x - y) + z - w) * r * r * r)
    );
  });
}
// Each sample is [elevation, half-width, half-depth, z offset, x offset].
export function loft(f, keys, c, n = 28, m = (keys.length - 1) * 3, l = 0, sculpt = null) {
  return surface(
    f,
    n,
    m,
    (u, v) => {
      const [y, w, d, z = 0, x = 0] = curve(keys, v),
        a = (u - 0.5) * tau;
      const pos = [x + w * Math.sin(a), y, z + d * Math.cos(a)];
      return sculpt ? sculpt(pos, a, v) : pos;
    },
    c,
    l,
  );
}
// Swept joints, trim, scutes and filigree. A stable frame runs down each spline.
export function stroke(f, keys, c, n = 10, m = 15, l = 0, ref = [0, 0, 1]) {
  const axis = V().fromArray(ref),
    rows = [];
  for (let j = 0; j <= m; j++) {
    const t = j / m,
      k = curve(keys, t),
      v = V()
        .fromArray(curve(keys, t + 0.002))
        .sub(V().fromArray(curve(keys, t - 0.002)))
        .normalize();
    let a = v.clone().cross(axis);
    if (a.lengthSq() < 0.00001) a = v.clone().cross(V(0, 1, 0));
    a.normalize();
    const b = a.clone().cross(v).normalize();
    rows.push({ a, b, k });
  }
  return surface(
    f,
    n,
    m,
    (u, v) => {
      const { a, b, k } = rows[Math.round(v * m)],
        s = k[3] * Math.cos(tau * u),
        t = (k[4] ?? k[3]) * Math.sin(tau * u);
      return [k[0] + a.x * s + b.x * t, k[1] + a.y * s + b.y * t, k[2] + a.z * s + b.z * t];
    },
    c,
    l,
  );
}
export function arc(f, x, y, z, r, w, d, c, l = 0, start = 0, end = tau, n = 72) {
  return surface(
    f,
    n,
    12,
    (u, t) => {
      const a = start + (end - start) * u,
        b = t * tau,
        rr = r + w * Math.cos(b);
      return [x + rr * Math.cos(a), y + rr * Math.sin(a), z + Math.sin(b) * d];
    },
    c,
    l,
  );
}
export function leaf(f, pts, c, c2, d = 0.006, l = 0) {
  const [x, y, z] = pts.reduce((a, p) => a.map((q, i) => q + p[i] / pts.length), [0, 0, 0]);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length];
    f.tri(a, b, [x, y, z + d], i % 2 ? c : c2, l).tri(b, a, [x, y, z - d], i % 2 ? c2 : c, l);
  }
  return f;
}
