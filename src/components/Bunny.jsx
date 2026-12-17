import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { buzz } from '../haptic'

const rnd = (a, b) => a + Math.random() * (b - a)
const ease = (x) => x * x * (3 - 2 * x)

// A little 3D bunny made of soft shapes. It hops across the screen, then keeps hopping around until she taps it.
function Critter({ kind, active, onPlay, onCaught }) {
  const { viewport } = useThree()
  const root = useRef(), body = useRef(), earL = useRef(), earR = useRef(), tail = useRef(), hearts = useRef()
  const S = Math.min(0.62, viewport.width / 7.5)
  const pup = kind === 'puppy'
  const st = useRef({ phase: 'cross', hop: 0, t: 0, pause: 0.2, ax: 0, ay: 0, bx: 0, by: 0, dir: 1, caught: 0, wp: [] })
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: pup ? '#f6d9b0' : '#fff4f7', roughness: 0.75, emissive: pup ? '#ffbf80' : '#ffc2d6', emissiveIntensity: 0.14 }), [pup])
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fffaf6', roughness: 0.75, emissive: '#ffe3ea', emissiveIntensity: 0.12 }), [])
  const brown = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c58a5a', roughness: 0.8, emissive: '#a35b2c', emissiveIntensity: 0.12 }), [])
  const pink = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff9cc0', roughness: 0.55, emissive: '#ff5c93', emissiveIntensity: 0.28 }), [])
  const blush = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff8fb3', roughness: 1, emissive: '#ff6b9a', emissiveIntensity: 0.35, transparent: true, opacity: 0.75 }), [])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d0a14', roughness: 0.15, metalness: 0.2 }), [])
  const shine = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), [])
  const hg = useMemo(() => new THREE.SphereGeometry(0.07, 10, 8), [])

  const init = () => {
    const s = st.current, w = viewport.width / 2
    const n = 4, x0 = -w - 0.6 * S, x1 = w * 0.55
    s.wp = Array.from({ length: n }, (_, i) => [x0 + ((x1 - x0) * (i + 1)) / n, -0.9 * S + (i % 2 ? 0.15 : -0.1) * S])
    s.ax = x0; s.ay = -0.9 * S; s.init = true
    root.current.position.set(s.ax, s.ay, 0)
  }
  const nextHop = () => {
    const s = st.current, w = viewport.width / 2
    s.ax = s.bx; s.ay = s.by; s.t = 0; s.hop++
    if (s.phase === 'cross' && s.wp.length) { [s.bx, s.by] = s.wp.shift() }
    else {
      if (s.phase === 'cross') { s.phase = 'play'; onPlay() }
      s.bx = THREE.MathUtils.clamp(s.ax + rnd(-1.6, 1.6) * S * (Math.random() < 0.5 ? 1 : -1), -w + 0.6 * S, w - 0.6 * S)
      s.by = rnd(-1.5, 0.5) * S
    }
    s.dir = s.bx >= s.ax ? 1 : -1
    s.pause = s.phase === 'cross' ? 0.18 : rnd(0.25, 0.6)
  }

  useFrame((_, dt0) => {
    if (!active || !root.current) return
    const dt = Math.min(dt0, 0.05), s = st.current
    if (!s.init) { init(); s.bx = s.ax; s.by = s.ay; nextHop(); s.pause = 0.3 }
    const D = s.phase === 'cross' ? 0.8 : 0.7
    let sq = 1, y = 0
    if (s.phase === 'caught') {
      s.caught += dt
      const k = s.caught
      root.current.position.y = s.by + Math.abs(Math.sin(k * 5)) * 0.9 * S * Math.max(0, 1 - k / 1.6)
      root.current.rotation.y += dt * 9 * Math.max(0.1, 1 - k / 1.5)
      hearts.current.visible = true
      hearts.current.children.forEach((h, i) => { h.position.set(Math.sin(i * 2.1 + k * 2) * 0.6, 0.5 + ((k * 0.9 + i * 0.25) % 1.6), Math.cos(i * 1.7) * 0.3); h.scale.setScalar(Math.max(0, 1 - ((k * 0.9 + i * 0.25) % 1.6) / 1.6)) })
      if (k > 1.7 && !s.done) { s.done = true; onCaught() }
      return
    }
    if (s.pause > 0) { s.pause -= dt; sq = 0.88 + 0.12 * Math.cos(Math.min(1, (0.3 - s.pause) * 6) * Math.PI) } // crouch before the jump
    else {
      s.t += dt / D
      const p = Math.min(1, s.t)
      root.current.position.x = s.ax + (s.bx - s.ax) * p
      y = 4 * 0.85 * S * p * (1 - p)
      root.current.position.y = s.ay + (s.by - s.ay) * p + y
      sq = 1 + 0.14 * Math.sin(p * Math.PI)
      if (s.t >= 1) nextHop()
    }
    root.current.scale.set(S * s.dir, S, S)
    root.current.rotation.y = 0
    body.current.scale.set(1 / Math.sqrt(sq), sq, 1)
    const fl = Math.sin(Math.min(1, s.t) * Math.PI)
    const T = performance.now() / 1000
    if (pup) { earL.current.rotation.z = fl * 0.55 + Math.sin(T * 6) * 0.05; earR.current.rotation.z = -fl * 0.55 - Math.sin(T * 6) * 0.05; tail.current.rotation.x = Math.sin(T * 14) * 0.6 }
    else { earL.current.rotation.z = 0.28 + fl * 0.5; earR.current.rotation.z = 0.36 + fl * 0.42 }
    body.current.rotation.z = Math.sin(T * 3) * 0.02
  })

  const catchIt = (e) => {
    e.stopPropagation()
    const s = st.current
    if (s.phase !== 'play') return // she can only catch it after it has hopped across a bit
    s.phase = 'caught'; s.caught = 0
    buzz([30, 40, 30, 40, 100])
    root.current.position.set(root.current.position.x, root.current.position.y, 0)
  }

  const eye = (z) => (
    <group position={[0.8, 0.5, z]} rotation={[0, z > 0 ? 0.5 : -0.5, 0]}>
      <mesh material={dark} scale={[0.55, 1.05, 0.9]}><sphereGeometry args={[0.095, 16, 14]} /></mesh>
      <mesh material={shine} position={[0.05, 0.05, 0.03]}><sphereGeometry args={[0.032, 8, 8]} /></mesh>
      <mesh material={shine} position={[0.045, -0.04, -0.02]}><sphereGeometry args={[0.016, 8, 8]} /></mesh>
    </group>
  )
  return (
    <group ref={root} position={[-100, 0, 0]}>
      <group ref={body} position={[0, 0.4, 0]} rotation={[0, -0.5, 0]}>
        {/* chubby little body, big round head */}
        <mesh material={mat} position={[-0.12, 0, 0]} scale={[1.1, 0.88, 0.95]}><sphereGeometry args={[0.4, 24, 18]} /></mesh>
        <mesh material={white} position={[0.08, -0.08, 0]} scale={[0.7, 0.7, 0.7]}><sphereGeometry args={[0.3, 20, 14]} /></mesh>
        <mesh material={mat} position={[0.42, 0.42, 0]} scale={[1.08, 0.95, 1.08]}><sphereGeometry args={[0.46, 28, 22]} /></mesh>
        {eye(0.21)}{eye(-0.21)}
        <mesh material={blush} position={[0.76, 0.3, 0.3]} scale={[0.5, 0.75, 0.3]}><sphereGeometry args={[0.1, 10, 8]} /></mesh>
        <mesh material={blush} position={[0.76, 0.3, -0.3]} scale={[0.5, 0.75, 0.3]}><sphereGeometry args={[0.1, 10, 8]} /></mesh>
        {pup ? (
          <>
            <mesh material={white} position={[0.84, 0.3, 0]} scale={[0.9, 0.7, 1]}><sphereGeometry args={[0.2, 18, 14]} /></mesh>
            <mesh material={dark} position={[1.01, 0.38, 0]} scale={[0.8, 0.6, 1]}><sphereGeometry args={[0.07, 12, 10]} /></mesh>
            <mesh material={pink} position={[0.95, 0.15, 0]} scale={[0.5, 0.2, 0.55]}><sphereGeometry args={[0.15, 12, 10]} /></mesh>
            <group ref={earL} position={[0.3, 0.7, 0.34]}><mesh material={brown} position={[0, -0.2, 0.03]} scale={[0.15, 0.3, 0.1]}><sphereGeometry args={[1, 14, 12]} /></mesh></group>
            <group ref={earR} position={[0.3, 0.7, -0.34]}><mesh material={brown} position={[0, -0.2, -0.03]} scale={[0.15, 0.3, 0.1]}><sphereGeometry args={[1, 14, 12]} /></mesh></group>
            <mesh material={brown} position={[0.2, 0.62, 0.22]} scale={[1.2, 0.9, 0.9]}><sphereGeometry args={[0.1, 10, 8]} /></mesh>
            <group ref={tail} position={[-0.55, 0.12, 0]} rotation={[0, 0, 0.9]}><mesh material={mat} position={[0, 0.16, 0]} scale={[0.1, 0.22, 0.1]}><sphereGeometry args={[1, 12, 10]} /></mesh></group>
          </>
        ) : (
          <>
            <mesh material={pink} position={[0.9, 0.4, 0]} scale={[0.8, 0.65, 1]}><sphereGeometry args={[0.05, 10, 8]} /></mesh>
            <group ref={earL} position={[0.3, 0.8, 0.17]} rotation={[0, 0, 0.28]}>
              <mesh material={mat} position={[0, 0.36, 0]} scale={[0.12, 0.46, 0.08]}><sphereGeometry args={[1, 16, 12]} /></mesh>
              <mesh material={pink} position={[0.01, 0.34, 0.05]} scale={[0.06, 0.34, 0.03]}><sphereGeometry args={[1, 12, 8]} /></mesh>
            </group>
            <group ref={earR} position={[0.3, 0.8, -0.17]} rotation={[0, 0, 0.36]}>
              <mesh material={mat} position={[0, 0.36, 0]} scale={[0.12, 0.46, 0.08]}><sphereGeometry args={[1, 16, 12]} /></mesh>
              <mesh material={pink} position={[0.01, 0.34, -0.05]} scale={[0.06, 0.34, 0.03]}><sphereGeometry args={[1, 12, 8]} /></mesh>
            </group>
            <mesh material={white} position={[-0.58, 0.02, 0]}><sphereGeometry args={[0.15, 14, 12]} /></mesh>
            {/* tiny bow */}
            <group position={[0.42, 0.86, 0.3]} rotation={[0.3, 0, 0]}>
              <mesh material={pink} position={[-0.07, 0, 0]} scale={[1, 0.7, 0.5]}><sphereGeometry args={[0.08, 10, 8]} /></mesh>
              <mesh material={pink} position={[0.07, 0, 0]} scale={[1, 0.7, 0.5]}><sphereGeometry args={[0.08, 10, 8]} /></mesh>
              <mesh material={pink}><sphereGeometry args={[0.04, 8, 8]} /></mesh>
            </group>
          </>
        )}
        {/* feet */}
        <mesh material={white} position={[-0.25, -0.34, 0.22]} scale={[1.5, 0.7, 0.9]}><sphereGeometry args={[0.13, 12, 10]} /></mesh>
        <mesh material={white} position={[-0.25, -0.34, -0.22]} scale={[1.5, 0.7, 0.9]}><sphereGeometry args={[0.13, 12, 10]} /></mesh>
        <mesh material={white} position={[0.22, -0.36, 0.18]} scale={[1.2, 0.65, 0.8]}><sphereGeometry args={[0.1, 12, 10]} /></mesh>
        <mesh material={white} position={[0.22, -0.36, -0.18]} scale={[1.2, 0.65, 0.8]}><sphereGeometry args={[0.1, 12, 10]} /></mesh>
        <mesh visible={false} position={[0.2, 0.3, 0]} onPointerDown={catchIt}><sphereGeometry args={[1.5, 8, 8]} /></mesh>
      </group>
      <group ref={hearts} visible={false}>{[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} geometry={hg} material={pink} />)}</group>
    </group>
  )
}

export default function BunnyScene({ kind = 'bunny', active, onPlay, onCaught }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ fov: 40, position: [0, 0, 8] }} gl={{ alpha: true }} resize={{ offsetSize: true, scroll: false }} style={{ position: 'absolute', inset: 0, touchAction: 'manipulation' }}>
      <ambientLight intensity={1.5} color="#ffe6ee" />
      <pointLight position={[2, 4, 6]} intensity={50} color="#ffb3c8" />
      <pointLight position={[-4, 1, 3]} intensity={25} color="#ffd9a8" />
      <Critter kind={kind} active={active} onPlay={onPlay} onCaught={onCaught} />
    </Canvas>
  )
}
