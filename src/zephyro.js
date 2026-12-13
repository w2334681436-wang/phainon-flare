import { loft, stroke, surface, curve, leaf } from './atelier.js';
const voidBlack = 0x05060b,
  carbon = 0x171822,
  slate = 0x333544,
  silver = 0xb8c0d7,
  ash = 0xdfe1ec,
  snow = 0xf2f5ff,
  shine = 0xffffff;

const split = (u) => (u < 0.5 || u > 0.757 ? carbon : snow);
const trim = (f, k, c = shine, w = 0.003, l = 1.04) =>
  stroke(
    f,
    k.map((p) => [...p, w]),
    c,
    8,
    k.length * 5,
    l,
    [0, 0, 1],
  );
function cowl(h) {
  // A lightless void behind two sheets of draped cloth. Opening is cut into the loft,
  // reaching its widest point at the clavicles.
  loft(
    h,
    [
      [-0.17, 0.085, 0.084, 0.023],
      [-0.13, 0.102, 0.106, 0.026],
      [0.014, 0.112, 0.111, 0.016],
      [0.115, 0.091, 0.084, 0.009],
      [0.177, 0.008, 0.006, 0],
    ],
    voidBlack,
    64,
    32,
    0.02,
  );
  const profile = [
    [-0.211, 0.319, 0.174, -0.021, 0.79],
    [-0.174, 0.229, 0.169, -0.012, 0.534],
    [-0.108, 0.152, 0.157, -0.004, 0.42],
    [0.001, 0.125, 0.148, 0.004, 0.265],
    [0.099, 0.107, 0.14, 0.012, 0.057],
    [0.161, 0.085, 0.097, 0.022, 0.012],
    [0.201, 0.052, 0.05, 0.024, 0.0],
    [0.22, 0.0005, 0.0005, 0.027, 0],
  ];
  for (let s of [-1, 1]) {
    const pos = (u, v) => {
      const [y, w, d, z, opening] = curve(profile, v);
      const a = opening + (Math.PI - opening) * u;
      const crease =
        (0.011 * Math.sin(17 * a + v * 2.2) + 0.006 * Math.cos(8 * a - v * 6.4)) * (1 - v) ** 1.4;
      return [
        s * (w + crease) * Math.sin(a),
        y - 0.033 * Math.sin(a * 2) * (1 - v) ** 2,
        z + (d + crease) * Math.cos(a),
      ];
    };
    surface(
      h,
      86,
      83,
      pos,
      (u) => (u < 0.047 ? ash : s > 0 ? snow : silver),
      (u) => (u < 0.025 ? 1.22 : 0.09),
    );
    // Separate slender locks cross the temples and fall across the clavicles.
    for (let i = 0; i < 22; i++) {
      const q = (i + 0.7) / 22,
        theta = 0.061 + 0.73 * q,
        curl = i % 4;
      const hair = (u, t) => {
        const h = 0.046 + 0.046 * Math.sin(i * 3.79);
        const angle = theta + 0.032 * Math.sin(4.3 * t + i * 0.14) + 0.083 * (1 - t);
        let pt = pos(angle + (u - 0.5) * (0.012 + 0.012 * Math.cos(i * 4.56) ** 2), t * 0.91);
        pt[0] += s * (0.003 + 0.018 * (1 - t) ** 3 * Math.sin(i * 1.24) + 0.003 * Math.sin(15 * t + q));
        pt[1] -= (1 - t) ** 6 * (0.044 + curl * 0.022 + 0.173 * q);
        pt[2] +=
          0.004 + 0.002 * Math.sin(u * Math.PI) + 0.009 * Math.cos(7 * t + i) - 0.116 * (1 - t) ** 4 * q;
        return pt;
      };
      surface(
        h,
        4,
        51,
        hair,
        (u, v) => (u < 0.24 ? (i % 2 ? 0xbcbdd6 : 0xf2efff) : i % 3 === 1 ? 0xe3e4f3 : 0xa1a4c1),
        0.182,
      );
    }
    for (let i = 0; i < 4; i++) {
      const k = [];
      for (let j = 0; j < 17; j++) {
        const t = j / 16,
          A = pos(i === 0 ? 0 : 0.067 * i + 0.024 * Math.sin(t * 4 + i), t);
        A[2] += 0.002;
        k.push([...A, (1 - t) * [0.004, 0.0023, 0.0013, 0.0017][i] + 0.00069]);
      }
      stroke(h, k, i === 0 ? shine : i === 1 ? 0xb8f3ff : ash, 9, 45, i === 0 ? 1.1 : 0.63);
    }
    trim(
      h,
      [
        [s * 0.015, -0.114, 0.149],
        [s * 0.019, -0.137, 0.145],
        [s * 0.039, -0.169, 0.147],
        [s * 0.115, -0.204, 0.151],
      ],
      s > 0 ? snow : 0x71efff,
      0.00185,
      1.4,
    );
  }
}
function breast(f) {
  const keys = [
    [-0.326, 0.154, 0.123, 0],
    [-0.24, 0.181, 0.124, 0],
    [-0.175, 0.157, 0.114, 0],
    [-0.072, 0.162, 0.131, 0],
    [0.006, 0.19, 0.133, 0],
    [0.117, 0.237, 0.164, 0.006],
    [0.202, 0.276, 0.187, 0.009],
    [0.265, 0.289, 0.175, 0],
    [0.303, 0.269, 0.141, 0],
    [0.339, 0.143, 0.109, 0.001],
    [0.381, 0.099, 0.085, 0],
    [0.413, 0.082, 0.052, 0],
  ];
  loft(f, keys, split, 140, 104, 0, ([x, y, z]) => {
    if (z > 0) {
      z +=
        0.036 * Math.exp(-((y - 0.2) ** 2 / 0.004 + (Math.abs(x) - 0.123) ** 2 / 0.011)) -
        0.021 * Math.exp(-(x ** 2) / 0.0003);
      z +=
        0.017 *
        Math.abs(Math.sin(33 * (y + 0.08 * Math.abs(x)))) *
        Math.exp(-((x * x) / 0.012 + (y - 0.013) ** 2 / 0.019));
    }
    return [x, y, z];
  });
  for (let s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      let y = 0.1 - i * 0.081;
      const p = [
        [s * 0.006, y - 0.048, 0.142],
        [s * 0.14, y - 0.013, 0.115],
        [s * (0.211 - i * 0.013), y + 0.089, 0.054],
        [s * 0.162, y - 0.027, 0.103],
        [s * 0.065, y - 0.078, 0.143],
      ];
      leaf(f, p, s > 0 ? ash : carbon, s > 0 ? snow : slate, 0.004);
      trim(f, p.slice(0, 3), s === 1 ? 0xf9ffff : [0xbfeaff, 0xceacff, 0x53d5ff, 0xff8081][i], 0.0016, 1.4);
    }
    trim(
      f,
      [
        [s * 0.012, 0.267, 0.195],
        [s * 0.078, 0.276, 0.19],
        [s * 0.181, 0.258, 0.19],
        [s * 0.281, 0.252, 0.114],
        [s * 0.324, 0.239, 0.103],
      ],
      shine,
      0.0037,
    );
  }
  trim(
    f,
    [
      [0, -0.23, 0.13],
      [0, -0.12, 0.132],
      [0, 0.045, 0.143],
      [0, 0.142, 0.174],
      [0, 0.248, 0.182],
      [0, 0.305, 0.15],
      [0, 0.343, 0.103],
    ],
    shine,
    0.0029,
  );
}
function drape(f, s, i) {
  // Folded strips with bias-cut edges are rigged separately at the waist.
  const L = [0.894, 1.218, 0.979, 1.36][i],
    width = [0.126, 0.141, 0.164, 0.17][i];
  const at = (u, t) => {
    const x = (u - 0.5) * 2,
      w = width * (0.66 + 0.39 * Math.sin(t * 3.23)) * (1 - 0.73 * t ** 6);
    const fold = Math.sin(u * 6.8 + 1.76 * t) * 0.037 + 0.026 * Math.sin(t * 4.31 + i * 0.42);
    const cut = (s * 0.18 * x + 0.11 * Math.abs(x)) * t ** 4;
    const flare = [0.158, 0.343, 0.467, 0.591][i];
    return [
      s * (flare * t + 0.042 * t * t) + w * x - 0.113 * t * t,
      -L * t + cut,
      -0.081 * t -
        (0.177 + 0.119 * i) * t * t +
        fold -
        0.3 * x * x * width +
        0.008 * Math.sin(19 * u + 9 * t + i) * (0.61 + 0.39 * t),
    ];
  };
  surface(
    f,
    41,
    69,
    at,
    (u, v) =>
      u < 0.043 || u > 0.959
        ? snow
        : u > 0.67
          ? i === 2
            ? 0x8e8c9d
            : 0xb5b5c8
          : u > 0.35
            ? v > 0.73
              ? ash
              : snow
            : i === 3
              ? 0x827d8c
              : silver,
    (u) => (u < 0.043 || u > 0.959 ? 0.93 : 0),
  );
  for (const e of [0.02, 0.972]) {
    const p = Array.from({ length: 10 }, (_, j) => at(e, j / 9));
    trim(f, p, i === 2 ? 0xa0e7ff : snow, 0.0024, i === 2 ? 1.37 : 0.86);
  }
}
export function zephyro(part) {
  const body = part('body', 'root', 0, 1.304, 0);
  breast(body);
  // Iridescent seams in the obsidian half and the folded diagonal hip wrap.
  for (const [color, points] of [
    [
      0x76f6e3,
      [
        [-0.237, 0.293, 0.111],
        [-0.162, 0.316, 0.126],
        [-0.083, 0.273, 0.196],
        [-0.025, 0.169, 0.22],
        [-0.005, 0.119, 0.192],
        [-0.017, -0.014, 0.154],
        [-0.014, -0.196, 0.124],
      ],
    ],
    [
      0xe68cda,
      [
        [-0.24, 0.28, 0.146],
        [-0.22, 0.3, 0.145],
        [-0.19, 0.312, 0.141],
        [-0.151, 0.315, 0.138],
        [-0.103, 0.346, 0.072],
      ],
    ],
    [
      0xbd7ffb,
      [
        [-0.176, 0.17, 0.201],
        [-0.112, 0.126, 0.208],
        [-0.091, 0.052, 0.156],
        [-0.069, -0.042, 0.149],
        [-0.101, -0.112, 0.139],
        [-0.144, -0.149, 0.101],
      ],
    ],
  ]) {
    trim(body, points, color, 0.00145, 1.5);
  }
  loft(
    body,
    [
      [-0.396, 0.224, 0.167, 0],
      [-0.365, 0.231, 0.17, 0.004],
      [-0.307, 0.229, 0.162, 0.009],
      [-0.263, 0.211, 0.159, 0.011],
      [-0.219, 0.191, 0.143, 0.01],
      [-0.202, 0.179, 0.134, 0.009],
    ],
    (u, v) => (v > 0.89 ? snow : ash),
    52,
    24,
    0.04,
    ([x, y, z], a, v) => [x, y + 0.29 * x + 0.027 * Math.sin(3 * a + v), z + 0.013 * Math.sin(9 * v + 2 * a)],
  );
  for (let s of [-1, 1]) {
    leaf(
      body,
      [
        [s * 0.207, -0.203, 0.044],
        [-s * 0.198, -0.323, 0.091],
        [-s * 0.243, -0.405, 0.076],
        [s * 0.091, -0.322, 0.147],
      ],
      snow,
      ash,
      0.07,
    );
  }
  for (let j = 0; j < 3; j++) {
    surface(
      body,
      57,
      12,
      (u, v) => {
        let theta = (u - 0.5) * 3.01;
        let r = 0.217 + j * 0.008 + 0.019 * Math.sin(v * 3.14) + 0.014 * v;
        let y =
          -0.211 -
          0.042 * j -
          0.106 * v +
          (0.048 + j * 0.031) * Math.sin(theta + 0.07) -
          0.023 * Math.cos(theta - 0.36) +
          0.015 * Math.sin(2.3 * theta - 0.87 * j);
        return [r * Math.sin(theta), y, (r - 0.033) * Math.cos(theta) + 0.034];
      },
      (u, v) => (v < 0.11 ? snow : v > 0.78 ? silver : ash),
      0.08,
    );
  }
  const front = part('drape', 'body', 0.041, -0.209, 0.227);
  const frontBias = (u, v) => [
    0.054 + 0.241 * (u - 0.5) * (1 - 0.66 * v * v) - 0.384 * v,
    -v * (0.512 + (1 - u) * 0.21) + 0.106 * (u - 0.5) + 0.055 * Math.sin(v * 4.21),
    0.014 + 0.044 * Math.cos(u * 6.38 + v + 2) - 0.062 * v + 0.047 * Math.sin(v * 3.32),
  ];
  surface(front, 26, 34, frontBias, (u) => (u > 0.64 ? ash : u > 0.22 ? snow : silver), 0.075);
  for (let edge of [0.02, 0.97])
    trim(
      front,
      Array.from({ length: 14 }, (_, j) => frontBias(edge, j / 13)),
      shine,
      0.0018,
      0.8,
    );
  trim(
    front,
    [
      [0.179, 0.037, 0.003],
      [0.062, -0.137, -0.018],
      [-0.013, -0.262, -0.024],
      [-0.222, -0.468, -0.05],
    ],
    ash,
    0.0024,
  );
  // Knotted side folds and the dark seam between the shoulder blades.
  trim(
    body,
    [
      [0, 0.314, -0.129],
      [0, 0.134, -0.174],
      [0, -0.019, -0.142],
      [0, -0.076, -0.139],
      [0, -0.216, -0.132],
    ],
    slate,
    0.003,
    0.34,
  );

  cowl(part('head', 'body', 0, 0.51, 0.012));
  for (let s of [-1, 1]) {
    let a = part('arm' + s, 'body', s * 0.286, 0.225, 0.0),
      w = part('hand' + s, 'arm' + s, s * 0.042, -0.345, 0.012);
    const c = s > 0 ? snow : carbon,
      d = s > 0 ? silver : slate;
    loft(
      a,
      [
        [-0.385, 0.052, 0.052, 0.009, s * 0.043],
        [-0.333, 0.064, 0.069, -0.006, s * 0.043],
        [-0.264, 0.078, 0.086, 0.001, s * 0.046],
        [-0.177, 0.084, 0.099, 0.017, s * 0.046],
        [-0.082, 0.09, 0.101, 0.013, s * 0.037],
        [-0.019, 0.113, 0.117, 0, s * 0.024],
        [0.043, 0.106, 0.104, 0, 0],
        [0.082, 0.076, 0.073, 0, -s * 0.021],
        [0.095, 0.002, 0.002, 0, -s * 0.027],
      ],
      c,
      64,
      57,
    );
    loft(
      w,
      [
        [-0.392, 0.04, 0.045, 0.013],
        [-0.336, 0.047, 0.052, 0.006],
        [-0.263, 0.05, 0.045, 0],
        [-0.178, 0.065, 0.056, 0],
        [-0.092, 0.082, 0.076, 0.0],
        [-0.032, 0.069, 0.074, 0],
        [0.028, 0.049, 0.053, 0],
      ],
      c,
      64,
      47,
    );
    trim(
      a,
      [
        [0, 0.076, 0.014],
        [s * 0.078, 0.056, 0.06],
        [s * 0.12, -0.015, 0.065],
        [s * 0.121, -0.124, 0.053],
        [s * 0.112, -0.228, 0.039],
        [s * 0.084, -0.308, 0.042],
      ],
      s < 0 ? 0x9786ff : shine,
      0.003,
      1.41,
    );
    for (let i = 0; i < 3; i++) {
      const y = -0.053 - i * 0.101;
      w.fin([s * 0.069, y + 0.05, 0], [s * 0.008, y - 0.152, 0.061], 0.035, 0.013, d, c, 0.11);
      trim(
        w,
        [
          [s * 0.071, y + 0.046, 0.021],
          [s * 0.026, y - 0.061, 0.071],
          [s * 0.014, y - 0.101, 0.057],
        ],
        s === 1 ? snow : 0xa8ecff,
        0.002,
        1.4,
      );
    }
    if(s<0){
    w.shape('ball', 0, -0.374, 0.021, 0.05, 0.069, 0.045, c);
    stroke(
      w,
      [
        [s * 0.025, -0.361, 0.052, 0.023],
        [s * 0.052, -0.375, 0.047, 0.022],
        [s * 0.069, -0.401, 0.042, 0.016],
        [s * 0.06, -0.425, 0.057, 0.008],
      ],
      d,
      12,
      13,
      0.05,
    );
    for (let i = 0; i < 4; i++) {
      const x = 0.021 * (i - 1.5);
        const finger = part('digit' + i, 'hand-1', x, -0.409, 0.03);
        const L = [0.113, 0.129, 0.121, 0.089][i];
        stroke(
          finger,
          [
            [0, 0.016, 0.003, 0.014],
            [x * 0.12, -0.027, 0.015, 0.012],
            [x * 0.39, -L * 0.66, 0.031, 0.011],
            [x * 0.69, -L * 0.88, 0.045, 0.008],
            [x * 0.76, -L, 0.049, 0.001],
          ],
          carbon,
          12,
          18,
          0.087,
        );
    }
    }else{
      stroke(w,[[0,-.307,.01,.04],[0,-.367,.023,.039],[0,-.395,.027,.032],[0,-.409,.029,.021]],snow,20,19,.061);
    }
    const leg = part('leg' + s, 'root', s * 0.097, 1.063, 0),
      boot = part('shin' + s, 'leg' + s, 0, -0.487, 0.039);
    loft(
      leg,
      [
        [-0.544, 0.064, 0.079, 0],
        [-0.48, 0.069, 0.081, 0.034],
        [-0.36, 0.084, 0.093, 0.016],
        [-0.217, 0.09, 0.109, 0.0],
        [-0.109, 0.101, 0.123, 0.0],
        [0.027, 0.103, 0.113, 0],
        [0.073, 0.071, 0.084, 0.0],
      ],
      voidBlack,
      54,
      42,
    );
    loft(
      boot,
      [
        [-0.566, 0.003, 0.024, 0.073],
        [-0.517, 0.054, 0.095, 0.042],
        [-0.471, 0.056, 0.073, 0],
        [-0.365, 0.044, 0.057, 0],
        [-0.168, 0.071, 0.092, -0.018],
        [-0.087, 0.072, 0.077, 0],
        [0.035, 0.056, 0.067, 0],
      ],
      carbon,
      54,
      46,
    );
    const ankle = boot.pos.length;
    // Narrow boots, heels and bevelled soles.
    loft(
      boot,
      [
        [-0.571, 0.058, 0.13, 0.051],
        [-0.555, 0.064, 0.137, 0.054],
        [-0.517, 0.062, 0.128, 0.048],
        [-0.486, 0.058, 0.093, 0.006],
        [-0.469, 0.054, 0.071, 0.006],
      ],
      carbon,
      34,
      23,
      0.028,
    );
    loft(
      boot,
      [
        [-0.577, 0.046, 0.048, -0.045],
        [-0.56, 0.048, 0.051, -0.045],
        [-0.521, 0.052, 0.046, -0.045],
      ],
      voidBlack,
      22,
      9,
      0.016,
    );
    for (let k of [-1, 1]) {
      trim(
        boot,
        [
          [0, -0.347, 0.053],
          [k * 0.047, -0.412, 0.059],
          [k * 0.054, -0.469, 0.04],
          [k * 0.041, -0.506, 0.127],
          [0, -0.51, 0.165],
        ],
        slate,
        0.0026,
        0.31,
      );
      trim(
        boot,
        [
          [0, 0.009, 0.066],
          [k * 0.055, -0.063, 0.058],
          [k * 0.056, -0.107, 0.042],
          [k * 0.035, -0.223, 0.052],
          [k * 0.011, -0.317, 0.064],
        ],
        s < 0 ? 0xb1a0c2 : silver,
        0.00115,
        0.47,
      );
      trim(
        leg,
        [
          [k * 0.074, -0.04, 0.099],
          [k * 0.081, -0.187, 0.069],
          [k * 0.071, -0.318, 0.064],
          [k * 0.041, -0.472, 0.098],
        ],
        slate,
        0.002,
        0.31,
      );
    }
    for (let j = ankle; j < boot.pos.length; j += 3) {
      const dy = boot.pos[j + 1] + 0.47,
        dz = boot.pos[j + 2],
        a = s > 0 ? 0.48 : 0.59;
      boot.pos[j + 1] = -0.47 + dy * Math.cos(a) - dz * Math.sin(a);
      boot.pos[j + 2] = dy * Math.sin(a) + dz * Math.cos(a);
    }
    for (let [offset, nn] of boot.patchNormals || [])
      if (offset >= ankle)
        for (let j = 0; j < nn.length; j += 3) {
          const y = nn[j + 1],
            z = nn[j + 2],
            a = s > 0 ? 0.48 : 0.59;
          nn[j + 1] = y * Math.cos(a) - z * Math.sin(a);
          nn[j + 2] = y * Math.sin(a) + z * Math.cos(a);
        }
    for (let i = 0; i < 4; i++)
      drape(part('cloth' + s + '_' + i, 'body', s * (0.125 + i * 0.009), -0.255, 0.133 - i * 0.073), s, i);
  }
  for (let i = 0; i < 4; i++) {
    const f = part('shard' + i, 'body', 0.249, 0.245 - i * 0.081, -0.129 - i * 0.026);
    const L = 1.52 + i * 0.079;
    // Bevels on the four cantilevered vanes pick up the white-hole sun.
    for (let side of [-1, 1])
      surface(
        f,
        7,
        34,
        (u, v) => {
          const span = 0.122 + (L - 0.122) * v;
          const y = 0.004 + 0.014 * v + side * (0.014 + 0.039 * v) * (0.95 + 0.1 * Math.sin(v * 4));
          return [span, y * (0.78 + u * 0.22), -0.189 * v + 0.004 + 0.004 * Math.sin(u * Math.PI)];
        },
        (u) => (u > 0.86 ? 0xd2c8ad : 0x4b4951),
        0.24,
      );
    leaf(
      f,
      [
        [0.141, 0.017, 0],
        [L, 0.053, -0.19],
        [L + 0.091, -0.049, -0.221],
        [0.147, -0.021, 0],
      ],
      0x25252f,
      0x16151f,
      0.017,
    );
    f.line([0.171, 0.014, -0.002], [L, 0.041, -0.187], 0.0014, slate, 'tube', 0.33);
    f.line([0.142, 0.017, 0.002], [L, 0.047, -0.187], 0.0034, shine, 'tube', 1.16);
    f.line([0.146, -0.021, 0], [L + 0.09, -0.048, -0.22], 0.002, ash, 'tube', 0.89);
  }
  const sword = part('blade', 'hand1', 0, -0.409, 0.029);
  // White edge around a narrow, opaque core with a lattice at the hilt.
  // The gripping digits live on the grip pivot. A world-space change
  // in the sword's aim can no longer pull it sideways out of the palm.
  sword.shape('ball',0,.027,-.005,.051,.023,.031,snow);
  for (let i=0;i<4;i++){
    const x=(1.5-i)*.0234;
    stroke(sword,[[x,.031,-.008,.0125],[x,.023,.018,.0122],
      [x,.003,.026,.0115],[x,-.017,.019,.0111],[x,-.024,.001,.0108],
      [x,-.018,-.015,.0096],[x,-.007,-.022,.007],[x,-.005,-.02,.001]],i===3?ash:snow,16,32,.066);
  }
  stroke(sword,[[.027,.027,-.016,.016],[.038,.008,-.024,.015],
    [.033,-.016,-.025,.014],[.016,-.029,-.016,.011],[.009,-.03,-.011,.002]],ash,18,31,.068);
  sword.line([-0.137, 0.0, 0], [0.149, 0.0, 0], 0.013, voidBlack, 'pipe');
  sword.fin([-0.239, 0, 0], [-0.08, 0, 0], 0.032, 0.016, carbon, silver, 0.31, 0.41);
  for (let s of [-1, 1]) {
    // Two open rhombi connected to a perfectly straight taper.
    for (let [x, x1, width] of [
      [0.016, 0.289, 0.071],
      [0.182, 0.408, 0.049],
    ]) {
      const apex = [x + (x1 - x) * 0.44, s * width, 0];
      sword.fin([x, 0, 0], apex, 0.009, 0.009, slate, silver, 0.27, 0.8);
      sword.fin(apex, [x1, 0, 0], 0.011, 0.009, carbon, slate, 0.22, 0.19);
      sword.line([x, 0, 0.007], apex, 0.0023, snow, 'tube', 0.93);
      sword.line(apex, [x1, 0, 0.008], 0.0021, shine, 'tube', 1);
    }
    sword.fin([0.304, 0, 0], [1.553, 0, 0], 0.019, 0.009, silver, snow, 0.68, 0.064);
    sword.line([0.382, s * 0.017, 0.003], [1.571, 0, 0], 0.0035, shine, 'tip', 1.08);
  }
}
