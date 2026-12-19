import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { beatNow, waitForBeat, nearestDownbeat } from '../beat'
import { songTime, jumpMusic } from '../music'
import * as THREE from 'three'
import { FINAL_LOOK_Y, FINAL_ORBIT_SPEED, FINAL_SWAY, FINAL_BOB, MAGIC_SECS, MAGIC_SPIN, MAGIC_DELAY, GLITTER_AT, GLITTER_RAMP, GLITTER_START_SPEED, PULL_SECS, KASHMIRI, KASHMIRI_MUST, MEMORIES, MEMORY_STOPS, MEMORY_HOLD_MAX, TOUR_PAD, TOUR_HOLD, TOUR_STOPS, TOUR_TRAVEL, WIDE_TRAVEL, WIDE_HOLD, FRENZY_HOPS, FRENZY_TRAVEL, FRENZY_HOLD, BF_HOLD as BFH, BF_HEROES, BEAT_PULSE, BEAT_SNAP, GLITTER_SONG_AT, JUMP_FADE_OUT, JUMP_FADE_IN } from '../content'
import { camMotion } from './CameraController'
import { buzz } from '../haptic'

const STOPS = TOUR_STOPS, LAST = 8
const BF_RISE = 4.2, BF_HOLD = BFH, BF_FALL = 6.5 // butterflies: the flower comes apart, flutters around the stem, then returns
const ASK_MAX = 45 // seconds before the tap prompt moves on by itself
const UP = new THREE.Vector3(0, 1, 0)
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10)
const catmull = (pts) => new THREE.CatmullRomCurve3(pts, false, 'centripetal')

export function pickStops(words, head) {
  const big = words.filter((w) => w.comp !== 0 && w.h > (w.comp === 1 ? 0.05 : 0.065))
  // mostly the many languages; our own words and memories get just two stops, one in each half, never back to back
  const ours = big.filter((w) => w.ph.lang === 'us' && w.comp !== 1 && !KASHMIRI[w.ph.text] && !MEMORIES.includes(w.ph.text))
  const mems = big.filter((w) => MEMORIES.includes(w.ph.text) && w.comp !== 1) // your memories: MEMORY_STOPS of them are always visited
  const ks = big.filter((w) => KASHMIRI[w.ph.text] && w.comp !== 1) // Kashmiri (Koshur) sentences: 3 stops, spread through the tour
  const MUSTS = [].concat(KASHMIRI_MUST)
  const must = ks.filter((w) => MUSTS.includes(w.ph.text)) // these are ALWAYS visited, once each
  const r = (n) => Math.floor(Math.random() * n)
  const m = (f, n) => Math.min(STOPS - 1, Math.round(STOPS * f) + r(n)) // slot positions scale with STOPS
  const ksSlots = new Set([m(0.1, 2), m(0.4, 2), m(0.7, 3)])
  const taken = new Set(ksSlots), memSlots = new Set()
  const claim = (target, set, apart = 0) => { // nearest free slot to target (memories keep one stop apart from each other)
    for (let d = 0; d < STOPS; d++) for (const v of [target + d, target - d]) {
      if (v < 1 || v > STOPS - 1 || taken.has(v)) continue
      if (apart && [...set].some((x) => Math.abs(x - v) <= apart)) continue
      taken.add(v); set.add(v); return
    }
  }
  const nMem = Math.min(MEMORY_STOPS, new Set(mems.map((w) => w.ph.text)).size)
  for (let j = 0; j < nMem; j++) claim(Math.round((STOPS * (j + 0.7)) / (nMem + 0.4)) + r(2), memSlots, 1)
  const slots = new Set()
  for (const [a, n] of [[0.2, 3], [0.6, 3]]) claim(m(a, n), slots)
  const lang = big.filter((w) => w.ph.lang !== 'us')
  const leaves = lang.filter((w) => w.comp === 1)
  const nonLeaves = lang.filter((w) => w.comp !== 1)
  const stops = [], seen = new Set()
  let consecutiveLeaves = 0

  for (let i = 0; i < 6000 && stops.length < STOPS; i++) {
    // Aim for a leaf stop every third stop. Never allow more than two leaf stops in a row.
    // If there aren't enough eligible leaf words, fall back to the regular pool.
    const wantsLeaf = stops.length % 3 === 1 && consecutiveLeaves < 2 && leaves.length > 0
    let pool
    if (ksSlots.has(stops.length) && ks.length) {
      const left = must.filter((w) => !seen.has(w.ph.text)), slotsLeft = [...ksSlots].filter((v) => v >= stops.length).length
      pool = left.length && (left.length >= slotsLeft || Math.random() < 0.5) ? left : ks
    }
    else if (memSlots.has(stops.length) && mems.some((w) => !seen.has(w.ph.text))) pool = mems.filter((w) => !seen.has(w.ph.text))
    else if (slots.has(stops.length) && ours.length) pool = ours
    else if (wantsLeaf) pool = leaves
    else if (consecutiveLeaves >= 2) pool = nonLeaves.length ? nonLeaves : lang
    else pool = nonLeaves.length ? nonLeaves : lang

    const w = pool[Math.floor(Math.random() * pool.length)]
    const last = stops[stops.length - 1]
    if (!w || seen.has(w.ph.text) || (last && last.P.distanceTo(w.pose[1].P) < 1.6)) continue
    seen.add(w.ph.text)
    const { P, T, N } = w.pose[1]
    const out = N.clone()
    if (out.y + 0.4 * out.dot(P.clone().sub(head).setY(0)) < 0) out.negate()
    const B = N.clone().cross(T).normalize() // the lettering's own 'up': the camera rolls to match, never snaps
    stops.push({ P: P.clone(), out, B, len: w.pose[1].len, ph: w.ph })
    consecutiveLeaves = w.comp === 1 ? consecutiveLeaves + 1 : 0
  }
  return stops
}

