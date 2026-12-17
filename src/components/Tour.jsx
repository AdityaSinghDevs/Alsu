import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FINAL_LOOK_Y, FINAL_ORBIT_SPEED, FINAL_SWAY, FINAL_BOB } from '../content'
import { camMotion } from './CameraController'
import { buzz } from '../haptic'

const STOPS = 10, TRAVEL = 5, HOLD = 5, LAST = 8
const UP = new THREE.Vector3(0, 1, 0)
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10)
const catmull = (pts) => new THREE.CatmullRomCurve3(pts, false, 'centripetal')

export function pickStops(words, head) {
  const big = words.filter((w) => w.comp !== 0 && w.h > (w.comp === 1 ? 0.05 : 0.065))
  const ours = big.filter((w) => w.ph.lang === 'us' && w.comp !== 1)
  const leaves = big.filter((w) => w.comp === 1)
  const nonLeaves = big.filter((w) => w.comp !== 1)
  const stops = [], seen = new Set()
  let consecutiveLeaves = 0

  for (let i = 0; i < 6000 && stops.length < STOPS; i++) {
    // Aim for a leaf stop every third stop. Never allow more than two leaf stops in a row.
    // If there aren't enough eligible leaf words, fall back to the regular pool.
    const wantsLeaf = stops.length % 3 === 1 && consecutiveLeaves < 2 && leaves.length > 0
    let pool
    if (wantsLeaf) pool = leaves
    else if (consecutiveLeaves >= 2) pool = nonLeaves.length ? nonLeaves : big
    else if (stops.length % 3 === 2 && ours.length) pool = ours
    else pool = nonLeaves.length ? nonLeaves : big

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

// One continuous spline through every stop: no cuts, the camera never stops flowing between sentences.
export default function Tour({ words = [], stops, head, uniforms, onWord, onEnd, skip = false }) {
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
    if (!s.current) {
      const dir = camera.getWorldDirection(new THREE.Vector3())
      const look0 = camera.position.clone().addScaledVector(dir, camera.position.distanceTo(head))
      const pos = [camera.position.clone()], look = [look0], up = [camera.up.clone().normalize()]
      const tf = Math.tan((camera.fov * Math.PI) / 360) * aspect
      stops.forEach((w) => {
        const dist = THREE.MathUtils.clamp(w.len / (1.4 * tf * (aspect > 1.1 ? 0.55 : 0.8)), 0.5, 3)
        const p = w.P.clone().addScaledVector(w.out, dist)
        const pp = pos[pos.length - 1], pl = look[look.length - 1], pu = up[up.length - 1]
        const mid = pp.clone().add(p).multiplyScalar(0.5)
        const away = mid.clone().sub(head).setY(0)
        if (away.lengthSq() < 1e-4) away.set(1, 0, 0)
        mid.addScaledVector(away.normalize(), 2.2)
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
      s.current = { sh: 0, stops, k: 0, t: 0, shown: false, hi: 0, orbit: 0, ended: false, pos: catmull(pos), look: catmull(look), ups: up, n: pos.length, endOff, endLook }
    }
    const c = s.current
    if (skip && c.k < STOPS) {
      c.k = STOPS
      c.t = LAST
      c.shown = false
      onWord(null)
      if (!c.ended) { c.ended = true; onEnd() }
    }
    const maxF = c.n - 1
    let f, atEnd = false
    if (c.k < STOPS) {
      const a = c.k === 0 ? 0 : 2 * c.k + 0.06, b = 2 * c.k + 2
      c.t += d
      if (c.t < TRAVEL) f = a + (b - a) * (c.k === 0 && camMotion.ok ? 1 - Math.pow(1 - c.t / TRAVEL, 2) : ease(c.t / TRAVEL))
      else {
        const hp = Math.min(1, (c.t - TRAVEL) / HOLD)
        f = b + 0.06 * hp
        if (c.t > TRAVEL + HOLD) { onWord(null); c.shown = false; c.k++; c.t = 0 }
      }
    } else {
      const a = 2 * STOPS + 0.06
      if (c.t === 0 && !c.ended) { c.ended = true; onEnd() }
      c.t += d
      // the revolve + sway start together with the final message (easing in over ~2.5s), not after the pull-back
      const ramp = Math.min(1, c.t / 2.5), rs = ramp * ramp * (3 - 2 * ramp)
      const u = ui.current
      u.orbitF += ((u.active ? 0 : u.idle > 0.6 ? 1 : 0) - u.orbitF) * Math.min(1, d * (u.active ? 4 : 0.8)) // stops while held, picks its speed up slowly after
      c.orbit += d * FINAL_ORBIT_SPEED * rs * u.orbitF
      uniforms.uSway.value += (FINAL_SWAY - uniforms.uSway.value) * Math.min(1, d * 0.6)
      uniforms.uBob.value += (FINAL_BOB - uniforms.uBob.value) * Math.min(1, d * 0.6)
      const p = Math.min(1, c.t / LAST)
      f = a + (maxF - a) * ease(p)
      atEnd = p >= 1
    }
    // card + red highlight appear just before the camera lands and stay through the whole hold
    if (c.k < STOPS && !c.shown && c.t > TRAVEL * 0.8) {
      c.shown = true
      uniforms.uHiPos.value.copy(c.stops[c.k].P)
      onWord(c.stops[c.k].ph)
    }
    uniforms.uHiAmt.value += ((c.shown || ui.current.lit ? 1 : 0) - uniforms.uHiAmt.value) * Math.min(1, d * 4)

    ui.current.on = atEnd
    if (atEnd) {
      const u = ui.current
      if (u.lit) { u.lit.t += d; if (u.lit.t > 6) { u.lit = null; onWord(null) } }
      if (u.tap) { // tap a sentence: it lights up and shows its meaning
        const tp = u.tap; u.tap = null
        const r = gl.domElement.getBoundingClientRect(), W = r.width, H = r.height
        const tm = uniforms.uTime.value, sw = uniforms.uSway.value, bob = uniforms.uBob.value
        const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1)
        const proj = (v) => { const q = v.clone().project(camera); return [(q.x * 0.5 + 0.5) * W + r.left, (-q.y * 0.5 + 0.5) * H + r.top, q.z] }
        let best = null, bestD = 1e9
        for (const w of words) {
          const ps = w.pose[1], s = w.sway * sw
          A.copy(ps.P)
          A.y += bob * w.sway * (0.07 * Math.sin(tm * 0.9 + A.x * 0.5 + A.z * 0.5) + 0.03 * Math.sin(tm * 1.7 + A.y))
          const az = s * 0.028 * Math.sin(tm * 0.5), ax = s * 0.02 * Math.sin(tm * 0.37 + 1.3)
          A.applyAxisAngle(X, ax).applyAxisAngle(Z, az)
          B.copy(ps.T).applyAxisAngle(X, ax).applyAxisAngle(Z, az).multiplyScalar(ps.len / 2)
          const p1 = proj(A.clone().add(B)), p2 = proj(A.clone().sub(B)), dist = camera.position.distanceTo(A)
          if (p1[2] > 1 || p2[2] > 1) continue
          const ppu = H / (2 * Math.tan((camera.fov * Math.PI) / 360) * dist), tol = Math.max(16, 0.5 * w.h * ppu + 10)
          const dx = p2[0] - p1[0], dy = p2[1] - p1[1], l2 = dx * dx + dy * dy || 1
          const k = Math.max(0, Math.min(1, ((tp.x - p1[0]) * dx + (tp.y - p1[1]) * dy) / l2))
          const dd = Math.hypot(tp.x - (p1[0] + dx * k), tp.y - (p1[1] + dy * k))
          if (dd <= tol && dist < bestD) { bestD = dist; best = w } // the front-most sentence under her finger
        }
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
    if (c.k >= STOPS && c.orbit > 0) { // revolve the whole pull-back path around the flower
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
    c.sh += ((aspect > 1.1 && c.k < STOPS ? 1 : 0) - c.sh) * Math.min(1, d * 0.9) // eased in, so the flower never jumps sideways
    if (c.sh > 0.001) {
      const vis = 2 * Math.tan((camera.fov * Math.PI) / 360) * aspect * camera.position.distanceTo(target)
      camera.translateX(0.17 * vis * c.sh)
    }
  })
  return null
}
