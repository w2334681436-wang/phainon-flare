// A temporal sampler keeps articulated poses across frame rates. The ghosts
// share the exact Zephyro geometry. They do not cast shadows or take damage.
import * as T from 'three';
import { haze, V } from './shape.js';
import { clamp } from './common.js';

export function echoRig(scene, parts) {
  const material = new T.ShaderMaterial({
    uniforms: { time: haze.time, intensity: haze.intensity, fade: { value: new T.Vector2() } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying vec3 pos,N;varying float k;uniform vec2 fade;
      void main(){
        pos=(instanceMatrix*vec4(position,1.)).xyz;
        N=mat3(instanceMatrix)*normal;
        k=gl_InstanceID==0?fade.x:fade.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `uniform float time,intensity;
     varying float k;varying vec3 pos,N;
     void main(){
      vec3 v=normalize(cameraPosition-pos);
      float rim=pow(1.-abs(dot(normalize(N),v)),1.6);
      float flash=pow(.5+.5*cos(39.*pos.y+time*15.),9.);
      float bleach=.097+rim*.94+flash*.236;
      vec3 tint=mix(vec3(.64,.754,.999),vec3(.99,.912,.777),flash);
      gl_FragColor=vec4(tint,bleach*k*(.47+.53*intensity));
     }`,
  });
  const ghosts = parts.map((part) => {
    const mesh = new T.InstancedMesh(part.mesh.geometry, material, 2);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  });
  const trail = new T.BufferGeometry(),
    segments = 22;
  const points = new T.BufferAttribute(new Float32Array(segments * 6), 3);
  const coord = new T.BufferAttribute(new Float32Array(segments * 4), 2);
  const indices = [];
  for (let i = 1; i < segments; i++) indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  trail.setAttribute('position', points);
  trail.setAttribute('uv', coord);
  trail.setIndex(indices);
  points.setUsage(T.DynamicDrawUsage);
  coord.setUsage(T.DynamicDrawUsage);
  const light = new T.Mesh(
    trail,
    new T.ShaderMaterial({
      uniforms: { time: haze.time, intensity: haze.intensity },
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 edge;
    void main(){edge=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 edge;uniform float time,intensity;
   void main(){
     float x=edge.x,t=edge.y;
     float hair=pow(.5+.5*sin(x*165.+t*2.71+time*8.),11.);
     vec3 tint=mix(vec3(.42,.61,.996),vec3(1.,.98,.85),smoothstep(.38,.91,x));
     float brightness=.21+.22*hair+.725*pow(x,27.)+.26*exp(-abs(x-.82)*68.);
     gl_FragColor=vec4(tint,brightness*x*(1.-t)*(1.-t)*(.51+.49*intensity));
   }`,
    }),
  );
  light.frustumCulled = false;
  light.renderOrder = 2;
  light.visible = false;
  scene.add(light);
  const history = [],
    samples = [];
  let lastActor = null,
    prev = -1,
    next = -1,
    x = 0,
    z = 0;
  const weapon = parts.find((i) => i.name === 'blade');
  return function (a, t) {
    for (const g of ghosts) g.visible = false;
    light.visible = false;
    if (!a || a !== lastActor || a.preview || a.dead || t < prev) {
      history.length = samples.length = 0;
      lastActor = a;
      prev = next = -1;
      if (!a || a.preview || a.dead) return;
    }
    if (t > prev) {
      const warp = prev >= 0 && Math.hypot(a.x - x, a.z - z) > 2.9;
      if (warp) samples.length = 0;
      if (warp || a.drift > 0 || a.dive > 0) next = t + 0.095;
      if (prev < 0 || t - (history[0]?.t ?? -1) > 0.048 || warp) {
        history.unshift({ t, pose: parts.map((i) => i.m.clone()), x: a.x, z: a.z });
        if (history.length > 10) history.pop();
      }
      if (a.clash || a.strike > 0.1 || a.guard || a.tell > 0.68 || a.dive) {
        if (!samples.length || t - samples[0].t > 0.0075) {
          const m = weapon.m;
          samples.unshift({
            t,
            tip: V(1.57, 0, 0).applyMatrix4(m),
            heel: V(0.26, 0, 0).applyMatrix4(m),
          });
        }
      }
      x = a.x;
      z = a.z;
      prev = t;
    }
    let draw = 0;
    if (next + 0.21 > t) {
      for (const age of [0.083, 0.196]) {
        const hold = history.find(
          (p) => t - p.t >= age && t - p.t < 0.365 && Math.hypot(p.x - a.x, p.z - a.z) > 0.54,
        );
        if (!hold) continue;
        material.uniforms.fade.value.setComponent(
          draw,
          (draw ? 0.29 : 0.51) * clamp((next + 0.21 - t) * 5.8),
        );
        for (let j = 0; j < parts.length; j++) ghosts[j].setMatrixAt(draw, hold.pose[j]);
        draw++;
      }
      if (draw)
        for (const mesh of ghosts) {
          mesh.visible = true;
          mesh.count = draw;
          mesh.instanceMatrix.needsUpdate = true;
        }
    }
    while (samples.length > segments || (samples.length && t - samples[samples.length - 1].t > 0.174))
      samples.pop();
    if (samples.length < 2) return;
    for (let j = 0; j < samples.length; j++) {
      const s = samples[j],
        u = clamp((t - s.t) / 0.174);
      s.heel.toArray(points.array, j * 6);
      s.tip.toArray(points.array, j * 6 + 3);
      coord.setXY(j * 2, 0, u);
      coord.setXY(j * 2 + 1, 1, u);
    }
    trail.setDrawRange(0, (samples.length - 1) * 6);
    coord.needsUpdate = points.needsUpdate = true;
    light.visible = true;
  };
}
