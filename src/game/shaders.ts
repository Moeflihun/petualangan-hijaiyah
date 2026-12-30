import * as THREE from 'three';

export interface WorldShaderUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uWindStrength: { value: number };
  uSkyZenith: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
}

export function createWorldShaderUniforms(): WorldShaderUniforms {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    uWindStrength: { value: 1.0 },
    uSkyZenith: { value: new THREE.Color('#1d8cf8') },
    uSkyHorizon: { value: new THREE.Color('#d8f3ff') },
    uFogColor: { value: new THREE.Color('#cfefff') },
    uFogDensity: { value: 0.0085 },
  };
}

// ---------- 1. Rayleigh & Mie Atmospheric Scattering Sky Dome ----------

export function createSkyDomeMesh(uniforms: WorldShaderUniforms): THREE.Mesh {
  const geo = new THREE.SphereGeometry(235, 32, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: uniforms.uSunDir,
      uSkyZenith: uniforms.uSkyZenith,
      uSkyHorizon: uniforms.uSkyHorizon,
      uTime: uniforms.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sun = normalize(uSunDir);
        float elev = clamp(dir.y, -0.25, 1.0);

        float ePos = max(elev, 0.0);
        float rayleigh = sqrt(ePos);
        vec3 sky = mix(uSkyHorizon, uSkyZenith, rayleigh);

        // Warm golden horizon haze belt near sea level
        float horizonGlow = exp(-abs(elev) * 6.2);
        vec3 warmBelt = vec3(1.0, 0.92, 0.76);
        sky = mix(sky, warmBelt, horizonGlow * 0.44);

        if (elev < 0.0) {
          vec3 seaMist = vec3(0.42, 0.80, 0.91);
          sky = mix(warmBelt * 0.95, seaMist, clamp(-elev * 5.2, 0.0, 1.0));
        }

        // Fast Mie halo & calibrated sun disc for subtle bloom without blowing out sky
        float mu = max(dot(dir, sun), 0.0);
        float mu2 = mu * mu;
        float mu4 = mu2 * mu2;
        float mieWide = mu4 * 0.22;
        float mu8 = mu4 * mu4;
        float mu16 = mu8 * mu8;
        float mieTight = mu16 * mu16 * 0.45;
        float sunDisc = smoothstep(0.9965, 0.9988, mu);
        sky += vec3(1.0, 0.86, 0.56) * (mieWide + mieTight);
        sky += vec3(1.18, 1.08, 0.84) * sunDisc;

        // Subtle high-altitude cirrus veil
        if (elev > 0.1) {
          vec2 cuv = dir.xz / (elev + 0.28) * 1.8 + vec2(uTime * 0.008, uTime * 0.003);
          float streak = sin(cuv.x * 3.1 + cuv.y * 1.4) * sin(cuv.y * 4.2 + cuv.x * 1.1);
          float veil = smoothstep(0.38, 0.9, streak) * smoothstep(0.1, 0.35, elev) * 0.13;
          sky = mix(sky, vec3(0.96, 0.97, 0.95), veil);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

// ---------- 2. Volumetric Layered Cloud Dome Shader ----------

export function createVolumetricCloudDome(uniforms: WorldShaderUniforms): THREE.Mesh {
  const geo = new THREE.SphereGeometry(195, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: uniforms.uTime,
      uSunDir: uniforms.uSunDir,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      // Fast sin-free ALU hash for smooth mobile & laptop frame rates
      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm2(vec2 p) {
        float v = 0.62 * noise(p);
        p = vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * 2.08;
        v += 0.38 * noise(p);
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        if (d.y < 0.06) discard;

        vec2 p = d.xz / (d.y + 0.24) * 1.45;
        vec2 drift = p + vec2(uTime * 0.016, uTime * 0.008);

        float n1 = fbm2(drift);
        float n2 = noise(p * 1.9 + vec2(-uTime * 0.011, uTime * 0.014));
        float density = smoothstep(0.45, 0.77, n1 * 0.76 + n2 * 0.34);
        if (density < 0.02) discard;

        vec3 sunDir = normalize(uSunDir);
        vec2 sunStep = normalize(sunDir.xz + vec2(0.001)) * 0.14;
        float nSun = fbm2(drift + sunStep);
        float lit = clamp((n1 - nSun) * 2.3 + 0.62, 0.0, 1.0);

        float sa = max(dot(d, sunDir), 0.0);
        float sa2 = sa * sa;
        float sunAlign = sa2 * sa2;
        vec3 shadowCol = vec3(0.73, 0.84, 0.94);
        vec3 brightCol = vec3(0.96, 0.95, 0.91);
        vec3 rimCol = vec3(0.98, 0.86, 0.62);
        vec3 col = mix(shadowCol, brightCol, lit) + rimCol * sunAlign * 0.22 * (1.0 - lit * 0.3);

        float horizonFade = smoothstep(0.06, 0.28, d.y);
        float alpha = density * horizonFade * 0.84;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -8;
  return mesh;
}

// ---------- 3. Volumetric Billboarding Cloud Puffs ----------

export function createVolumetricCloudPuffMaterial(
  uniforms: WorldShaderUniforms,
  softTex: THREE.CanvasTexture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: softTex },
      uSunDir: uniforms.uSunDir,
      uTime: uniforms.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      void main() {
        float tex = texture2D(uMap, vUv).a;
        vec3 col = mix(vec3(0.82, 0.89, 0.96), vec3(0.97, 0.96, 0.92), smoothstep(0.15, 0.85, vUv.y));
        gl_FragColor = vec4(col, tex * 0.68);
      }
    `,
  });
}

// ---------- 4. Planar-Reflected Water Shader with Animated Dual Normal Maps & Height Fog ----------

export interface WaterShaderMaterial extends THREE.ShaderMaterial {
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSkyHorizon: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uIslandRadius: { value: number };
    uPlayableRadius: { value: number };
    uNormalMapA: { value: THREE.DataTexture };
    uNormalMapB: { value: THREE.DataTexture };
    uReflectionTex: { value: THREE.Texture | null };
    uReflectionMatrix: { value: THREE.Matrix4 };
    uHasReflection: { value: number };
  };
}

export function createWaterShaderMaterial(
  uniforms: WorldShaderUniforms,
  islandRadius: number,
  playableRadius: number,
  normalMapA: THREE.DataTexture,
  normalMapB: THREE.DataTexture,
): WaterShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: uniforms.uTime,
      uSunDir: uniforms.uSunDir,
      uSkyHorizon: uniforms.uSkyHorizon,
      uFogColor: uniforms.uFogColor,
      uIslandRadius: { value: islandRadius },
      uPlayableRadius: { value: playableRadius },
      uNormalMapA: { value: normalMapA },
      uNormalMapB: { value: normalMapB },
      uReflectionTex: { value: null },
      uReflectionMatrix: { value: new THREE.Matrix4() },
      uHasReflection: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform mat4 uReflectionMatrix;
      varying vec3 vWorldPos;
      varying vec4 vReflectCoord;
      varying float vWave;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        float w1 = sin(world.x * 0.28 + uTime * 1.45) * cos(world.z * 0.22 - uTime * 1.15);
        float w2 = sin(world.z * 0.65 - uTime * 2.2 + world.x * 0.35) * 0.45;
        float w3 = cos((world.x - world.z) * 0.42 + uTime * 1.8) * 0.35;
        float wave = (w1 + w2 + w3) * 0.075;
        world.y += wave;
        vWave = wave;
        vWorldPos = world.xyz;
        vReflectCoord = uReflectionMatrix * vec4(world.x, -0.2, world.z, 1.0);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uIslandRadius;
      uniform float uPlayableRadius;
      uniform sampler2D uNormalMapA;
      uniform sampler2D uNormalMapB;
      uniform sampler2D uReflectionTex;
      uniform float uHasReflection;
      varying vec3 vWorldPos;
      varying vec4 vReflectCoord;
      varying float vWave;

      float riverCenterX(float z) {
        return sin(z * 0.085) * 4.8 + cos(z * 0.04) * 1.1;
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float distFromCenter = length(xz);

        // Two opposing scrolling & blended procedural normal maps for lively sparkling water!
        vec2 uvA = xz * 0.072 + vec2(uTime * 0.032, -uTime * 0.056);
        vec2 uvB = xz * 0.115 + vec2(-uTime * 0.042, uTime * 0.038);
        vec3 nA = texture2D(uNormalMapA, uvA).xyz * 2.0 - 1.0;
        vec3 nB = texture2D(uNormalMapB, uvB).xyz * 2.0 - 1.0;
        vec3 N = normalize(vec3((nA.x + nB.x) * 0.36, 1.0, (nA.y + nB.y) * 0.36));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float nv = 1.0 - max(dot(N, V), 0.0);
        float fresnel = nv * nv * nv;
        float nh = max(dot(N, H), 0.0);
        float nh2 = nh * nh;
        float nh4 = nh2 * nh2;
        float nh8 = nh4 * nh4;
        float nh16 = nh8 * nh8;
        float spec = nh16 * nh16 * nh16 * nh16 * 1.1;

        // Animated underwater caustic shimmer
        float c1 = sin(xz.x * 1.35 + nA.x * 2.8 + uTime * 1.7);
        float c2 = cos(xz.y * 1.55 + nB.y * 2.6 - uTime * 1.9);
        float caustics = smoothstep(0.42, 0.96, (c1 + c2) * 0.5) * 0.25;

        // River detection & soft shoreline foam
        float rDist = abs(xz.x - riverCenterX(xz.y));
        bool inIsland = distFromCenter < uIslandRadius;
        float shoreFoam = 0.0;
        if (inIsland && xz.y > -20.5) {
          float bankEdge = 1.0 - smoothstep(1.2, 2.35, rDist);
          float foamWave = sin(xz.y * 2.6 - uTime * 3.1 + nA.x * 3.0) * 0.5 + 0.5;
          shoreFoam = max(shoreFoam, smoothstep(1.65, 2.32, rDist) * (0.45 + 0.55 * foamWave) * 0.72);
          caustics += bankEdge * 0.14;
        }
        float beachFoam = smoothstep(uPlayableRadius - 0.8, uPlayableRadius + 1.8, distFromCenter) *
                          (1.0 - smoothstep(uIslandRadius - 1.2, uIslandRadius + 3.2, distFromCenter));
        float surf = sin(distFromCenter * 1.8 - uTime * 2.4 + nB.x * 2.2) * 0.5 + 0.5;
        shoreFoam = max(shoreFoam, beachFoam * smoothstep(0.28, 0.85, surf) * 0.65);

        vec3 deepCol = vec3(0.03, 0.42, 0.66);
        vec3 shallowCol = vec3(0.10, 0.76, 0.86);
        float shallowMask = inIsland ? 0.94 : 1.0 - smoothstep(uIslandRadius - 2.0, uIslandRadius + 46.0, distFromCenter);
        vec3 waterCol = mix(deepCol, shallowCol, shallowMask);

        // Planar mirror reflection perturbed cleanly by scrolling water normals!
        vec3 reflCol = uSkyHorizon * 1.0;
        if (uHasReflection > 0.5 && vReflectCoord.w > 0.01) {
          vec2 projUv = vReflectCoord.xy / vReflectCoord.w;
          projUv += N.xz * 0.055;
          projUv = clamp(projUv, vec2(0.015), vec2(0.985));
          reflCol = texture2D(uReflectionTex, projUv).rgb;
        }

        // Fresnel blend: clearer near steep viewing angles / shorelines, richer mirror at grazing angles
        float reflStrength = clamp(0.14 + fresnel * 0.72, 0.0, 0.78);
        if (inIsland) {
          reflStrength *= (1.0 - shoreFoam * 0.65);
        }
        waterCol = mix(waterCol, reflCol, reflStrength);
        waterCol += vec3(0.45, 0.92, 0.98) * caustics;
        waterCol += vec3(1.0, 0.92, 0.68) * spec;
        waterCol = mix(waterCol, vec3(0.92, 0.96, 0.98), clamp(shoreFoam, 0.0, 0.82));

        // Height-based + directional Mie volumetric horizon haze
        float fogDist = length(cameraPosition - vWorldPos);
        float sg = max(dot(-V, L), 0.0);
        float sg2 = sg * sg;
        float sunGlow = sg2 * sg2 * 0.16;
        vec3 hazeColor = mix(uFogColor, vec3(1.0, 0.91, 0.72), sunGlow);
        float fogFactor = smoothstep(66.0, 215.0, fogDist);
        waterCol = mix(waterCol, hazeColor, fogFactor);

        float alpha = inIsland ? 0.8 + shoreFoam * 0.18 : 0.94;
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  }) as WaterShaderMaterial;
}

// ---------- 5. Wind Sway + Subsurface Scattering (SSS) + Height-Based Volumetric Fog ----------

export interface FoliageSssOptions {
  windStrength?: number;
  heightScale?: number;
  sssColor?: number;
  sssStrength?: number;
}

export function applyWindDisplacement(
  mat: THREE.MeshStandardMaterial,
  uniforms: WorldShaderUniforms,
  strength = 0.22,
  heightScale = 1.0,
): THREE.MeshStandardMaterial {
  return applyFoliageSssShader(mat, uniforms, {
    windStrength: strength,
    heightScale,
    sssColor: 0xb7f268,
    sssStrength: 0.38,
  });
}

export function applyFoliageSssShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: WorldShaderUniforms,
  opts: FoliageSssOptions = {},
): THREE.MeshStandardMaterial {
  const strength = opts.windStrength ?? 0;
  const heightScale = opts.heightScale ?? 1.0;
  const sssColor = new THREE.Color(opts.sssColor ?? 0xb8f06a);
  const sssStrength = opts.sssStrength ?? 0.34;
  const key = `sss_${strength.toFixed(2)}_${heightScale.toFixed(2)}_${sssColor.getHexString()}_${sssStrength.toFixed(2)}`;

  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssStrength = { value: sssStrength };
    shader.uniforms.uFogColor = uniforms.uFogColor;

    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindStrength;\nvarying vec3 vWorldPosSss;\nvarying vec3 vWorldNormSss;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      vec4 wPosSss = modelMatrix * vec4(transformed, 1.0);
      vec3 wNormSss = normalize(mat3(modelMatrix) * objectNormal);
      #ifdef USE_INSTANCING
        wPosSss = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        wNormSss = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
      #endif
      ${
        strength > 0
          ? `
      float hFactor = clamp(max(position.y, length(position.xz) * 0.42) * ${heightScale.toFixed(3)}, 0.0, 1.6);
      float sway = sin(uTime * 1.9 + wPosSss.x * 0.28 + wPosSss.z * 0.22) +
                   0.42 * cos(uTime * 3.1 + wPosSss.z * 0.45);
      transformed.x += sway * hFactor * ${strength.toFixed(4)} * uWindStrength;
      transformed.z += sway * hFactor * ${(strength * 0.65).toFixed(4)} * uWindStrength;
      `
          : ''
      }
      vWorldPosSss = wPosSss.xyz;
      vWorldNormSss = wNormSss;
      `,
    );

    shader.fragmentShader =
      `uniform vec3 uSunDir;\nuniform vec3 uSssColor;\nuniform float uSssStrength;\nuniform vec3 uFogColor;\nvarying vec3 vWorldPosSss;\nvarying vec3 vWorldNormSss;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      /* glsl */ `
      #include <lights_fragment_end>
      vec3 sssView = normalize(cameraPosition - vWorldPosSss);
      vec3 sssL = normalize(uSunDir);
      vec3 sssN = normalize(vWorldNormSss);
      // Lightweight backlit wrap translucency for leaves & dino frills
      float bl = clamp(dot(sssView, -sssL + sssN * 0.45), 0.0, 1.0);
      float backLight = bl * bl * bl;
      float wr = 1.0 - max(dot(sssN, sssView), 0.0);
      float wrapRim = (wr * wr) * max(0.0, dot(sssN, sssL) * 0.5 + 0.5);
      reflectedLight.directDiffuse += diffuseColor.rgb * uSssColor * (backLight * 0.9 + wrapRim * 0.35) * uSssStrength;
      `,
    );
  };
  return mat;
}

/**
 * Lightweight height-based + sun-tinted volumetric aerial perspective fog for terrain & distant mountains.
 */
export function applyVolumetricHeightFog(
  mat: THREE.MeshStandardMaterial,
  uniforms: WorldShaderUniforms,
  fogFalloff = 0.065,
  nearDist = 42,
  farDist = 175,
): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => `vhfog_${fogFalloff.toFixed(3)}_${nearDist}_${farDist}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uFogColor = uniforms.uFogColor;

    shader.vertexShader = `varying vec3 vWorldPosHF;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      vWorldPosHF = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `,
    );

    shader.fragmentShader =
      `uniform vec3 uSunDir;\nuniform vec3 uFogColor;\nvarying vec3 vWorldPosHF;\n` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      /* glsl */ `
      float hfDist = length(cameraPosition - vWorldPosHF);
      float hfRange = smoothstep(${nearDist.toFixed(1)}, ${farDist.toFixed(1)}, hfDist);
      float hfHeight = exp(-max(0.0, vWorldPosHF.y + 0.8) * ${fogFalloff.toFixed(4)});
      float hfAmt = clamp(hfRange * (0.58 + 0.55 * hfHeight), 0.0, 0.9);
      vec3 hfDir = normalize(vWorldPosHF - cameraPosition);
      float hm = max(dot(hfDir, normalize(uSunDir)), 0.0);
      float hm2 = hm * hm;
      float hfMie = hm2 * hm2 * 0.24;
      vec3 hfCol = mix(uFogColor, vec3(1.0, 0.91, 0.72), hfMie);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, hfCol, hfAmt);
      `,
    );
  };
  return mat;
}

