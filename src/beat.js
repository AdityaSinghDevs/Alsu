import { BEATS, DOWNBEAT_PHASE } from './beatmap'
import { songTime } from './music'
import { BEAT_SYNC } from './content'

let idx = 0
/** index of the last beat at or before song time t */
function at(t) {
  if (idx >= BEATS.length || BEATS[idx] > t) idx = 0
  while (idx + 1 < BEATS.length && BEATS[idx + 1] <= t) idx++
  return idx
}
/** { pulse 0..1 (1 right on a beat, falling off), down: true on the first beat of a bar } or null when the song is not playing */
export function beatNow() {
  const t = songTime()
  if (t == null || !BEAT_SYNC) return null
  const i = at(t), since = t - BEATS[i]
  return { pulse: Math.exp(-since * 7), down: i % 4 === DOWNBEAT_PHASE }
}
/** seconds until the next beat (every = 1) or the next bar start (every = 4); 0 if the song is not playing or sync is off */
export function waitForBeat(every = 1, maxWait = 2.2) {
  const t = songTime()
  if (t == null || !BEAT_SYNC) return 0
  const i = at(t)
  for (let j = i + 1; j < BEATS.length; j++) {
    if (every === 1 || j % 4 === DOWNBEAT_PHASE) { const w = BEATS[j] - t; return w <= maxWait ? w : 0 }
  }
  return 0
}

/** the start of the bar (first beat) closest to song second t */
export function nearestDownbeat(t) {
  let best = null
  for (let j = 0; j < BEATS.length; j++) if (j % 4 === DOWNBEAT_PHASE && (best == null || Math.abs(BEATS[j] - t) < Math.abs(best - t))) best = BEATS[j]
  return best ?? t
}
