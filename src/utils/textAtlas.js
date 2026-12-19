// Renders every "I love you" phrase once into a single texture atlas.
// The browser's own text shaper does the work, so Devanagari conjuncts, Bengali,
// Tamil, Thai, Khmer, Nastaliq Urdu and joined Arabic all render correctly.
import * as THREE from 'three'

const FONT_PX = 84
const CELL = 128 // atlas row height (px); every word instance has this aspect basis
const PAD = 16
const ATLAS_W = 4096

// per-script optical size tweaks so all languages read at a similar visual size
const SIZE = { latin: 1.18, greek: 1.06, urdu: 0.78, jp: 0.95, kr: 0.95, sc: 0.95, tc: 0.95, arabic: 1.1, hebrew: 1.05 }

export function buildAtlas(phrases, stacks) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const LH = 1.16 // line spacing of wrapped (multi-line) phrases, in font sizes
  const measured = phrases.map((p) => {
    const lines = String(p.text).split('\n').map((s) => s.trim()).filter(Boolean) // "\n" in a phrase wraps it onto stacked lines inside the same cell
    let px = FONT_PX * (SIZE[p.font] || 1)
    let ms, ink
    for (let i = 0; i < 6; i++) {
      ctx.font = `600 ${px}px ${stacks[p.font] || 'serif'}`
      ctx.direction = p.rtl ? 'rtl' : 'ltr'
      ms = lines.map((l) => ctx.measureText(l))
      ink = ms[0].actualBoundingBoxAscent + ms[ms.length - 1].actualBoundingBoxDescent + (lines.length - 1) * px * LH
      if (ink <= CELL - PAD * 1.5) break
      px *= (CELL - PAD * 1.5) / ink
    }
    const inkW = Math.ceil(Math.max(...ms.map((m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight)))
    return { ...p, lines, px, ink, inkW, w: inkW + PAD * 2 }
  })

  // shelf packing
  let x = 0, y = 0
  for (const e of measured) {
    if (x + e.w > ATLAS_W) { x = 0; y += CELL }
    e.x = x; e.y = y; x += e.w
  }
  const H = THREE.MathUtils.ceilPowerOfTwo(y + CELL)
  canvas.width = ATLAS_W
  canvas.height = H
  ctx.clearRect(0, 0, ATLAS_W, H)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'

  const entries = measured.map((e, i) => {
    ctx.font = `600 ${e.px}px ${stacks[e.font] || 'serif'}`
    ctx.direction = e.rtl ? 'rtl' : 'ltr'
    ctx.textAlign = 'left'
    const ms = e.lines.map((l) => ctx.measureText(l))
    // centre the ink block inside the cell; wrapped lines are also centred on each other
    let base = e.y + CELL / 2 - e.ink / 2 + ms[0].actualBoundingBoxAscent
    e.lines.forEach((l, k) => {
      const m = ms[k]
      const left = e.x + PAD + m.actualBoundingBoxLeft + (e.lines.length > 1 ? (e.inkW - (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) / 2 : 0)
      ctx.fillText(l, e.rtl ? e.x + PAD + m.actualBoundingBoxLeft : left, base)
      base += e.px * LH
    })
    return {
      id: i,
      lang: e.lang,
      text: e.text,
      aspect: e.w / CELL,
      // uv rect (u0, vBottom, u1, vTop) — texture uses flipY
      uv: [e.x / ATLAS_W, 1 - (e.y + CELL) / H, (e.x + e.w) / ATLAS_W, 1 - e.y / H],
    }
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 8
  texture.needsUpdate = true
  return { texture, entries, canvas }
}