/**
 * Animated scrolling wet-stone sheen near cave mouths & riverbanks.
 */
export function applyWetStoneHighlight(
  mat: THREE.MeshStandardMaterial,
  uniforms: WorldShaderUniforms,
): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => 'wet_stone_sheen';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `varying vec3 vWetPos;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      vWetPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `,
    );
    shader.fragmentShader = `uniform float uTime;\nvarying vec3 vWetPos;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      /* glsl */ `
      #include <roughnessmap_fragment>
      float drip = sin(vWetPos.x * 2.2 + sin(vWetPos.y * 1.4 + uTime * 1.3)) * 0.5 + 0.5;
      float wetBand = smoothstep(2.4, 0.2, vWetPos.y) * smoothstep(0.55, 0.92, drip);
      roughnessFactor = max(0.18, roughnessFactor - wetBand * 0.42);
      `,
    );
  };
  return mat;
}

// ---------- 5b. Subtle GPU Shimmer Aura for Golden Hijaiyah Tokens ----------

export function createCoinAuraParticles(
  uniforms: WorldShaderUniforms,
  softTex: THREE.CanvasTexture,
  accentHex: string,
): THREE.Points {
  const count = 10;
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 1.08 + (i % 3) * 0.22;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = ((i % 4) - 1.5) * 0.35;
    pos[i * 3 + 2] = Math.sin(a) * r;
    phase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  // Calibrated slightly above 1.0 so UnrealBloom catches golden sparkles crisply!
  const c = new THREE.Color(accentHex).lerp(new THREE.Color(0xffe99a), 0.65).multiplyScalar(1.38);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: uniforms.uTime,
      uMap: { value: softTex },
      uColor: { value: c },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        float life = fract(uTime * 0.45 + aPhase * 0.159);
        float ang = aPhase + uTime * 0.85;
        float rad = length(position.xz) * (0.85 + sin(life * 3.14159) * 0.28);
        vec3 p = vec3(cos(ang) * rad, position.y + (life - 0.5) * 1.4, sin(ang) * rad);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(20.0 * (12.0 / max(2.0, -mv.z)), 2.5, 18.0);
        vAlpha = sin(life * 3.14159) * 0.68;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a;
        if (a < 0.05) discard;
        gl_FragColor = vec4(uColor, a * vAlpha);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 2;
  return pts;
}

// ---------- 5c. Volumetric Golden Sunbeams / God-Ray Shafts ----------

export function createSunbeamShafts(
  uniforms: WorldShaderUniforms,
  spots: Array<{ x: number; y: number; z: number; scale?: number }>,
): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1.1, 3.8, 17, 10, 1, true);
  geo.translate(0, 8.5, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: uniforms.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float ed = abs(dot(vNormalV, vViewDir));
        float edge = ed * ed;
        float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float pulse = 0.72 + 0.28 * sin(uTime * 0.7 + vUv.x * 6.283);
        float alpha = edge * vertical * pulse * 0.085;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(1.0, 0.90, 0.58, alpha);
      }
    `,
  });

  spots.forEach((s) => {
    const shaft = new THREE.Mesh(geo, mat);
    shaft.position.set(s.x, s.y - 0.2, s.z);
    // Align gently with sunlit vector (+x, +y, +z)
    shaft.rotation.z = -0.44;
    shaft.rotation.x = 0.26;
    const sc = s.scale ?? 1.0;
    shaft.scale.set(sc, sc, sc);
    shaft.renderOrder = 3;
    group.add(shaft);
  });

  return {
    group,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------- 6. GPU-Driven Ambient Particle Systems ----------

export interface GpuParticlesHandle {
  group: THREE.Group;
  dispose: () => void;
}

export function createAmbientGpuParticles(
  uniforms: WorldShaderUniforms,
  softTex: THREE.CanvasTexture,
  cavePositions: Array<{ x: number; y: number; z: number; entranceAngle: number; crystalHex: number }>,
  bridgePositions: Array<{ x: number; z: number }>,
): GpuParticlesHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // (a) Floating Golden Pollen & Sunlit Dust Motes
  {
    const count = 80;
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 41;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.9 + Math.random() * 6.8;
      pos[i * 3 + 2] = Math.sin(a) * r;
      phase[i] = Math.random() * Math.PI * 2;
      size[i] = 14 + Math.random() * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: uniforms.uTime,
        uMap: { value: softTex },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.45 + aPhase) * 1.4;
          p.y += sin(uTime * 0.65 + aPhase * 1.7) * 0.65;
          p.z += cos(uTime * 0.4 + aPhase * 1.3) * 1.4;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * (18.0 / max(2.0, -mv.z)), 2.0, 26.0);
          vAlpha = 0.34 + 0.34 * sin(uTime * 1.8 + aPhase * 3.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          if (a < 0.03) discard;
          gl_FragColor = vec4(1.08, 0.94, 0.56, a * vAlpha);
        }
      `,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    disposables.push(geo, mat);
  }

  // (b) Sparkling Water Splashes & Droplets along river & beneath bridges
  {
    const count = 44;
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      if (i < 20 && bridgePositions.length > 0) {
        const b = bridgePositions[i % bridgePositions.length];
        pos[i * 3] = b.x + (Math.random() - 0.5) * 4.2;
        pos[i * 3 + 1] = -0.1;
        pos[i * 3 + 2] = b.z + (Math.random() - 0.5) * 4.2;
      } else {
        const rz = -18 + Math.random() * 58;
        const rx = Math.sin(rz * 0.085) * 4.8 + Math.cos(rz * 0.04) * 1.1;
        pos[i * 3] = rx + (Math.random() - 0.5) * 3.4;
        pos[i * 3 + 1] = -0.1;
        pos[i * 3 + 2] = rz;
      }
      phase[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: uniforms.uTime,
        uMap: { value: softTex },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          float life = fract(uTime * 0.72 + aPhase);
          vec3 p = position;
          p.y += sin(life * 3.14159) * 0.95;
          p.z += life * 1.1;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((10.0 + (1.0 - life) * 10.0) * (16.0 / max(2.0, -mv.z)), 2.0, 18.0);
          vAlpha = sin(life * 3.14159) * 0.72;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          if (a < 0.04) discard;
          gl_FragColor = vec4(0.86, 0.98, 1.0, a * vAlpha);
        }
      `,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    disposables.push(geo, mat);
  }

  // (c) Enhanced Cool Volumetric Mist Pooling Inside & Drifting Out of Cave Entrances
  if (cavePositions.length > 0) {
    const perCave = 12;
    const count = cavePositions.length * perCave;
    const pos = new Float32Array(count * 3);
    const dir = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const tmp = new THREE.Color();

    cavePositions.forEach((c, ci) => {
      tmp.setHex(c.crystalHex).lerp(new THREE.Color(0xdcf2ff), 0.7);
      const ex = Math.sin(c.entranceAngle);
      const ez = Math.cos(c.entranceAngle);
      for (let k = 0; k < perCave; k++) {
        const idx = ci * perCave + k;
        const inner = k < 5;
        pos[idx * 3] = c.x + (inner ? (Math.random() - 0.5) * 3.2 : ex * 2.1 + (Math.random() - 0.5) * 3.8);
        pos[idx * 3 + 1] = c.y + 0.35 + Math.random() * 1.85;
        pos[idx * 3 + 2] = c.z + (inner ? (Math.random() - 0.5) * 3.2 : ez * 2.1 + (Math.random() - 0.5) * 3.8);
        dir[idx * 3] = ex * (inner ? 0.6 : 2.1 + Math.random() * 2.2);
        dir[idx * 3 + 1] = 0.18 + Math.random() * 0.5;
        dir[idx * 3 + 2] = ez * (inner ? 0.6 : 2.1 + Math.random() * 2.2);
        color[idx * 3] = tmp.r;
        color[idx * 3 + 1] = tmp.g;
        color[idx * 3 + 2] = tmp.b;
        phase[idx] = Math.random();
      }
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: {
        uTime: uniforms.uTime,
        uMap: { value: softTex },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aDir;
        attribute float aPhase;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float life = fract(uTime * 0.18 + aPhase);
          vec3 p = position + aDir * life;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((30.0 + life * 48.0) * (16.0 / max(3.0, -mv.z)), 10.0, 82.0);
          vColor = color;
          vAlpha = sin(life * 3.14159) * 0.28;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          if (a < 0.02) discard;
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    disposables.push(geo, mat);
  }

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
