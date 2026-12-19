import * as THREE from 'three';

export interface RimSheenOptions {
  colorHex: number;
  strength?: number;
  power?: number;
}

/**
 * Extends any MeshStandardMaterial or MeshPhysicalMaterial via onBeforeCompile
 * with a crisp view-space Fresnel rim-contrast highlight while keeping full PBR
 * lighting, shadows, and environment reflections intact.
 */
export function applyPbrRimSheen<T extends THREE.MeshStandardMaterial>(
  mat: T,
  opts: RimSheenOptions,
): T {
  const rimColor = new THREE.Color(opts.colorHex);
  const strength = opts.strength ?? 0.34;
  const power = opts.power ?? 2.75;
  const cacheKey = 'vedun_rim_sheen_v1';

  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimColor };
    shader.uniforms.uRimStrength = { value: strength };
    shader.uniforms.uRimPower = { value: power };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 _rimViewDir = normalize(vViewPosition);
float _rimNdotV = clamp(dot(normalize(normal), _rimViewDir), 0.0, 1.0);
float _rimFactor = pow(1.0 - _rimNdotV, uRimPower) * uRimStrength;
gl_FragColor.rgb += uRimColor * _rimFactor;
#include <dithering_fragment>`,
      );
  };
  return mat;
}
