// tiny GIF89a encoder: one shared 256-colour palette (median cut over all frames, light ordered dithering), LZW, looping.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

function medianCut(hist) {
  // hist: Uint32Array(32768), key = r5<<10 | g5<<5 | b5
  let keys = []
  for (let k = 0; k < 32768; k++) if (hist[k]) keys.push(k)
  const box = (ks) => {
    let rmin = 31, rmax = 0, gmin = 31, gmax = 0, bmin = 31, bmax = 0, n = 0
    for (const k of ks) { const r = k >> 10, g = (k >> 5) & 31, b = k & 31; if (r < rmin) rmin = r; if (r > rmax) rmax = r; if (g < gmin) gmin = g; if (g > gmax) gmax = g; if (b < bmin) bmin = b; if (b > bmax) bmax = b; n += hist[k] }
    return { ks, n, rr: rmax - rmin, gr: gmax - gmin, br: bmax - bmin }
  }
  let boxes = [box(keys)]
  while (boxes.length < 256) {
    let bi = -1, best = 0
    boxes.forEach((b, i) => { const sc = Math.max(b.rr, b.gr, b.br) * (b.ks.length > 1 ? 1 : 0) * Math.sqrt(b.n); if (sc > best) { best = sc; bi = i } })
    if (bi < 0) break
    const b = boxes[bi]
    const ch = b.rr >= b.gr && b.rr >= b.br ? 10 : b.gr >= b.br ? 5 : 0
    const ks = b.ks.slice().sort((x, y) => ((x >> ch) & 31) - ((y >> ch) & 31))
    let acc = 0, cut = 1
    for (let i = 0; i < ks.length; i++) { acc += hist[ks[i]]; if (acc >= b.n / 2) { cut = Math.min(Math.max(i + 1, 1), ks.length - 1); break } }
    boxes.splice(bi, 1, box(ks.slice(0, cut)), box(ks.slice(cut)))
  }
  const pal = new Uint8Array(768)
  boxes.forEach((b, i) => {
    let r = 0, g = 0, bl = 0, n = 0
    for (const k of b.ks) { const w = hist[k]; r += (k >> 10) * w; g += ((k >> 5) & 31) * w; bl += (k & 31) * w; n += w }
    pal[i * 3] = Math.round(r / n * 255 / 31); pal[i * 3 + 1] = Math.round(g / n * 255 / 31); pal[i * 3 + 2] = Math.round(bl / n * 255 / 31)
  })
  return { pal, size: boxes.length }
}

function lzw(indices, out) {
  const minCode = 8, clear = 256, eoi = 257
  let bits = 0, nbits = 0, codeSize = minCode + 1, next = 258
  const bytes = []
  const emit = (c) => { bits |= c << nbits; nbits += codeSize; while (nbits >= 8) { bytes.push(bits & 255); bits >>>= 8; nbits -= 8 } }
  let dict = new Map()
  emit(clear)
  let prefix = indices[0]
  for (let i = 1; i < indices.length; i++) {
    const c = indices[i], key = prefix * 256 + c, hit = dict.get(key)
    if (hit !== undefined) { prefix = hit; continue }
    emit(prefix)
    if (next < 4096) { dict.set(key, next++); if (next > (1 << codeSize) && codeSize < 12) codeSize++ }
    else { emit(clear); dict = new Map(); next = 258; codeSize = minCode + 1 }
    prefix = c
  }
  emit(prefix); emit(eoi)
  if (nbits > 0) bytes.push(bits & 255)
  out.push(minCode)
  for (let i = 0; i < bytes.length; i += 255) { const n = Math.min(255, bytes.length - i); out.push(n); for (let j = 0; j < n; j++) out.push(bytes[i + j]) }
  out.push(0)
}

/** frames: ImageData[] (same size). Returns a Blob. Yields to the browser between frames. */
export async function encodeGif(frames, fps = 12, onProgress) {
  const { width: w, height: h } = frames[0]
  const hist = new Uint32Array(32768)
  for (const f of frames) { const d = f.data; for (let i = 0; i < d.length; i += 28) hist[((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)]++ }
  const { pal } = medianCut(hist)
  const lut = new Int16Array(32768).fill(-1)
  const nearest = (r, g, b) => {
    const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    let v = lut[k]
    if (v >= 0) return v
    const rr = (r >> 3) * 255 / 31, gg = (g >> 3) * 255 / 31, bb = (b >> 3) * 255 / 31
    let best = 1e9; v = 0
    for (let i = 0; i < 256; i++) { const dr = pal[i * 3] - rr, dg = pal[i * 3 + 1] - gg, db = pal[i * 3 + 2] - bb, d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11; if (d < best) { best = d; v = i } }
    lut[k] = v; return v
  }
  const out = [71, 73, 70, 56, 57, 97, w & 255, w >> 8, h & 255, h >> 8, 0xf7, 0, 0]
  for (let i = 0; i < 768; i++) out.push(pal[i])
  out.push(0x21, 0xff, 11, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48, 3, 1, 0, 0, 0) // loop forever
  const delay = Math.round(100 / fps)
  for (let f = 0; f < frames.length; f++) {
    const d = frames[f].data, idx = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, t = (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) * 0.9
      idx[y * w + x] = nearest(Math.max(0, Math.min(255, d[i] + t)) | 0, Math.max(0, Math.min(255, d[i + 1] + t)) | 0, Math.max(0, Math.min(255, d[i + 2] + t)) | 0)
    }
    out.push(0x21, 0xf9, 4, 0, delay & 255, delay >> 8, 0, 0)
    out.push(0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0)
    lzw(idx, out)
    if (onProgress) onProgress((f + 1) / frames.length)
    await new Promise((r) => setTimeout(r, 0))
  }
  out.push(0x3b)
  return new Blob([new Uint8Array(out)], { type: 'image/gif' })
}
