export interface CloakVerletConfig {
  cols: number;
  rows: number;
  gravity?: number;
  damping?: number;
  constraintIterations?: number;
}

export interface CloakStepInput {
  dt: number;
  elapsed: number;
  moveSpeed: number;
  walkSpeed: number;
  runBlend: number;
  isDashing: boolean;
  isGrounded: boolean;
  vy: number;
  waterDepth: number;
  turnRate: number;
  leanAngle: number;
  windScale?: number;
  swingImpulse?: number;
  gustPhase?: number;
}

interface ConstraintEdge {
  a: number;
  b: number;
  restLen: number;
}

/**
 * Pure TypeScript Verlet cloth solver for the hero's cloak.
 * Zero per-frame heap allocations; writes solved vertex positions directly into a target Float32Array.
 */
export class CloakVerletSim {
  readonly cols: number;
  readonly rows: number;
  readonly vertexCount: number;
  readonly pos: Float32Array;
  readonly prev: Float32Array;
  readonly rest: Float32Array;
  readonly pinned: Uint8Array;

  private readonly edgeA: Uint16Array;
  private readonly edgeB: Uint16Array;
  private readonly edgeRest: Float32Array;
  private readonly colFlutterSin: Float32Array;
  private readonly colFlutterCos: Float32Array;
  private readonly gravity: number;
  private readonly damping: number;
  private readonly iterations: number;

