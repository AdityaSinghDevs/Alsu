import { useMemo } from 'react'
import * as THREE from 'three'

// shared motion: where glitter `seed` is at life fraction `age`
const MOTION = /* glsl */ `
  float h(float x) { return fract(sin(x * 91.17) * 43758.5453); }
  vec3 gpos(float seed, float age, vec3 position, vec3 B3, float uTime) {
    vec3 dir = normalize(vec3(h(seed + 2.0) - 0.5, (h(seed + 3.0) - 0.5) * 0.9, h(seed + 4.0) - 0.5) + 1e-4);
    float sp = 3.0 + 7.0 * h(seed + 5.0);
    vec3 o = B3 + vec3(0.0, 0.2, 0.0) + normalize(position + 1e-4) * 0.9 * h(seed + 6.0);
    float ex = 1.0 - pow(1.0 - age, 2.2);
    vec3 p = o + dir * sp * ex * (0.6 + 0.4 * h(seed + 7.0));
    p.y += age * age * (2.5 + 5.0 * h(seed + 8.0)) + ex * 1.2;
    p.x += sin(uTime * 1.3 + seed * 40.0) * 0.25 * age; p.z += cos(uTime * 1.1 + seed * 30.0) * 0.25 * age;
    return p;
  }
  vec3 gcol(float seed) {
    float k = h(seed + 10.0);
    return k < 0.4 ? vec3(1.0, 0.55, 0.8) : k < 0.7 ? vec3(0.75, 0.55, 1.0) : k < 0.9 ? vec3(1.0, 0.88, 0.58) : vec3(1.0);
  }
`
const HEAD = /* glsl */ `uniform float uTime, uGlit, uPx, uGT, uGRamp; uniform vec3 uB3; varying float vA; varying vec3 vC;`

/** Glitter released from the flower during the magic revolve: bursts out, spreads across the whole view and drifts upward, each sparkle with a short streak. */
export default function Glitter({ uniforms, count = 1600, streak = 1 }) {
  const [points, lines] = useMemo(() => {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count)
    for (let i = 0; i < count; i++) { pos.set([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], i * 3); seed[i] = Math.random() }
    const U = () => ({ uTime: uniforms.uTime, uGlit: uniforms.uGlit, uGT: uniforms.uGT, uGRamp: uniforms.uGRamp, uB3: uniforms.uB3, uPx: { value: Math.min(window.devicePixelRatio, 2) } })
    const ageOf = `float life = 3.2 + 2.6 * h(seed + 1.0); float born = h(seed + 20.0) * uGRamp; float gt = uGT - born; float age = mod(max(gt, 0.0), life) / life;`
    const alpha = `float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (8.0 + 10.0 * h(seed + 9.0)) + seed * 80.0), 2.0);
      vA = uGlit * step(0.0, gt) * tw * smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.55, 1.0, age));`

    // sparkles
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: U(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float seed; ${HEAD} ${MOTION}
        void main() {
          ${ageOf}
          vec3 p = gpos(seed, age, position, uB3, uTime);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          ${alpha}
          vC = gcol(seed);
          gl_PointSize = (4.0 + 9.0 * h(seed + 11.0)) * uPx * (9.0 / max(0.5, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; varying vec3 vC;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          float core = smoothstep(0.5, 0.0, r);
          float star = max(smoothstep(0.07, 0.0, abs(c.x)) * smoothstep(0.5, 0.0, abs(c.y)), smoothstep(0.07, 0.0, abs(c.y)) * smoothstep(0.5, 0.0, abs(c.x)));
          float a = (core * core * 0.9 + star * 0.9) * vA;
          if (a < 0.003) discard;
          gl_FragColor = vec4(vC * a * 1.8, 1.0);
        }`,
    })

    // streaks: a short line from where the sparkle is to where it was a moment ago, fading to the tail
    let ln = null
    if (streak > 0) {
      const lp = new Float32Array(count * 6), ls = new Float32Array(count * 2), le = new Float32Array(count * 2)
      for (let i = 0; i < count; i++) { lp.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], i * 6); ls[i * 2] = ls[i * 2 + 1] = seed[i]; le[i * 2] = 0; le[i * 2 + 1] = 1 }
      const lg = new THREE.BufferGeometry()
      lg.setAttribute('position', new THREE.BufferAttribute(lp, 3))
      lg.setAttribute('seed', new THREE.BufferAttribute(ls, 1))
      lg.setAttribute('tail', new THREE.BufferAttribute(le, 1))
      const lm = new THREE.ShaderMaterial({
        uniforms: { ...U(), uStreak: { value: streak } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute float seed, tail; uniform float uStreak; ${HEAD} ${MOTION}
          void main() {
            ${ageOf}
            float back = 0.045 * uStreak * (0.6 + 0.8 * h(seed + 12.0)) * (1.0 - age * 0.6); // fraction of its life the streak trails
            float a2 = max(0.0, age - back * tail);
            vec3 p = gpos(seed, a2, position, uB3, uTime);
            ${alpha}
            vA *= (1.0 - tail) * 0.75;
            vC = gcol(seed);
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `varying float vA; varying vec3 vC;
          void main() { if (vA < 0.003) discard; gl_FragColor = vec4(vC * vA * 1.6, 1.0); }`,
      })
      ln = [lg, lm]
    }
    return [[g, m], ln]
  }, [count, uniforms, streak])
  return (
    <>
      <points geometry={points[0]} material={points[1]} frustumCulled={false} />
      {lines && <lineSegments geometry={lines[0]} material={lines[1]} frustumCulled={false} />}
    </>
  )
}