// the frenzy: quick jumps to real sentences scattered over the flower (petals and heart, never the leaves), some of them our own words
export function pickFrenzy(words, head, n = FRENZY_HOPS) {
  const pool = words.filter((w) => (w.comp === 3 || w.comp === 4 || w.comp === 2) && w.h > 0.05 && w.pose[1].len > 0.25)
  const ours = pool.filter((w) => w.ph.lang === 'us')
  const lang = pool.filter((w) => w.ph.lang !== 'us')
  const out = []
  for (let i = 0; i < 9000 && out.length < n; i++) {
    const src = ours.length && Math.random() < 0.2 ? ours : lang
    const w = src[Math.floor(Math.random() * src.length)]
    if (!w) continue
    const { P, T, N, len } = w.pose[1]
    const last = out[out.length - 1]
    if ((last && last.P.distanceTo(P) < 2) || out.some((s) => s.P.distanceTo(P) < 1.1) || out.some((s) => s.ph.text === w.ph.text)) continue
    const o = N.clone()
    if (o.y + 0.4 * o.dot(P.clone().sub(head).setY(0)) < 0) o.negate()
    out.push({ P: P.clone(), out: o, B: N.clone().cross(T).normalize(), len, ph: w.ph })
  }
  return out
}

// One continuous spline through every stop: no cuts, the camera never stops flowing between sentences.
export default function Tour({ words = [], stops, fast = [], head, uniforms, onWord, onSub = () => {}, onPhase = () => {}, onEnd, skip = false, jump = false }) {
  const { camera, size, gl } = useThree()
  const s = useRef(null)
  // after the tour she can hold the flower: drag = turn, pinch/scroll = zoom toward the fingers; letting go eases everything back
  const ui = useRef({ on: false, yaw: 0, pitch: 0, lz: 0, pan: new THREE.Vector3(), ptr: new Map(), active: false, idle: 0, orbitF: 1, dist: 10, right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), tf: 0.35, aspect: 1, e0: 0.3, lit: null, tap: null, sx: 0, sy: 0, t0: 0, moved: false, maxPtr: 0 })

  useEffect(() => {
    const el = gl.domElement, u = ui.current
    el.style.touchAction = 'none'
    const zoomAt = (f, cx, cy) => { // keep the point under (cx,cy) fixed while the distance scales by f
      const lz = Math.max(-2.3, Math.min(0.9, u.lz + Math.log(f)))
      const ff = Math.exp(lz - u.lz)
      const r = el.getBoundingClientRect()
      const nx = ((cx - r.left) / r.width) * 2 - 1, ny = -(((cy - r.top) / r.height) * 2 - 1)
      u.pan.addScaledVector(u.right, nx * u.tf * u.aspect * u.dist * (1 - ff)).addScaledVector(u.up, ny * u.tf * u.dist * (1 - ff))
      u.lz = lz
    }
    const down = (e) => {
      if (!u.on) return
      el.setPointerCapture?.(e.pointerId)
      if (!u.ptr.size) { u.sx = e.clientX; u.sy = e.clientY; u.t0 = performance.now(); u.moved = false; u.maxPtr = 0 }
      u.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); u.maxPtr = Math.max(u.maxPtr, u.ptr.size); u.active = true
    }
    const move = (e) => {
      const p = u.ptr.get(e.pointerId)
      if (!p) return
      if (Math.hypot(e.clientX - u.sx, e.clientY - u.sy) > 10) u.moved = true
      if (u.ptr.size === 1) { u.yaw -= (e.clientX - p.x) * 0.006; u.pitch += (e.clientY - p.y) * 0.005 }
      else if (u.ptr.size === 2) {
        const [a, b] = [...u.ptr.entries()]
        const o = a[0] === e.pointerId ? b[1] : a[1]
        const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y)
        const mx0 = (p.x + o.x) / 2, my0 = (p.y + o.y) / 2, mx1 = (e.clientX + o.x) / 2, my1 = (e.clientY + o.y) / 2
        if (d0 > 8 && d1 > 8) zoomAt(d0 / d1, mx1, my1)
        const k = (u.tf * 2 * u.dist) / el.clientHeight // two-finger drag also slides the view
        u.pan.addScaledVector(u.right, -(mx1 - mx0) * k).addScaledVector(u.up, (my1 - my0) * k)
      }
      p.x = e.clientX; p.y = e.clientY
    }
    const up = (e) => {
      if (!u.ptr.has(e.pointerId)) return
      u.ptr.delete(e.pointerId)
      if (!u.ptr.size) {
        u.active = false; u.idle = 0
        if (e.type === 'pointerup' && !u.moved && u.maxPtr === 1 && performance.now() - u.t0 < 500) u.tap = { x: e.clientX, y: e.clientY } // a tap, not a drag
      }
    }
    const wheel = (e) => { if (!u.on) return; e.preventDefault(); u.active = true; u.idle = 0; zoomAt(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY); clearTimeout(u.wt); u.wt = setTimeout(() => { if (!u.ptr.size) u.active = false }, 150) }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false })
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); clearTimeout(u.wt) }
  }, [gl])

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05)
    uniforms.uSway.value *= Math.max(0, 1 - d * 2.5) // let the breathing sway settle instead of snapping off
    const aspect = size.width / size.height
    const u = ui.current
    if (!s.current) {
      const dir = camera.getWorldDirection(new THREE.Vector3())
      const look0 = camera.position.clone().addScaledVector(dir, camera.position.distanceTo(head))
      const pos = [camera.position.clone()], look = [look0], up = [camera.up.clone().normalize()]
      const tf = Math.tan((camera.fov * Math.PI) / 360) * aspect
      const R0 = 10 / Math.min(1, aspect * 1.2), endLook0 = head.clone().add(new THREE.Vector3(0, FINAL_LOOK_Y, 0))
      const seq = [
        ...(jump ? [] : stops).map((w, i, arr) => { // jump: straight to the pull-back
          // long memories rest longer; the extra is taken back from the normal stops (minus TOUR_PAD), so the tour's total length never depends on which memories were picked
          const ex = arr.map((x) => (MEMORIES.includes(x.ph.text) ? THREE.MathUtils.clamp((x.ph.text.length - 40) * 0.045, 0, MEMORY_HOLD_MAX) : 0))
          const nOther = ex.filter((e) => e === 0).length, trim = nOther ? (ex.reduce((a, b) => a + b, 0) - TOUR_PAD) / nOther : 0
          return { ...w, kind: 'read', tv: TOUR_TRAVEL, hd: Math.max(1.2, TOUR_HOLD + ex[i] - (ex[i] === 0 ? trim : 0)) }
        }),
        { kind: 'wide', P: endLook0, B: UP, tv: WIDE_TRAVEL, hd: WIDE_HOLD }, // pull all the way out, hold for the message
        ...fast.map((w, j) => { // the frenzy: smooth gliding hops that speed up toward the end
          const pr = fast.length > 1 ? j / (fast.length - 1) : 0, lerp = (a, b) => a + (b - a) * pr
          return { ...w, kind: 'fast', tv: lerp(...FRENZY_TRAVEL), hd: lerp(...FRENZY_HOLD) }
        }),
      ]
      seq.forEach((w) => {
        const pp = pos[pos.length - 1], pl = look[look.length - 1], pu = up[up.length - 1]
        let p
        if (w.kind === 'wide') {
          const dir = pp.clone().sub(head).setY(0)
          if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0)
          p = head.clone().addScaledVector(dir.normalize(), R0 * 1.1).add(new THREE.Vector3(0, 3.4, 0))
        } else {
          const dist = THREE.MathUtils.clamp(w.len / (1.4 * tf * (aspect > 1.1 ? 0.55 : 0.8)), 0.5, 3) * (w.kind === 'fast' ? 1.4 : 1)
          p = w.P.clone().addScaledVector(w.out, dist)
        }
        const mid = pp.clone().add(p).multiplyScalar(0.5)
        const away = mid.clone().sub(head).setY(0)
        if (away.lengthSq() < 1e-4) away.set(1, 0, 0)
        mid.addScaledVector(away.normalize(), w.kind === 'fast' ? 1.1 : 2.2)
        if (pos.length === 1 && camMotion.ok && camMotion.v.length() > 0.2) mid.copy(pp).addScaledVector(camMotion.v, 1.6) // carry on the free orbit's motion
        pos.push(mid, p)
        look.push(pl.clone().add(w.P).multiplyScalar(0.5), w.P.clone())
        up.push(pu.clone(), w.B.clone())
      })
      // finish with a wide pull-back that settles into a slow orbit
      const lastP = pos[pos.length - 1].clone().sub(head).setY(0)
      if (lastP.lengthSq() < 1e-4) lastP.set(1, 0, 0)
      const R = 10 / Math.min(1, aspect * 1.2)
      const endOff = lastP.normalize().multiplyScalar(R).setY(3)
      const endLook = head.clone().add(new THREE.Vector3(0, FINAL_LOOK_Y, 0))
      pos.push(pos[pos.length - 1].clone().add(head.clone().add(endOff)).multiplyScalar(0.5).add(new THREE.Vector3(0, 1.5, 0)), head.clone().add(endOff))
      look.push(look[look.length - 1].clone().add(endLook).multiplyScalar(0.5), endLook)
      up.push(UP.clone(), UP.clone())
      s.current = {
        sh: 0, seq, NS: seq.length, stage: 'tour', stops, k: 0, t: 0, et: 0, pt: 0, bt: 0, askT: 0, shown: false, hi: 0, orbit: 0, ended: false,
        litT: new Float32Array(32), litV: new Float32Array(32), wlT: new Float32Array(24), wlN: 0, shineT: 0, flashT: 0, mgDone: false, fastOn: false, msgOn: false, lit: false, skipped: false,
        pos: catmull(pos), look: catmull(look), ups: up, n: pos.length, endOff, endLook,
      }
    }
    const c = s.current
    const lightAll = (v) => { for (let g = 1; g < 32; g++) c.litT[g] = v; c.shineT = v ? 1 : 0 }
    const clearWords = () => c.wlT.fill(0)

    if (skip && !c.skipped && c.stage !== 'final') { // secret skip: straight to the finished flower and the final message
      c.skipped = true
      c.stage = 'final'; c.k = c.NS; c.pt = LAST; c.et = Math.max(c.et, 3)
      onWord(null); onSub(null); onPhase('fast'); onPhase('bfly')
      lightAll(0); clearWords(); uniforms.uBfly.value = 0; uniforms.uMagic.value = 0; uniforms.uIgn.value = 0; uniforms.uGlit.value = 0; uniforms.uFlash.value = 0
      u.active = false; u.ptr.clear()
      if (!c.ended) { c.ended = true; onEnd() }
    }

    const maxF = c.n - 1
    const st = c.seq[c.k]
    let f, atEnd = false
    if (c.stage === 'tour') {
      const a = c.k === 0 ? 0 : 2 * c.k + 0.06, b = 2 * c.k + 2
      c.t += d
      if (c.t < st.tv) f = a + (b - a) * (c.k === 0 && camMotion.ok ? 1 - Math.pow(1 - c.t / st.tv, 2) : ease(c.t / st.tv))
      else {
        const hp = Math.min(1, (c.t - st.tv) / st.hd)
        f = b + 0.06 * hp
        if (c.t > st.tv + st.hd) { if (st.kind === 'read') onWord(null); c.shown = false; c.lit = false; c.k++; c.t = 0 }
      }
      if (st.kind === 'wide' && !c.jumped) { // the song jumps (crossfade) so the first ignition lands on GLITTER_SONG_AT
        c.jumped = true
        const now = songTime()
        if (GLITTER_SONG_AT > 0 && now != null) {
          let rem = MAGIC_DELAY - c.t // seconds from now until the first ignition
          for (let q = c.k; q < c.NS; q++) rem += c.seq[q].tv + c.seq[q].hd
          const D = BEAT_SNAP ? nearestDownbeat(GLITTER_SONG_AT) : GLITTER_SONG_AT
          const land = D - 0.3 - (rem - JUMP_FADE_OUT) // lands just before the bar line, so the ignition waits only a moment for it
          if (land >= 0 && Math.abs(now + rem - D) > 3) jumpMusic(land, JUMP_FADE_OUT, JUMP_FADE_IN)
        }
      }
      if (st.kind === 'wide' && !c.msgOn && c.t > st.tv * 0.7) { c.msgOn = true; onPhase('msg') } // the nice message, while we are fully zoomed out
      if (st.kind === 'fast') {
        if (!c.fastOn) { c.fastOn = true; onPhase('fast') }
        if (!c.lit && c.t > st.tv * 0.4) { // the sentence lights up (and stays lit) with its meaning shown quietly
          c.lit = true
          const i = c.wlN++ % 24
          uniforms.uLitPos.value[i].copy(st.P); c.wlT[i] = 1 // stays lit AND glowing (see glow pass in wordShaders.js)
          onSub(st.ph)
        }
      }
      if (c.k >= c.NS) { c.stage = 'pull'; c.pt = 0; c.et = 0; c.shift = null; onSub(null); uniforms.uIgn.value = 1 } // magic revolve: sentences ignite one after another while the camera spins and pulls back
    } else {
      f = maxF
    }
    if (c.stage !== 'tour') {
      c.et += d
      const a = 2 * c.NS + 0.06
      // the revolve + sway start with the pull-back (easing in over ~2.5s)
      const ramp = Math.min(1, c.et / 2.5), rs = ramp * ramp * (3 - 2 * ramp)
      const wantF = c.stage === 'pull' ? 1 : u.active ? 0 : u.idle > 0.6 ? 1 : 0
      u.orbitF += (wantF - u.orbitF) * Math.min(1, d * (u.active ? 4 : 0.8)) // stops while held, picks its speed up slowly after
      const inMagic = c.stage === 'pull' || c.stage === 'ask'
      if (c.stage === 'pull' && c.shift == null && c.et >= MAGIC_DELAY) c.shift = BEAT_SNAP ? waitForBeat(4) : 0 // the first sentence waits for the start of the next bar
      const eff = c.stage === 'pull' ? (c.shift == null ? Math.min(c.et, MAGIC_DELAY) : c.et - c.shift) : c.et // magic clock, shifted so ignition lands on the beat
      const mgEnd = MAGIC_DELAY + MAGIC_SECS // zoom out first (MAGIC_DELAY), then the sentences ignite over MAGIC_SECS while the revolve keeps going
      const mgp = inMagic ? Math.max(0, Math.min(1, (eff - MAGIC_DELAY) / MAGIC_SECS)) : 0
      const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
      const spin = c.stage === 'pull' ? Math.min(1, c.et / 0.5) * (1 - sm(mgEnd - 0.5, mgEnd + 1.5, eff)) : 0 // fast revolve, then it eases down to the calm orbit
      c.orbit += d * (FINAL_ORBIT_SPEED * rs * u.orbitF + MAGIC_SPIN * spin)
      if (inMagic) {
        uniforms.uMagic.value = mgp
        c.shineT = mgp
        { const gAt = PULL_SECS * GLITTER_AT, gp = GLITTER_RAMP > 0 ? sm(0, GLITTER_RAMP, c.et - gAt) : 1; uniforms.uGT.value = c.et < gAt ? 0 : uniforms.uGT.value + d * 0.55 * (GLITTER_START_SPEED + (1 - GLITTER_START_SPEED) * gp) } // glitter clock: slow at first, then speeds up
        uniforms.uGlit.value = c.et < PULL_SECS * GLITTER_AT ? 0 : eff < mgEnd ? Math.min(1, (c.et - PULL_SECS * GLITTER_AT) / 0.4) : Math.max(0, 1 - (eff - mgEnd) / 3.2) // glitter: bursts out, spreads, drifts up and fades
        if (mgp >= 1 && !c.mgDone) { c.mgDone = true; lightAll(1); uniforms.uIgn.value = 0 }
      } else {
        uniforms.uIgn.value = 0
        uniforms.uMagic.value = Math.max(0, uniforms.uMagic.value - d * 0.8) // violet fades as the butterflies come apart
        uniforms.uGlit.value = Math.max(0, uniforms.uGlit.value - d * 0.5)
        uniforms.uGT.value += d * 0.55
      }
      { const bn = c.stage === 'tour' ? null : beatNow(), on = !!bn && BEAT_PULSE > 0 && (c.stage !== 'pull' || eff > MAGIC_DELAY) // pulses from the first ignition on
        const p = on ? bn.pulse * (bn.down ? 1 : 0.55) * BEAT_PULSE : 0
        uniforms.uBeat.value = p
        const kf = 38 - 0.9 * p; if (Math.abs(camera.fov - kf) > 1e-4) { camera.fov = kf; camera.updateProjectionMatrix() } }
      uniforms.uSway.value += (FINAL_SWAY - uniforms.uSway.value) * Math.min(1, d * 0.6)
      uniforms.uBob.value += (FINAL_BOB - uniforms.uBob.value) * Math.min(1, d * 0.6)
      if (c.stage === 'pull') {
        c.pt += d
        f = a + (maxF - a) * ease(Math.min(1, c.pt / PULL_SECS)) // pulls all the way out first, the revolve carries on around it
        if (c.pt - (c.shift || 0) >= mgEnd + 2) { c.stage = 'ask'; c.askT = 0; onPhase('ask') }
      }
      atEnd = c.stage !== 'pull'
      if (c.stage === 'ask') { // a tap on the glowing flower sets the butterflies free (or it happens by itself after a while)
        c.askT += d
        if (u.tap && c.tapWait == null) c.tapWait = BEAT_SNAP ? waitForBeat(1) : 0 // the burst lands on the next beat
        if (c.tapWait != null) c.tapWait -= d
        if ((c.tapWait != null && c.tapWait <= 0) || c.askT > ASK_MAX) {
          c.tapWait = null; u.tap = null; u.active = false; u.ptr.clear()
          c.stage = 'bfly'; c.bt = 0
          onPhase('bfly'); buzz([20, 30, 20, 30, 60])
          lightAll(0); clearWords() // the violet fades while it comes apart, so it returns pink and green
        }
      }
      if (c.stage === 'bfly') {
        c.bt += d
        uniforms.uBfT.value = c.bt
        const e = (x) => x * x * (3 - 2 * x)
        uniforms.uBfly.value = c.bt < BF_RISE ? e(c.bt / BF_RISE) : c.bt < BF_RISE + BF_HOLD ? 1 : 1 - e(Math.min(1, (c.bt - BF_RISE - BF_HOLD) / BF_FALL))
        if (c.bt >= BF_RISE + BF_HOLD + BF_FALL) { c.stage = 'final'; uniforms.uBfly.value = 0; uniforms.uBfT.value = 0; if (!c.ended) { c.ended = true; onEnd() } } // whole again: now the 117-languages message and her voice
      }
    }
    u.on = c.stage === 'ask' || c.stage === 'final'

    for (let g = 1; g < 32; g++) { c.litV[g] += (c.litT[g] - c.litV[g]) * Math.min(1, d * 2.4); uniforms.uLitG.value[g] = c.litV[g] }
    for (let i = 0; i < 24; i++) uniforms.uLitAmt.value[i] += (c.wlT[i] - uniforms.uLitAmt.value[i]) * Math.min(1, d * 7)
    c.flashT = Math.max(0, c.flashT - d * 2.8); uniforms.uFlash.value = c.flashT * c.flashT
    uniforms.uShine.value += (c.shineT - uniforms.uShine.value) * Math.min(1, d * 1.2)

    // card + red highlight appear just before the camera lands and stay through the whole hold
    if (c.stage === 'tour' && st.kind === 'read' && !c.shown && c.t > st.tv * 0.8) {
      c.shown = true
      uniforms.uHiPos.value.copy(c.stops[c.k].P)
      onWord(c.stops[c.k].ph)
    }
    uniforms.uHiAmt.value += ((c.shown || u.lit ? 1 : 0) - uniforms.uHiAmt.value) * Math.min(1, d * 4)

    if (atEnd) {
      if (u.lit) { u.lit.t += d; if (u.lit.t > 6) { u.lit = null; onWord(null) } }
      if (u.tap && c.stage === 'final') { // tap a sentence: it lights up and shows its meaning
        const tp = u.tap; u.tap = null
        const r = gl.domElement.getBoundingClientRect(), W = r.width, H = r.height
        const tm = uniforms.uTime.value, sw = uniforms.uSway.value, bob = uniforms.uBob.value
        const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1)
        const proj = (v) => { const q = v.clone().project(camera); return [(q.x * 0.5 + 0.5) * W + r.left, (-q.y * 0.5 + 0.5) * H + r.top, q.z] }
        let best = null, bestD = 1e9, near = null, nearD = 1e9
        for (const w of words) {
          const ps = w.pose[1], sy = w.sway * sw
          A.copy(ps.P)
          A.y += bob * w.sway * (0.07 * Math.sin(tm * 0.9 + A.x * 0.5 + A.z * 0.5) + 0.03 * Math.sin(tm * 1.7 + A.y))
          const az = sy * 0.028 * Math.sin(tm * 0.5), ax = sy * 0.02 * Math.sin(tm * 0.37 + 1.3)
          A.applyAxisAngle(X, ax).applyAxisAngle(Z, az)
          B.copy(ps.T).applyAxisAngle(X, ax).applyAxisAngle(Z, az).multiplyScalar(ps.len / 2)
          const p1 = proj(A.clone().add(B)), p2 = proj(A.clone().sub(B)), dist = camera.position.distanceTo(A)
          if (p1[2] > 1 || p2[2] > 1) continue
          const ppu = H / (2 * Math.tan((camera.fov * Math.PI) / 360) * dist), tol = Math.max(16, 0.5 * w.h * ppu + 10)
          const dx = p2[0] - p1[0], dy = p2[1] - p1[1], l2 = dx * dx + dy * dy || 1
          const k = Math.max(0, Math.min(1, ((tp.x - p1[0]) * dx + (tp.y - p1[1]) * dy) / l2))
          const dd = Math.hypot(tp.x - (p1[0] + dx * k), tp.y - (p1[1] + dy * k))
          if (dd <= tol && dist < bestD) { bestD = dist; best = w } // the front-most sentence under her finger
          else if (dd < 90 && dd < nearD) { nearD = dd; near = w } // otherwise the closest one, so a tap anywhere on the flower lands
        }
        if (!best && near) best = near
        if (best) { u.lit = { t: 0 }; uniforms.uHiPos.value.copy(best.pose[1].P); onWord(best.ph); buzz(14) }
        else if (u.lit) { u.lit = null; onWord(null) }
      }
      if (!u.active) { // let go: ease back to the original view, then the revolve resumes
        u.idle += d
        if (u.idle > 0.5) {
          const k = 1 - Math.exp(-d * 1.5), whole = Math.PI * 2
          u.yaw += (Math.round(u.yaw / whole) * whole - u.yaw) * k
          u.pitch -= u.pitch * k; u.lz -= u.lz * k; u.pan.multiplyScalar(1 - k)
        }
      }
      const off = head.clone().add(c.endOff.clone().applyAxisAngle(UP, c.orbit)).sub(c.endLook)
      u.e0 = Math.asin(off.y / off.length())
      u.pitch = THREE.MathUtils.clamp(u.pitch, 0.04 - u.e0, 1.4 - u.e0)
      off.applyAxisAngle(UP, u.yaw)
      off.applyAxisAngle(off.clone().cross(UP).normalize(), u.pitch)
      off.multiplyScalar(Math.max(0.12, Math.exp(u.lz)))
      const tgt = c.endLook.clone().add(u.pan)
      camera.position.copy(tgt).add(off)
      if (camera.position.y < 0.15) camera.position.y = 0.15
      camera.up.copy(UP)
      camera.lookAt(tgt)
      camera.updateMatrixWorld()
      u.dist = off.length(); u.tf = Math.tan((camera.fov * Math.PI) / 360); u.aspect = aspect
      u.right.setFromMatrixColumn(camera.matrixWorld, 0); u.up.setFromMatrixColumn(camera.matrixWorld, 1)
      return
    }
    const t = Math.min(1, f / maxF)
    camera.position.copy(c.pos.getPoint(t))
    const target = c.look.getPoint(t)
    // roll: slerp between the stops' text-up vectors along each leg, so the lettering turns upright smoothly
    const fi = Math.min(maxF - 1e-6, t * maxF), i0 = Math.floor(fi / 2) * 2, fr = Math.min(1, (fi - i0) / 2)
    const u0 = c.ups[i0], u1 = c.ups[Math.min(maxF, i0 + 2)]
    const ang = u0.angleTo(u1)
    const upV = u0.clone()
    if (ang > 1e-4) {
      const ax = u0.clone().cross(u1)
      if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0).cross(u0)
      upV.applyAxisAngle(ax.normalize(), ang * ease(fr))
    }
    if (c.stage === 'pull' && c.orbit > 0) { // revolve the whole pull-back path around the flower
      camera.position.sub(head).applyAxisAngle(UP, c.orbit).add(head)
      target.sub(head).applyAxisAngle(UP, c.orbit).add(head)
      upV.applyAxisAngle(UP, c.orbit)
    }
    const viewDir = target.clone().sub(camera.position).normalize()
    let screenUp = upV.projectOnPlane(viewDir)
    if (screenUp.lengthSq() < 1e-6) screenUp = UP.clone().projectOnPlane(viewDir)
    camera.up.copy(screenUp.normalize())
    camera.lookAt(target)
    // keep the sentence left of centre on wide screens, clear of the card on the right
    c.sh += ((aspect > 1.1 && c.stage === 'tour' && st.kind === 'read' ? 1 : 0) - c.sh) * Math.min(1, d * 0.9) // eased in, so the flower never jumps sideways
    if (c.sh > 0.001) {
      const vis = 2 * Math.tan((camera.fov * Math.PI) / 360) * aspect * camera.position.distanceTo(target)
      camera.translateX(0.17 * vis * c.sh)
    }
  })
  return null
}
