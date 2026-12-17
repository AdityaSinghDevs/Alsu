import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// ALICE drawn as stars on a letter grid (cell 0.7 wide, 1 tall)
const arc = (a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180; return [0.4 + 0.36 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)] })
const LETTERS = [
  { pts: [[0, 0], [0.35, 1], [0.7, 0], [0.16, 0.42], [0.54, 0.42]], edges: [[0, 1], [1, 2], [3, 4]] },
  { pts: [[0.05, 1], [0.05, 0], [0.62, 0]], edges: [[0, 1], [1, 2]] },
  { pts: [[0.12, 1], [0.58, 1], [0.35, 1], [0.35, 0], [0.12, 0], [0.58, 0]], edges: [[0, 2], [2, 1], [2, 3], [4, 3], [3, 5]] },
  { pts: arc(45, 315, 7), edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]] },
  { pts: [[0.62, 1], [0.05, 1], [0.05, 0.5], [0.05, 0], [0.62, 0], [0.48, 0.5]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]] },
]

function build() {
  const pts = [], edges = []
  LETTERS.forEach((L, li) => {
    const base = pts.length
    L.pts.forEach(([x, y]) => pts.push({ x: li * 1.0 + x, y, big: 1 }))
    L.edges.forEach(([a, b]) => { // a small star halfway along every stroke
      const m = pts.length
      pts.push({ x: (pts[base + a].x + pts[base + b].x) / 2, y: (pts[base + a].y + pts[base + b].y) / 2, big: 0.6 })
      edges.push([base + a, m], [m, base + b])
    })
  })
  return { pts, edges }
}
const ease = (x) => x * x * (3 - 2 * x)

function Stars({ pRef }) {
  const { size, gl } = useThree()
  const data = useMemo(() => {
    const { pts, edges } = build()
    const rnd = (a, b) => a + Math.random() * (b - a)
    const N = pts.length, dust = 70
    const total = N + dust
    return {
      pts, edges, N, total,
      from: Array.from({ length: total }, () => [rnd(-1, 1), rnd(-1, 1)]),
      phase: Float32Array.from({ length: total }, () => rnd(0, 6.28)),
      delay: Float32Array.from({ length: total }, (_, i) => (i < N ? Math.random() * 0.45 : 0)),
    }
  }, [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.total * 3), 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(data.total), 1))
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(data.total), 1))
    return g
  }, [data])
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.edges.length * 6), 3))
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(data.edges.length * 2), 1))
    return g
  }, [data])
  const mats = useMemo(() => {
    const px = { value: Math.min(2, gl.getPixelRatio()) }
    return {
      pts: new THREE.ShaderMaterial({
        uniforms: { uPx: px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float aSize; attribute float aAlpha; varying float vA; uniform float uPx; void main(){ vA=aAlpha; gl_PointSize=aSize*uPx; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float core=smoothstep(.35,.0,d); float halo=pow(max(0.,1.-d),2.2)*.55; float a=(core+halo)*vA; gl_FragColor=vec4(mix(vec3(1.,.55,.74),vec3(1.,.96,.98),core)*a,a); }',
      }),
      line: new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA=aAlpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(vec3(1.,.5,.7)*vA*.75,vA*.75); }',
      }),
    }
  }, [gl])
  const sm = useRef(0), t = useRef(0)

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05)
    t.current += d
    sm.current += (pRef.current - sm.current) * Math.min(1, d * 5) // the stars follow her hold smoothly
    const p = sm.current
    const W = size.width, H = size.height
    const lh = Math.min((W * 0.84) / 4.7, 120), cw = lh * 4.7 // letters: height, total width (5 cells of 1.0, last 0.7)
    const ox = -cw / 2, cy = H / 2 - Math.max(H * 0.14, lh / 2 + 24)
    const pos = geo.attributes.position, sz = geo.attributes.aSize, al = geo.attributes.aAlpha
    const loc = new Float32Array(data.N)
    for (let i = 0; i < data.total; i++) {
      const tw = 0.75 + 0.25 * Math.sin(t.current * 2.2 + data.phase[i])
      if (i < data.N) {
        const s = data.pts[i]
        const l = ease(Math.min(1, Math.max(0, (p - data.delay[i] * 0.7) / 0.5)))
        loc[i] = l
        const tx = ox + s.x * lh, ty = cy + (s.y - 0.5) * lh
        const fx = data.from[i][0] * W * 0.5 + Math.sin(t.current * 0.6 + data.phase[i]) * 10
        const fy = data.from[i][1] * H * 0.5 + Math.cos(t.current * 0.5 + data.phase[i]) * 10
        pos.setXYZ(i, fx + (tx - fx) * l, fy + (ty - fy) * l, 0)
        sz.setX(i, (5 + 7 * s.big * (0.5 + 0.5 * l)) * tw * (1 + (p > 0.97 ? 0.6 : 0)))
        al.setX(i, (0.35 + 0.65 * l) * (0.6 + 0.4 * tw))
      } else { // faint dust that stays scattered
        pos.setXYZ(i, data.from[i][0] * W * 0.5 + Math.sin(t.current * 0.3 + data.phase[i]) * 14, data.from[i][1] * H * 0.5, 0)
        sz.setX(i, 2.5 * tw)
        al.setX(i, 0.35 * tw * (1 - p * 0.4))
      }
    }
    const lp = lineGeo.attributes.position, la = lineGeo.attributes.aAlpha
    data.edges.forEach(([a, b], k) => {
      lp.setXYZ(k * 2, pos.getX(a), pos.getY(a), 0); lp.setXYZ(k * 2 + 1, pos.getX(b), pos.getY(b), 0)
      const v = Math.pow(Math.min(loc[a], loc[b]), 3)
      la.setX(k * 2, v); la.setX(k * 2 + 1, v)
    })
    pos.needsUpdate = sz.needsUpdate = al.needsUpdate = lp.needsUpdate = la.needsUpdate = true
  })

  return (
    <>
      <lineSegments geometry={lineGeo} material={mats.line} frustumCulled={false} />
      <points geometry={geo} material={mats.pts} frustumCulled={false} />
    </>
  )
}

export default function Constellation({ pRef }) {
  return (
    <Canvas className="constel" orthographic camera={{ zoom: 1, position: [0, 0, 10] }} dpr={[1, 2]} gl={{ alpha: true }} resize={{ offsetSize: true, scroll: false }}>
      <Stars pRef={pRef} />
    </Canvas>
  )
}
