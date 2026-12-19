// vibration where the phone allows it (Android Chrome; iPhones ignore it silently)
export const buzz = (p) => { try { navigator.vibrate?.(p) } catch (e) {} }

// continuous heartbeat for the long press: ONE long pattern (more reliable than many short calls), beats get stronger and faster as the seed grows
export const heartbeat = (v0, secs) => {
  const p = []
  let v = v0
  while (v < 1 && p.length < 120) {
    const period = 0.9 - 0.62 * v, on = Math.round(55 + 45 * v)
    p.push(on, Math.round(period * 1000 - on))
    v += period / secs
  }
  p.push(60, 40, 60, 40, 260)
  buzz(p)
  return p.reduce((a, b) => a + b, 0)
}
export const stopBuzz = () => buzz(0)
