import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { headScreen, cap } from '../capture'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import TypographyFlower from './TypographyFlower'
import ReflectiveFloor from './ReflectiveFloor'
import ParticleSystem from './ParticleSystem'
import Glitter from './Glitter'
import { GLITTER_RAMP, MAGIC_GLITTER, BF_HEROES, BF_LEAVERS, BF_AMOUNT, BF_SIZE, BF_TRAIL, BF_GLOW, GLITTER_STREAK } from '../content'
import Tour, { pickStops, pickFrenzy } from './Tour'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEM } from '../utils/petalCoordinates'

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

export default function Experience({ atlas, flower, playId, tour, onWord, onSub, onPhase, onEnd, skipTour = false, jump = false }) {
  const [free, setFree] = useState(false)
  const bloomRef = useRef()
  useFrame(() => { if (bloomRef.current) bloomRef.current.intensity = 0.35 + 0.3 * uniforms.uBeat.value }) // the glow breathes on the beat
  const uniforms = useMemo(() => {
    // the 'hero' butterflies: a couple of big petal sentences that fly toward the screen and away (seeds passed to the shader)
    const A = flower.attributes, cand = []
    for (let i = 0; i < flower.count; i++) if (A.iMeta[i * 4] > 2.5 && A.iShape[i * 4] > 0.3) cand.push(A.iColor[i * 4 + 3])
    const heroSeeds = [-1, -1, -1]
    for (let k = 0; k < Math.min(BF_HEROES, 3) && cand.length; k++) heroSeeds[k] = cand.splice(Math.floor(Math.random() * cand.length), 1)[0]
    return ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.16 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSway: { value: 0 }, uBob: { value: 0 }, uDust: { value: 0 },
      uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase }, uHiPos: { value: new THREE.Vector3(1e5, 0, 0) }, uHiAmt: { value: 0 }, uLitG: { value: new Float32Array(32) }, uShine: { value: 0 }, uBfly: { value: 0 }, uBeat: { value: 0 }, uGT: { value: 0 }, uGRamp: { value: GLITTER_RAMP }, uBfAmt: { value: BF_AMOUNT }, uBfSize: { value: BF_SIZE }, uBfTrail: { value: BF_TRAIL }, uBfGlow: { value: BF_GLOW }, uBfT: { value: 0 }, uHeroSeed: { value: heroSeeds }, uLeave: { value: BF_LEAVERS }, uMagic: { value: 0 }, uIgn: { value: 0 }, uFlash: { value: 0 }, uFlashPos: { value: new THREE.Vector3(1e5, 0, 0) }, uGlit: { value: 0 }, uLitAmt: { value: new Float32Array(24) }, uLitPos: { value: Array.from({ length: 24 }, () => new THREE.Vector3(1e5, 0, 0)) },
    })
  }, [flower])
  const cam = useMemo(() => ({}), [])
  const tourHead = useMemo(() => flower.headBase.clone().add(new THREE.Vector3(-0.8, 1.4, -0.5)), [flower])

  const stops = useMemo(() => pickStops(flower.words, tourHead), [flower, tourHead]) // picked early so the tour start doesn't hitch

  const fast = useMemo(() => pickFrenzy(flower.words, tourHead), [flower, tourHead])

  const tlRef = useRef(null)
  useEffect(() => { if (jump && tlRef.current) { tlRef.current.progress(1); setFree(true) } }, [jump]) // secret jump: the lily is instantly fully built
  useLayoutEffect(() => {
    setFree(false)
    const tl = createGrowthTimeline(uniforms, cam, { onComplete: () => setFree(true) })
    tlRef.current = tl
    // dev helpers: ?seek=12 jumps into the growth, &pause freezes it there
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (seek && playId === 0) {
      tl.seek(seek)
      if (q.has('pause')) tl.pause()
    }
    return () => tl.kill()
  }, [uniforms, cam, playId])

  const { gl, camera } = useThree()
  cap.canvas = gl.domElement
  const hv = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(dt, 0.05)
    hv.copy(uniforms.uB3.value).project(camera) // where the flower head is on screen (the ending heart flies from there)
    headScreen.x = (hv.x * 0.5 + 0.5) * window.innerWidth; headScreen.y = (-hv.y * 0.5 + 0.5) * window.innerHeight; headScreen.ok = hv.z < 1
  })
  // snapshots: read right after the post-processing pass (priority 1) drew the frame, so nothing is lost and nothing extra is kept in memory
  useFrame(() => {
    const c = gl.domElement
    if (cap.photo) { const cb = cap.photo; cap.photo = null; cb(c) }
    const g = cap.gif
    if (g) {
      const now = performance.now()
      if (now >= g.next) { g.next = now + 1000 / g.fps; g.onFrame(c); if (g.count >= g.total) cap.gif = null }
    }
  }, 2)

  return (
    <>
      <color attach="background" args={['#070306']} />
      <fogExp2 attach="fog" args={['#070306', 0.03]} />
      <Lighting />
      <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      <ParticleSystem uniforms={uniforms} />
      {MAGIC_GLITTER > 0 && <Glitter uniforms={uniforms} count={Math.round(1600 * MAGIC_GLITTER)} streak={GLITTER_STREAK} />}
      <ReflectiveFloor />
      <CameraController cam={cam} uniforms={uniforms} free={free} tour={tour} />
      {tour && <Tour words={flower.words} stops={stops} fast={fast} onSub={onSub} onPhase={onPhase} head={tourHead} uniforms={uniforms} onWord={onWord} onEnd={onEnd} skip={skipTour} jump={jump} />}
      <EffectComposer multisampling={4}>
        <Bloom ref={bloomRef} mipmapBlur luminanceThreshold={0.86} luminanceSmoothing={0.2} intensity={0.35} radius={0.6} />
        <Vignette eskil={false} offset={0.3} darkness={0.6} />
      </EffectComposer>
    </>
  )
}