  constructor(restPositions: Float32Array, config: CloakVerletConfig) {
    this.cols = config.cols;
    this.rows = config.rows;
    this.vertexCount = this.cols * this.rows;
    this.gravity = config.gravity ?? 9.4;
    this.damping = config.damping ?? 0.91;
    this.iterations = config.constraintIterations ?? 3;

    this.rest = new Float32Array(restPositions);
    this.pos = new Float32Array(restPositions);
    this.prev = new Float32Array(restPositions);
    this.pinned = new Uint8Array(this.vertexCount);

    // Pin the top shoulder row (row === 0) so the cloak stays anchored to the fur mantle clasps
    for (let c = 0; c < this.cols; c++) {
      this.pinned[c] = 1;
    }

    const edges: ConstraintEdge[] = [];
    const addEdge = (a: number, b: number) => {
      const dx = this.rest[b * 3] - this.rest[a * 3];
      const dy = this.rest[b * 3 + 1] - this.rest[a * 3 + 1];
      const dz = this.rest[b * 3 + 2] - this.rest[a * 3 + 2];
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-5) {
        edges.push({ a, b, restLen: len });
      }
    };

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const idx = r * this.cols + c;
        if (c + 1 < this.cols) addEdge(idx, idx + 1); // Horizontal structural
        if (r + 1 < this.rows) addEdge(idx, idx + this.cols); // Vertical structural
        if (c + 1 < this.cols && r + 1 < this.rows) {
          addEdge(idx, idx + this.cols + 1); // Shear diag 1
          addEdge(idx + 1, idx + this.cols); // Shear diag 2
        }
        if (r + 2 < this.rows) addEdge(idx, idx + this.cols * 2); // Vertical bend stiffness
      }
    }

    this.edgeA = new Uint16Array(edges.length);
    this.edgeB = new Uint16Array(edges.length);
    this.edgeRest = new Float32Array(edges.length);
    for (let i = 0; i < edges.length; i++) {
      this.edgeA[i] = edges[i].a;
      this.edgeB[i] = edges[i].b;
      this.edgeRest[i] = edges[i].restLen;
    }

    this.colFlutterSin = new Float32Array(this.cols);
    this.colFlutterCos = new Float32Array(this.cols);
    for (let c = 0; c < this.cols; c++) {
      this.colFlutterSin[c] = Math.sin(c * 0.75);
      this.colFlutterCos[c] = Math.cos(c * 0.75);
    }
  }

  reset(): void {
    this.pos.set(this.rest);
    this.prev.set(this.rest);
  }

  step(input: CloakStepInput, outPositions?: Float32Array): void {
    const dt = Math.min(0.033, Math.max(0.002, input.dt));
    const dtSq = dt * dt;
    const speedNorm = Math.min(2.4, input.moveSpeed / Math.max(0.5, input.walkSpeed));
    const swimFactor = Math.max(0, Math.min(1, (input.waterDepth - 0.12) / 0.5));
    const swing = Math.max(-2.5, Math.min(2.5, input.swingImpulse ?? 0));
    const swingMag = Math.abs(swing);

    // Local aerodynamic forces: gravity down, backward drag when running/dashing, whip when turning or swinging
    const backwardDrag =
      (input.isDashing ? 11.8 : 1.4 + speedNorm * 4.3 + input.runBlend * 2.9) +
      swimFactor * 3.4 +
      swingMag * 2.4 +
      (!input.isGrounded ? 4.1 : 0);

    const verticalLift =
      (!input.isGrounded ? Math.max(-2.5, Math.min(6.2, -input.vy * 0.65 + 2.3)) : 0) +
      swimFactor * 5.2 +
      swingMag * 1.45;

    const turnWhip = Math.max(-6.8, Math.min(6.8, -input.turnRate * (0.9 + speedNorm * 0.65) + swing * 2.8));
    const wScale = Math.max(0.4, Math.min(2.2, input.windScale ?? 1.0));
    const gust = 0.72 + 0.42 * Math.sin(input.elapsed * 0.52 + (input.gustPhase ?? 0));
    const windBaseX =
      (Math.sin(input.elapsed * 1.45) * 1.15 + Math.cos(input.elapsed * 0.72) * 0.55) * wScale * gust;
    const windBaseZ = -Math.abs(Math.sin(input.elapsed * 2.1)) * (1.2 + speedNorm * 1.8) * wScale * gust;
    const flutterFreq = input.elapsed * (4.2 + speedNorm * 3.8);
    const flutterAmpX = 0.45 + speedNorm * 0.95;
    const flutterAmpZ = 0.35 + speedNorm * 0.8;
    const dragAndWindZ = -(backwardDrag - windBaseZ);
    const leanZ = Math.sin(input.leanAngle) * 1.4;

    const pos = this.pos;
    const prev = this.prev;
    const rest = this.rest;
    const pinned = this.pinned;
    const cols = this.cols;
    const rows = this.rows;
    const invRowSpan = 1 / Math.max(1, rows - 1);
    const damping = this.damping;
    const gravity = this.gravity;

    const colFlutterSin = this.colFlutterSin;
    const colFlutterCos = this.colFlutterCos;

    // 1. Verlet Integration for active (unpinned) cloak vertices
    for (let r = 0; r < rows; r++) {
      const u = r * invRowSpan;
      const uWeight = 0.35 + u * 0.65;
      const rOffset = r * 0.58 + flutterFreq;
      const sinRow = Math.sin(rOffset);
      const cosRow = Math.cos(rOffset);
      const rowTurnWhip = windBaseX + turnWhip * u;
      const rowDragZ = dragAndWindZ * uWeight + leanZ;
      const rowVertLift = -gravity + verticalLift * u;
      const rowFlutterZScale = flutterAmpZ * u;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const i3 = i * 3;
        if (pinned[i]) {
          pos[i3] = rest[i3];
          pos[i3 + 1] = rest[i3 + 1];
          pos[i3 + 2] = rest[i3 + 2];
          prev[i3] = rest[i3];
          prev[i3 + 1] = rest[i3 + 1];
          prev[i3 + 2] = rest[i3 + 2];
          continue;
        }

        const x = pos[i3];
        const y = pos[i3 + 1];
        const z = pos[i3 + 2];

        const vx = (x - prev[i3]) * damping;
        const vy = (y - prev[i3 + 1]) * damping;
        const vz = (z - prev[i3 + 2]) * damping;

        prev[i3] = x;
        prev[i3 + 1] = y;
        prev[i3 + 2] = z;

        const flutter = sinRow * colFlutterCos[c] + cosRow * colFlutterSin[c];
        const ax = (rowTurnWhip + flutter * flutterAmpX) * uWeight + (rest[i3] - x) * 2.4;
        const ay = rowVertLift + (rest[i3 + 1] - y) * 1.1;
        const az = rowDragZ + flutter * rowFlutterZScale;

        pos[i3] = x + vx + ax * dtSq;
        pos[i3 + 1] = y + vy + ay * dtSq;
        pos[i3 + 2] = z + vz + az * dtSq;
      }
    }

    // 2. Structural, Shear & Bend Distance Constraints
    const edgeA = this.edgeA;
    const edgeB = this.edgeB;
    const edgeRest = this.edgeRest;
    const edgeCount = edgeA.length;

    for (let iter = 0; iter < this.iterations; iter++) {
      for (let e = 0; e < edgeCount; e++) {
        const a = edgeA[e];
        const b = edgeB[e];
        const a3 = a * 3;
        const b3 = b * 3;
        const dx = pos[b3] - pos[a3];
        const dy = pos[b3 + 1] - pos[a3 + 1];
        const dz = pos[b3 + 2] - pos[a3 + 2];
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 1e-12) continue;
        const dist = Math.sqrt(distSq);
        const diff = (dist - edgeRest[e]) / dist;
        const pinA = pinned[a] !== 0;
        const pinB = pinned[b] !== 0;

        if (pinA && pinB) continue;
        if (pinA) {
          pos[b3] -= dx * diff;
          pos[b3 + 1] -= dy * diff;
          pos[b3 + 2] -= dz * diff;
        } else if (pinB) {
          pos[a3] += dx * diff;
          pos[a3 + 1] += dy * diff;
          pos[a3 + 2] += dz * diff;
        } else {
          const half = diff * 0.5;
          pos[a3] += dx * half;
          pos[a3 + 1] += dy * half;
          pos[a3 + 2] += dz * half;
          pos[b3] -= dx * half;
          pos[b3 + 1] -= dy * half;
          pos[b3 + 2] -= dz * half;
        }
      }

      // Prevent cloak from clipping forward into backplate, scabbards & upper arms
      for (let r = 1; r < rows; r++) {
        const u = r * invRowSpan;
        const maxBackZ = -0.02 - u * 0.09;
        const rowCheckX = r <= 6;
        for (let c = 0; c < cols; c++) {
          const i3 = (r * cols + c) * 3;
          if (pos[i3 + 2] > maxBackZ) {
            pos[i3 + 2] = maxBackZ;
          }
          if (rowCheckX && pos[i3 + 2] > -0.14) {
            const xVal = pos[i3];
            if (xVal > 0.32) pos[i3] = 0.32;
            else if (xVal < -0.32) pos[i3] = -0.32;
          }
        }
      }
    }

    // 3. Copy only active (non-pinned) rows if target buffer is provided
    if (outPositions) {
      const startFloat = cols * 3;
      const len = pos.length;
      for (let k = startFloat; k < len; k++) {
        outPositions[k] = pos[k];
      }
    }
  }
}
