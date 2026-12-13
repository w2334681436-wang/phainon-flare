import {leftGlove} from './dexterity.js';
import { curve, stroke, loft, surface } from './atelier.js';
import { TAU, lerp, clamp } from './common.js';

// The gripping hand is a single implicit surface. Work in millimetres here.
// Sweep the pads, tendons, pads of the palm and the thumb into a signed distance
// lattice. Surface nets join the webbing, with an air gap between knuckles.
const spacing = 2.25,
  N = 108,
  base = [-118, -142, -98],
  plane = N * N;
let gloveMesh;
function sculpt() {
  if (gloveMesh) return gloveMesh;
  const field = new Float32Array(plane * N).fill(200);
  const ix = (n, i) => Math.max(1, Math.min(N - 2, Math.floor((n - base[i]) / spacing)));
  function sweep(a, b, r, s, k = 4, scale = [1, 1, 1]) {
    let dir = b.map((v, i) => (v - a[i]) / scale[i]),
      [dx, dy, dz] = dir;
    const q = 1 / (0.0001 + dx * dx + dy * dy + dz * dz);
    let pad = Math.max(r, s) + k + spacing * 3;
    const lo = a.map((v, i) => ix(Math.min(v, b[i]) - pad * scale[i], i)),
      hi = a.map((v, i) => ix(Math.max(v, b[i]) + pad * scale[i], i));
    for (let z = lo[2]; z <= hi[2]; z++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let x = lo[0]; x <= hi[0]; x++) {
          const id = x + y * N + z * plane,
            X = (x * spacing + base[0] - a[0]) / scale[0],
            Y = (y * spacing + base[1] - a[1]) / scale[1],
            Z = (z * spacing + base[2] - a[2]) / scale[2];
          const t = clamp((X * dx + Y * dy + Z * dz) * q);
          const d = Math.sqrt((X - dx * t) ** 2 + (Y - dy * t) ** 2 + (Z - dz * t) ** 2) - lerp(r, s, t);
          let h = Math.max(k - Math.abs(d - field[id]), 0);
          field[id] = Math.min(field[id], d) - (h * h * 0.25) / k;
        }
  }
  // Right hand. The four knuckles are on the radial outside of the
  // handle. Curl AWAY from the camera, then close back onto the palm.
  sweep([60,-75,29],[45,-36,24],46,40,12,[1.09,.99,.94]);
  sweep([44,-39,21],[42,30,19],35,33,9,[1.03,1.04,1.09]);
  sweep([27,-43,34],[21,27,36],28,26,12,[1,1,.93]);
  sweep([54,-41,14],[54,32,6],25,24,7,[.91,1.03,.92]);
  const bends = [];
  for (let i = 0; i < 4; i++) {
    const y = [46.8,12,-22.3,-54.8][i],
      r = [17,17.5,16.2,14.8][i];
    const s = [1.01,1,.969,.921][i];
    const joints = [
      [56*s,y-2.2,15,1.24],
      [59*s,y+1,-5,1.135],
      [48*s,y+2,-28*s,1.055],
      [28*s,y+2,-39*s,1.05],
      [6*s,y+1,-40.4*s,.96],
      [-17*s,y-i*.56,-36*s,1.03],
      [-32*s,y-1,-23*s,.94],
      [-38*s,y-2,-5,1.005],
      [-36*s,y-3,12-i,.916],
      [-22*s,y-3,28-i*1.21,.888],
      [-8*s,y-2,34-i*1.28,.829],
    ];
    for (let j = 1; j < joints.length; j++)
      sweep(
        joints[j - 1].slice(0, 3),
        joints[j].slice(0, 3),
        r * joints[j - 1][3],
        r * joints[j][3],
        j < 3 ? 5 : 1.45,
        [1, .971, 1],
      );
    bends.push(joints);
  }
  // Thenar eminence beside the index, oblique thumb above the two
  // outer pads. Keep a crease below the tip and a closed thumb web.
  sweep([26,1,43],[15,37,44],28,22,7,[1.05,1,.92]);
  sweep([20,34,43],[-13,46,45],24,20.4,5);
  sweep([-13,46,45],[-37,36,35],20.4,18.65,3.3);
  sweep([-37,36,35],[-53,16,18],18.65,16.8,2.1,[1.02,1,.97]);
  sweep([-53,16,18],[-54,9,6],16.8,14.5,1.8,[.96,1,1]);
  // Negative of the tapered grip. Leave a small contact allowance for
  // the leather wrapping and the narrow bands on the hilt.
  for(let z=ix(-30,2);z<=ix(32,2);z++)for(let x=ix(-30,0);x<=ix(32,0);x++){
    const X=x*spacing+base[0],Z=z*spacing+base[2];
    for(let y=1;y<N-1;y++){
      const h=clamp((y*spacing+base[1]-41)/22);
      const bore=21.65+4.44*h-Math.sqrt(X*X+Z*Z*(1+.21*h));
      const id=x+y*N+z*plane;
      field[id]=Math.max(field[id],bore);
    }
  }
  const xyz = [],
    ns = [],
    tris = [],
    inds = new Int32Array(plane * N).fill(-1);
  const steps = [1, N, plane],
    ids = [0, 1, N, N + 1, plane, plane + 1, plane + N, plane + N + 1],
    edges = [];
  for (let j = 0; j < 8; j++)
    for (let a = 0; a < 3; a++)
      if (!(j & (1 << a))) edges.push([ids[j], steps[a], j & 1, (j >> 1) & 1, (j >> 2) & 1, a]);
  for (let z = 1; z < N - 2; z++)
    for (let y = 1; y < N - 2; y++)
      for (let x = 1; x < N - 2; x++) {
        const i = x + y * N + z * plane;
        if (Math.abs(field[i]) > 7.3) continue;
        let u = 0,
          v = 0,
          w = 0,
          no = 0,
          gx = 0,
          gy = 0,
          gz = 0;
        for (const [j, step, a, b, c, k] of edges) {
          const f = field[i + j],
            g = field[i + j + step];
          if (f < 0 === g < 0) continue;
          const t = f / (f - g);
          u += a + (k === 0 ? t : 0);
          v += b + (k === 1 ? t : 0);
          w += c + (k === 2 ? t : 0);
          no++;
          for (let m = 0; m < 2; m++) {
            let id = i + j + m * step,
              h = m ? t : 1 - t;
            gx += h * (field[id + 1] - field[id - 1]);
            gy += h * (field[id + N] - field[id - N]);
            gz += h * (field[id + plane] - field[id - plane]);
          }
        }
        if (!no) continue;
        const id = (inds[i] = xyz.length),
          inv = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
        let xx = base[0] + spacing * (x + u / no),
          yy = base[1] + spacing * (y + v / no),
          zz = base[2] + spacing * (z + w / no);
        // Small leather creases follow the finger joint rather than screen coordinates.
        let bend = Math.exp(-((xx - 5) ** 2) / 83) + Math.exp(-((xx - 49) ** 2) / 52);
        let wrinkle =
          0.46 * bend * Math.sin(xx * 1.47 + yy * 0.073) * clamp((zz - 52) / 13) * clamp((xx + 15) / 10);
        xyz.push([xx * 0.001, yy * 0.001, (zz + wrinkle) * 0.001]);
        ns.push([gx * inv, gy * inv, gz * inv]);
        for (let a = 0; a < 3; a++) {
          if (field[i] < 0 === field[i + steps[a]] < 0) continue;
          let l = steps[(a + 1) % 3],
            m = steps[(a + 2) % 3],
            b = inds[i - l],
            c = inds[i - l - m],
            d = inds[i - m];
          if (Math.min(b, c, d) < 0) continue;
          if (field[i] < 0) tris.push(id, b, c, id, c, d);
          else tris.push(id, d, c, id, c, b);
        }
      }
  const sdf = new Uint8Array(field.length);
  for (let i = 0; i < sdf.length; i++) sdf[i] = Math.round(255 * clamp(0.5 + field[i] / 15));
  return (gloveMesh = { xyz, ns, tris, bends, sdf });
}
export function volume() {
  return { size: N, data: sculpt().sdf };
}
function fist(f, g, skin, edge, liner) {
  const { xyz, ns, tris, bends } = sculpt();
  const nn = [];
  (f.patchNormals ??= []).push([f.pos.length, nn]);
  for (let i = 0; i < tris.length; i += 3) {
    let a = tris[i],
      b = tris[i + 1],
      c = tris[i + 2];
    f.tri(xyz[a], xyz[b], xyz[c], skin, g ? 0.125 : 0.035);
    nn.push(...ns[a], ...ns[b], ...ns[c]);
  }
  // Stitched leather welts on the raised knuckles and inset panels over the joints.
  for (let i = 0; i < 4; i++) {
    const row = bends[i],
      r = [0.017, 0.0175, 0.0162, 0.0148][i];
    function at(u, v) {
      let h = 0.114 + 0.741 * v;
      const a = curve(row, h),
        b = curve(row, h + 0.001),
        len = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
      const angle = 1.34 * (u - 0.5) * (1 - 0.37 * Math.cos(v * TAU)),
        w = a[3] * r + 0.00058 + 0.00062 * Math.sin(v * Math.PI);
      return [
        a[0] * 0.001 + ((a[2] - b[2]) / len) * w * Math.cos(angle),
        a[1] * 0.001 + w * 0.93 * Math.sin(angle),
        a[2] * 0.001 + ((b[0] - a[0]) / len) * w * Math.cos(angle),
      ];
    }
    surface(
      f,
      21,
      55,
      at,
      (u, v) => (u < 0.046 || u > 0.952 || v < 0.024 || v > 0.98 ? edge : g ? 0xe5a62c : 0x393742),
      0.075,
    );
    for (let j = 0; j < 8; j++) {
      let v = 0.09 + j * 0.1;
      f.line(at(0.89, v), at(0.89, v + 0.05), 0.00074, g ? 0x633113 : 0xc69d69, 'tube', 0.072);
    }
    for (let v of [0.32, 0.36, 0.68])
      stroke(
        f,
        Array.from({ length: 10 }, (_, j) => [...at(j / 9, v), 0.00069]),
        liner,
        7,
        14,
        0.041,
      );
  }
  const top = [
    [25,27,43,24],[13,38,44,22.9],[-12,46,45,20.6],
    [-26,42,40,20],[-37,36,35,19],[-46,25,26,18],
    [-53,16,18,17],[-54,9,6,14.9],
  ];
  const at=(u,v)=>{
    const [x,y,z,r]=curve(top,v), h=curve(top,Math.min(1,v+.002)),
      g=curve(top,Math.max(0,v-.002)),dx=h[0]-g[0],dy=h[1]-g[1],dz=h[2]-g[2],
      length=Math.hypot(dx,dy,dz), side=Math.hypot(dx,dz);
    const a=(u-.5)*1.42*(.59+.41*Math.sin(v*Math.PI)),C=(r+.56)*Math.cos(a),S=(r+.56)*Math.sin(a);
    return [(x+C*dz/side-S*dx*dy/length/side)*.001,
      (y+S*side/length)*.001,(z-C*dx/side-S*dz*dy/length/side)*.001];
  };
  surface(
    f,
    24,
    52,
    at,
    (u, v) => (u < 0.059 || u > 0.94 || v > 0.96 ? edge : g ? 0xb77a21 : 0x3d3845),
    0.09,
  );
  for (const u of [0.098, 0.911])
    for (let i = 1; i < 11; i++)
      f.line(at(u, i * 0.081), at(u, i * 0.081 + 0.041), 0.00069, edge, 'tube', 0.06);
  for (const v of [0.39, 0.444, 0.47, 0.77])
    stroke(
      f,
      Array.from({ length: 14 }, (_, j) => [...at(j / 13, v), 0.00086]),
      liner,
      6,
      14,
    );
}
function spread(f, s, g, skin, edge, liner, dominant) {
  const base = g ? (dominant ? 0xd5941c : 0x242246) : 0x241e28;
  loft(
    f,
    [
      [-0.127, 0.042, 0.039, 0.038, s * 0.054],
      [-0.082, 0.062, 0.046, 0.027, s * 0.039],
      [-0.044, 0.069, 0.041, 0.014, s * 0.017],
      [-0.01, 0.073, 0.032, 0.012, s * 0.006],
      [0.025, 0.077, 0.028, 0.007, 0],
      [0.057, 0.075, 0.024, 0.002, 0],
      [0.073, 0.069, 0.019, 0, 0],
      [0.081, 0.011, 0.005, 0, 0],
    ],
    base,
    78,
    72,
    0.046,
    ([x, y, z], a, v) => {
      const web = Math.exp(-((x - 0.044) ** 2 + (y + 0.018) ** 2) / 0.0015);
      const ridges = 0.0031 * Math.cos((x + 0.009 * v) * 167) * Math.sin(Math.PI * v) ** 2;
      return [x + 0.013 * web, y, z + Math.cos(a) * (ridges + 0.016 * web)];
    },
  );
  for (let i = 0; i < 4; i++) {
    const first = f.pos.length / 3,
      x = (i - 1.5) * 0.036 * s,
      h = [0.198, 0.213, 0.199, 0.17][i],
      r = [1, 1.04, 0.974, 0.86][i];
    const path = [
      [0.044, 1.01, 0.004, 0.021],
      [0.071, 1.06, 0.001, 0.019],
      [0.092, 1.12, -0.001, 0.0168],
      [h * 0.62, 1.24, -0.009, 0.0143],
      [h * 0.67, 1.29, -0.012, 0.0153],
      [h * 0.74, 1.34, -0.015, 0.0131],
      [h * 0.814, 1.385, -0.021, 0.0127],
      [h * 0.845, 1.41, -0.024, 0.0131],
      [h * 0.92, 1.47, -0.034, 0.01158],
      [h * 0.97, 1.49, -0.041, 0.01085],
      [h * 0.997, 1.5, -0.045, 0.0069],
      [h * 1.01, 1.5, -0.046, 0.0007],
    ];
    const digit = (u, v) => {
      const [y, j, z, w] = curve(path, v),
        q = (u - 0.5) * TAU;
      const fold = Math.exp(-((v - 0.333) ** 2) / 0.0017) + Math.exp(-((v - 0.64) ** 2) / 0.0015);
      const scale = (w + 0.00056 * fold * Math.sin(v * 321)) * r;
      return [x * j + Math.sin(q) * scale, y + Math.cos(q) * scale * v * 0.54, z + Math.cos(q) * scale];
    };
    surface(f, 32, 84, digit, (u, t) => (t < 0.208 ? base : t < 0.235 ? edge : skin), 0.083);
    if (!g && !dominant)
      surface(
        f,
        16,
        22,
        (u, v) => {
          let q = digit(0.5 + (u - 0.5) * 0.233 * (0.88 + 0.1 * Math.sin(Math.PI * v)), 0.719 + 0.21 * v);
          q[2] += 0.00062;
          return q;
        },
        0xf5d0c1,
        0.098,
      );
    for (let v of [0.154, 0.216])
      stroke(
        f,
        Array.from({ length: 16 }, (_, k) => [...digit(k / 15, v), 0.00088]),
        edge,
        8,
        32,
        0.18,
      );
    if (g)
      f.fin(digit(0.5, 0.235), digit(0.47, 0.969), 0.01, 0.006, dominant ? 0xffd65e : 0x585391, edge, 0.26);
    (f.digits ??= []).push([first, f.pos.length / 3, i, h]);
    stroke(
      f,
      [
        [x * 0.37, -0.073, 0.059, 0.002],
        [x * 0.62, -0.02, 0.045, 0.004],
        [x, 0.036, 0.031, 0.0029],
        [x * 1.1, 0.077, 0.019, 0.001],
      ],
      liner,
      9,
      28,
      0.21,
    );
  }
  const thumbStart=f.pos.length/3;
  stroke(
    f,
    [
      [0.005, -0.061, 0.018, 0.006],
      [0.023, -0.044, 0.021, 0.028],
      [0.052, -0.023, 0.021, 0.031],
      [0.077, 0.003, 0.014, 0.023],
      [0.102, 0.025, 0.001, 0.018],
      [0.118, 0.055, -0.011, 0.017],
      [0.123, 0.077, -0.023, 0.014],
      [0.124, 0.085, -0.03, 0.005],
      [0.124, 0.086, -0.03, 0.0001],
    ],
    (u, v) => (v > 0.397 ? skin : base),
    38,
    54,
    0.092,
    [0, 0, 1],
  );
  f.digits.push([thumbStart,f.pos.length/3,4,.086]);
}
export function anatomy(f, s, g, open, glove, edge, skin, dominant = s > 0) {
  const liner = g && dominant ? 0x995925 : 0x15121a;
  const free=open&&!dominant;
  if(free)leftGlove(f,g,skin,edge);
  else if (open) spread(f, s, g, skin, edge, liner, dominant);
  else fist(f, g, g ? 0xd69221 : 0x201d27, edge, liner);
  if(!open && dominant)f.cuffStart=f.pos.length/3;
  // Contoured forearm. The ridge runs over the ulna and fans into the cuff.
  const path = (t) => free ? [.018*t,-.090-.556*t,.004+.049*t] : [s * (0.047 + 0.255 * t), -0.077 - 0.34 * t, 0.024 + 0.372 * t];
  const at = (u, t, extra = 0) => {
    const a = u * TAU,
      ridge = Math.sin(4.7 * a + 2.4 * t) * 0.0036;
    const purse = Math.sin(2 * Math.PI * t),
      w = 0.061 + 0.046 * t + 0.007 * Math.sin(Math.PI * t) + extra;
    const d = 0.058 + 0.037 * t + 0.0038 * purse + extra + ridge;
    const [x, y, z] = path(t);
    const b = Math.cos(a) * w,
      c = Math.sin(a) * d;
    if(free)return [x+b*.865,y+.088*c,z+c*.763];
    return [x + s * (b * 0.801 - c * 0.379), y + b * 0.598 + c * 0.49, z + 0.789 * c];
  };
  surface(f, 76, 96, (u, v) => at(u, 1.18 * v), glove, 0.035);
  const gold = g && dominant ? 0xfcd352 : 0xac793e;
  for (let j = 0; j < 3; j++) {
    const panel = (u, v) => {
      const a = (u - 0.5) * 0.36 + 0.093 + j / 3 + 0.063 * v;
      const t = 0.079 + 0.976 * v - 0.057 * Math.cos(TAU * u) + 0.027 * Math.sin(a * TAU * 3);
      return at(
        a,
        t,
        0.0055 + 0.003 * Math.sin(Math.PI * u) + 0.0064 * Math.exp(-(((v - 0.066) / 0.056) ** 2)),
      );
    };
    surface(
      f,
      38,
      69,
      panel,
      (u, v) =>
        u < 0.045 || u > 0.946 || v < 0.05
          ? gold
          : v < 0.079
            ? edge
            : g
              ? dominant
                ? 0xd89c18
                : 0x2e2a53
              : open && !dominant
                ? 0xe1dbde
                : 0x23202c,
      0.082,
    );
    for (let k = 0; k < 3; k++) {
      const trim = Array.from({ length: 29 }, (_, i) => [
        ...panel([0.057, 0.944, 0.51][k], i / 28),
        k === 2 ? 0.00104 : 0.00165,
      ]);
      stroke(f, trim, k !== 2 ? edge : gold, 10, 30, 0.175);
    }
    for (let i = 0; i < 16; i++)
      f.line(panel(0.103, 0.1 + 0.05 * i), panel(0.108, 0.126 + 0.05 * i), 0.00086, edge, 'tube', 0.108);
  }
  for (let j = 0; j < 3; j++) {
    const band = (u, v) =>
      at(
        u,
        0.024 + j * 0.066 + 0.045 * v + 0.009 * Math.cos(6 * Math.PI * u),
        0.009 + 0.008 * Math.sin(Math.PI * v) + 0.007 * (2 - j),
      );
    surface(f, 83, 14, band, (u, v) => (v < 0.09 || v > 0.93 ? edge : j === 0 ? gold : liner), 0.139);
    if(free){
      for(const side of [0,1]){
        surface(f,83,5,(u,v)=>{
          const p=band(u,side),q=at(u,.024+j*.066+.045*side+.009*Math.cos(6*Math.PI*u));
          return p.map((x,i)=>lerp(x,q[i],v));},(u,v)=>v<.26?edge:0x755332,.144);
      }
    }
  }
  for (let i of [-1, 1]) {
    const channel = (u, v) => {
      const a =
        0.21 + i * (0.025 + 0.122 * Math.sin(Math.PI * v)) + (u - 0.5) * (0.035 + 0.023 * Math.sin(v * 3.14));
      return at(a, 0.168 + 0.59 * v, 0.021 + 0.006 * Math.sin(Math.PI * u));
    };
    surface(f, 12, 64, channel, (u, v) => (u < 0.33 ? edge : gold), 0.133);
  }
  if (g)
    for (let j = 0; j < 3; j++)
      f.fin(
        at(0.17 + j * 0.073, 0.38, 0.018),
        free ? [-.103-.038*j,-.278-.073*j,.045] : [s * (0.194 + 0.09 * j), -0.032 + 0.054 * j, 0.19],
        0.018,
        0.017,
        dominant ? 0xffdb32 : 0x544f91,
        edge,
        0.31,
      );
  return f;
}
