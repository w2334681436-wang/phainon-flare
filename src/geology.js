// A small palette of fractured basalt, generated from six beveled polyhedra.
// Stones are grouped by locality so the camera can cull whole patches at once.
import * as T from 'three';
import { fogCode, haze, illumination } from './shape.js';
function basaltForm(index, detail) {
  const geo = new T.IcosahedronGeometry(1, detail),
    p = geo.attributes.position;
  for (let j = 0; j < p.count; j++) {
    let x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j);
    let radius = 0.87 + 0.086 * Math.sin(3.11 * x + z * 6.34 + index * 1.46) * Math.cos(y * 4.76 - x * 5.11);
    radius += 0.056 * Math.cos(index * 1.73 + x * 8.92 + y * 4.33 + z * 5.23);
    let edge = y + 0.09 * Math.cos(6 * x + index * 0.7) + 0.266 * z;
    x = Math.sign(x) * Math.abs(x) ** 0.758;
    z = Math.sign(z) * Math.abs(z) ** 0.825;
    y -= 0.69 * Math.max(0, edge - 0.38);
    p.setXYZ(j, x * radius, y * radius, z * radius);
  }
  geo.computeVertexNormals();
  return geo;
}
export function lavaBeds(scene, surface) {
  const prefabs = Array.from({ length: 6 }, (_, i) => [0, 1, 2, 3, 4].map((d) => basaltForm(i, d)));
  const mat = new T.ShaderMaterial({
    uniforms: { ...haze, stoneMap: { value: surface } },
    vertexShader: `
   varying vec3 wp,nrm;varying float localY;varying vec3 tint;
   void main(){
    vec4 v=instanceMatrix*vec4(position,1.);
    mat3 m=mat3(instanceMatrix);
    vec3 normalScale=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    nrm=normalize(m*(normal/normalScale));
    wp=v.xyz;
    tint=instanceColor;
    localY=position.y;
    gl_Position=projectionMatrix*viewMatrix*v;
   }`,
    fragmentShader: `
   uniform float time,dawn; uniform sampler2D stoneMap;
   varying vec3 wp,nrm;varying vec3 tint; varying float localY;
   ${fogCode}
   ${illumination}
   void main(){
    vec3 delta=cameraPosition-wp;
    vec3 eye=normalize(delta),N=normalize(nrm);
    vec2 st=(wp.xz+wp.y*vec2(.38,.63))*vec2(.32,.63);
    vec3 mask=texture2D(stoneMap,st).rgb;
    float strata=sin(wp.y*46.+wp.z*10.+wp.x*4.+mask.r*8.5+mask.b*17.);
    float grain=texture2D(stoneMap,st*4.13).r;
    float L=max(0.,dot(N,normalize(vec3(-.42,.78,-.69))));
    vec3 reflection=reflect(-eye,N);
    float glitter=pow(max(0.,dot(reflection,normalize(vec3(.45,.71,-.85)))),19.);
    float edge=pow(1.-clamp(dot(N,eye),.0,1.),3.);
    vec3 rock=tint*(.41+.37*L+.69*grain+.089*strata);
    rock+=vec3(.344,.245,.19)*glitter+vec3(.099,.091,.089)*edge;
    rock*=smoothstep(-.6,.4,localY)*.77+.22;
    rock+=vec3(.352,.116,.036)*pow(mask.g,2.)*(1.-singularity*.87);
    rock+=bounceLight(wp,N,eye)*.49;
    rock+=singularity*vec3(.069,.086,.12)*(.25+.84*L);
    gl_FragColor=vec4(haze(rock,wp,length(delta)),1.);
   }`,
  });
  let groups = new Map();
  const o = new T.Object3D(),
    c = new T.Color();
  function stone(x, y, z, w, h, d, k, rx, ry, rz) {
    const i = Math.floor(x / 18),
      j = Math.floor(z / 18),
      id = i * 53 + j;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push([x, y, z, w, h, d, k, rx, ry, rz]);
  }
  // Keep each stone and its transform. One instance stream per shape and
  // projected size replaces the former 100+ full-detail draws, even in fog.
  const banks = [],
    cells = [],
    frustum = new T.Frustum(),
    vp = new T.Matrix4();
  function attach() {
    const totals = [0, 0, 0, 0, 0, 0];
    for (const [id, list] of groups) totals[Math.abs(id) % 6] += list.length;
    for (let i = 0; i < 6; i++)
      for (let d = 0; d < 5; d++) {
        const mesh = new T.InstancedMesh(prefabs[i][d], mat, totals[i]);
        mesh.setColorAt(0, c);
        mesh.name = 'basalt' + d;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        scene.add(mesh);
        banks.push(mesh);
      }
    for (const [id, list] of groups) {
      const box = new T.Box3(),
        pos = new T.Vector3(),
        all = [];
      for (let [x, y, z, w, h, d, k, rx, ry, rz] of list) {
        o.position.set(x, y, z);
        o.rotation.set(rx, ry, rz);
        o.scale.set(w, h, d);
        o.updateMatrix();
        const size = Math.max(w, h, d) * 1.23;
        c.setHex(k, T.NoColorSpace).multiplyScalar(0.59);
        box.expandByPoint(pos.set(x - size, y - size, z - size));
        box.expandByPoint(pos.set(x + size, y + size, z + size));
        all.push({
          x,
          y,
          z,
          size,
          matrix: Float32Array.from(o.matrix.elements),
          tint: Float32Array.of(c.r, c.g, c.b),
        });
      }
      cells.push({ shell: box.getBoundingSphere(new T.Sphere()), all, first: (Math.abs(id) % 6) * 5 });
    }
    groups.clear();
  }
  function update(cam) {
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const scale = 1 / Math.max(0.21, Math.tan((cam.fov * Math.PI) / 360)),
      p = cam.position;
    for (const b of banks) b.count = 0;
    for (const cell of cells) {
      if (!frustum.intersectsSphere(cell.shell)) continue;
      for (const e of cell.all) {
        const distance = Math.sqrt((p.x - e.x) ** 2 + (p.z - e.z) ** 2 + (p.y - e.y) ** 2);
        const px = (e.size * scale) / distance;
        const d = distance < 8 || px > 0.086 ? 4 : px > 0.04 ? 3 : px > 0.018 ? 2 : px > 0.0065 ? 1 : 0;
        const b = banks[cell.first + d],
          i = b.count++;
        b.instanceMatrix.array.set(e.matrix, 16 * i);
        b.instanceColor.array.set(e.tint, 3 * i);
      }
    }
    for (const b of banks) {
      b.visible = b.count > 0;
      if (!b.visible) continue;
      for (let attr of [b.instanceMatrix, b.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, b.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
  return { stone, attach, update };
}
