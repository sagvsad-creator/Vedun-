import * as THREE from 'three';
import { createRng } from '../core/rng';

export interface AtmosphereParams {
  skyZenith: string;
  skyHorizon: string;
  cloudTint: string;
  sunGlow: string;
  keyDirection: [number, number, number];
  rayColor: string;
  rayOpacity: number;
  moonVisible: boolean;
}

export interface AtmosphereRig {
  group: THREE.Group;
  update(elapsed: number, params: AtmosphereParams): void;
  dispose(): void;
}

const SKY_VERT = `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = `
uniform float uTime;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uCloudTint;
uniform vec3 uSunGlow;
uniform vec3 uSunDir;
uniform float uMoonVisible;
varying vec3 vWorldDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.05 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, 0.0, 1.0);
  // Lift linear sky radiance so overcast clouds & horizon read clearly under ACES Filmic
  vec3 col = mix(uHorizon * 2.15, uZenith * 2.25, pow(h, 0.58));

  vec2 cloudUv = dir.xz / (max(0.1, dir.y + 0.16)) * 1.35 + vec2(uTime * 0.015, uTime * 0.008);
  float n = fbm(cloudUv);
  float clouds = smoothstep(0.32, 0.76, n) * smoothstep(0.01, 0.28, dir.y);
  col = mix(col, uCloudTint * 2.45, clouds * 0.68);

  // Atmospheric Mie scattering halo + low horizon scattering veil
  float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
  float mieScatter = pow(sunDot, 2.4) * 0.34 * (1.0 - h * 0.55);
  float halo = pow(sunDot, 4.0) * 0.85 + pow(sunDot, 22.0) * 1.1;
  col += uSunGlow * (halo + mieScatter) * (1.0 - clouds * 0.38);

  if (uMoonVisible > 0.5) {
    vec3 moonDir = normalize(vec3(-0.48, 0.25, -0.84));
    float dMoon = distance(dir, moonDir);
    float disc = smoothstep(0.044, 0.039, dMoon);
    float cut = smoothstep(0.042, 0.037, distance(dir, normalize(moonDir + vec3(0.02, 0.013, 0.0))));
    float crescent = clamp(disc - cut, 0.0, 1.0);
    float glow = exp(-dMoon * 10.0) * 0.62;
    col += vec3(0.82, 0.92, 1.0) * (crescent * 3.1 + glow);

    // Subtle cold night stars shining through thin cloud breaks
    vec2 starCell = floor(dir.xz / max(0.25, dir.y + 0.15) * 42.0);
    float starRnd = hash(starCell);
    float twinkle = 0.65 + 0.35 * sin(uTime * 2.1 + starRnd * 30.0);
    float starMask = step(0.986, starRnd) * smoothstep(0.15, 0.55, dir.y) * (1.0 - clouds);
    col += vec3(0.75, 0.85, 0.96) * starMask * twinkle * 0.85;
  }

  float horizonVeil = 1.0 - smoothstep(-0.04, 0.24, dir.y);
  float horizonRim = smoothstep(0.24, 0.0, dir.y) * pow(sunDot, 1.8) * 0.26;
  col = mix(col, uHorizon * 1.68 + uSunGlow * (pow(sunDot, 2.0) * 0.18 + horizonRim), horizonVeil);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createAtmosphere(mistSprite: THREE.Texture, seed: number, rayAlpha?: THREE.Texture): AtmosphereRig {
  const rng = createRng(seed ^ 0x3c6ef372);
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Stormy Overcast Slavic Sky Dome
  const skyGeo = new THREE.SphereGeometry(480, 32, 20);
  geometries.push(skyGeo);
  const skyUniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color('#0e1514') },
    uHorizon: { value: new THREE.Color('#2d3c37') },
    uCloudTint: { value: new THREE.Color('#586b65') },
    uSunGlow: { value: new THREE.Color('#8ca69c') },
    uSunDir: { value: new THREE.Vector3(18, 19, 14) },
    uMoonVisible: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  materials.push(skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Ground-Hugging Drifting Mist Ribbons curling around huts & bog
  const mistGeo = new THREE.PlaneGeometry(15, 4.8);
  geometries.push(mistGeo);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistSprite,
    color: 0xb6cbc2,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materials.push(mistMat);

  const MIST_COUNT = 24;
  const mistBaseX = new Float32Array(MIST_COUNT);
  const mistBaseY = new Float32Array(MIST_COUNT);
  const mistBaseZ = new Float32Array(MIST_COUNT);
  const mistRotY = new Float32Array(MIST_COUNT);
  const mistScaleX = new Float32Array(MIST_COUNT);
  const mistScaleY = new Float32Array(MIST_COUNT);
  const mistPhase = new Float32Array(MIST_COUNT);
  const mistSpeed = new Float32Array(MIST_COUNT);
  const mistInstanced = new THREE.InstancedMesh(mistGeo, mistMat, MIST_COUNT);
  mistInstanced.frustumCulled = false;
  mistInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const mistDummy = new THREE.Object3D();
  for (let i = 0; i < MIST_COUNT; i++) {
    mistBaseX[i] = rng.range(-150, 150);
    mistBaseZ[i] = rng.range(-150, 140);
    mistBaseY[i] = rng.range(0.45, 1.35);
    mistRotY[i] = rng.range(-0.6, 0.6);
    mistScaleX[i] = rng.range(0.95, 1.8);
    mistScaleY[i] = rng.range(0.7, 1.25);
    mistPhase[i] = rng.range(0, Math.PI * 2);
    mistSpeed[i] = rng.range(0.18, 0.42);
    mistDummy.position.set(mistBaseX[i], mistBaseY[i], mistBaseZ[i]);
    mistDummy.rotation.set(0, mistRotY[i], 0);
    mistDummy.scale.set(mistScaleX[i], mistScaleY[i], 1);
    mistDummy.updateMatrix();
    mistInstanced.setMatrixAt(i, mistDummy.matrix);
  }
  mistInstanced.instanceMatrix.needsUpdate = true;
  group.add(mistInstanced);

  // 3. Soft Feathered Volumetric Light Shafts angling through canopy (zero hard edges)
  const rayGeo = new THREE.PlaneGeometry(6.8, 22);
  geometries.push(rayGeo);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0x8ba69c,
    alphaMap: rayAlpha ?? mistSprite,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  materials.push(rayMat);

  const raySpecs: Array<[number, number, number, number, number, number]> = [
    [-8, 9.8, -14, -0.34, 0.25, 1.0],
    [3.5, 9.8, -11, -0.32, 0.28, 0.95],
    [11, 9.8, -6, -0.35, 0.22, 1.08],
    [0, 10.6, -54, -0.36, 0.3, 1.25],     // Perun Stone Circle
    [22, 9.6, 18, -0.33, 0.22, 1.1],      // Zbruch Creek Bend
    [-46, 10.4, -76, -0.35, 0.26, 1.18],  // West Oak Ridge
    [58, 10.8, -42, -0.32, 0.24, 1.15],   // Yaga Glade Edge
    [-72, 10.6, 36, -0.34, 0.28, 1.22],   // Flooded Barrow
    [76, 10.2, 62, -0.33, 0.21, 1.14],    // Old Mill Crossing
    [-16, 10.5, 84, -0.36, 0.25, 1.2],    // Southern Pine Clearing
  ];
  const rayInstanced = new THREE.InstancedMesh(rayGeo, rayMat, raySpecs.length);
  const rayDummy = new THREE.Object3D();
  for (let i = 0; i < raySpecs.length; i++) {
    const [rx, ry, rz, rotZ, rotY, sc] = raySpecs[i];
    rayDummy.position.set(rx, ry, rz);
    rayDummy.rotation.set(0, rotY, rotZ);
    rayDummy.scale.set(sc, sc, 1);
    rayDummy.updateMatrix();
    rayInstanced.setMatrixAt(i, rayDummy.matrix);
  }
  rayInstanced.instanceMatrix.needsUpdate = true;
  rayInstanced.frustumCulled = false;
  group.add(rayInstanced);

  // 4. GPU-Animated Floating Spores & Marsh Fireflies (zero CPU loop or buffer uploads!)
  const MOTE_COUNT = 260;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const motePhase = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3] = rng.range(-155, 155);
    motePos[i * 3 + 1] = rng.range(0.35, 5.2);
    motePos[i * 3 + 2] = rng.range(-155, 145);
    motePhase[i] = rng.range(0, Math.PI * 2);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  geometries.push(moteGeo);

  const moteUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0xc2d0c8) },
    uFireflyColor: { value: new THREE.Color(0xf2b44c) },
    uMoonVisible: { value: 0 },
  };
  const moteMat = new THREE.ShaderMaterial({
    uniforms: moteUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying float vPhase;
      void main() {
        vPhase = aPhase;
        vec3 p = position;
        p.x += sin(uTime * 0.42 + aPhase) * 0.72;
        p.y += cos(uTime * 0.58 + aPhase * 1.3) * 0.28;
        p.z += cos(uTime * 0.36 + aPhase * 0.9) * 0.72;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 / max(1.0, -mv.z), 2.0, 6.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uFireflyColor;
      uniform float uMoonVisible;
      varying float vPhase;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = smoothstep(0.5, 0.06, d);
        float core = smoothstep(0.2, 0.02, d);
        float pulse = 0.55 + 0.45 * sin(uTime * 2.2 + vPhase * 3.0);
        float isFirefly = step(4.3, vPhase);
        vec3 c = mix(uColor, uFireflyColor, isFirefly * (0.55 + 0.45 * uMoonVisible));
        c += vec3(0.22, 0.18, 0.1) * core * isFirefly;
        gl_FragColor = vec4(c, (soft * 0.85 + core * 0.35) * pulse * (isFirefly > 0.5 ? 0.78 : 0.42));
      }
    `,
  });
  materials.push(moteMat);
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // 5. Eerie Swamp Will-o'-the-Wisps (Мавки) drifting over the bog creek (1 GPU draw call)
  const WISP_COUNT = 13;
  const wispPos = new Float32Array(WISP_COUNT * 3);
  const wispPhase = new Float32Array(WISP_COUNT);
  for (let i = 0; i < WISP_COUNT; i++) {
    const wz = -46.0 + i * 7.2 + rng.range(-1.2, 1.2);
    const wx = 2.6 + Math.sin(wz * 0.14) * 3.2 + rng.range(-1.8, 1.8);
    wispPos[i * 3] = wx;
    wispPos[i * 3 + 1] = rng.range(0.35, 0.92);
    wispPos[i * 3 + 2] = wz;
    wispPhase[i] = rng.range(0, Math.PI * 2);
  }
  const wispGeo = new THREE.BufferGeometry();
  wispGeo.setAttribute('position', new THREE.BufferAttribute(wispPos, 3));
  wispGeo.setAttribute('aPhase', new THREE.BufferAttribute(wispPhase, 1));
  geometries.push(wispGeo);

  const wispUniforms = {
    uTime: { value: 0 },
    uMoonVisible: { value: 0 },
  };
  const wispMat = new THREE.ShaderMaterial({
    uniforms: wispUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying float vPhase;
      void main() {
        vPhase = aPhase;
        vec3 p = position;
        p.x += sin(uTime * 0.55 + aPhase) * 0.85;
        p.y += sin(uTime * 0.92 + aPhase * 1.7) * 0.24;
        p.z += cos(uTime * 0.48 + aPhase * 1.3) * 0.9;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(68.0 / max(1.2, -mv.z), 5.0, 18.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMoonVisible;
      varying float vPhase;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.22, 0.02, d);
        float halo = smoothstep(0.5, 0.08, d);
        float pulse = 0.62 + 0.38 * sin(uTime * 2.4 + vPhase * 2.0);
        float todGain = mix(0.36, 1.0, uMoonVisible);
        vec3 c = mix(vec3(0.18, 0.78, 0.64), vec3(0.82, 1.0, 0.94), core);
        gl_FragColor = vec4(c, (halo * 0.45 + core * 0.78) * pulse * todGain);
      }
    `,
  });
  materials.push(wispMat);
  const wisps = new THREE.Points(wispGeo, wispMat);
  wisps.frustumCulled = false;
  group.add(wisps);

  let lastSkyZenith = '';
  let lastSkyHorizon = '';
  let lastCloudTint = '';
  let lastSunGlow = '';
  let lastRayColor = '';
  let lastRayOpacity = -1;
  let lastMoonVisible: boolean | null = null;
  let lastKeyX = NaN;
  let lastKeyY = NaN;
  let lastKeyZ = NaN;

  return {
    group,
    update(elapsed, params) {
      skyUniforms.uTime.value = elapsed;
      moteUniforms.uTime.value = elapsed;
      wispUniforms.uTime.value = elapsed;

      if (
        params.skyZenith !== lastSkyZenith ||
        params.skyHorizon !== lastSkyHorizon ||
        params.cloudTint !== lastCloudTint ||
        params.sunGlow !== lastSunGlow ||
        params.rayColor !== lastRayColor ||
        params.rayOpacity !== lastRayOpacity ||
        params.moonVisible !== lastMoonVisible ||
        params.keyDirection[0] !== lastKeyX ||
        params.keyDirection[1] !== lastKeyY ||
        params.keyDirection[2] !== lastKeyZ
      ) {
        lastSkyZenith = params.skyZenith;
        lastSkyHorizon = params.skyHorizon;
        lastCloudTint = params.cloudTint;
        lastSunGlow = params.sunGlow;
        lastRayColor = params.rayColor;
        lastRayOpacity = params.rayOpacity;
        lastMoonVisible = params.moonVisible;
        lastKeyX = params.keyDirection[0];
        lastKeyY = params.keyDirection[1];
        lastKeyZ = params.keyDirection[2];

        skyUniforms.uZenith.value.set(params.skyZenith);
        skyUniforms.uHorizon.value.set(params.skyHorizon);
        skyUniforms.uCloudTint.value.set(params.cloudTint);
        skyUniforms.uSunGlow.value.set(params.sunGlow);
        skyUniforms.uSunDir.value.set(lastKeyX, lastKeyY, lastKeyZ);
        skyUniforms.uMoonVisible.value = params.moonVisible ? 1 : 0;

        moteUniforms.uColor.value.set(params.sunGlow).lerp(skyUniforms.uHorizon.value, 0.3);
        moteUniforms.uMoonVisible.value = params.moonVisible ? 1 : 0;

        wispUniforms.uMoonVisible.value = params.moonVisible ? 1 : 0;

        mistMat.color.set(params.sunGlow).lerp(skyUniforms.uHorizon.value, 0.45);
        rayMat.color.set(params.rayColor);
        rayMat.opacity = params.rayOpacity;
        rayInstanced.visible = params.rayOpacity > 0.005;
      }

      for (let i = 0; i < MIST_COUNT; i++) {
        mistDummy.position.set(
          mistBaseX[i] + Math.sin(elapsed * mistSpeed[i] + mistPhase[i]) * 1.4,
          mistBaseY[i],
          mistBaseZ[i],
        );
        mistDummy.rotation.set(0, mistRotY[i], 0);
        mistDummy.scale.set(mistScaleX[i], mistScaleY[i], 1);
        mistDummy.updateMatrix();
        mistInstanced.setMatrixAt(i, mistDummy.matrix);
      }
      mistInstanced.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mistInstanced.dispose();
      rayInstanced.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
