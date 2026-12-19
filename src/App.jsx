import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import WordCard from './components/WordCard'
import Experience from './components/Experience'
import code1 from './utils/petalCoordinates.js?raw'
import code2 from './shaders/wordShaders.js?raw'
import { MEMORIES, BUILD_CUE, MUSIC_HOLD_MIN, MUSIC_HOLD_MAX, LINES, BLOOM, FINAL, BRIDGE, HOLD_SECS, INTERLUDE, ASK_TAP, TRANSLATIONS, PARADISE, FOREVER, SAVE_LABELS, SAVE_GUIDE, SAVE_NOTES, GIF_SECS, GIF_WIDTH, OVERTURE_LINE, OVERTURE_HINT, OVERTURE_ON, BUILD_CUE_SECS, REPLAY_LABEL } from './content'
import { headScreen, cap } from './capture'
import { encodeGif } from './gif'
import { QUIZ, REPLY_SECS } from './quiz'
import { HOME, TITLE } from './home'
import { rich } from './utils/rich'
import Bud3D from './components/Bud3D'
import BunnyScene from './components/Bunny'
import { startMusic, nudgeMusic, setVolume, tickAt, playVoice, thump, unlockAudio, restartMusic, preloadSong } from './music'
import { buzz, heartbeat, stopBuzz } from './haptic'
import Constellation from './components/Constellation'

const stars = Array.from({ length: 220 }, (_, i) => ({ width: i % 12 ? 1 : 2, height: i % 12 ? 1 : 2, left: Math.random() * 100 + '%', top: Math.random() * 100 + '%', animationDelay: -Math.random() * 4 + 's' }))

async function prepare() {
  const custom = LINES.map((text) => ({ lang: 'us', text, font: 'custom' }))
  const atlas = buildAtlas([...languages, ...custom], await loadFonts())
  const ours = atlas.entries.slice(languages.length)
  const flower = buildFlower([...atlas.entries, ...ours, ...ours, ...ours], { density: Math.min(innerWidth, innerHeight) < 700 ? 0.7 : 1.1 })
  return { atlas, flower }
}

function Question({ n, q, options, secs, onCorrect }) {
  const [pick, setPick] = useState(null)
  const [ok, setOk] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const choose = (i) => {
    if (ok) return
    clearTimeout(timer.current)
    const o = options[i], right = !!o.right, s = o.secs ?? secs ?? (right ? REPLY_SECS.right : REPLY_SECS.wrong)
    setPick(i)
    if (right) { setOk(true); timer.current = setTimeout(onCorrect, s * 1000) }
    else timer.current = setTimeout(() => setPick(null), s * 1000)
  }
  const bad = pick !== null && !ok
  return (
    <section>
      <div className="pane">
        <p className="eyebrow">{HOME.leads[n - 1] || HOME.leads[HOME.leads.length - 1]}</p>
        <h2>{rich(q)}</h2>
        <div className="opts">
          {options.map((o, i) => <button key={o.text + i} className={(ok && pick === i ? 'right ' : '') + (bad && pick === i ? 'wrong shake' : '')} onClick={() => choose(i)}>{rich(o.text)}</button>)}
        </div>
        <p className="reply" key={pick === null ? 'none' : pick}>{pick !== null ? rich(options[pick].reply) : ''}</p>
      </div>
    </section>
  )
}

