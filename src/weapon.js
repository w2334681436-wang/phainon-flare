import {viewArm,upperSleeve} from './armature.js';
import {fingerPose,bindFingers} from './dexterity.js';
import { surfaceAt } from './impact.js';
import { redSigil } from './sigil.js';
import { armFire } from './wildfire.js';
import { anatomy, volume } from './hands.js';
import * as T from 'three';
import { Form, P, V, faceted, radial } from './shape.js';
import { TAU, PI, clamp, lerp, smooth, damp } from './common.js';
const { gold, light, white } = P;
import { arc, stroke, loft, leaf } from './atelier.js';
const deep = 0x100e24,
  indigo = 0x242047,
  aurum = 0xc39949,
  lit = 0xffedaa,
  burnished = 0x876432,
  night = 0x141322;
const bladeH = [1.34, 1.46];
// Both blade profiles follow the front and side elevations in the supplied
// sheets. The hole in the guard is open geometry, with two separate bezels.
export function forged(divine) {
  const f = new Form(),
    g = divine,
    top = bladeH[+g],
    Y = 0.169;
  const sunmetal = g ? 0xffc917 : aurum,
    trim = g ? 0xfff8a8 : lit,
    shadow = g ? 0x865108 : burnished;
  const line = (a, b, r, c, l = 0.37) => f.line(a, b, r, c, 'tube', l);
  const diam = (x, y, z, w, h, c, b, l = 0) => f.fin([x, y - h, z], [x, y + h, z], w, w * 0.49, c, b, l, 0.5);
  // Concave shoulders on the dark blade and the irregular solar edge.
  const prof = g
    ? [
        [0.206, 0.044, 0],
        [0.27, 0.076, 0.004],
        [0.34, 0.066, 0.009],
        [0.394, 0.039, -0.012],
        [0.44, 0.06, 0.003],
        [0.506, 0.049, 0.012],
        [0.553, 0.033, 0],
        [0.61, 0.049, 0.011],
        [0.68, 0.032, -0.005],
        [0.751, 0.047, 0.001],
        [0.824, 0.029, -0.008],
        [0.968, 0.036, 0],
        [1.207, 0.032, 0.002],
        [1.276, 0.043, 0.003],
        [1.46, 0.0003, 0],
      ]
    : [
        [0.204, 0.049, 0],
        [0.223, 0.091, 0],
        [0.251, 0.082, 0],
        [0.299, 0.07, 0],
        [0.354, 0.064, 0],
        [0.458, 0.062, 0],
        [0.49, 0.068, 0],
        [0.509, 0.063, 0],
        [0.563, 0.067, 0],
        [0.602, 0.061, 0],
        [1.0, 0.059, 0],
        [1.137, 0.054, 0],
        [1.22, 0.036, 0],
        [top, 0.0003, 0],
      ];
  const P = (i, k, s, z) => {
    const [y, w, o] = prof[i],
      h = (y - 0.21) / (top - 0.21);
    const depth = (0.021 - 0.008 * h) * Math.min(1, (top - y + 0.001) / 0.095);
    return [
      o + s * w * [0, 0.22, 0.42, 0.69, 0.79, 0.93, 0.99, 1][k],
      y,
      z * depth * [0.91, 1, 0.95, 0.77, 0.61, 0.22, 0.07, 0][k],
    ];
  };
  for (let z of [-1, 1])
    for (let s of [-1, 1]) {
      for (let i = 0; i < prof.length - 1; i++)
        for (let j = 0; j < 7; j++) {
          const mat = g
            ? s < 0 && i < 9
              ? [0xf7b705, 0xc99306, indigo, deep, 0x827d7d, 0xd4daf0, 0xfffbe1]
              : [0xe39d00, 0xffc817, 0xffdf25, 0xa56405, 0xffd023, 0xfff99c, 0xffffe0]
            : i < 6
              ? [0x131033, 0x201c3b, 0x181934, 0x49465d, 0x393648, 0x837e94, 0xddd4ba]
              : s === 1
                ? [0x242047, 0x343057, 0x4a4673, 0x655e7b, 0x817994, 0xc7c2dc, 0xfff9e7]
                : [0x2d2948, 0x282543, 0x343052, 0x403f62, 0x5b5773, 0x9f9db4, 0xf3e7d9];
          const l = g ? (j === 6 ? 0.96 : j < 3 ? 0.59 : 0.38) : j === 6 ? 0.81 : 0.14;
          const A = P(i, j, s, z),
            B = P(i, j + 1, s, z),
            C = P(i + 1, j + 1, s, z),
            D = P(i + 1, j, s, z);
          f.tri(A, B, C, mat[j], l).tri(A, C, D, mat[j], l);
        }
      const path = g
        ? [
            [0.24, 0],
            [0.35, 0.05],
            [0.41, 0.024],
            [0.57, 0.051],
            [0.624, 0.022],
            [0.735, 0.028],
            [0.88, 0.012],
            [1.055, 0.026],
            [1.29, 0.004],
            [1.33, 0],
          ]
        : [
            [0.229, 0.02],
            [0.283, 0.012],
            [0.387, 0.028],
            [0.59, 0.026],
            [0.92, 0.022],
            [1.115, 0.023],
            [1.205, 0],
          ];
      for (let j = 0; j < path.length - 1; j++) {
        let [y, x] = path[j],
          [b, a] = path[j + 1];
        let z0 = z * (0.0225 - y * 0.007);
        line(
          [s * x, y, z0],
          [s * a, b, z * (0.0225 - b * 0.007)],
          g ? 0.0029 : 0.0011,
          g ? 0xffffb3 : 0x8c85aa,
          g ? 1.35 : 0.54,
        );
      }
      // Inset teeth along the collar.
      const A = [s * 0.068, 0.23, z * 0.023],
        B = [s * 0.046, 0.259, z * 0.024],
        C = [0, 0.339, z * 0.024];
      line(A, B, 0.005, trim);
      line(B, [s * 0.019, 0.25, z * 0.026], 0.0049, sunmetal);
      line([s * 0.019, 0.25, z * 0.026], C, 0.006, sunmetal);
      f.fin([s * 0.026, 0.225, z * 0.023], C, 0.009, 0.003, sunmetal, shadow, 0.29);
    }
  for (let z of [-1, 1]) {
    if (!g) {
      leaf(
        f,
        [
          [0, 0.354, z * 0.021],
          [0.021, 0.465, z * 0.022],
          [0.011, 0.567, z * 0.021],
          [0.009, 0.805, z * 0.019],
          [0, 0.856, z * 0.018],
          [-0.011, 0.804, z * 0.019],
          [-0.011, 0.56, z * 0.021],
          [-0.022, 0.463, z * 0.022],
        ],
        0x110c5f,
        0x272190,
        0.005,
        0.61,
      );
      diam(0, 0.5, z * 0.026, 0.003, 0.104, 0x433cc5, 0x6969ff, 0.8);
    } else {
      for (let i = 0; i < 8; i++) {
        let y = 0.32 + i * 0.122;
        f.fin(
          [-0.017, y, z * 0.026],
          [0.015, y + 0.115, z * 0.024],
          0.007,
          0.003,
          0xfff97e,
          0xffec50,
          0.96,
          i % 2 ? 0.73 : 0.32,
        );
      }
    }
  }
  loft(
    f,
    [
      [-0.34, 0.001, 0.001],
      [-0.278, 0.019, 0.016],
      [-0.236, 0.03, 0.022],
      [-0.21, 0.021, 0.019],
      [-0.15, 0.022, 0.021],
      [0.043, 0.022, 0.022],
      [0.063, 0.027, 0.024],
      [0.105, 0.023, 0.022],
      [0.13, 0.016, 0.016],
    ],
    (u, v) => (v < 0.38 || v > 0.65 ? sunmetal : g ? 0xd99708 : night),
    36,
    48,
    0.19,
  );
  for (let i = 0; i < 15; i++) {
    const y = -0.2 + i * 0.0168;
    f.shape('pipe', 0, y, 0, 0.0227, 0.0025, 0.0227, i % 5 === 0 ? aurum : indigo, 0.11);
  }
  diam(0, -0.238, 0.019, 0.023, 0.05, lit, shadow);
  diam(0, -0.239, 0.027, 0.011, 0.034, deep, indigo);
  // Crescent hand guard. Three projecting teeth nest along its outside.
  stroke(
    f,
    [
      [-0.027, 0.14, 0, 0.019],
      [-0.067, 0.134, 0, 0.019],
      [-0.109, 0.078, 0, 0.018],
      [-0.121, 0.005, 0, 0.016],
      [-0.082, -0.076, 0, 0.013],
      [-0.052, -0.148, 0, 0.012],
      [-0.046, -0.217, 0, 0.001],
    ],
    g ? (u, v) => (v > 0.69 ? 0xd9dce9 : deep) : aurum,
    16,
    38,
    0.21,
  );
  stroke(
    f,
    [
      [-0.043, 0.149, 0.018, 0.004],
      [-0.091, 0.114, 0.017, 0.004],
      [-0.116, 0.045, 0.017, 0.005],
      [-0.111, -0.019, 0.017, 0.003],
      [-0.066, -0.113, 0.014, 0.002],
      [-0.047, -0.213, 0.008, 0.0004],
    ],
    g ? 0xebe5ff : trim,
    9,
    34,
    0.82,
  );
  for (const [x, y, X, Y, w] of [
    [-0.068, 0.152, -0.154, 0.236, 0.019],
    [-0.085, 0.122, -0.169, 0.09, 0.017],
    [-0.106, 0.047, -0.242, -0.016, 0.026],
    [-0.083, -0.047, -0.147, -0.119, 0.014],
    [-0.06, -0.104, -0.037, -0.167, 0.013],
  ]) {
    f.fin([x, y, 0], [X, Y, 0], w, 0.022, g ? deep : sunmetal, g ? 0x49465b : lit, 0.23, 0.32);
    f.fin([x, y, 0.021], [X, Y, 0.002], w * 0.24, 0.007, g ? 0xb4b3be : lit, sunmetal, 0.66, 0.42);
  }
  stroke(
    f,
    [
      [0.033, 0.142, 0, 0.015],
      [0.075, 0.126, 0, 0.017],
      [0.108, 0.143, 0, 0.016],
      [0.148, 0.124, 0, 0.013],
      [0.207, 0.122, 0, 0.0003],
    ],
    sunmetal,
    12,
    30,
    0.25,
  );
  f.fin([0.035, 0.143, 0.014], [0.185, 0.123, 0.01], 0.019, 0.017, shadow, sunmetal, 0.16, 0.23);
  f.fin([0.086, 0.149, 0.017], [0.203, 0.122, 0.004], 0.011, 0.012, trim, sunmetal, 0.41, 0.51);
  for (let z of [-1, 1]) {
    arc(f, 0, Y, z * 0.003, 0.044, 0.009, 0.023, g ? 0xffef64 : night, 0.29);
    arc(f, 0, Y, z * 0.021, 0.046, 0.006, 0.007, sunmetal, 0.41);
    arc(f, 0, Y, z * 0.027, 0.038, 0.0023, 0.002, trim, g ? 1.35 : 0.61);
    for (const a of [0.19, 0.785, 1.57, 2.355, 2.945, 3.92, 4.714, 5.5]) {
      let x = Math.cos(a),
        y = Math.sin(a);
      f.fin(
        [x * 0.043, Y + y * 0.043, z * 0.019],
        [x * 0.082, Y + y * 0.079, z * 0.016],
        0.014,
        0.012,
        sunmetal,
        trim,
        g ? 0.8 : 0.27,
      );
    }
  }
  diam(0, 0.098, 0.018, 0.031, 0.037, sunmetal, lit);
  diam(0, 0.101, 0.032, 0.013, 0.021, g ? white : indigo, deep, 0.59);
  if (g) {
    arc(f, 0, Y, 0, 0.078, 0.0018, 0.004, 0xfff6a8, 1.13, 0.16, PI * 0.86);
    f.shape('ball', 0, Y, 0.003, 0.033, 0.033, 0.016, 0xfffde5, 0, 0, 0, 1.3);
    for (let i = 0; i < 7; i++)
      f.fin(
        [0.018, 0.297 + i * 0.044, 0.001],
        [0.098 - 0.009 * i, 0.402 + i * 0.046, 0.01],
        0.016,
        0.009,
        0xffed15,
        0xf3af08,
        0.71,
      );
  }
  return f;
}
export function sleeve(f, s, g, open) {
  const solar = g && s === 1,
    bare = open && s < 0,
    skin = 0xe8bda2,
    glove = solar ? 0xd49812 : g ? 0x242041 : bare ? 0xf3f0fa : 0x1a1926,
    edge = solar ? 0xffec69 : 0xedd08a,
    panel = solar ? 0xffcf20 : g ? 0x2f2c55 : bare ? 0xd7d9e5 : 0x282637;
  const finger = solar ? 0xffc91a : g ? night : bare ? skin : night;
  return anatomy(f, open ? -1 : s, g, open, glove, edge, finger, s === 1);
}
const idle = [0.486, -0.307, -0.826, -0.746, -0.045, 0.108];
const poses = {
  a: [
    [0.55, 0.035, -0.57, -0.11, -0.5, -1.13],
    [-0.286, -0.23, -0.7, -0.68, 0.36, 1.72],
  ],
  b: [
    [-.283,-.19,-.713,-.37,.20,1.67],
    [0.421, -0.074, -0.58, -0.45, -0.26, -1.47],
  ],
  c: [
    [0.316, -0.24, -0.368, -1.23, -0.12, 0.13],
    [0.019, -0.12, -1.05, -1.32, 0.08, 0.04],
  ],
  d: [
    [-.239,-.017,-.693,-.24,.325,1.26],
    [0.51, -0.25, -0.47, -0.14, -0.18, -1.84],
  ],
  e: [
    [0.073, 0.37, -0.418, 0.231, 0.08, 0.082],
    [-0.064, -0.47, -0.85, -1.96, 0, 0],
  ],
  q: [
    [0.46, -0.29, -0.42, -0.14, 0.14, -1.39],
    [-.265,-.194,-.765,-.59,.1,1.52],
  ],
  w: [
    [0.52, 0.16, -0.452, -0.29, 0.4, -1.45],
    [-.308,-.208,-.681,-.42,-.174,1.71],
  ],
  f: [
    [0.196, 0.391, -0.43, 0.29, -0.14, -0.432],
    [-0.13, -0.491, -0.86, -1.89, 0.04, 0.495],
  ],
  star: [
    [0.512, -0.403, -0.618, -0.62, -0.18, -0.78],
    [0.47, -0.392, -0.649, -0.56, 0.08, -1.08],
  ],
  end: [
    [0.023, -0.243, -0.66, -0.26, 0.015, 0.02],
    [-.326,-.277,-.753,-.483,.182,1.878],
  ],
  blitz: [
    [-.258,-.151,-.692,-.215,.13,1.55],
    [0.436, -0.194, -0.51, -0.23, 0.4, -1.87],
  ],
  parry: [
    [0.38, -0.184, -0.765, -0.164, 0.18, 1.113],
    [-0.39, 0.135, -0.52, -0.323, 0.04, 1.48],
  ],
};
poses.bindA = [
  [0.58, -0.153, -0.53, -0.32, 0.04, -0.43],
  [0.28, -0.293, -0.647, -0.27, 0.027, 0.82],
];
poses.bindB = [
  [-0.518, 0.032, -0.603, -0.13, -0.267, 1.6],
  [-0.217, -0.246, -0.623, -0.24, 0.08, -0.681],
];
poses.plunge = [
  [0.218, 0.428, -0.406, 0.544, -0.12, -0.091],
  [-0.125, -0.542, -0.93, -1.748, -0.124, 0.31],
];
poses.rush = [
  [0.232, -0.261, -0.33, -1.36, -0.25, 0.32],
  [0.057, -0.128, -1.42, -1.428, 0.06, -0.119],
];
const astral = {
  a: [
    [0.531, 0.238, -0.44, 0.171, -0.159, -0.73],
    [-.309,-.238,-.755,-.598,.21,1.81],
  ],
  b: [
    [-.305,-.16,-.707,-.648,.08,1.79],
    [0.529, 0.146, -0.539, -0.013, -0.281, -1.47],
  ],
  c: [
    [0.171, 0.452, -0.474, 0.093, 0.344, 0.222],
    [-0.049, -0.455, -0.98, -1.675, 0.17, 0.133],
  ],
  d: [
    [-.248,-.04,-.715,-.148,.325,1.29],
    [0.637, -0.131, -0.493, -0.244, -0.253, -1.69],
  ],
  e: [
    [0.631, -0.205, -0.437, -1.286, -0.51, 0.025],
    [-.208,-.064,-.752,-.218,.29,1.63],
  ],
};
function merge(a, b, t) {
  return a.map((n, i) => lerp(n, b[i], smooth(t)));
}
function pose(o, v) {
  o.position.set(...v.slice(0, 3));
  o.rotation.set(v[3], v[4], v[5], 'YXZ');
}
export function weapon() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(63, 1, 0.025, 6),
    m = faceted('hand'),
    palm = faceted('hand');
  const baked = volume(),
    handGrid = new T.Data3DTexture(baked.data, baked.size, baked.size, baked.size);
  handGrid.format = T.RedFormat;
  handGrid.type = T.UnsignedByteType;
  handGrid.magFilter = handGrid.minFilter = T.LinearFilter;
  handGrid.needsUpdate = true;
  for (const mat of [m, palm]) {
    mat.uniforms.handField = { value: handGrid };
    mat.uniforms.localFromRig = { value: new T.Matrix3() };
  }
  const orient = () => {
    right.updateMatrix();
    m.uniforms.localFromRig.value.setFromMatrix4(right.matrix).invert();
  };
  const fingers=fingerPose();
  palm.uniforms.phalanx={value:fingers.bones};
  palm.defines.OPEN = 1;
  palm.uniforms.flex = { value: 0 };
  palm.uniforms.flash = m.uniforms.flash;
  const right = new T.Group(),
    left = new T.Group();
  scene.add(left, right);
  const sigil=redSigil(scene);
  palm.uniforms.spell={value:0};
  const flameR=armFire(right,1),flameL=armFire(left,-1);
  const make = (f, obj) => {
    const g = f.geo(),
      open = !!f.digits;
    if (open) {
      const joint = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2);
      if(obj===left) bindFingers(joint,g.attributes.position,f.digits);
      else for (const [a, b, i, h] of f.digits) for (let k = a; k < b; k++) joint.setXY(k, i + 1, h);
      g.setAttribute('joint', joint);
    }
    let mesh = new T.Mesh(g, open ? palm : m);
    obj.add(mesh);
    return mesh;
  };
  const elbow=viewArm();
  function hingedGrip(d){
    const f=sleeve(new Form(),1,d,false),split=f.cuffStart;
    const mesh=make(f,right),geo=mesh.geometry,part=new T.BufferGeometry();
    for(const key in geo.attributes) part.setAttribute(key,geo.attributes[key]);
    part.setDrawRange(split,geo.attributes.position.count-split);
    geo.setDrawRange(0,split);
    const cuff=new T.Mesh(part,m),upper=new T.Mesh(upperSleeve(d),m);
    for(const o of [cuff,upper]){o.matrixAutoUpdate=false;o.frustumCulled=false;mesh.add(o)}
    mesh.cuff=cuff;mesh.upper=upper;
    return mesh;
  }
  const sets = [false, true].map((d) => {
    const blade = make(forged(d), right),
      arm = hingedGrip(d),
      other = make(sleeve(new Form(), -1, d, true), left);
    const loose = blade.clone();
    loose.visible = false;
    scene.add(loose);
    return { blade, arm, other, loose, release: null };
  });
  function digitRig(index) {
    const z = sets[index];
    if (z.release) return z.release;
    z.release = make(sleeve(new Form(), 1, !!index, true), right);
    z.release.scale.x = -1;
    z.release.visible = false;
    return z.release;
  }
  // Keep final-blow responses immediate. Build the unused alternative
  // gloves on idle frames and never rebuild these meshes on retry.
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(
      () => {
        digitRig(0);
        requestIdleCallback(() => digitRig(1), { timeout: 8000 });
      },
      { timeout: 7500 },
    );
  }
  const sun = new T.Group();
  right.add(sun);
  sun.position.set(0, 0.169, 0.031);
  const u = new Form();
  for (let i = 0; i < 14; i++) {
    let a = (i * TAU) / 14;
    u.shape(
      'oct',
      Math.sin(a) * 0.087,
      Math.cos(a) * 0.087,
      0,
      0.007,
      i % 2 ? 0.013 : 0.044,
      0.009,
      white,
      0,
      0,
      -a,
      1.32,
    );
  }
  make(u, sun);
  const hover = [];
  for (let k of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const f = new Form();
      f.fin([0, -0.07, 0], [0, 0.15 + 0.04 * i, 0], 0.02, 0.012, gold, white, 0.98).fin(
        [0, -0.06, 0.016],
        [0, 0.142, 0.013],
        0.005,
        0.003,
        light,
        white,
        1.44,
      );
      let o = make(f, right);
      hover.push({ o, k, i });
    }
  }
  const flare = new T.Sprite(
    new T.SpriteMaterial({
      color: 0xffa52c,
      blending: T.AdditiveBlending,
      map: radial(2.65),
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  flare.position.set(0, 0.169, 0.045);
  right.add(flare);
  // The sword trail is traced through the interpolated tip and heel in view space.
  const trail = [],
    trailG = new T.BufferGeometry(),
    pts = new Float32Array(13 * 6),
    fra = new Float32Array(13 * 2),
    idx = [];
  for (let i = 0; i <= 12; i++) {
    fra[i * 2] = 0;
    fra[i * 2 + 1] = 1;
    if (i) {
      const j = i * 2;
      idx.push(j - 2, j - 1, j, j - 1, j, j + 1);
    }
  }
  trailG.setAttribute('position', new T.BufferAttribute(pts, 3));
  trailG.setAttribute('at', new T.BufferAttribute(fra, 1));
  trailG.setIndex(idx);
  const trMesh = new T.Mesh(
    trailG,
    new T.ShaderMaterial({
      vertexShader: `attribute float at; varying vec2 edge;void main(){edge=vec2(at,float(gl_VertexID/2)/12.);gl_Position=projectionMatrix*vec4(position,1.);}`,
      uniforms: { wild: {value:0}, golden: { value: 0 }, carmine: { value: 0 }, pulse: { value: 0 } },
      fragmentShader: `varying vec2 edge;uniform float golden,pulse,carmine,wild;
       void main(){
        float b=pow(edge.x,2.),v=(1.-edge.y);
        float st=sin(220.*b+3.*sin(9.*v+pulse*12.));
        vec3 c=mix(vec3(.024,.178,1.),vec3(1.,.72,.07),smoothstep(.29,.82,b));
        c=mix(c,vec3(1.,.57,.063),golden);
        c=mix(c,vec3(.978,.024,.157),carmine);
        c=mix(c,vec3(1.,.968,.828),pow(b,4.));
        float stripe=pow(.5+.5*st,9.)*.22+smoothstep(.993,1.,b);
        float w=.5+.5*sin(43.*b-19.*pulse+sin(32.*v-21.*pulse)*3.);
        c+=vec3(1.,.144,.005)*wild*(.18+w*w);
        stripe+=.55*wild*w;
        gl_FragColor=vec4(c,((.37+stripe)*b+.71*pow(b,18.))*v*v);
       }`,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  );
  trMesh.frustumCulled = false;
  scene.add(trMesh);
  let trailTime=0;
  let formStart,
    wasTransforming = false,
    previousPlayer,
    lastLeft,
    preGuard,
    priorAction,
    tween = 0,
    oldGuard = false;
  let handShown = 0,
    prev,
    from = idle,
    last = idle;
  let injured, lastGrip;
  function draw(renderer, game, aspect, t, dt, impact, world, motion = 1) {
    const dying = game.state === 'defeat';
    for (const set of sets) {
      set.loose.visible = false;
      if (set.release) set.release.visible = false;
    }
    let p = game.p;
    if (game.state === 'menu' && !game.previewSword) return;
    if (game.previewSword) {
      flameR(game,false);flameL(game,false);sigil(null,null);palm.uniforms.spell.value=0;
      const { divine, spin, detail } = game.previewSword;
      const pr = aspect <= 1,
        group = sets[+divine];
      camera.aspect = aspect;
      camera.fov = 49;
      camera.updateProjectionMatrix();
      m.uniforms.flash.value = 0;
      trMesh.visible = false;
      left.visible = false;
      for (const set of sets) {
        set.blade.visible = set === group;
        set.arm.visible = set === group && detail;
        set.arm.upper.visible=false;set.arm.cuff.matrix.identity();
        set.other.visible = false;
      }
      const size = pr ? Math.min(0.50, aspect * 1.12) : Math.min(.916,aspect*.72);
      right.scale.setScalar(size);
      const zDist = detail ? (pr ? .716 : .712) : 2.38;
      const anchor = V(pr ? 0 : (detail?.114:.163) * aspect * zDist, pr ? 0.211 * zDist : 0.018*zDist, -zDist);
      right.rotation.set(detail ? -0.21 : 0.021, spin, detail ? 0.46 : -0.194, 'ZXY');
      right.position
        .copy(anchor)
        .sub(V(0, (detail ? 0.015 : divine ? 0.632 : 0.58) * size, 0).applyQuaternion(right.quaternion));
      sun.visible = divine;
      sun.rotation.z = game.t * 0.87;
      flare.visible = divine;
      flare.scale.setScalar(0.263 + 0.036 * Math.sin(game.t * 2.75));
      for (let { o } of hover) o.visible = false;
      orient();
      renderer.render(scene, camera);
      return;
    }
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? 72 : 63;
    camera.updateProjectionMatrix();
    let trans = p.transform ? clamp(1 - p.transform / 1.46) : 0;
    let awake = !!(p.divine && (!p.transform || trans > 0.485));
    const carry=game.state==='ending' && game.killingBlow && game.clock<.9;
    if(carry)awake=true;
    const a = p.attack;
    if (previousPlayer !== p) {
      previousPlayer = p;
      last = idle.slice();
      lastLeft = null;
      prev = null;
      handShown = 0;
      oldGuard = false;
      preGuard = null;
      priorAction = null;
      tween = 0;
      trail.length = 0;
    }
    if (
      oldGuard !== p.guard ||
      (!a && priorAction && (priorAction.id.startsWith('bind') || priorAction.time < priorAction.dur * 0.9))
    ) {
      preGuard = last.slice();
      tween = 0;
      oldGuard = p.guard;
    }
    priorAction = a;
    let v = [...idle],
      cast = false,
      attackFrame = false;
    const stride = p.divine ? 0 : p.speed;
    if (p.transform && !wasTransforming) formStart = last.slice();
    wasTransforming = !!p.transform;
    v[0] += 0.023 * Math.sin(p.step * 0.5) * stride - 0.023 * p.sway;
    v[1] += 0.012 * Math.sin(t * 2.56) + 0.012 * Math.cos(p.step) * stride;
    v[3] += 0.037 * Math.sin(t * 2.4) + 0.062 * stride;
    v[5] += 0.097 * p.sway;
    if (awake) v[5] += 0.02;
    // The crossing pose is carried through the recovery of the last cut.
    if (!awake) {
      const a = 0.5 * p.step,
        b = Math.sin(a),
        j = Math.cos(p.step - 0.49);
      const across = [
        0.455 + 0.052 * b - 0.036 * p.sway,
        -0.278 + 0.024 * j + 0.016 * Math.cos(a - 0.21),
        -0.813 - 0.031 * Math.cos(a + 0.41),
        -0.39 - 0.054 * b,
        0.135 + 0.087 * Math.cos(a + 0.3),
        1.411 + 0.042 * j - 0.052 * b - 0.047 * p.sway,
      ];
      v = merge(v, across, p.running);
      if(p.entrance!=null){
        // Let the sword lag the gaze. Keep the middle of the sky unobstructed.
        const e=smooth(p.entrance/.56)*(1-smooth((p.entrance-1.92)/.76));
        v[1]-=e*(.087-.017*j);
        v[5]+=e*(.128+.041*b);
      }
    } else {
      const k = p.flowTime,
        d = p.flight;
      // In flight the wrist trails the acceleration. A slow figure eight replaces
      // the footfall cycle. Sideways banking leads with the free hand.
      v[1] += 0.022 * Math.sin(1.86 * t);
      v[0] += 0.018 * Math.cos(1.86 * t);
      v[4] += 0.069 * Math.sin(t * 1.14);
      const sweep = [
        0.468 + 0.057 * Math.sin(k - 0.49) - 0.05 * p.sway,
        -0.258 + 0.033 * Math.cos(k * 2 - 0.37) + 0.026 * Math.sin(k - 0.28),
        -0.663 + 0.059 * Math.cos(k) - 0.029 * p.forward,
        -0.79 - 0.157 * Math.sin(k + 0.84) - 0.12 * p.forward,
        -0.23 + 0.179 * Math.cos(k - 0.46) + 0.15 * p.sway,
        0.708 + 0.174 * Math.cos(k + 0.21) + 0.104 * Math.sin(k * 2) + 0.11 * p.sway,
      ];
      v = merge(v, sweep, d);
    }
    v[1] += clamp(p.vy / 120, -0.077, 0.07);
    if (p.divine && p.air > 0.64) {
      v[5] -= 0.091;
      cast = true;
    }
    let leftPose = [-0.336, -0.242, -0.59, 0.14, 0.41, -0.392];
    if (awake && p.flight > 0.012 && !a && !p.guard && !p.dash && !p.transform) {
      const k = p.flowTime + 0.38,
        h = p.flight;
      cast = true;
      leftPose = merge(
        [-0.452, -0.437, -0.49, -0.21, 0.4, -0.49],
        [
          -0.364 - 0.047 * Math.cos(k) + 0.068 * p.sway,
          -0.221 + 0.042 * Math.sin(k * 2 - 0.64) - 0.026 * Math.cos(k),
          -0.7 - 0.071 * Math.cos(k - 0.32) - 0.048 * p.forward,
          0.173 + 0.17 * Math.cos(k - 1.17) + 0.133 * p.forward,
          0.504 + 0.185 * Math.sin(k - 0.98) - 0.171 * p.sway,
          -0.51 + 0.116 * Math.sin(k) + 0.176 * p.sway,
        ],
        h,
      );
    }
    if (a) {
      const u = clamp(a.time / a.dur),
        [wind, follow] = (awake && astral[a.id]) || poses[a.id],
        at = a.at;
      if (prev !== a) {
        from = last.slice();
        prev = a;
        trail.length = 0;
      }
      const t0 = at * 0.71,
        t1 = at + Math.min(0.19, at * 0.56);
      v =
        u < t0
          ? merge(from, wind, u / t0)
          : u < t1
            ? merge(wind, follow, (u - t0) / (t1 - t0))
            : merge(follow, v, (u - t1) / (1 - t1));
      if(a.link && u>=t1){
        // Keep winding around the wrist on a chained stroke instead of
        // bouncing through the standing grip between every two hits.
        const carry=clamp((u-t1)/(1-t1));
        v=merge(follow,v,.19+.64*carry);
        v[1]-=.052*carry; v[2]-=.048*carry;
      }
      if (game.clash) {
        let j = game.clash.side;
        v =
          u < 0.32
            ? merge(from, wind, u / 0.32)
            : u < 0.575
              ? merge(wind, follow, (u - 0.32) / 0.255)
              : merge(follow, [j * -0.184, -0.201, -0.648, -0.309, 0.042, j * 0.356], (u - 0.613) / 0.387);
        const punch = Math.sin(PI * smooth((u - 0.32) / 0.46));
        const reply = game.clash.need === 'atk';
        v[2] -= (reply ? 0.131 : 0.041) * punch;
        v[1] += (reply ? 0.064 : 0.15) * punch;
        v[0] -= j * (reply ? 0.158 : 0.052) * punch;
        v[5] += j * (reply ? 0.47 : -0.15) * punch;
        v[0] += j * 0.023 * Math.sin(u * 112) * smooth((u - 0.56) / 0.08) * (1 - smooth((u - 0.65) / 0.27));
        cast = true;
      }
      if (awake && astral[a.id]) {
        v[3] += 0.215 * Math.sin(PI * u);
        v[2] -= 0.077 * Math.sin(PI * u);
        if (p.air > 0.3) v[1] += 0.118 * Math.sin(PI * u);
      }
      if(a.id==='end'){
        const high=[.444,.036,-.606,-.47,-.068,-1.22];
        // Keep the blade on the right during charge. Strike and projection
        // cross in the same frame. The hilt remains below the line of sight.
        if(u<.258)v=merge(from,wind,u/.258);
        else if(u<.492)v=merge(wind,high,(u-.258)/.234);
        else if(u<.693)v=merge(high,follow,(u-.492)/.201);
        else v=merge(follow,idle,(u-.693)/.307);
        v[2]-=.149*Math.sin(PI*smooth((u-.49)/.211));
      }
      if(a.id==='blitz' && u>.34){
        const flurry=smooth((u-.34)/.086)*(1-smooth((u-.835)/.165))*Math.sin((u-.34)*PI*6.94);
        v[5] += .86*flurry;
        v[0] += .16*flurry;
      }
      attackFrame = a.id==='end' ? u>.49&&u<.779 : u > t0 - 0.05 && u < t1 + 0.12;
      cast = !!game.clash || ['q', 'f', 'star', 'blitz', 'end', 'w'].includes(a.id);
      if(a.id==='star'){
        // Keep the weapon low and leave the left hand in focus.
        const reach=clamp(u/.30), pinch=smooth((u-.366)/.185);
        const shock=Math.sin(PI*smooth((u-at)/.17));
        v=merge(idle,poses.star[0],Math.sin(PI*smooth(u))**.44);
        const ready=[-.386,-.315,-.49,.11,-2.06,.97];
        const open=[-.252,-.086,-.503,.279,-2.398,.54];
        const closed=[-.203,-.038,-.542,.135,-1.898,.769];
        leftPose=merge(merge(ready,open,reach),closed,pinch);
        leftPose[0]-=.033*shock;leftPose[1]+=.022*shock;leftPose[2]+=.053*shock;
        leftPose[5]+=.122*shock;
        leftPose=merge(leftPose,ready,(u-.73)/.27);
        attackFrame=false;
      }
    } else if (p.guard) {
      const breath = 0.008 * Math.sin(t * 2.33),
        hit = p.rebound || 0;
      const kick = Math.sin(hit * 3.14) * hit;
      v = [
        0.322 + 0.042 * kick,
        -0.162 + breath - 0.04 * kick,
        -0.693 + 0.095 * kick,
        -0.263 + 0.092 * kick,
        0.056 - 0.063 * kick,
        1.112 + 0.124 * kick + 0.016 * Math.sin(t * 1.71),
      ];
      leftPose = [-0.274, -0.203 + breath, -0.56 + 0.048 * kick, -0.149, 0.246, -0.69];
      cast = true;
    }
    if (!a && preGuard) {
      tween = clamp(tween + dt / (p.guard ? 0.174 : 0.237));
      const d = Math.sin(tween * PI),
        lift = p.guard ? 1 : -1;
      v = merge(preGuard, v, tween);
      v[0] -= d * 0.053;
      v[1] -= d * 0.057;
      v[2] -= 0.094 * d;
      v[3] -= 0.154 * d * lift;
      v[4] += 0.23 * d * lift;
      v[5] += 0.102 * d * lift;
      if (tween === 1) preGuard = null;
    }
    if(!a && !p.guard && !p.transform && game.boss?.kneel){
      const w=game.boss.kneel;
      v=merge(v,[.513,-.319,-.694,-.456,.125,-.25],w);
    }
    if (a) preGuard = null;
    if (p.dashVisual > 0 && !game.clash && !p.transform && !dying) {
      const age=.54-p.dashVisual;
      // Independent visual envelope: physical dash still lasts .218s, but the
      // blade and supporting hand ease through a .32s follow-through.
      const weight=smooth(age/.095)*(1-smooth((age-.17)/.37));
      v = merge(v,[.378,-.395,-.54,-.41,-.71,-1.33],weight);
      leftPose=merge(leftPose,[-.41,-.26,-.55,-.31,.15,-.92],weight);
      if(weight>.12)cast=true;
    }
    if (p.transform) {
      const raise = [0.006, -0.168, -0.461, -0.18, 0.084, 0.023],
        catchPose = [0.295, -0.127, -0.654, -0.49, -0.09, 1.08],
        open = [0.214, -0.183, -0.607, -0.39, -0.268, 0.636],
        thrust = [0.67, -0.07, -0.674, -0.708, 0.19, -0.627];
      if (trans < 0.21) v = merge(formStart || idle, catchPose, trans / 0.21);
      else if (trans < 0.42) v = merge(catchPose, raise, (trans - 0.21) / 0.21);
      else if (trans < 0.59)
        v = merge(raise, [0, -0.182, -0.591, -0.44, -0.093, 0.04], (trans - 0.42) / 0.17);
      else if (trans < 0.71) v = merge([0, -0.182, -0.591, -0.44, -0.093, 0.04], open, (trans - 0.59) / 0.12);
      else if (trans < 0.831) v = merge(open, thrust, (trans - 0.71) / 0.121);
      else v = merge(thrust, idle, (trans - 0.831) / 0.169);
      leftPose = merge(
        [-0.119, -0.182, -0.414, -0.26, 0.31, -0.495],
        [-0.52, 0.019, -0.58, -0.26, 0.24, -1.15],
        smooth((trans - 0.49) / 0.33),
      );
      cast = true;
    }
    if (game.state === 'intro') v[1] -= 0.59 * (1 - smooth((game.clock - 0.91) / 2.44));
    if (game.state === 'descent') v[1] -= 0.186 * (1 - smooth(game.clock / 4.63));
    if (game.state === 'ending') {
      const t = game.clock;
      // Upper-right wind, then a falling cut toward the lower left. Track
      // the same diagonal as the flash in finality.js.
      const high=[.482,.047,-.584,-.444,-.068,-1.17];
      const low=[-.292,-.308,-.757,-.554,.097,1.83];
      v =
        t < 2.154 ? merge(idle,high,(t-.73)/1.424) :
        t < 2.55 ? merge(high,low,(t-2.154)/.396) :
        merge(low,[.4,-.58,-.77,-.918,.12,.13],(t-2.89)/1.43);
      v[2]-=.17*Math.sin(PI*smooth((t-2.154)/.396));
      if(carry){
        const follow=poses.end[1];
        const cross=merge([.444,.036,-.606,-.47,-.068,-1.22],follow,(.098+.68*t)/.201);
        cross[2]-=.149*Math.sin(PI*smooth((.1+.68*t)/.211));
        v=merge(cross,v,(t-.176)/.571);
        // Change form just below the frame edge, never across the contact.
        v[1]-=.52*Math.sin(PI*smooth((t-.42)/.945));
      }else if(game.killingBlow&&t<1.365)v[1]-=.52*Math.sin(PI*smooth((t-.42)/.945));
      attackFrame=(carry && t<.269)||(t>2.13 && t<2.69);
    }
    if (game.buzz > 0 && motion) {
      const d = 0.147 - game.buzz,
        sign = game.buzzSide * Math.exp(-21 * d);
      v[0] += sign * 0.032 * Math.sin(164 * d);
      v[2] += sign * 0.024 * Math.sin(129 * d);
      v[5] -= sign * 0.088 * Math.sin(154 * d);
    }
    if (dying) {
      if (injured !== game.knock) {
        injured = game.knock;
        lastGrip = last.slice();
      }
      const sec = game.clock,
        settling = [0.274, -0.115, -0.749, -0.74, -0.04, 0.28];
      const reach = [0.231, -0.11, -0.491, -0.41, -0.19, 0.33];
      v = merge(lastGrip, settling, sec / 0.38);
      v = merge(v, reach, (sec - 0.38) / 1.01);
      v = merge(v, [0.336, -0.19, -0.56, -0.24, 0.018, 0.68], (sec - 1.39) / 0.96);
      v = merge(v, [0.33, -0.566, -0.74, -0.85, -0.16, 1.07], (sec - 2.35) / 0.78);
      cast = false;
    }
    // The palm faces local -Z and the thumb lies on +X. Use the same
    // inward-facing wrist convention for guard, flight, clash and changeover.
    if(a?.id!=='star'){
      leftPose[3]=clamp(leftPose[3]-.115,-.58,.18);
      leftPose[4]=-1.46-.49*leftPose[4];
      leftPose[5]=.72-.42*leftPose[5];
    }
    last = v.slice();
    handShown = damp(handShown, cast ? 1 : 0, cast ? 17 : 12, dt);
    if (dying) handShown *= 1 - smooth(game.clock / 0.35);
    if (lastLeft) leftPose = leftPose.map((v, i) => damp(lastLeft[i], v, 22, dt));
    lastLeft = leftPose.slice();
    leftPose[3] -= 0.69 * (1 - handShown);
    leftPose[5] += 0.31 * (1 - handShown);
    leftPose[0] -= 0.116 * (1 - handShown);
    leftPose[1] -= (1 - handShown) * 0.52;
    const fit = Math.min(1, aspect / 1.34);
    for (let u of [v, leftPose]) {
      u[0] *= Math.pow(fit, 0.84);
      u[5] *= clamp(fit + 0.12, 0.53, 1);
    }
    // The shoulder drives high cuts. Compress only the highest overhand keys.
    if(!dying && !game.clash && v[1]>.04){
      const h=v[1]-.04;
      v[1]=.04+.129*Math.tanh(5.47*h);
      v[2]-=.15*smooth(h/.29);
      v[0]+=.075*smooth(h/.26);
    }
    pose(right, v);
    pose(left, leftPose);
    left.visible = handShown > 0.01;
    const focus = a ? clamp(a.time / a.dur) : 0;
    const tension = p.transform
      ? 0.76 * Math.sin(trans * PI) ** 2
      : game.clash
        ? 0.57 + 0.3 * Math.sin(t * 19)
        : p.guard
          ? 0.59
          : a?.id === 'star'
            ? .105+.235*(1-smooth(focus/.22))+.937*smooth((focus-.362)/.176)-.73*smooth((focus-.757)/.229)
            : a?.id === 'end'
              ? 0.82 * smooth(focus * 2.1)
              : 0.19 +
                p.flight * (0.138 + 0.132 * Math.sin(p.flowTime - 0.6)) +
                0.28 * Math.sin(PI * focus) +
                0.037 * Math.sin(t * 5.76);
    palm.uniforms.flex.value = a?.id==='star'?tension:damp(palm.uniforms.flex.value, tension, 29, dt);
    right.scale.setScalar(aspect < 1 ? 0.77 : 1);
    left.scale.copy(right.scale);
    m.uniforms.flash.value = impact;
    sun.visible = awake;
    sun.rotation.z = t * 1.07;
    for (let i = 0; i < 2; i++) {
      const on = i === +awake;
      const z = sets[i];
      z.arm.visible = z.blade.visible = z.other.visible = on;
    }
    for (let h of hover) {
      const { o, k, i } = h;
      o.visible = awake && (!!a || !!p.transform);
      o.position.set(
        k * (0.122 - i * 0.016 + 0.019 * Math.sin(4 * t + i)),
        0.417 + i * 0.22 + 0.048 * Math.cos(i * 2 + t * 4),
        0.014,
      );
      o.rotation.z = k * (0.044 - 0.1 * Math.cos(t * 3 + i));
    }
    flare.visible = awake || impact > 0.4;
    flare.scale.setScalar((awake ? 0.246 : 0.075) + 0.023 * Math.sin(5 * t) + 0.416 * impact);
    if (dying) {
      const t = game.clock,
        z = sets[+awake],
        k = game.knock;
      digitRig(+awake);
      z.arm.visible = t < 0.352;
      z.release.visible = !z.arm.visible;
      palm.uniforms.flex.value = 1.059 * (1 - smooth((t - 0.326) / 0.721)) + 0.18 * smooth((t - 1.25) / 1.2);
      if (t >= 0.38) {
        const blade = z.loose;
        sun.visible = flare.visible = z.blade.visible = false;
        blade.visible = true;
        const u = clamp((t - 0.38) / 2.96),
          drop = 0.46 * u + 0.54 * u * u;
        const scale = right.scale.x,
          ca = Math.cos(k.yaw),
          sa = Math.sin(k.yaw);
        const a = 0.274 * Math.pow(fit, 0.84) - 0.82 * u - 0.139 * Math.sin(u * PI),
          b = 0.851 + 0.99 * u;
        const x = k.x + ca * a + sa * b,
          zpos = k.z + sa * a - ca * b;
        const h1 = surfaceAt(x + 0.69 * ca, zpos + 0.69 * sa),
          h0 = surfaceAt(x - 0.68 * ca, zpos - 0.68 * sa);
        const ground = Math.max((h0 + h1) * 0.5, surfaceAt(x, zpos)) + 0.071;
        const rebound = Math.max(0, t - 3.34),
          bounce = 0.114 * Math.abs(Math.sin(rebound * 13)) * Math.exp(-4.45 * rebound);
        const y = lerp(k.y + 0.215, ground, drop) + 2.69 * drop * (1 - drop) + bounce;
        const pos = V(x, y, zpos).applyMatrix4(world.matrixWorldInverse);
        const spin = lerp(0.28, 1.5 * PI + Math.atan2(h1 - h0, 1.37), 0.57 * u + 0.43 * smooth(u));
        const q = new T.Quaternion().setFromEuler(
          new T.Euler(
            -0.74 * (1 - u) ** 4 - 1.28 * u ** 4,
            -k.yaw - 0.04 + 0.34 * Math.sin(PI * u),
            spin + bounce * 0.85,
            'YXZ',
          ),
        );
        q.premultiply(world.quaternion.clone().invert());
        pos.sub(V(0, 0.54 * scale, 0).applyQuaternion(q));
        const blend = smooth((t - 0.38) / 0.48);
        blade.position.copy(right.position).lerp(pos, blend);
        blade.quaternion.copy(right.quaternion).slerp(q, blend);
        blade.scale.copy(right.scale);
      }
    }
    elbow.solve(right,aspect);
    const grip=sets[+awake].arm;
    grip.cuff.matrix.copy(elbow.cuff);
    grip.upper.matrix.copy(elbow.upper);
    grip.upper.visible=true;
    if(typeof __TEST__!=='undefined' && __TEST__ && game.checkRig)game.checkRig(elbow,v,awake);
    // Short shutter for real-time hands even when the world is slowed during an ultimate.
    trailTime+=dt*(a?.id==='end' ? 6.25 : 1);
    if(attackFrame){
      if (dt > 0)
        trail.unshift([
          V(0, 0.17, 0).applyMatrix4(right.matrix),
          V(0, awake ? 1.46 : 1.34, 0).applyMatrix4(right.matrix),
          trailTime,
        ]);
      while (trail.length > 48 || (trail.length && trailTime - trail[trail.length - 1][2] > 0.191)) trail.pop();
    } else trail.length = 0;
    trMesh.material.uniforms.wild.value=game.heat;
    trMesh.material.uniforms.golden.value = +awake;
    trMesh.material.uniforms.carmine.value = +(carry||(awake && ['end', 'blitz'].includes(a?.id)));
    trMesh.material.uniforms.pulse.value = t;
    trMesh.visible = trail.length > 1;
    if (trMesh.visible) {
      const temp = V();
      for (let i = 0; i <= 12; i++) {
        const when = trailTime - (0.172 * i) / 12;
        let k = 0;
        while (k < trail.length - 2 && trail[k + 1][2] > when) k++;
        const a = trail[k],
          b = trail[k + 1],
          u = clamp((a[2] - when) / Math.max(0.0001, a[2] - b[2]));
        temp.lerpVectors(a[0], b[0], u).toArray(pts, i * 6);
        temp.lerpVectors(a[1], b[1], u).toArray(pts, i * 6 + 3);
      }
      trailG.attributes.position.needsUpdate = true;
    }
    flameR(game,!dying,awake,attackFrame,null,elbow.cuff);
    if(left.visible)fingers.update(palm.uniforms.flex.value);
    flameL(game,left.visible&&!dying,awake,attackFrame,fingers.points);
    palm.uniforms.spell.value=sigil(left,dying?null:a);
    if(typeof __TEST__!=='undefined'&&__TEST__&&game.capturePose) game.capturePose(left,palm.uniforms.flex.value,palm.uniforms.spell.value,fingers.points);
    orient();
    renderer.render(scene, camera);
  }
  return { draw };
}
