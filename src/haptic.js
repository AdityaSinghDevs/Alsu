// vibration where the phone allows it (Android Chrome; iPhones ignore it silently)
// iPhone: no vibrate API, but iOS 17.4+ Safari taps the Taptic Engine when a hidden <input switch> is toggled, so each vibration "on" segment becomes one tap
let sw = null, timers = []
const tap = () => {
  try {
    if (!sw) {
      sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true')
      sw.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'
      sw.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(sw)
    }
    sw.click()
  } catch (e) {}
}
const iosBuzz = (p) => {
  timers.forEach(clearTimeout); timers = []
  const a = [].concat(p); let t = 0, last = -999
  a.forEach((d, i) => { if (i % 2 === 0 && d > 0 && t - last >= 45) { last = t; timers.push(setTimeout(tap, t)) } t += d })
}
export const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); else iosBuzz(p) } catch (e) {} }

// continuous buzz for the long press: ONE long pattern (more reliable than many short calls). It starts as a slow pulsing buzz and the gaps shrink until it is almost one steady hum as the seed completes
export const heartbeat = (v0, secs) => {
  const p = []
  let v = v0
  while (v < 1 && p.length < 600) {
    const period = 0.2 - 0.17 * v // 200ms -> 30ms between pulse starts
    const on = Math.max(18, Math.round(period * 1000 * (0.6 + 0.3 * v))), off = Math.max(8, Math.round(period * 1000 - on))
    p.push(on, off)
    v += period / secs
  }
  p.push(300)
  buzz(p)
  return p.reduce((a, b) => a + b, 0)
}
export const stopBuzz = () => buzz(0)