function Hold({ ready, onDone }) {
  const [p, setP] = useState(0)
  const down = useRef(false)
  const pRef = useRef(0)
  const armed = useRef(0)
  useEffect(() => {
    let v = 0, last = performance.now(), id, fin = false, wasDown = false
    const tick = (now) => {
      const dt = (now - last) / 1000
      last = now
      v = Math.max(0, Math.min(1, v + (down.current ? dt / HOLD_SECS : -dt / 3)))
      setP(v)
      pRef.current = v
      if (down.current && v < 1 && now > armed.current) armed.current = now + heartbeat(v, HOLD_SECS) - 100 // continuous heartbeat that quickens as the seed grows (restarted if it ever runs out)
      if (!down.current && wasDown) stopBuzz()
      wasDown = down.current
      if (v >= 1 && ready && !fin) fin = true
      setVolume(down.current || v > 0 ? MUSIC_HOLD_MIN + (MUSIC_HOLD_MAX - MUSIC_HOLD_MIN) * Math.pow(v, 0.8) : 0, 0.15) // audible from the first moment of the hold
      if (v >= 1 && ready) return onDone()
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [ready])
  const release = () => (down.current = false)
  return (
    <div className="overlay pop">
      <Constellation pRef={pRef} />
      <div className="pane center">
        <p className="eyebrow">{HOME.seed.eyebrow}</p>
        <h2>{rich(HOME.seed.title)}</h2>
        <p className="lede center-text">Tap and hold the flower.</p>
        <Bud3D pRef={pRef} className="bud" style={{ filter: `drop-shadow(0 0 ${6 + p * 26}px rgba(255,127,176,${0.3 + p * 0.5}))` }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = true; startMusic(); armed.current = performance.now() + heartbeat(pRef.current, HOLD_SECS) - 100 }}
          onTouchStart={() => startMusic()} onTouchEnd={() => nudgeMusic()} onPointerUp={() => { release(); nudgeMusic() }} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()} />
        <p className="pct">{ready ? Math.round(p * 100) + '%' : HOME.seed.pct}</p>
      </div>
    </div>
  )
}

function greeting() {
  const n = new Date(), h = n.getHours()
  const day = HOME.greetDates.find((g) => g.m === n.getMonth() + 1 && g.d === n.getDate())
  if (day) return day.text
  const g = HOME.greet.find((x) => (x.from <= x.to ? h >= x.from && h <= x.to : h >= x.from || h <= x.to))
  return g ? g.text : ''
}

function Reveal({ children, className = '' }) {
  const ref = useRef(null), [on, setOn] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.25 })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  return <div ref={ref} className={'rv ' + (on ? 'in ' : '') + className}>{children}</div>
}

function CountUp({ to }) {
  const ref = useRef(null), [v, setV] = useState(0)
  useEffect(() => {
    let id, started = false
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started) return
      started = true
      const t0 = performance.now()
      const step = (now) => { const p = Math.min(1, (now - t0) / 2600); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) id = requestAnimationFrame(step) }
      id = requestAnimationFrame(step)
    }, { threshold: 0.4 })
    o.observe(ref.current)
    return () => { o.disconnect(); cancelAnimationFrame(id) }
  }, [to])
  return <em ref={ref}>{v}</em>
}

// two rows of "I love you" in different languages drifting in opposite directions
function Ticker({ rows }) {
  return (
    <div className="ticker" aria-hidden>
      {rows.map((r, i) => <div key={i} className={'trow ' + (i % 2 ? 'rev' : '')}><span>{[...r, ...r].join('   \u00b7   ')}</span></div>)}
    </div>
  )
}

function BunnySection({ idx, onCaught }) {
  const ref = useRef(null), [on, setOn] = useState(false), [play, setPlay] = useState(false), [got, setGot] = useState(false)
  const B = HOME.critters[idx] || HOME.critters[0]
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.6 })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  return (
    <section ref={ref} className="bunnySec">
      <BunnyScene kind={B.kind} active={on} onPlay={() => setPlay(true)} onCaught={() => { setGot(true); setTimeout(onCaught, 3400) }} />
      <div className="bunnyText">
        <p className="eyebrow">{B.eyebrow}</p>
        <h2 className={play || got ? 'show' : ''}>{rich(got ? B.caught : B.prompt)}</h2>
      </div>
    </section>
  )
}

function Gate({ onUnlock }) {
  const [v, setV] = useState(''), [state, setState] = useState(null)
  const g = HOME.gate
  const submit = (e) => {
    e.preventDefault()
    if (state === 'ok') return
    const t = v.toLowerCase().replace(/[^a-z ]/g, '')
    if (g.accept.some((a) => t.includes(a))) { setState('ok'); setTimeout(onUnlock, 1500) } else setState('no')
  }
  return (
    <section><div className="pane">
      <Reveal>
        <p className="eyebrow">{g.eyebrow}</p>
        <h2>{rich(g.title)}</h2>
        <form className={'search ' + (state === 'no' ? 'shake' : '')} onSubmit={submit}>
          <input value={v} onChange={(e) => { setV(e.target.value); if (state === 'no') setState(null) }} placeholder={g.placeholder} autoComplete="off" autoCapitalize="off" spellCheck="false" />
          <button type="submit">{g.button}</button>
        </form>
        <p className="reply">{state === 'ok' ? rich(g.right) : state === 'no' ? rich(g.wrong) : ''}</p>
        <p className="tiny">{g.hint}</p>
      </Reveal>
    </div></section>
  )
}

