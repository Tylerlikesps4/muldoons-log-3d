// Custom WebGL VHS Analog Horror & IR Night-Vision Post-Processing Pass
import * as THREE from '../vendor/three.module.min.js';

const VHS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const VHS_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uGlitch;       // 0..1 intensity (raptor proximity, damage, tape slip)
  uniform float uNightVision;  // 0..1 IR night vision blend
  uniform float uDamage;       // 0..1 red vignette damage flash
  uniform vec2 uResolution;
  varying vec2 vUv;

  float rand(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  vec2 barrelDistort(vec2 uv, float amt) {
    vec2 cc = uv - 0.5;
    float dist = dot(cc, cc);
    return uv + cc * dist * amt;
  }

  void main() {
    // Slight CRT lens curvature
    vec2 uv = barrelDistort(vUv, 0.09);

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.01, 0.01, 0.01, 1.0);
      return;
    }

    // VHS horizontal tracking wave & head-switching noise at bottom
    float trackBar = smoothstep(0.92, 1.0, sin(uv.y * 5.0 - uTime * 1.4));
    float jitter = (rand(vec2(floor(uv.y * 220.0), floor(uTime * 24.0))) - 0.5);
    float glitchShift = jitter * (0.0018 + uGlitch * 0.032) * (0.35 + trackBar * 2.4);

    // Bottom VHS head-switching tear
    if (uv.y < 0.035) {
      glitchShift += (rand(vec2(uv.y * 50.0, uTime)) - 0.5) * 0.025;
    }

    vec2 sampleUv = vec2(clamp(uv.x + glitchShift, 0.001, 0.999), uv.y);

    // Chromatic aberration (classic VHS chroma smear)
    float chroma = 0.0022 + uGlitch * 0.011 + trackBar * 0.003;
    float r = texture2D(tDiffuse, sampleUv + vec2(chroma, 0.0)).r;
    float g = texture2D(tDiffuse, sampleUv).g;
    float b = texture2D(tDiffuse, sampleUv - vec2(chroma, 0.0008)).b;
    vec3 col = vec3(r, g, b);

    // Slight VHS color bleed / warm-cool analog crush
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, 0.86);
    col = pow(max(col, vec3(0.0)), vec3(0.95));

    // Sony Handycam 1991 IR Night-Vision mode
    if (uNightVision > 0.01) {
      float nvLuma = pow(clamp(luma * 2.55 + 0.06, 0.0, 1.0), 0.78);
      // Slight bloom lift for bright glowing raptor eyes & beacons
      float hot = smoothstep(0.55, 1.0, luma) * 0.45;
      vec3 nvCol = vec3(nvLuma * 0.24 + hot * 0.55, nvLuma * 1.08 + hot * 0.45, nvLuma * 0.34 + hot * 0.4);
      col = mix(col, nvCol, uNightVision);
    }

    // Subtle analog CRT scanlines
    float scan = sin(uv.y * uResolution.y * 1.15) * 0.045;
    col -= scan * (0.65 + uNightVision * 0.5);

    // Rolling faint tracking static band
    float band = smoothstep(0.985, 1.0, sin(uv.y * 2.5 + uTime * 0.85));
    float grain = (rand(uv * uResolution * 0.35 + fract(uTime * 17.3)) - 0.5);
    col += grain * (0.055 + uGlitch * 0.16 + uNightVision * 0.05 + band * 0.14);

    // Damage crimson blood/tape flash
    if (uDamage > 0.001) {
      float edge = smoothstep(0.22, 0.78, length(uv - 0.5));
      col = mix(col, vec3(0.75, 0.03, 0.02), uDamage * (0.35 + edge * 0.55));
    }

    // Camcorder vignette
    float vig = 1.0 - smoothstep(0.42, 0.92, length(uv - 0.5) * 1.18);
    col *= mix(0.42, 1.0, vig);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export class VHSPostProcessor {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    // Slightly reduced internal VHS resolution scale for crisp analog feel + fast mobile FPS
    this.scale = 0.82;
    this.rt = new THREE.WebGLRenderTarget(
      Math.max(320, Math.floor(width * this.scale)),
      Math.max(200, Math.floor(height * this.scale)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      }
    );

    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        uTime: { value: 0 },
        uGlitch: { value: 0 },
        uNightVision: { value: 0 },
        uDamage: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
      },
      vertexShader: VHS_VERTEX,
      fragmentShader: VHS_FRAGMENT,
      depthWrite: false,
      depthTest: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quadScene.add(quad);
  }

  resize(width, height) {
    this.rt.setSize(
      Math.max(320, Math.floor(width * this.scale)),
      Math.max(200, Math.floor(height * this.scale))
    );
    this.material.uniforms.uResolution.value.set(width, height);
  }

  render(scene, camera, time, glitch, nightVision, damage) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uGlitch.value = glitch;
    this.material.uniforms.uNightVision.value = nightVision;
    this.material.uniforms.uDamage.value = damage;

    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.orthoCamera);
  }
}
