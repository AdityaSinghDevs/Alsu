import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// The little flower you hold: petals open and the whole thing spins faster as the hold progresses (pRef.current = 0..1).
function Petal({ angle, layer, pRef, geo }) {
  const ref = useRef()
  useFrame(() => {
    const p = pRef.current
    const closed = layer ? 0.32 : 0.18, open = layer ? 1.05 : 1.3
    ref.current.rotation.x = closed + (open - closed) * p
  })
  return (
    <group rotation={[0, angle, 0]} scale={layer ? 0.82 : 1}>
      <group ref={ref}>
        <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={0.45} metalness={0.05} emissive="#ff4f93" emissiveIntensity={0.18} side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  )
}

function Flower({ pRef }) {
  const spin = useRef(), sparks = useRef(), core = useRef()
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 28, 18)
    g.scale(0.34, 1, 0.1)
    g.translate(0, 1, 0)
    const pos = g.attributes.position, col = []
    const base = new THREE.Color('#fff7f1'), mid = new THREE.Color('#f7b6cf'), tip = new THREE.Color('#e8508a')
    for (let i = 0; i < pos.count; i++) {
      const t = THREE.MathUtils.clamp(pos.getY(i) / 2, 0, 1), c = t < 0.4 ? base.clone().lerp(mid, t / 0.4) : mid.clone().lerp(tip, (t - 0.4) / 0.6)
      col.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    return g
  }, [])
  const dots = useMemo(() => {
    const a = new Float32Array(90 * 3)
    for (let i = 0; i < 90; i++) {
      const r = 1.6 + Math.random() * 0.9, th = Math.random() * 6.283, y = (Math.random() - 0.3) * 2.2
      a.set([Math.cos(th) * r, y, Math.sin(th) * r], i * 3)
    }
    return a
  }, [])
  const speed = useRef(0.4)
  useFrame((s, dt) => {
    const p = pRef.current
    speed.current += ((0.35 + p * 6) - speed.current) * Math.min(1, dt * 3) // spin builds up smoothly
    spin.current.rotation.y += speed.current * dt
    sparks.current.rotation.y -= (0.2 + p * 2.5) * dt
    spin.current.position.y = Math.sin(s.clock.elapsedTime * 1.4) * 0.05
    core.current.scale.setScalar(0.8 + p * 0.6)
  })
  const angles = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2)
  return (
    <group rotation={[0.35, 0, 0]} position={[0, -0.9, 0]}>
      <group ref={spin}>
        {angles.map((a) => <Petal key={'o' + a} angle={a} layer={0} pRef={pRef} geo={geo} />)}
        {angles.map((a) => <Petal key={'i' + a} angle={a + Math.PI / 6} layer={1} pRef={pRef} geo={geo} />)}
        <mesh ref={core} position={[0, 0.25, 0]}><sphereGeometry args={[0.2, 20, 16]} /><meshStandardMaterial color="#ffe3a0" emissive="#ffc46b" emissiveIntensity={0.8} /></mesh>
      </group>
      <points ref={sparks} position={[0, 0.8, 0]}>
        <bufferGeometry><bufferAttribute attach="attributes-position" array={dots} count={90} itemSize={3} /></bufferGeometry>
        <pointsMaterial color="#ffc2dc" size={0.06} transparent opacity={0.85} depthWrite={false} sizeAttenuation />
      </points>
    </group>
  )
}

export default function Bud3D({ pRef, ...rest }) {
  return (
    <div {...rest}>
      <Canvas dpr={[1, 2]} camera={{ fov: 38, position: [0, 0.6, 6.2] }} gl={{ alpha: true }} resize={{ offsetSize: true, scroll: false }} style={{ pointerEvents: 'none' }}>
        <ambientLight intensity={1.2} color="#ffe6ee" />
        <pointLight position={[3, 4, 5]} intensity={45} color="#ffb3c8" />
        <pointLight position={[-4, 1, -3]} intensity={30} color="#ffd9a8" />
        <Flower pRef={pRef} />
      </Canvas>
    </div>
  )
}
