import { MUSIC, MUSIC_START, VOICE } from './content'
const START = Number(new URLSearchParams(location.search).get('t') ?? MUSIC_START) || 0
let audio, ctx, gain, fallback

let wanted = false, didSeek = false
function applyStart() { if (wanted && !didSeek && audio && audio.readyState >= 1) { try { audio.currentTime = START; didSeek = true } catch (e) {} } }

function init() {
  if (ctx) return
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {} // iPhone: play even on silent switch
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  gain = ctx.createGain()
  gain.gain.value = 0
  gain.connect(ctx.destination)
  audio = new Audio(MUSIC)
  audio.preload = 'auto'
  audio.playsInline = true
  audio.setAttribute('playsinline', '')
  audio.addEventListener('loadedmetadata', () => { if (!wanted) audio.currentTime = START; else applyStart() })
  audio.addEventListener('canplay', applyStart)
  audio.addEventListener('ended', () => { audio.currentTime = START; audio.play().catch(() => {}) })
  // iPhones ignore audio.volume, so route through WebAudio when hosted
  if (location.protocol.startsWith('http')) ctx.createMediaElementSource(audio).connect(gain)
  else audio.volume = 0
  audio.onerror = pad // no song yet: play a soft placeholder chord
}

// Call on ANY tap/click/touch (iOS only counts touchend/click as an audio unlock): prepares audio silently.
export function unlockAudio() {
  init()
  ctx.resume().catch(() => {})
  if (wanted) { if (audio.paused && !fallback) audio.play().catch(() => {}); return }
  audio.play().then(() => { if (!wanted) audio.pause() }).catch(() => {})
}

// The long-press on the flower: really start the song (from START) at volume 0, the hold raises it.
export function startMusic() {
  init()
  preloadVoice()
  ctx.resume().catch(() => {})
  if (!wanted) {
    wanted = true
    applyStart()
  }
  if (!fallback) audio.play().catch(() => {})
  // if the browser still refused, try again shortly and on every later touch
  setTimeout(nudgeMusic, 250)
  setTimeout(nudgeMusic, 900)
}

// keep trying on every gesture until playback is really running (touchend/click are what iOS trusts)
export function nudgeMusic() {
  if (!ctx || !wanted) return
  ctx.resume().catch(() => {})
  if (audio.paused && !fallback) audio.play().catch(() => {})
}

// start loading the song the moment the page opens, so it's ready (and starts instantly) when she long-presses
if (typeof window !== 'undefined') {
  try { init(); audio.load() } catch (e) {}
  try { fetch(MUSIC).catch(() => {}) } catch (e) {}
}

if (typeof window !== 'undefined') {
  for (const ev of ['touchend', 'click', 'pointerup', 'keydown']) window.addEventListener(ev, () => (wanted ? nudgeMusic() : unlockAudio()), { passive: true })
}

function pad() {
  fallback = true
  for (const f of [220, 277.18, 329.63, 440]) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = f
    g.gain.value = 0.06
    o.connect(g).connect(gain)
    o.start()
  }
}

export function setVolume(v, secs = 0.1) {
  if (!ctx) return
  gain.gain.setTargetAtTime(v, ctx.currentTime, secs / 3)
  if (!location.protocol.startsWith('http')) audio.volume = v
}

let noise
export function tick(soft) {
  if (!ctx) return
  if (!noise) {
    noise = ctx.createBuffer(1, 1200, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
  }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = noise
  f.type = 'bandpass'
  f.frequency.value = (soft ? 1800 : 2600) + Math.random() * 900
  g.gain.value = soft ? 0.05 : 0.08
  src.connect(f).connect(g).connect(ctx.destination)
  src.start()
}

// her voice note: ducks the song, plays over it, then lets the song swell back
let voiceBuf, voiceLoading
function loadVoice() {
  if (voiceBuf || voiceLoading || !ctx) return
  voiceLoading = fetch(VOICE).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((b) => { voiceBuf = b }).catch(() => {})
}
export function preloadVoice() { try { loadVoice() } catch (e) {} }
export async function playVoice() {
  try {
    loadVoice()
    await voiceLoading
    if (!voiceBuf) return
    await ctx.resume()
    const src = ctx.createBufferSource(), g = ctx.createGain()
    src.buffer = voiceBuf
    g.gain.value = 1
    src.connect(g).connect(ctx.destination)
    setVolume(0.25, 1.5)
    src.onended = () => setVolume(1, 4)
    src.start()
  } catch (e) { setVolume(1, 2) }
}
