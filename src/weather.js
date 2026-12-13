import { softShade } from './shadow.js';
import { fogShader } from './fog.js';
// Light transport used on the basalt flats. First trace the height field, then
// sample the moving actors' orthographic depth at the fragment's light-space UV.
import * as T from 'three';
import { height } from './common.js';
import { haze } from './shape.js';
export const lighting = `
uniform sampler2D topography,mirror;uniform mat4 reflector;uniform float mirrorY;
${softShade}
float top(vec2 p){ return texture2D(topography,((p+110.)*vec2(720./220.,1920./576.)+.5)/vec2(721.,1921.)).r; }
float basaltTrace(vec3 p){
 if(fidelity<1.)return 1.;
 float lengthRay=.19, res=1.;
 for(int i=0;i<44;i++){
  if((i>11 && fidelity<2.)||lengthRay>62.)break;
  vec3 q=p+lengthRay*keyLight;
  float dz=q.y+.078-top(q.xz);
  res=min(res,clamp(8.*dz/lengthRay,.0,1.));
  if(dz<0.)break;
  lengthRay+=fidelity>2.?.117+lengthRay*.097:.27+lengthRay*.147;
 }
 return .39+.61*res;
}
float cavity(vec3 p){
 if(fidelity<1.)return 1.;
 float k=0.;
 for(int i=0;i<6;i++){
  float a=2.39996*float(i);
  float d=.47+.37*float(i);
  k+=clamp((top(p.xz+d*vec2(sin(a),cos(a)))-p.y)/d,0.,1.);
 }
 return 1.-min(.53,k*.18);
}
`;
export function lightRig(scene, renderer) {
  const cam = new T.OrthographicCamera(-40, 40, 40, -40, 1, 183);
  cam.layers.set(1);
  const depthMat = new T.MeshDepthMaterial({ side: T.DoubleSide, depthPacking: T.BasicDepthPacking });
  const pass = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthBuffer: true,
  });
  pass.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const center = new T.Vector3();
  const reflection = new T.WebGLRenderTarget(2, 2, { depthBuffer: true, minFilter: T.LinearFilter });
  const lens = new T.PerspectiveCamera(),
    forward = new T.Vector3(),
    up = new T.Vector3();
  return function (p, q, mode, camera, tracing = true) {
    const detail = q === 1 ? 0 : q === 2 ? 1 : q === 3 ? 3 : 2;
    haze.fidelity.value = !tracing && detail === 3 ? 2 : detail;
    const white = haze.singularity.value,
      dir = haze.keyLight.value;
    dir.set(-0.34 + 0.43 * white, 0.39 + 0.2 * white, -1).normalize();
    const longSide = Math.max(renderer.domElement.width, renderer.domElement.height);
    const width = Math.min(
      Math.max(2048, Math.ceil((longSide * 2.13) / 512) * 512),
      renderer.capabilities.maxTextureSize,
      detail === 3 ? 4096 : detail === 2 ? 2048 : 1024,
    );
    // A disabled depth pass must never bind its old, disposed depth sampler.
    // Some WebGL implementations then allocate storage using its old dimensions.
    const shadowSize=detail ? width : 1;
    if (shadowSize !== pass.width) {
      pass.setSize(shadowSize,shadowSize);
      pass.depthTexture=new T.DepthTexture(shadowSize,shadowSize,T.UnsignedIntType);
    }
    if ((detail === 0 || (!tracing && white < 0.003)) && reflection.width > 2) reflection.setSize(2, 2);
    haze.shadowTexel.value = 1 / width;
    if (detail) {
      center.set(p.x, p.y - 1, p.z);
      if (mode === 'menu') center.set(0, 1, 0);
      cam.position.copy(center).addScaledVector(dir, 88);
      cam.lookAt(center);
      cam.updateMatrixWorld(true);
      haze.lightMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      scene.overrideMaterial = depthMat;
      renderer.setRenderTarget(pass);
      renderer.clear();
      renderer.render(scene, cam);
      scene.overrideMaterial = null;
    }
    haze.actorDepth.value = detail ? pass.depthTexture : null;
    if ((detail === 3 && tracing) || (detail > 0 && white > 0.003)) {
      // A mirror camera renders the sky and articulated bodies. Individual
      // fragments perturb its projected UV by the basalt normal and roughness.
      const level = height(p.x, p.z) - 0.22;
      const w = Math.min(
        detail === 3 ? 1536 : detail === 2 ? 800 : 480,
        Math.max(320, Math.ceil((renderer.domElement.width * 0.79) / 32) * 32),
      );
      reflection.setSize(w, Math.min(1600, Math.ceil(w / camera.aspect)));
      lens.copy(camera);
      lens.layers.set(1);
      lens.layers.enable(2);
      camera.getWorldDirection(forward);
      forward.y = -forward.y;
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      up.y = -up.y;
      lens.up.copy(up);
      lens.position.y = 2 * level - camera.position.y;
      lens.lookAt(forward.add(lens.position));
      lens.updateMatrixWorld(true);
      haze.reflector.value.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse);
      haze.mirrorY.value = level;
      renderer.setRenderTarget(reflection);
      renderer.clear();
      renderer.render(scene, lens);
    }
    haze.mirror.value = reflection.texture;
  };
}
// Stacked world-space billows. Only the outer terrace carries dense smoke.
export function ashBanks(scene) {
  const geometry = new T.PlaneGeometry(1, 1);
  const uniforms = { ...haze };
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
 varying vec2 st;varying vec3 wp;
 void main(){st=uv;wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `uniform float time,dawn;varying vec2 st;varying vec3 wp;
 ${fogShader}
 void main(){
 if(distance(st,vec2(.5))>.5)discard;
 vec2 p=vec2(wp.x*.097+wp.z*.062,wp.y*.17+wp.z*.012);
 float a=vnoise(p+vec2(.064*time,.027*time));
 float d=vnoise(p*2.12+vec2(.7*a-.04*time,.9*a))*.56+.27*vnoise(p*4.33+.03*time)+.17*a;
 float core=1.-smoothstep(.06,.5,length(st-.5));
 float alpha=smoothstep(.09,.62,d)*core*(1.-.85*dawn);
 alpha*=.61*smoothstep(14.,54.,distance(cameraPosition,wp));
 vec3 c=mix(vec3(.018,.021,.03),vec3(.157,.125,.136)+singularity*vec3(.06,.137,.24),smoothstep(.29,.75,d)*st.y);
 c+=vec3(.25,.129,.073)*pow(clamp(d,0.,1.),3.)*(.4+st.y)*(1.-singularity);
 gl_FragColor=vec4(c,alpha);
 }`,
  });
  const mist = new T.InstancedMesh(geometry, mat, 142),
    obj = new T.Object3D();
  for (let i = 0; i < 142; i++) {
    let a = 2.399963 * i,
      r = 56 + (i % 7) * 4.85;
    obj.position.set(r * Math.sin(a), 2.1 + 2.2 * (i % 4), -r * Math.cos(a));
    obj.rotation.y = -a;
    obj.scale.set(23 + (i % 6) * 4.11, 10 + 3.6 * (i % 5), 1);
    if (i >= 96) {
      r = 26 + 17 * Math.sin(i * 4.51) ** 2;
      obj.position.set(r * Math.sin(a), 0.74 + 3.56 * Math.sin(i * 3.3) ** 2, -r * Math.cos(a));
      obj.scale.set(32 + Math.sin(a) * 8, 8.47 + 4.7 * Math.cos(i * 4.15), 1);
    }
    obj.updateMatrix();
    mist.setMatrixAt(i, obj.matrix);
  }
  mist.frustumCulled = false;
  mist.renderOrder = 1;
  scene.add(mist);
  return (t, p) => {
    mist.position.z = p.z;
    mist.position.x = p.x;
    mist.rotation.y = 0.02 * Math.sin(t * 0.18);
    mist.position.y = 0.75 * Math.cos(t * 0.43);
  };
}
