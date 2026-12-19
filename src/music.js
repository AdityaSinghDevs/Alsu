import { MUSIC, MUSIC_START, VOICE, LOOP_FADE_IN } from './content'
const START = Number(new URLSearchParams(location.search).get('t') ?? MUSIC_START) || 0
let audio, ctx, gain, fallback, lastVol = 0

let noise, thumpBuf, thumpKey
let wanted = false, didSeek = false
function applyStart() { if (wanted && !didSeek && audio && audio.readyState >= 1) { try { audio.currentTime = START; didSeek = true } catch (e) {} } }

// the opening heartbeat (lub-dub x beats) rendered once into a buffer: same pitches and envelope as the old oscillators, but at the tap it is just "play"
function makeThump(beats, gap) {
  const sr = ctx.sampleRate, len = Math.ceil(((beats - 1) * gap + 0.23 + 0.32) * sr)
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0)
  for (let b = 0; b < beats; b++) for (const [off, amp, f] of [[0, 0.5, 58], [0.23, 0.36, 50]]) {
    const s0 = Math.floor((b * gap + off) * sr), n = Math.floor(0.3 * sr)
    let ph = 0
    for (let i = 0; i < n && s0 + i < len; i++) {
      const t = i / sr
      const fr = t < 0.09 ? f * 1.6 * Math.pow(1 / 1.6, t / 0.09) : f // pitch drops from 1.6x to f over 0.09s
      ph += (2 * Math.PI * fr) / sr
      const env = t < 0.02 ? 0.0001 * Math.pow(amp / 0.0001, t / 0.02) : amp * Math.pow(0.0001 / amp, Math.min(1, (t - 0.02) / 0.26))
      d[s0 + i] += Math.sin(ph) * env
    }
  }
  thumpKey = beats + ':' + gap
  return buf
}

function init() {
  if (ctx) return
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {} // iPhone: play even on silent switch
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  gain = ctx.createGain()
  gain.gain.value = 0
  gain.connect(ctx.destination)
  audio = new Audio()
  audio.preload = 'none' // the song is only fetched later (preloadSong), so it doesn't compete with the first screens
  audio.src = MUSIC
  audio.playsInline = true
  audio.setAttribute('playsinline', '')
  audio.addEventListener('loadedmetadata', () => { if (!wanted) audio.currentTime = START; else applyStart() })
  audio.addEventListener('canplay', applyStart)
  audio.addEventListener('ended', () => { // loop: restart from the start second and fade back in slowly
    audio.currentTime = START; audio.play().catch(() => {})
    if (gain && location.protocol.startsWith('http')) { const t = ctx.currentTime, v = lastVol; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(0, t); gain.gain.setTargetAtTime(v, t + 0.1, LOOP_FADE_IN / 3) }
  })
  // iPhones ignore audio.volume, so route through WebAudio when hosted
  if (location.protocol.startsWith('http')) ctx.createMediaElementSource(audio).connect(gain)
  else audio.volume = 0
  audio.onerror = pad // no song yet: play a soft placeholder chord
  noise = ctx.createBuffer(1, 1200, ctx.sampleRate) // the typing tick's click, built once here
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
  thumpBuf = makeThump(4, 0.62) // the opening heartbeat, rendered once here
}

// start fetching the song (called a few seconds after the opening, in the background; or at once for ?seed / ?tour)
let songOn = false
export function preloadSong() {
  if (songOn) return
  songOn = true
  try { init(); audio.preload = 'auto'; audio.load() } catch (e) {}
  try { fetch(MUSIC).catch(() => {}) } catch (e) {}
}

// Call on ANY tap/click/touch (iOS only counts touchend/click as an audio unlock): prepares audio silently.
export function unlockAudio() {
  init()
  ctx.resume().catch(() => {})
  if (!songOn && !wanted) return // only wake the audio engine for now; the song element is unlocked by the next tap once it is loading
  if (wanted) { if (audio.paused && !fallback) audio.play().catch(() => {}); return }
  audio.play().then(() => { if (!wanted) audio.pause() }).catch(() => {})
}

// The long-press on the flower: really start the song (from START) at volume 0, the hold raises it.
export function startMusic() {
  init()
  preloadSong()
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
  try { init() } catch (e) {} // creates the (still suspended) audio engine and the tick sound early; the song itself waits for preloadSong()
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
  lastVol = v
  gain.gain.setTargetAtTime(v, ctx.currentTime, secs / 3)
  if (!location.protocol.startsWith('http')) audio.volume = v
}

// one typing click, `delay` seconds from now on the audio engine's own clock (so a busy page can't make it late)
export function tickAt(delay, soft) {
  if (!ctx || !noise) return
  if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return } // a click scheduled on a suspended engine would arrive late and bunch up
  const t = ctx.currentTime + Math.max(0.003, delay)
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = noise
  f.type = 'bandpass'
  f.frequency.value = (soft ? 1800 : 2600) + Math.random() * 900
  g.gain.value = soft ? 0.05 : 0.08
  src.connect(f).connect(g).connect(ctx.destination)
  src.start(t)
}
export const tick = (soft) => tickAt(0, soft)

// her voice note: ducks the song, plays over it, then lets the song swell back
let voiceBuf, voiceLoading, voiceSrc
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
    src.onended = () => { if (voiceSrc === src) { voiceSrc = null; setVolume(1, 4) } }
    voiceSrc = src
    src.start()
  } catch (e) { setVolume(1, 2) }
}

/** where the song is right now in seconds (null if it is not playing yet) */
export function songTime() { return audio && !fallback && !audio.paused && audio.readyState >= 2 ? audio.currentTime : null }

/** a soft synthesized heartbeat (lub-dub), used by the opening; works as soon as audio is unlocked by a tap */
export function thump(beats = 2, gapSecs = 0.95) {
  try { init() } catch (e) { return Promise.resolve() }
  const go = () => {
    try {
      if (!thumpBuf || thumpKey !== beats + ':' + gapSecs) thumpBuf = makeThump(beats, gapSecs)
      const src = ctx.createBufferSource()
      src.buffer = thumpBuf
      src.connect(ctx.destination)
      src.start(ctx.currentTime + 0.02)
    } catch (e) {}
  }
  // wait until the audio engine is really running (it takes a moment on the very first visit), so the sound starts when the caller's vibration does
  return Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 600))]).then(go)
}

/** replay: silence her voice note and start the song again from its start second */
export function restartMusic() {
  try { if (voiceSrc) { const v = voiceSrc; voiceSrc = null; v.stop() } } catch (e) {}
  init()
  ctx.resume().catch(() => {})
  wanted = true
  if (!fallback) { try { audio.currentTime = START } catch (e) {} audio.play().catch(() => {}) }
  setVolume(0.5, 0.05)
  setTimeout(nudgeMusic, 250)
}

/** crossfade jump: fade the song out, continue from second `to`, fade back in */
export function jumpMusic(to, out = 1.2, inn = 1.8) {
  if (!ctx || !wanted || fallback || !audio) return
  setVolume(0, out)
  setTimeout(() => {
    try { audio.currentTime = to } catch (e) {}
    audio.play().catch(() => {})
    setVolume(1, inn)
  }, out * 1000)
}
