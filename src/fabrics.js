import * as T from 'three';
import { clamp, seed } from './common.js';
let atlas;
// Packed height, grain, brushed metal and warp/weft. All layers wrap exactly.
export function surfaceAtlas() {
  if (atlas) return atlas;
  const random = seed(83),
    n = 1024,
    img = new Uint8Array(n * n * 4);
  const fields = [8, 32, 128, 256, 512].map((s) => {
    const a = Float32Array.from({ length: s * s }, () => random());
    return (x, y) => {
      x *= s / n;
      y *= s / n;
      let i = x | 0,
        j = y | 0,
        u = x - i,
        v = y - j;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      let k = ((j + 1) % s) * s,
        l = (i + 1) % s;
      j *= s;
      return (1 - v) * ((1 - u) * a[i + j] + u * a[l + j]) + v * ((1 - u) * a[i + k] + u * a[l + k]);
    };
  });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let i = (x + y * n) * 4;
      const a = fields[0](x, y),
        b = fields[1](x, y),
        c = fields[2](x, y),
        d = fields[3](x, y),
        e = fields[4](x, y),
        r = random();
      const wrinkle = Math.abs(0.55 - c * 0.66 - b * 0.34);
      img[i] = 255 * clamp(0.91 - 0.48 * d - 1.5 * wrinkle + 0.09 * e - 0.09 * r + 0.043 * a);
      img[i + 1] = 255 * (0.26 * c + 0.36 * d + 0.18 * r + 0.2 * e);
      let wear = fields[3](x * 0.067 + 30 * a, y),
        scratch = 0.42 * wear + 0.37 * fields[4](x * 0.02, y) + 0.21 * r;
      img[i + 2] = 255 * clamp(scratch + 0.26 * (wear > 0.95) - 0.29 * (wear < 0.038));
      let s = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
      img[i + 3] = 255 * clamp(0.41 + 0.21 * Math.sin(((s ? x : y) * Math.PI) / 2) + 0.19 * r + 0.09 * c);
    }
  atlas = new T.DataTexture(img, n, n, T.RGBAFormat);
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping;
  atlas.generateMipmaps = true;
  atlas.minFilter = T.LinearMipMapLinearFilter;
  atlas.magFilter = T.LinearFilter;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}
export const matter = `
varying vec3 localP;uniform sampler2D craft;
vec3 materialNormal(vec3 N,vec3 p,vec2 st,float power){
  vec3 X=dFdx(p),Y=dFdy(p);
  float h=texture2D(craft,st).r;
  vec3 a=cross(Y,N),b=cross(N,X);
  float det=dot(X,a);
  return normalize(max(abs(det),1e-10)*N-sign(det)*power*(dFdx(h)*a+dFdy(h)*b));
}
float lobe(vec3 n,vec3 eye,vec3 light,float r){
  vec3 h=normalize(light+eye);
  float ah=max(dot(n,h),.0),b=r*r;
  float f=1.+ah*ah*(b-1.);
  return b/(3.14159*f*f)*max(0.,dot(n,light));
}
`;