function CodeTyper({ text, done }) {
  const ref = useRef(null)
  useEffect(() => {
    let idx = 0, last = performance.now(), id
    const step = (now) => {
      idx = Math.min(text.length, idx + ((now - last) / 1000) * 420) // typing speed: characters per second
      last = now
      const from = text.lastIndexOf('\n', Math.max(0, idx - 1800)) + 1
      if (ref.current) ref.current.textContent = text.slice(from, Math.floor(idx)) + '▌'
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [text])
  return <pre className={done ? 'code fade' : 'code'}><div ref={ref} /></pre>
}

function Typed({ parts, onDone }) {
  const [text, setText] = useState('')
  useEffect(() => {
    // same typing as before (same random gaps, same pauses), but laid out on one timeline: the text always shows what the clock says (it catches up after a busy moment
    // instead of slipping), and every click is scheduled ahead on the audio clock, one per letter
    const ev = [] // [ms, text shown, click: null (none) | false (normal) | true (soft)]
    let t = 0
    parts.forEach((p, i) => {
      for (let c = 1; c <= p.length; c++) { ev.push([t, p.slice(0, c), p[c - 1] === ' ' ? null : false]); t += 50 + Math.random() * 60 }
      if (i === parts.length - 1) return
      t += 1000
      for (let c = p.length - 1; c >= 0; c--) { ev.push([t, p.slice(0, c), true]); t += 24 }
      t += 400
    })
    let shown = 0, sched = 0, id
    const start = performance.now()
    const step = () => {
      const e = performance.now() - start
      while (sched < ev.length && ev[sched][0] <= e + 200) { const d = (ev[sched][0] - e) / 1000; if (ev[sched][2] !== null && d > -0.08) tickAt(d, ev[sched][2]); sched++ }
      let j = shown
      while (j < ev.length && ev[j][0] <= e) j++
      if (j > shown) { shown = j; setText(ev[j - 1][1]) }
      if (e >= t) return onDone()
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [])
  return <p className="caret">{rich(text)}</p>
}

const ramp = (x) => x * x * (3 - 2 * x)
// purely cosmetic: counts up over the growth so it feels live
function Counter({ total, langs, secs = 27 }) {
  const [v, setV] = useState([0, 0])
  useEffect(() => {
    const t0 = performance.now()
    let s = 0, l = 0
    const id = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 1000 / secs)
      const e = 0.04 + 0.96 * ramp(p)
      s = Math.max(s, Math.min(total, Math.floor(total * (p >= 1 ? 1 : e) - Math.random() * total * 0.01)))
      l = Math.max(l, Math.min(langs, Math.floor(langs * Math.min(1, e * 1.15) - Math.random() * 2)))
      if (p >= 1) { s = total; l = langs; clearInterval(id) }
      setV([Math.max(0, s), Math.max(0, l)])
    }, 90)
    return () => clearInterval(id)
  }, [])
  return <div className="counter"><div><span className="counter-value">{v[0]}/{total}</span> <small>sentences</small></div><div><span className="counter-value">{v[1]}/{langs}</span> <small>languages</small></div></div>
}

const FINAL_START = 1, FINAL_STEP = 1.8 // seconds: the ending lines appear one after another
const parDelay = FINAL_START + FINAL.length * FINAL_STEP
const POEM_AT = parDelay + 5.5, POEM_STEP = 2 // the poem starts once the heart has settled beside the paradise line
const KEEP_AT = POEM_AT + (FOREVER.length - 1) * POEM_STEP + 1.8 // save + replay buttons come in as the last poem line is arriving

/** last line of the ending: a heart leaves the flower, flies across and settles beside the words */
function Paradise() {
  const slot = useRef(null)
  useEffect(() => {
    const t = setTimeout(() => {
      const el = slot.current
      if (!el) return
      const r = el.getBoundingClientRect(), ex = r.left + r.width / 2, ey = r.top + r.height / 2
      const sx = headScreen.ok ? headScreen.x : innerWidth / 2, sy = headScreen.ok ? headScreen.y : innerHeight * 0.35
      const dx = sx - ex, dy = sy - ey, fs = getComputedStyle(el).fontSize
      const made = []
      for (let i = 0; i < 8; i++) {
        const h = document.createElement('div')
        h.textContent = '♥'
        Object.assign(h.style, { position: 'fixed', left: ex + 'px', top: ey + 'px', fontSize: fs, color: i ? '#ffb3d1' : '#ff5c93', textShadow: '0 0 14px #ff5c93, 0 0 30px rgba(255,92,147,.6)', pointerEvents: 'none', zIndex: 30, opacity: 0, willChange: 'transform, opacity' })
        document.body.appendChild(h); made.push(h)
        const k = i === 0 ? 1 : 0.5 - i * 0.04, bow = -Math.min(160, Math.abs(dy) * 0.5 + 40)
        const a = h.animate([
          { opacity: 0, transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) scale(${3 * k})` },
          { opacity: i ? 0.55 : 1, offset: 0.15, transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) scale(${3 * k})` },
          { opacity: i ? 0.4 : 1, offset: 0.55, transform: `translate(-50%,-50%) translate(${dx * 0.35 + 30}px,${dy * 0.45 + bow}px) scale(${2 * k})` },
          { opacity: i ? 0 : 1, transform: `translate(-50%,-50%) translate(0px,0px) scale(${k})` },
        ], { duration: 2800, delay: i * 90, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' })
        a.onfinish = () => { h.remove(); if (i === 0) el.classList.add('on') }
      }
      el._cleanup = () => made.forEach((h) => h.remove())
    }, (parDelay + 2.4) * 1000)
    return () => { clearTimeout(t); slot.current?._cleanup?.() }
  }, [])
  return <p style={{ animationDelay: parDelay + 's' }}>{rich(PARADISE)} <span className="hslot" ref={slot}>♥</span></p>
}

/** two tiny, quiet buttons: keep the ending as a picture, or as a short looping GIF */
function SaveBar({ onReplay }) {
  const [st, setSt] = useState('idle')
  const [pct, setPct] = useState(0)
  const [note, setNote] = useState(null)
  const flash = (k) => { setNote(k); setTimeout(() => setNote((n) => (n === k ? null : n)), 4500) }
  const decorate = (x, w, h) => { // the ending words drawn over the picture/GIF: message, paradise line, then the poem
    const u = Math.min(w * 0.058, h * 0.05)
    const rows = [
      [FINAL[0], 0.62, 300, '#e9cfd9', 0],
      [FINAL[1], 0.62, 300, '#e9cfd9', 0],
      [FINAL[2], 1.2, 400, '#ffe6ef', 0],
      [PARADISE + ' ♥', 0.8, 400, '#f4b8c9', 0],
      ...FOREVER.map((l, i) => [l, 0.5, 300, '#e6c4d2', i === 0 ? 1.2 : 0]),
    ].map(([t, k, wt, col, pre]) => {
      let s = Math.round(u * k) // shrink a line until it fits the width
      for (; s > 8; s--) { x.font = `italic ${wt} ${s}px "Cormorant Garamond", Georgia, serif`; if (x.measureText(t).width <= w * 0.92) break }
      return { t, s, wt, col, pre: pre * u * 0.5 }
    })
    const gap = u * 0.2, total = rows.reduce((a, r) => a + r.s * 1.3 + gap + r.pre, 0)
    const top = h * 0.95 - total
    x.save()
    const g = x.createLinearGradient(0, top - u * 2, 0, h) // soft dark fade behind the words so they stay readable
    g.addColorStop(0, 'rgba(4,1,3,0)'); g.addColorStop(0.35, 'rgba(4,1,3,.7)'); g.addColorStop(1, 'rgba(4,1,3,.85)')
    x.fillStyle = g; x.fillRect(0, top - u * 2, w, h - top + u * 2)
    x.textAlign = 'center'; x.shadowColor = '#000'; x.shadowBlur = u * 0.5
    let y = top
    rows.forEach((r) => { y += r.pre + r.s * 1.3; x.font = `italic ${r.wt} ${r.s}px "Cormorant Garamond", Georgia, serif`; x.fillStyle = r.col; x.fillText(r.t, w / 2, y); y += gap })
    x.restore()
  }
  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
  const photo = () => {
    if (st !== 'idle') return
    cap.photo = (c) => {
      const o = document.createElement('canvas'); o.width = c.width; o.height = c.height
      const x = o.getContext('2d'); x.drawImage(c, 0, 0); decorate(x, o.width, o.height)
      o.toBlob((b) => { if (b) { save(b, 'for-alice.png'); flash('pic') } })
    }
  }
  const gif = () => {
    if (st !== 'idle') return
    const c = cap.canvas; if (!c) return
    const W = Math.min(GIF_WIDTH, c.width), H = Math.round(W * c.height / c.width), fps = 12, total = Math.round(GIF_SECS * fps)
    const o = document.createElement('canvas'); o.width = W; o.height = H
    const x = o.getContext('2d', { willReadFrequently: true }), frames = []
    setSt('rec'); setPct(0); setNote('rec')
    const g = { fps, total, count: 0, next: 0, onFrame: (cv) => {
      x.drawImage(cv, 0, 0, W, H); decorate(x, W, H); frames.push(x.getImageData(0, 0, W, H)); g.count++; setPct(g.count / total)
      if (g.count >= total) { setSt('enc'); setPct(0); setNote('enc'); encodeGif(frames, fps, setPct).then((b) => { save(b, 'for-alice.gif'); setSt('idle'); flash('gif') }).catch(() => setSt('idle')) }
    } }
    cap.gif = g
  }
  const stop = (e) => e.stopPropagation()
  const ico = { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }
  return (
    <div className="keep" style={{ animationDelay: KEEP_AT + 's' }} onPointerDown={stop} onClick={stop}>
      <p className="keepnote" key={note || 'guide'}>{note ? SAVE_NOTES[note] : SAVE_GUIDE}</p>
      <div className="keepbtns">
        <button onClick={photo} disabled={st !== 'idle'}>
          <svg {...ico}><path d="M4 8h3l1.6-2h6.8L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.4" /></svg><span>{SAVE_LABELS[0]}</span>
        </button>
        <button onClick={gif} disabled={st !== 'idle'} className={st !== 'idle' ? 'busy' : ''}>
          <svg {...ico}><rect x="3.5" y="6" width="17" height="12" rx="2.5" /><path d="M10 9.6v4.8l4-2.4z" /></svg><span>{st === 'idle' ? SAVE_LABELS[1] : Math.round(pct * 100) + '%'}</span>
        </button>
      </div>
      <button className="replay" onClick={onReplay}><svg {...ico}><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4v4.5h4.5" /></svg><span>{REPLAY_LABEL}</span></button>
    </div>
  )
}

function Bloom({ data, onReplay }) {
  const [typed, setTyped] = useState(false)
  const [ended, setEnded] = useState(false)
  const [done, setDone] = useState(false)
  const [cueOut, setCueOut] = useState(false)
  const [tour, setTour] = useState(false)
  const [bridge, setBridge] = useState(false)
  const [bridged, setBridged] = useState(false)
  const [noteOn, setNoteOn] = useState(true)
  const [word, setWord] = useState(null)
  const [msg, setMsg] = useState(null)
  const [sub, setSub] = useState(null)
  const [ask, setAsk] = useState(false)
  const onPhase = (p) => {
    if (p === 'msg') setMsg('in')
    else if (p === 'fast') { setMsg('out'); setTimeout(() => setMsg(null), 1800) }
    else if (p === 'ask') setAsk(true)
    else if (p === 'bfly') setAsk(false)
  }
  const [hintOn, setHintOn] = useState(false) // 'tap anywhere' comes last, after the buttons
  useEffect(() => {
    if (!ended) return
    const t = setTimeout(() => setHintOn(true), (KEEP_AT + 2.8) * 1000)
    return () => clearTimeout(t)
  }, [ended])
  const [skipTour, setSkipTour] = useState(false)
  const [jump, setJump] = useState(false)
  const corner = useRef([])
  // secret skips (top-left corner, 5 quick taps): while the lily is still building -> straight to 'let me light them up for you' (the glow finale); later during the tour -> straight to the end (Enter also skips to the end on a computer)
  const cornerSkip = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (e.clientX - r.left > 90 || e.clientY - r.top > 90) return
    const now = performance.now()
    corner.current = [...corner.current.filter((x) => now - x < 2500), now]
    if (corner.current.length >= 5) { corner.current = []; if (!tour) { setJump(true); setDone(true); setNoteOn(false); setTimeout(() => setTour(true), 400) } else setSkipTour(true) }
  }
  useEffect(() => {
    if (!tour) return
    const onKeyDown = (event) => {
      if (event.key === 'Enter' && !event.repeat) { event.preventDefault(); setSkipTour(true) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tour])
  useEffect(() => {
    if (!done) return
    if (new URLSearchParams(location.search).has('tour')) { const t = setTimeout(() => setTour(true), 500); return () => clearTimeout(t) }
  }, [done])
  useEffect(() => { // lily message -> time to read -> typed bridge line -> tour starts
    if (!typed) return
    const t = setTimeout(() => setBridge(true), 7000)
    return () => clearTimeout(t)
  }, [typed])
  useEffect(() => {
    if (!bridged) return
    const t = setTimeout(() => setTour(true), 2200)
    return () => clearTimeout(t)
  }, [bridged])
  useEffect(() => {
    if (!tour) return
    const t = setTimeout(() => setNoteOn(false), 2500) // the bridge line fades while the camera starts to move
    return () => clearTimeout(t)
  }, [tour])
  useEffect(() => {
    if (!ended) return
    const t = setTimeout(playVoice, 1200)
    return () => clearTimeout(t)
  }, [ended])
  useEffect(() => {
    setVolume(1, 8)
    const tc = setTimeout(() => setCueOut(true), BUILD_CUE_SECS * 1000) // build cue: read in ~2s, then gone so the build is clear
    const t = setTimeout(() => setDone(true), new URLSearchParams(location.search).has('tour') ? 100 : 27000)
    return () => { clearTimeout(t); clearTimeout(tc) }
  }, [])
  return (
    <div className="stage" onPointerDown={cornerSkip}>
      <Canvas dpr={[1, 2]} gl={{ antialias: false }} camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}>
        <Experience atlas={data.atlas} flower={data.flower} playId={0} tour={tour} skipTour={skipTour} jump={jump} onWord={setWord} onSub={setSub} onPhase={onPhase} onEnd={() => setEnded(true)} />
      </Canvas>
      <CodeTyper text={code1 + code2} done={done} />
      <div className={'cue script' + (done || cueOut ? ' out' : '')}>{BUILD_CUE.map((l, i) => <p key={l} style={{ animationDelay: 0.3 + i * 1.0 + 's' }}>{rich(l)}</p>)}</div>
      <div className="glow" />
      {!tour && <Counter total={data.flower.count} langs={languages.length} />}
      {word && <WordCard ph={word} atlas={data.atlas.canvas} top={ended} />}
      {msg && <div className={'mid script' + (msg === 'out' ? ' out' : '')}>{INTERLUDE.map((l, i) => <p key={l} style={{ animationDelay: 0.3 + i * 1.6 + 's' }}>{rich(l)}</p>)}</div>}
      {done && noteOn && !new URLSearchParams(location.search).has('tour') && (
        <div className={'note' + (tour ? ' out' : '')}>
          {bridge ? <Typed key="bridge" parts={[BRIDGE]} onDone={() => setBridged(true)} /> : <><Typed parts={BLOOM[0]} onDone={() => setTyped(true)} />{typed && <p>{rich(BLOOM[1])}</p>}</>}
        </div>
      )}
      {ended && (
        <div className="ending script">
          <div className="final">{FINAL.map((l, i) => <p key={l} style={{ animationDelay: FINAL_START + i * FINAL_STEP + 's' }}>{rich(l)}</p>)}<Paradise /></div>
          <div className="forever" style={{ '--d': POEM_AT + 's' }}>{FOREVER.map((l, i) => <p key={l} style={{ animationDelay: POEM_AT + i * POEM_STEP + 's' }}>{l}</p>)}</div>
          <SaveBar onReplay={onReplay} />
        </div>
      )}
      {sub && !MEMORIES.includes(sub.text) && <div className="sub" key={sub.text}><b>{sub.lang === 'us' ? '♡' : sub.lang}</b> {sub.lang === 'us' ? (TRANSLATIONS[sub.text] || sub.text) : 'I love you'}</div>}
      {ask && <div className="touchHint now"><p>{ASK_TAP}</p></div>}
      {ended && hintOn && !word && <div className="touchHint" style={{ animationDelay: '0s' }}><p>Tap anywhere on the flower, as many times as you like, to read everything I wrote for you.</p><small>drag to turn · pinch to zoom</small></div>}
    </div>
  )
}

/** The opening: black silence, one light pulsing like a heartbeat, one line. Touch it: the heartbeat sounds, the light opens into the first page. */
function Overture({ onDone }) {
  const [go, setGo] = useState(false)
  const open = () => {
    if (go) return
    setGo(true); unlockAudio(); thump(4, 0.62).then(() => buzz([45, 90, 45, 330, 45, 90, 45, 330, 45, 90, 45, 330, 45, 90, 45])) // vibration starts together with the sound
    setTimeout(onDone, 1900)
  }
  return (
    <div className={'overture' + (go ? ' go' : '')} onClick={open} onTouchEnd={(e) => { e.preventDefault(); open() }}>
      <div className="orb"><i /><i /><b /></div>
      <p className="script ovline">{OVERTURE_LINE}</p>
      <small className="ovhint">{OVERTURE_HINT}</small>
    </div>
  )
}

export default function App() {
  const [data, setData] = useState(null)
  const [bloom, setBloom] = useState(false)
  const [run, setRun] = useState(0) // replay: a new key remounts the whole build + tour from scratch
  const replay = () => { restartMusic(); setRun((n) => n + 1) }
  const [overture, setOverture] = useState(() => OVERTURE_ON && !['seed', 'tour'].some((k) => new URLSearchParams(location.search).has(k)))
  const [seedOnly, setSeedOnly] = useState(() => new URLSearchParams(location.search).has('seed')) // ?seed (or 5 quick taps on the home page) jumps straight to the first flower
  const homeTaps = useRef([])
  const homeTap = () => {
    const now = performance.now()
    homeTaps.current = [...homeTaps.current.filter((x) => now - x < 2500), now]
    if (homeTaps.current.length >= 5) { homeTaps.current = []; startMusic(); setSeedOnly(true); setSolved(QUIZ.length); setUnlocked(true) }
  }
  const [solved, setSolved] = useState(seedOnly ? QUIZ.length : 0)
  const [unlocked, setUnlocked] = useState(seedOnly)
  const [prog, setProg] = useState(0)
  const [caught, setCaught] = useState(() => new Set())
  const mainRef = useRef(null)
  const goLast = () => setTimeout(() => (solved === 0 ? mainRef.current?.querySelector('.qintro') : mainRef.current?.lastElementChild)?.scrollIntoView({ behavior: 'smooth' }), 150)
  useEffect(() => { if (!seedOnly && unlocked && solved < QUIZ.length) goLast() }, [solved, unlocked, caught])
  // the heavy background work (fonts + text atlas + flower, and the song download) starts a few seconds after the opening, while she reads the home page / does the quiz,
  // so it never competes with the opening and the first messages. ?seed / ?tour / the 5-tap shortcut start it at once.
  const prepStarted = useRef(false)
  useEffect(() => {
    if (prepStarted.current) return
    const q = new URLSearchParams(location.search), now = q.has('tour') || q.has('seed') || seedOnly
    if (overture && !now) return
    const run = () => {
      if (prepStarted.current) return
      prepStarted.current = true
      preloadSong()
      prepare().then((d) => { setData(d); if (q.has('tour')) setBloom(true) })
    }
    if (now) return run()
    const id = setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 3000 }) : run()), 5000)
    return () => clearTimeout(id)
  }, [overture, seedOnly])
  const C = HOME.considered, L = HOME.languages
  const ticks = useMemo(() => { const t = languages.filter((l) => l.font === 'latin').map((l) => l.text); return [t.slice(0, Math.ceil(t.length / 2)), t.slice(Math.ceil(t.length / 2))] }, [])
  const bb = (i) => HOME.bunnyBefore.includes(i + 1)
  const items = []
  if (!seedOnly && unlocked) items.push(<section key="qintro" className="qintro"><div className="pane"><Reveal><p className="eyebrow">{HOME.quizIntro.eyebrow}</p><h2>{rich(HOME.quizIntro.title)}</h2><p className="lede">{rich(HOME.quizIntro.lede)}</p><p className="hint">{HOME.quizIntro.hint} ↓</p></Reveal></div></section>)
  QUIZ.forEach((q, i) => {
    if (i > solved) return
    if (bb(i)) items.push(<BunnySection key={'b' + i} idx={HOME.bunnyBefore.indexOf(i + 1)} onCaught={() => setCaught((c) => new Set(c).add(i))} />)
    if (!bb(i) || caught.has(i)) items.push(<Question key={i} n={i + 1} {...q} onCorrect={() => setSolved((v) => Math.max(v, i + 1))} />)
  })
  return (
    <>
      {overture && <Overture onDone={() => setOverture(false)} />}
      <div className="sky">{stars.map((s, i) => <i key={i} style={s} />)}</div>
      {bloom ? <Bloom key={run} data={data} onReplay={replay} /> : (
        <div className="frame">
          <div className="chrome"><i style={{ background: '#ff5f57' }} /><i style={{ background: '#febc2e' }} /><i style={{ background: '#28c840' }} /><span>{TITLE}</span><b style={{ width: prog * 100 + '%' }} /></div>
          <main ref={mainRef} onScroll={(e) => setProg(e.target.scrollTop / Math.max(1, e.target.scrollHeight - e.target.clientHeight))}>
            <section onPointerDown={homeTap}><div className="pane">
              <Reveal>
                <p className="eyebrow">{HOME.eyebrow}</p>
                <h1>{rich(HOME.title)}</h1>
                <p className="lede">{rich(HOME.lede)}</p>
                <p className="greetlead">{rich(HOME.greetLead)}</p>
                <p className="greet">{rich(greeting())}</p>
                <p className="hint">{HOME.hint[0]} ↓<br />{HOME.hint[1]}</p>
              </Reveal>
            </div></section>
            <section><div className="pane">
              <Reveal>
                <p className="eyebrow">{C.eyebrow}</p>
                <h2>{rich(C.title)}</h2>
                <div className="alts">
                  {C.options.map((o, i) => <div key={o.strike} className="alt" style={{ '--d': 0.9 + i * 1.1 + 's', marginLeft: i * 14 + 'px' }}><small>{C.nights[i]}</small><s>{o.strike}</s><span>{rich(o.but)}</span></div>)}
                </div>
                <p className="closing">{rich(C.closing)}</p>
              </Reveal>
            </div></section>
            <section><div className="pane">
              <Reveal>
                <p className="eyebrow">{L.eyebrow}</p>
                <div className="big"><CountUp to={languages.length} /><span>{L.unit}</span></div>
                <Ticker rows={ticks} />
                <p className="lede">{rich(L.p1)}</p>
                <p className="lede">{rich(L.p2)}</p>
                <p className="stats">{L.stats}</p>
              </Reveal>
            </div></section>
            <Gate onUnlock={() => setUnlocked(true)} />
            {!seedOnly && unlocked && items}
          </main>
          {unlocked && solved >= QUIZ.length && <Hold ready={!!data} onDone={() => setBloom(true)} />}
        </div>
      )}
    </>
  )
}
