import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import TypographyFlower from './TypographyFlower'
import ReflectiveFloor from './ReflectiveFloor'
import ParticleSystem from './ParticleSystem'
import Tour, { pickStops, pickFrenzy } from './Tour'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEM } from '../utils/petalCoordinates'
import { FRENZY_JUMPS } from '../content'

function Lighting() {
  // lights for the glossy floor; the sentences carry their own pink key / champagne rim in-shader
  return (
    <>
      <ambientLight intensity={1} color="#ffe6ee" />
      <pointLight position={[3, 8, 5]} intensity={40} distance={30} color="#ffb3c8" />
      <spotLight position={[-6, 10, -4]} angle={0.5} penumbra={1} intensity={60} color="#ffe2b8" />
    </>
  )
}

export default function Experience({ atlas, flower, playId, tour, onWord, onPhase, onEnd, onFlash, skipTour = false, instant = false }) {
  const [free, setFree] = useState(false)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.16 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSway: { value: 0 }, uBob: { value: 0 }, uDust: { value: 0 },
      uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase }, uHiPos: { value: new THREE.Vector3(1e5, 0, 0) }, uHiAmt: { value: 0 }, uLitG: { value: new Float32Array(32) }, uShine: { value: 0 },
      uDis: { value: 0 }, uFrN: { value: 0 }, uFr: { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e5, 0, 0)) },
    }),
    [flower]
  )
  const cam = useMemo(() => ({}), [])
  const tourHead = useMemo(() => flower.headBase.clone().add(new THREE.Vector3(-0.8, 1.4, -0.5)), [flower])

  const stops = useMemo(() => pickStops(flower.words, tourHead), [flower, tourHead]) // picked early so the tour start doesn't hitch

  const frenzy = useMemo(() => pickFrenzy(flower.words, tourHead, Math.max(10, Math.min(20, FRENZY_JUMPS))), [flower, tourHead])

  useLayoutEffect(() => {
    setFree(false)
    const tl = createGrowthTimeline(uniforms, cam, { onComplete: () => setFree(true) })
    // dev helpers: ?seek=12 jumps into the growth, &pause freezes it there
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (instant) tl.progress(1) // secret jump: the flower is already fully grown
    if (seek && playId === 0) {
      tl.seek(seek)
      if (q.has('pause')) tl.pause()
    }
    return () => tl.kill()
  }, [uniforms, cam, playId])

  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(dt, 0.05)
  })

  return (
    <>
      <color attach="background" args={['#070306']} />
      <fogExp2 attach="fog" args={['#070306', 0.03]} />
      <Lighting />
      <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      <ParticleSystem uniforms={uniforms} />
      <ReflectiveFloor />
      <CameraController cam={cam} uniforms={uniforms} free={free} tour={tour} />
      {tour && <Tour words={flower.words} stops={stops} frenzy={frenzy} onFlash={onFlash} onPhase={onPhase} head={tourHead} uniforms={uniforms} onWord={onWord} onEnd={onEnd} skip={skipTour} />}
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={0.86} luminanceSmoothing={0.2} intensity={0.35} radius={0.6} />
        <Vignette eskil={false} offset={0.3} darkness={0.6} />
      </EffectComposer>
    </>
  )
}
