import * as THREE from 'three';
import type { AbilityId, BladeKind, SignId } from '../core/events';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

const MAX_PARTICLES = 180;
const SLASH_SEGMENTS = 14;
const WATER_RIPPLE_POOL = 10;
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const SLASH_TAPER_LUT = new Float32Array(SLASH_SEGMENTS + 1);
const SLASH_FADE_LUT = new Float32Array(SLASH_SEGMENTS + 1);
for (let s = 0; s <= SLASH_SEGMENTS; s++) {
  const u = s / SLASH_SEGMENTS;
  SLASH_TAPER_LUT[s] = Math.sin(u * Math.PI * 0.85) * 0.65 + u * 0.35;
  SLASH_FADE_LUT[s] = Math.pow(u, 1.35);
}

interface WaterRippleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  baseScale: number;
}

export class VfxPool {
  public readonly group = new THREE.Group();
  private readonly particles: ParticleSlot[] = [];
  private readonly instMesh: THREE.InstancedMesh;
  private readonly slashRibbon: THREE.Mesh;
  private readonly slashGeo: THREE.BufferGeometry;
  private readonly slashPosAttr: THREE.BufferAttribute;
  private readonly slashColAttr: THREE.BufferAttribute;
  private readonly slashMat: THREE.MeshBasicMaterial;
  private readonly makoshShell: THREE.Mesh;
  private readonly velesRing: THREE.Mesh;
  private readonly velesRingMat: THREE.MeshBasicMaterial;
  private readonly senseDome: THREE.Mesh;
  private readonly senseDomeMat: THREE.MeshBasicMaterial;
  private readonly telegraphRings: THREE.Mesh[] = [];
  private readonly telegraphMats: THREE.MeshBasicMaterial[] = [];
  private readonly staggerRings: THREE.Mesh[] = [];
  private readonly staggerMats: THREE.MeshBasicMaterial[] = [];
  private readonly maraRings: THREE.Mesh[] = [];
  private readonly waterRipples: WaterRippleSlot[] = [];
  private readonly targetRing: THREE.Mesh;
  private readonly targetRingMat: THREE.MeshBasicMaterial;
  private readonly counterAura: THREE.Mesh;
  private readonly counterAuraMat: THREE.MeshBasicMaterial;
  private readonly whirlRing: THREE.Mesh;
  private readonly whirlRingMat: THREE.MeshBasicMaterial;
  private readonly ritualRing: THREE.Mesh;
  private readonly ritualRingMat: THREE.MeshBasicMaterial;
  private readonly perunBolt: THREE.Line;
  private readonly perunGeo: THREE.BufferGeometry;
  private readonly perunPosAttr: THREE.BufferAttribute;
  private readonly perunMat: THREE.LineBasicMaterial;
  private readonly perunForkBolt: THREE.Line;
  private readonly perunForkGeo: THREE.BufferGeometry;
  private readonly perunForkPosAttr: THREE.BufferAttribute;
  private readonly perunForkMat: THREE.LineBasicMaterial;
  private readonly riposteRing: THREE.Mesh;
  private readonly riposteRingMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private velesTimer = 0;
  private senseTimer = 0;
  private whirlTimer = 0;
  private ritualTimer = 0;
  private perunTimer = 0;
  private riposteTimer = 0;
  private slashFade = 0;
  private nextSlot = 0;
  private nextRippleSlot = 0;
  private particlesDirty = false;
  private colorsDirty = false;
  private prevTelegraphCount = 0;
  private prevStaggerCount = 0;
  private prevMaraCount = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        size: 0.1,
        r: 1,
        g: 1,
        b: 1,
      });
    }

    const pGeo = new THREE.OctahedronGeometry(0.045, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.geometries.push(pGeo);
    this.materials.push(pMat);
    this.instMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.instMesh.frustumCulled = false;
    this.instMesh.visible = false;
    this.instMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.instMesh.setMatrixAt(i, _dummy.matrix);
      this.instMesh.setColorAt(i, _tmpColor.setRGB(1, 0.7, 0.3));
    }
    this.instMesh.instanceMatrix.needsUpdate = true;
    if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;
    this.group.add(this.instMesh);

    // Dynamic Multi-Segment Tapered Sword Ribbon Slash Trail
    const vertCount = (SLASH_SEGMENTS + 1) * 2;
    const posArr = new Float32Array(vertCount * 3);
    const colArr = new Float32Array(vertCount * 3);
    const indices: number[] = [];
    for (let s = 0; s < SLASH_SEGMENTS; s++) {
      const a = s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.slashGeo = new THREE.BufferGeometry();
    this.slashPosAttr = new THREE.BufferAttribute(posArr, 3);
    this.slashPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.slashColAttr = new THREE.BufferAttribute(colArr, 3);
    this.slashColAttr.setUsage(THREE.DynamicDrawUsage);
    this.slashGeo.setAttribute('position', this.slashPosAttr);
    this.slashGeo.setAttribute('color', this.slashColAttr);
    this.slashGeo.setIndex(indices);
    this.slashMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(this.slashGeo);
    this.materials.push(this.slashMat);
    this.slashRibbon = new THREE.Mesh(this.slashGeo, this.slashMat);
    this.slashRibbon.frustumCulled = false;
    this.slashRibbon.visible = false;
    this.group.add(this.slashRibbon);

    // Makosh Ward Shell
    const wardGeo = new THREE.OctahedronGeometry(1.15, 1);
    const wardMat = new THREE.MeshBasicMaterial({
      color: 0xf2b44c,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.geometries.push(wardGeo);
    this.materials.push(wardMat);
    this.makoshShell = new THREE.Mesh(wardGeo, wardMat);
    this.makoshShell.visible = false;
    this.group.add(this.makoshShell);

    // Veles Radial Shockwave Ring + Inner Harmonic Ring
    const velesGeo = new THREE.RingGeometry(0.7, 1.0, 28);
    velesGeo.rotateX(-Math.PI / 2);
    const velesInnerGeo = new THREE.RingGeometry(0.38, 0.5, 24);
    velesInnerGeo.rotateX(-Math.PI / 2);
    this.velesRingMat = new THREE.MeshBasicMaterial({
      color: 0x72e2f8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(velesGeo, velesInnerGeo);
    this.materials.push(this.velesRingMat);
    this.velesRing = new THREE.Mesh(velesGeo, this.velesRingMat);
    this.velesRing.add(new THREE.Mesh(velesInnerGeo, this.velesRingMat));
    this.velesRing.visible = false;
    this.group.add(this.velesRing);

    // Vedun Sense Pulse Dome
    const senseGeo = new THREE.RingGeometry(0.82, 1.0, 36);
    senseGeo.rotateX(-Math.PI / 2);
    this.senseDomeMat = new THREE.MeshBasicMaterial({
      color: 0xf28c28,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(senseGeo);
    this.materials.push(this.senseDomeMat);
    this.senseDome = new THREE.Mesh(senseGeo, this.senseDomeMat);
    this.senseDome.visible = false;
    this.group.add(this.senseDome);

    // Pooled Creek Water Ripples (Footsteps & Heavy Landings)
    const rippleGeo = new THREE.RingGeometry(0.78, 0.96, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    this.geometries.push(rippleGeo);
    for (let i = 0; i < WATER_RIPPLE_POOL; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0x9ac4cc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const mesh = new THREE.Mesh(rippleGeo, m);
      mesh.visible = false;
      this.group.add(mesh);
      this.waterRipples.push({ mesh, mat: m, active: false, age: 0, life: 0.72, baseScale: 1 });
    }

    // Enemy ground danger telegraph pool (up to 8)
    const teleGeo = new THREE.RingGeometry(0.8, 1.0, 24);
    teleGeo.rotateX(-Math.PI / 2);
    this.geometries.push(teleGeo);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0xd93036,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const ring = new THREE.Mesh(teleGeo, m);
      ring.visible = false;
      this.group.add(ring);
      this.telegraphRings.push(ring);
      this.telegraphMats.push(m);
    }

    // Staggered enemy vulnerability rings (up to 4)
    const stagGeo = new THREE.RingGeometry(0.82, 0.96, 24);
    stagGeo.rotateX(-Math.PI / 2);
    this.geometries.push(stagGeo);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0x62d9b2,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const ring = new THREE.Mesh(stagGeo, m);
      ring.visible = false;
      this.group.add(ring);
      this.staggerRings.push(ring);
      this.staggerMats.push(m);
    }

    // Mara frost traps pool (up to 4)
    const maraGeo = new THREE.RingGeometry(0.85, 1.0, 20);
    maraGeo.rotateX(-Math.PI / 2);
    this.geometries.push(maraGeo);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0x9834c8,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const ring = new THREE.Mesh(maraGeo, m);
      ring.visible = false;
      this.group.add(ring);
      this.maraRings.push(ring);
    }

    // Subtle thin neutral gray target contour on ground
    const tgtGeo = new THREE.RingGeometry(0.76, 0.80, 28);
    tgtGeo.rotateX(-Math.PI / 2);
    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: 0x9aa69e,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(tgtGeo);
    this.materials.push(this.targetRingMat);
    this.targetRing = new THREE.Mesh(tgtGeo, this.targetRingMat);
    this.targetRing.visible = false;
    this.group.add(this.targetRing);

    // Subtle thin gray underfoot contour during Riposte window
    const ctrGeo = new THREE.RingGeometry(0.80, 0.84, 28);
    ctrGeo.rotateX(-Math.PI / 2);
    this.counterAuraMat = new THREE.MeshBasicMaterial({
      color: 0xa4b0a8,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(ctrGeo);
    this.materials.push(this.counterAuraMat);
    this.counterAura = new THREE.Mesh(ctrGeo, this.counterAuraMat);
    this.counterAura.visible = false;
    this.group.add(this.counterAura);

    // Whirlwind 360-degree Blade Tornado Ring
    const whirlGeo = new THREE.RingGeometry(0.68, 1.0, 36);
    whirlGeo.rotateX(-Math.PI / 2);
    this.whirlRingMat = new THREE.MeshBasicMaterial({
      color: 0xbceeff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(whirlGeo);
    this.materials.push(this.whirlRingMat);
    this.whirlRing = new THREE.Mesh(whirlGeo, this.whirlRingMat);
    this.whirlRing.visible = false;
    this.group.add(this.whirlRing);

    // Nav Blood Ritual Crimson Ground Sigil + Inner Ring
    const ritualGeo = new THREE.RingGeometry(0.72, 1.0, 32);
    ritualGeo.rotateX(-Math.PI / 2);
    const ritualInnerGeo = new THREE.RingGeometry(0.42, 0.52, 20);
    ritualInnerGeo.rotateX(-Math.PI / 2);
    this.ritualRingMat = new THREE.MeshBasicMaterial({
      color: 0xe8424a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(ritualGeo, ritualInnerGeo);
    this.materials.push(this.ritualRingMat);
    this.ritualRing = new THREE.Mesh(ritualGeo, this.ritualRingMat);
    this.ritualRing.add(new THREE.Mesh(ritualInnerGeo, this.ritualRingMat));
    this.ritualRing.visible = false;
    this.group.add(this.ritualRing);

    // Perun Chain Lightning Jagged Bolt + Secondary Fork Branch (up to 16 vertices)
    const perunArr = new Float32Array(16 * 3);
    this.perunGeo = new THREE.BufferGeometry();
    this.perunPosAttr = new THREE.BufferAttribute(perunArr, 3);
    this.perunPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.perunGeo.setAttribute('position', this.perunPosAttr);
    this.perunGeo.setDrawRange(0, 0);
    this.perunMat = new THREE.LineBasicMaterial({
      color: 0x9ae8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const perunForkArr = new Float32Array(8 * 3);
    this.perunForkGeo = new THREE.BufferGeometry();
    this.perunForkPosAttr = new THREE.BufferAttribute(perunForkArr, 3);
    this.perunForkPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.perunForkGeo.setAttribute('position', this.perunForkPosAttr);
    this.perunForkGeo.setDrawRange(0, 0);
    this.perunForkMat = new THREE.LineBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    this.geometries.push(this.perunGeo, this.perunForkGeo);
    this.materials.push(this.perunMat, this.perunForkMat);
    this.perunBolt = new THREE.Line(this.perunGeo, this.perunMat);
    this.perunBolt.frustumCulled = false;
    this.perunBolt.visible = false;
    this.perunForkBolt = new THREE.Line(this.perunForkGeo, this.perunForkMat);
    this.perunForkBolt.frustumCulled = false;
    this.perunForkBolt.visible = false;
    this.group.add(this.perunBolt, this.perunForkBolt);

    // Perfect-Evade Riposte Golden-Silver Halo Ring + Inner Pulse Ring
    const ripGeo = new THREE.RingGeometry(0.65, 1.0, 32);
    ripGeo.rotateX(-Math.PI / 2);
    const ripInnerGeo = new THREE.RingGeometry(0.36, 0.46, 24);
    ripInnerGeo.rotateX(-Math.PI / 2);
    this.riposteRingMat = new THREE.MeshBasicMaterial({
      color: 0xf7d06b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometries.push(ripGeo, ripInnerGeo);
    this.materials.push(this.riposteRingMat);
    this.riposteRing = new THREE.Mesh(ripGeo, this.riposteRingMat);
    this.riposteRing.add(new THREE.Mesh(ripInnerGeo, this.riposteRingMat));
    this.riposteRing.visible = false;
    this.group.add(this.riposteRing);
  }

  spawnWaterRipple(x: number, y: number, z: number, scale = 1.0): void {
    const slot = this.waterRipples[this.nextRippleSlot];
    this.nextRippleSlot = (this.nextRippleSlot + 1) % WATER_RIPPLE_POOL;
    slot.active = true;
    slot.age = 0;
    slot.life = 0.72;
    slot.baseScale = scale;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y + 0.025, z);
    slot.mesh.scale.setScalar(0.28 * scale);
    slot.mat.opacity = 0.56;
  }

  spawnBurst(x: number, y: number, z: number, count: number, hexColor: number, speed = 4.2, size = 1.0): void {
    this.particlesDirty = true;
    this.colorsDirty = true;
    this.instMesh.visible = true;
    _tmpColor.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const slotIdx = this.nextSlot;
      const slot = this.particles[slotIdx];
      this.nextSlot = (slotIdx + 1) % MAX_PARTICLES;
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const sp = speed * (0.45 + Math.random() * 0.75);
      slot.active = true;
      slot.x = x;
      slot.y = y + 0.15;
      slot.z = z;
      slot.vx = Math.cos(angle) * sp;
      slot.vy = 1.6 + Math.random() * 3.2;
      slot.vz = Math.sin(angle) * sp;
      slot.age = 0;
      slot.life = 0.28 + Math.random() * 0.26;
      slot.size = size * (0.7 + Math.random() * 0.7);
      slot.r = _tmpColor.r;
      slot.g = _tmpColor.g;
      slot.b = _tmpColor.b;
      this.instMesh.setColorAt(slotIdx, _tmpColor);
    }
  }

  triggerVeles(x: number, y: number, z: number): void {
    this.velesTimer = 0.42;
    this.velesRing.position.set(x, y + 0.2, z);
    this.velesRing.visible = true;
    this.spawnBurst(x, y + 0.7, z, 18, 0x72e2f8, 6.2, 1.15);
  }

  triggerSense(x: number, y: number, z: number): void {
    this.senseTimer = 0.75;
    this.senseDome.position.set(x, y + 0.25, z);
    this.senseDome.visible = true;
  }

  triggerRiposteFlash(x: number, y: number, z: number): void {
    this.riposteTimer = 0.45;
    this.riposteRing.position.set(x, y + 0.22, z);
    this.riposteRing.visible = true;
    this.spawnBurst(x, y + 1.0, z, 20, 0xf7d06b, 5.4, 1.15);
    this.spawnBurst(x, y + 1.25, z, 10, 0xdcf4ff, 4.2, 0.85);
  }

  triggerSignBurst(sign: SignId, x: number, y: number, z: number, yaw = 0): void {
    if (sign === 'veles') {
      this.triggerVeles(x, y, z);
    } else if (sign === 'svarog') {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      this.spawnBurst(x + fx * 1.1, y + 1.05, z + fz * 1.1, 20, 0xf28c28, 5.2, 0.95);
    } else if (sign === 'makosh') {
      this.spawnBurst(x, y + 1.05, z, 14, 0xf2d06b, 3.6, 0.85);
    } else {
      this.spawnBurst(x, y + 0.3, z, 16, 0xb852e8, 4.0, 0.9);
    }
  }

  triggerAbilityVfx(
    ability: AbilityId,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    chainPoints?: [number, number, number][],
  ): void {
    if (ability === 'whirlwind') {
      this.whirlTimer = 0.44;
      this.whirlRing.visible = true;
      this.whirlRing.position.set(x, y + 0.95, z);
      this.spawnBurst(x, y + 0.9, z, 26, 0x9ce2ff, 6.4, 1.05);
    } else if (ability === 'lunge') {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      this.spawnBurst(x + fx * 0.9, y + 0.85, z + fz * 0.9, 18, 0xf2b44c, 5.8, 0.95);
    } else if (ability === 'perun') {
      this.perunTimer = 0.32;
      this.perunBolt.visible = true;
      const pts = chainPoints && chainPoints.length >= 2
        ? chainPoints
        : [
            [x, y + 1.2, z],
            [x + Math.sin(yaw) * 7.5, y + 0.8, z + Math.cos(yaw) * 7.5],
          ];
      const arr = this.perunPosAttr.array as Float32Array;
      let vertCount = 0;
      for (let s = 0; s < pts.length - 1 && vertCount < 13; s++) {
        const a = pts[s];
        const b = pts[s + 1];
        for (let k = 0; k < 3 && vertCount < 15; k++) {
          const t = k / 3;
          const jitter = k === 0 ? 0 : 0.42;
          arr[vertCount * 3] = a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * jitter;
          arr[vertCount * 3 + 1] = a[1] + (b[1] - a[1]) * t + (k === 1 ? 0.35 : (Math.random() - 0.5) * 0.25);
          arr[vertCount * 3 + 2] = a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * jitter;
          vertCount++;
        }
      }
      const last = pts[pts.length - 1];
      if (vertCount < 16) {
        arr[vertCount * 3] = last[0];
        arr[vertCount * 3 + 1] = last[1];
        arr[vertCount * 3 + 2] = last[2];
        vertCount++;
      }
      this.perunPosAttr.needsUpdate = true;
      this.perunGeo.setDrawRange(0, vertCount);
      // Secondary jagged offshoot fork splitting mid-arc
      if (vertCount >= 3) {
        this.perunForkBolt.visible = true;
        const forkArr = this.perunForkPosAttr.array as Float32Array;
        const midIdx = Math.floor(vertCount / 2);
        const mx = arr[midIdx * 3];
        const my = arr[midIdx * 3 + 1];
        const mz = arr[midIdx * 3 + 2];
        const perpX = Math.cos(yaw) * 1.45;
        const perpZ = -Math.sin(yaw) * 1.45;
        for (let f = 0; f < 5; f++) {
          const ft = f / 4;
          forkArr[f * 3] = mx + perpX * ft + (Math.random() - 0.5) * 0.45 * ft;
          forkArr[f * 3 + 1] = my - ft * 0.65 + (Math.random() - 0.5) * 0.25;
          forkArr[f * 3 + 2] = mz + perpZ * ft + (Math.random() - 0.5) * 0.45 * ft;
        }
        this.perunForkPosAttr.needsUpdate = true;
        this.perunForkGeo.setDrawRange(0, 5);
      }
      for (let i = 1; i < pts.length; i++) {
        this.spawnBurst(pts[i][0], pts[i][1], pts[i][2], 14, 0x8be4ff, 5.4, 1.05);
      }
    } else if (ability === 'nav_ritual') {
      this.ritualTimer = 0.52;
      this.ritualRing.visible = true;
      this.ritualRing.position.set(x, y + 0.16, z);
      this.spawnBurst(x, y + 0.7, z, 24, 0xe8424a, 4.8, 1.15);
      this.spawnBurst(x, y + 1.1, z, 12, 0x62d98e, 3.2, 0.9);
    }
  }

  update(opts: {
    dt: number;
    elapsed: number;
    heroX: number;
    heroY: number;
    heroZ: number;
    heroYaw: number;
    blade: BladeKind;
    attackActive: boolean;
    attackHeavy: boolean;
    attackProgress?: number;
    comboIndex?: number;
    shieldActive: boolean;
    counterReady: boolean;
    targetPos: { x: number; y: number; z: number; scale: number; locked: boolean } | null;
    telegraphs: { x: number; y: number; z: number; radius: number; progress: number }[];
    staggers?: { x: number; y: number; z: number; radius: number }[];
    traps: { x: number; y: number; z: number; radius: number }[];
  }): void {
    const {
      dt,
      elapsed,
      heroX,
      heroY,
      heroZ,
      heroYaw,
      blade,
      attackActive,
      attackHeavy,
      attackProgress = 0.5,
      comboIndex = 0,
      shieldActive,
      counterReady,
      targetPos,
      telegraphs,
      staggers = [],
      traps,
    } = opts;

    // Update curved dynamic Sword Ribbon Trail
    if (attackActive) {
      this.slashFade = 1.0;
    } else if (this.slashFade > 0) {
      this.slashFade = Math.max(0, this.slashFade - dt * 6.5);
    }

    if (this.slashFade > 0.02) {
      this.slashRibbon.visible = true;
      this.slashRibbon.position.set(heroX, heroY + 1.06, heroZ);
      this.slashRibbon.rotation.set(0, heroYaw, 0);

      const swingSign = comboIndex % 2 === 0 ? 1 : -1;
      const tilt = attackHeavy ? 0.16 : 0.34 * swingSign;
      const sweepSpan = attackHeavy ? 2.45 : 1.95;
      const sweepOffset = (Math.min(1, Math.max(0, attackProgress)) - 0.5) * 0.45 * swingSign;
      const rInner = attackHeavy ? 1.12 : 1.04;
      const rOuter = attackHeavy ? 2.18 : 1.78;
      _tmpColor.setHex(blade === 'silver' ? 0x9ce2ff : 0xf2b46b);

      const pos = this.slashPosAttr.array as Float32Array;
      const col = this.slashColAttr.array as Float32Array;
      for (let s = 0; s <= SLASH_SEGMENTS; s++) {
        const u = s / SLASH_SEGMENTS;
        const angle = (u - 0.5) * sweepSpan * swingSign + sweepOffset;
        const rOut = rInner + (rOuter - rInner) * SLASH_TAPER_LUT[s];
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const yOff = sinA * tilt;

        const idxIn = s * 2 * 3;
        const idxOut = idxIn + 3;
        pos[idxIn] = sinA * rInner;
        pos[idxIn + 1] = yOff * 0.45;
        pos[idxIn + 2] = cosA * rInner;

        pos[idxOut] = sinA * rOut;
        pos[idxOut + 1] = yOff;
        pos[idxOut + 2] = cosA * rOut;

        const fade = SLASH_FADE_LUT[s] * this.slashFade;
        col[idxIn] = _tmpColor.r * fade * 0.38;
        col[idxIn + 1] = _tmpColor.g * fade * 0.38;
        col[idxIn + 2] = _tmpColor.b * fade * 0.38;

        col[idxOut] = _tmpColor.r * fade * 1.15;
        col[idxOut + 1] = _tmpColor.g * fade * 1.15;
        col[idxOut + 2] = _tmpColor.b * fade * 1.15;
      }
      this.slashPosAttr.needsUpdate = true;
      this.slashColAttr.needsUpdate = true;
      this.slashMat.opacity = 0.92 * this.slashFade;
    } else {
      this.slashRibbon.visible = false;
      this.slashMat.opacity = 0;
    }

    // Update pooled water ripples
    for (let i = 0; i < this.waterRipples.length; i++) {
      const r = this.waterRipples[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = r.age / r.life;
      r.mesh.scale.setScalar((0.28 + p * 1.35) * r.baseScale);
      r.mat.opacity = (1 - p) * (1 - p) * 0.56;
    }

    // Update Makosh shell
    this.makoshShell.visible = shieldActive;
    if (shieldActive) {
      this.makoshShell.position.set(heroX, heroY + 1.05, heroZ);
      this.makoshShell.rotation.y = elapsed * 1.4;
      this.makoshShell.rotation.x = Math.sin(elapsed * 2) * 0.25;
    }

    // Update Veles ring
    if (this.velesTimer > 0) {
      this.velesTimer = Math.max(0, this.velesTimer - dt);
      const t = 1 - this.velesTimer / 0.42;
      this.velesRing.scale.setScalar(0.8 + t * 5.4);
      this.velesRingMat.opacity = (1 - t) * 0.85;
      if (this.velesTimer <= 0) this.velesRing.visible = false;
    }

    // Update Sense pulse
    if (this.senseTimer > 0) {
      this.senseTimer = Math.max(0, this.senseTimer - dt);
      const t = 1 - this.senseTimer / 0.75;
      this.senseDome.scale.setScalar(1.0 + t * 18.0);
      this.senseDomeMat.opacity = (1 - t) * 0.65;
      if (this.senseTimer <= 0) this.senseDome.visible = false;
    }

    // Update Whirlwind blade ring
    if (this.whirlTimer > 0) {
      this.whirlTimer = Math.max(0, this.whirlTimer - dt);
      const t = 1 - this.whirlTimer / 0.44;
      this.whirlRing.position.set(heroX, heroY + 0.95, heroZ);
      this.whirlRing.scale.setScalar(1.1 + t * 2.8);
      this.whirlRing.rotation.z = elapsed * 18;
      this.whirlRingMat.color.setHex(blade === 'silver' ? 0x9ce2ff : 0xf2b46b);
      this.whirlRingMat.opacity = (1 - t) * 0.85;
      if (this.whirlTimer <= 0) this.whirlRing.visible = false;
    }

    // Update Nav Blood Ritual sigil ring
    if (this.ritualTimer > 0) {
      this.ritualTimer = Math.max(0, this.ritualTimer - dt);
      const t = 1 - this.ritualTimer / 0.52;
      this.ritualRing.scale.setScalar(0.9 + t * 4.1);
      this.ritualRing.rotation.z = -elapsed * 4;
      this.ritualRingMat.opacity = (1 - t) * 0.82;
      if (this.ritualTimer <= 0) this.ritualRing.visible = false;
    }

    // Update Perun jagged lightning bolt + fork fade
    if (this.perunTimer > 0) {
      this.perunTimer = Math.max(0, this.perunTimer - dt);
      const pAlpha = Math.min(1, (this.perunTimer / 0.32) * 1.15);
      this.perunMat.opacity = pAlpha;
      this.perunForkMat.opacity = pAlpha * 0.85;
      if (this.perunTimer <= 0) {
        this.perunBolt.visible = false;
        this.perunForkBolt.visible = false;
      }
    }

    // Update Perfect Evade Riposte shock halo
    if (this.riposteTimer > 0) {
      this.riposteTimer = Math.max(0, this.riposteTimer - dt);
      const t = 1 - this.riposteTimer / 0.45;
      this.riposteRing.scale.setScalar(0.85 + t * 3.4);
      this.riposteRingMat.opacity = (1 - t) * 0.88;
      if (this.riposteTimer <= 0) this.riposteRing.visible = false;
    }

    // Telegraph rings — crimson windup turns amber-gold in active Parry/Riposte window (>= 0.55)
    const tgCount = Math.min(telegraphs.length, this.telegraphRings.length);
    for (let i = 0; i < tgCount; i++) {
      const ring = this.telegraphRings[i];
      const tg = telegraphs[i];
      const parryWindow = tg.progress >= 0.55;
      ring.visible = true;
      ring.position.set(tg.x, tg.y + 0.06, tg.z);
      ring.scale.setScalar(tg.radius * (0.45 + 0.55 * tg.progress));
      const mat = this.telegraphMats[i];
      mat.color.setHex(parryWindow ? 0xf2b44c : 0xd93036);
      mat.opacity = parryWindow
        ? 0.56 + Math.sin(elapsed * 24) * 0.16
        : 0.35 + tg.progress * 0.45;
    }
    for (let i = tgCount; i < this.prevTelegraphCount; i++) {
      this.telegraphRings[i].visible = false;
    }
    this.prevTelegraphCount = tgCount;

    // Staggered enemy vulnerability rings
    const stCount = Math.min(staggers.length, this.staggerRings.length);
    for (let i = 0; i < stCount; i++) {
      const ring = this.staggerRings[i];
      const st = staggers[i];
      ring.visible = true;
      ring.position.set(st.x, st.y + 0.07, st.z);
      ring.scale.setScalar(st.radius * (0.94 + Math.sin(elapsed * 9) * 0.08));
      ring.rotation.z = -elapsed * 1.4;
      this.staggerMats[i].opacity = 0.52 + Math.sin(elapsed * 11) * 0.2;
    }
    for (let i = stCount; i < this.prevStaggerCount; i++) {
      this.staggerRings[i].visible = false;
    }
    this.prevStaggerCount = stCount;

    // Mara frost traps
    const trCount = Math.min(traps.length, this.maraRings.length);
    for (let i = 0; i < trCount; i++) {
      const ring = this.maraRings[i];
      const tr = traps[i];
      ring.visible = true;
      ring.position.set(tr.x, tr.y + 0.08, tr.z);
      ring.scale.setScalar(tr.radius);
      ring.rotation.z = elapsed * 0.9;
    }
    for (let i = trCount; i < this.prevMaraCount; i++) {
      this.maraRings[i].visible = false;
    }
    this.prevMaraCount = trCount;

    // Subtle target reticle contour
    if (targetPos) {
      this.targetRing.visible = true;
      this.targetRing.position.set(targetPos.x, targetPos.y + 0.05, targetPos.z);
      this.targetRing.scale.setScalar(targetPos.scale * (1 + Math.sin(elapsed * 4) * 0.03));
      this.targetRingMat.color.setHex(targetPos.locked ? 0xb3bdb7 : 0x8e9992);
      this.targetRingMat.opacity = targetPos.locked ? 0.26 : 0.20;
    } else {
      this.targetRing.visible = false;
    }

    // Subtle underfoot contour when Counter-Riposte is ready
    this.counterAura.visible = counterReady;
    if (counterReady) {
      this.counterAura.position.set(heroX, heroY + 0.05, heroZ);
      this.counterAura.scale.setScalar(1.0 + Math.sin(elapsed * 6) * 0.04);
      this.counterAuraMat.opacity = 0.26;
    }

    // Pooled burst particles — skip inactive slots & dormant frames completely
    if (this.particlesDirty) {
      let anyActive = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          this.instMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        anyActive = true;
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        const s = p.size * (1 - p.age / p.life);
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.scale.setScalar(Math.max(0.01, s));
        _dummy.updateMatrix();
        this.instMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.instMesh.instanceMatrix.needsUpdate = true;
      if (this.colorsDirty && this.instMesh.instanceColor) {
        this.instMesh.instanceColor.needsUpdate = true;
        this.colorsDirty = false;
      }
      this.particlesDirty = anyActive;
      this.instMesh.visible = anyActive;
    }
  }

  dispose(): void {
    this.instMesh.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
