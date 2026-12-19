import { MUSIC, MUSIC_START, VOICE, LOOP_FADE_IN } from './content'
const START = Number(new URLSearchParams(location.search).get('t') ?? MUSIC_START) || 0
let audio, ctx, gain, fallback, lastVol = 0

let noise
let wanted = false, didSeek = false
function applyStart() { if (wanted && !didSeek && audio && audio.readyState >= 1) { try { audio.currentTime = START; didSeek = true } catch (e) {} } }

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

export function tick(soft) {
  if (!ctx || !noise || ctx.state !== 'running') return // a tick scheduled on a still-suspended engine would arrive late and bunch up
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = noise
  f.type = 'bandpass'
  f.frequency.value = (soft ? 1800 : 2600) + Math.random() * 900
  g.gain.value = soft ? 0.05 : 0.08
  src.connect(f).connect(g).connect(ctx.destination)
  src.start()
}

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
      for (let b = 0; b < beats; b++) for (const [off, amp, f] of [[0, 0.5, 58], [0.23, 0.36, 50]]) {
        const t = ctx.currentTime + 0.02 + b * gapSecs + off, o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09)
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.32)
      }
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
