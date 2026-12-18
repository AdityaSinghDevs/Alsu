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
import { MUSIC_HOLD_MIN, MUSIC_HOLD_MAX, LINES, BLOOM, FINAL, BRIDGE, HOLD_SECS, INTERLUDE, TAP_ASK, TRANSLATIONS } from './content'
import { QUIZ } from './quiz'
import { HOME, TITLE } from './home'
import { rich } from './utils/rich'
import Bud3D from './components/Bud3D'
import BunnyScene from './components/Bunny'
import { startMusic, nudgeMusic, setVolume, tick, playVoice } from './music'
import { buzz } from './haptic'
import Constellation from './components/Constellation'

const stars = Array.from({ length: 220 }, (_, i) => ({ width: i % 12 ? 1 : 2, height: i % 12 ? 1 : 2, left: Math.random() * 100 + '%', top: Math.random() * 100 + '%', animationDelay: -Math.random() * 4 + 's' }))

async function prepare() {
  const custom = LINES.map((text) => ({ lang: 'us', text, font: 'custom' }))
  const atlas = buildAtlas([...languages, ...custom], await loadFonts())
  const ours = atlas.entries.slice(languages.length)
  const flower = buildFlower([...atlas.entries, ...ours, ...ours, ...ours], { density: Math.min(innerWidth, innerHeight) < 700 ? 0.7 : 1.1 })
  return { atlas, flower }
}

function Question({ n, q, options, answer, correct, wrong, onCorrect }) {
  const [pick, setPick] = useState(null)
  const [ok, setOk] = useState(false)
  const choose = (i) => {
    if (ok) return
    setPick(i)
    if (i === answer - 1) { setOk(true); setTimeout(onCorrect, 1400) }
  }
  const bad = pick !== null && !ok
  return (
    <section>
      <div className="pane">
        <p className="eyebrow">{HOME.leads[n - 1] || HOME.leads[HOME.leads.length - 1]}</p>
        <h2>{rich(q)}</h2>
        <div className="opts">
          {options.map((o, i) => <button key={o + i} className={(ok && pick === i ? 'right ' : '') + (bad && pick === i ? 'wrong shake' : '')} onClick={() => choose(i)}>{rich(o)}</button>)}
        </div>
        <p className="reply">{ok ? rich(correct) : bad ? rich(wrong) : ''}</p>
      </div>
    </section>
  )
}

function Hold({ ready, onDone }) {
  const [p, setP] = useState(0)
  const down = useRef(false)
  const pRef = useRef(0)
  useEffect(() => {
    let v = 0, last = performance.now(), id, beat = 0, fin = false
    const tick = (now) => {
      const dt = (now - last) / 1000
      last = now
      v = Math.max(0, Math.min(1, v + (down.current ? dt / HOLD_SECS : -dt / 3)))
      setP(v)
      pRef.current = v
      if (down.current && now > beat && v < 1) { buzz([26, 60, 34]); beat = now + 920 - 560 * v } // heartbeat that quickens as the seed grows
      if (v >= 1 && ready && !fin) { fin = true; buzz([60, 50, 60, 50, 220]) }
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
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = true; startMusic() }}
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
    let dead = false
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    ;(async () => {
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]
        for (let c = 1; c <= p.length; c++) { if (dead) return; setText(p.slice(0, c)); if (p[c - 1] !== ' ') tick(); await sleep(50 + Math.random() * 60) }
        if (i === parts.length - 1) break
        await sleep(1000)
        for (let c = p.length - 1; c >= 0; c--) { if (dead) return; setText(p.slice(0, c)); tick(true); await sleep(24) }
        await sleep(400)
      }
      if (!dead) onDone()
    })()
    return () => { dead = true }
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

function Bloom({ data, instant = false }) {
  const quick = instant || new URLSearchParams(location.search).has('tour')
  const [typed, setTyped] = useState(false)
  const [ended, setEnded] = useState(false)
  const [done, setDone] = useState(instant)
  const [tour, setTour] = useState(instant)
  const [flash, setFlash] = useState(null)
  const [ask, setAsk] = useState(null)
  const [bridge, setBridge] = useState(false)
  const [bridged, setBridged] = useState(false)
  const [noteOn, setNoteOn] = useState(true)
  const [word, setWord] = useState(null)
  const [msg, setMsg] = useState(null)
  const onPhase = (p) => {
    if (p === 'msg') setMsg('in')
    else if (p === 'fast') { setMsg('out'); setTimeout(() => setMsg(null), 1800) }
    else if (p === 'tap') setAsk('in')
    else if (p === 'scatter') { setAsk('out'); setTimeout(() => setAsk(null), 1800) }
    else if (p === 'skip') { setMsg(null); setAsk(null) }
  }
  const [skipTour, setSkipTour] = useState(instant)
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
    if (quick) { const t = setTimeout(() => setTour(true), 500); return () => clearTimeout(t) }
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
    setVolume(1, instant ? 2 : 8)
    const t = setTimeout(() => setDone(true), quick ? 100 : 27000)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="stage">
      <Canvas dpr={[1, 2]} gl={{ antialias: false }} camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}>
        <Experience atlas={data.atlas} flower={data.flower} playId={0} tour={tour} skipTour={skipTour} instant={instant} onWord={setWord} onFlash={setFlash} onPhase={onPhase} onEnd={() => setEnded(true)} />
      </Canvas>
      <CodeTyper text={code1 + code2} done={done} />
      <div className="glow" />
      {!tour && <Counter total={data.flower.count} langs={languages.length} />}
      {word && <WordCard ph={word} atlas={data.atlas.canvas} top={ended} />}
      {msg && <div className={'mid script' + (msg === 'out' ? ' out' : '')}>{INTERLUDE.map((l, i) => <p key={l} style={{ animationDelay: 0.3 + i * 1.6 + 's' }}>{rich(l)}</p>)}</div>}
      {flash && <div className="flash" key={flash.k}><small>{flash.ph.lang === 'us' ? 'ours' : flash.ph.lang}</small><i>{flash.ph.lang === 'us' ? TRANSLATIONS[flash.ph.text] || flash.ph.text : 'I love you'}</i></div>}
      {ask && <div className={'mid script' + (ask === 'out' ? ' out' : '')}>{TAP_ASK.map((l, i) => <p key={l} style={{ animationDelay: 0.3 + i * 1.6 + 's' }}>{rich(l)}</p>)}</div>}
      {done && noteOn && !quick && (
        <div className={'note' + (tour ? ' out' : '')}>
          {bridge ? <Typed key="bridge" parts={[BRIDGE]} onDone={() => setBridged(true)} /> : <><Typed parts={BLOOM[0]} onDone={() => setTyped(true)} />{typed && <p>{rich(BLOOM[1])}</p>}</>}
        </div>
      )}
      {ended && <div className="final script">{FINAL.map((l, i) => <p key={l} style={{ animationDelay: 1 + i * 1.8 + 's' }}>{rich(l)}</p>)}</div>}
      {ended && !word && <div className="touchHint"><p>Tap anywhere on the flower, as many times as you like, to read everything I wrote for you.</p><small>drag to turn · pinch to zoom</small></div>}
    </div>
  )
}

export default function App() {
  const [data, setData] = useState(null)
  const [bloom, setBloom] = useState(false)
  const seedOnly = useMemo(() => new URLSearchParams(location.search).has('seed'), []) // ?seed jumps straight to the first flower
  const [solved, setSolved] = useState(seedOnly ? QUIZ.length : 0)
  const [unlocked, setUnlocked] = useState(seedOnly)
  const [prog, setProg] = useState(0)
  const [jump, setJump] = useState(0) // secret: 5 quick taps in the top-left corner skip to the end
  const [caught, setCaught] = useState(() => new Set())
  const mainRef = useRef(null)
  const goLast = () => setTimeout(() => mainRef.current?.lastElementChild?.scrollIntoView({ behavior: 'smooth' }), 150)
  useEffect(() => { if (!seedOnly && unlocked && solved < QUIZ.length) goLast() }, [solved, unlocked, caught])
  useEffect(() => { prepare().then((d) => { setData(d); if (new URLSearchParams(location.search).has('tour')) setBloom(true) }) }, [])
  useEffect(() => {
    let taps = []
    const on = (e) => {
      const now = performance.now()
      if (e.clientX > 64 || e.clientY > 64) { taps = []; return }
      taps = taps.filter((t) => now - t < 2500)
      taps.push(now)
      if (taps.length >= 5) { taps = []; startMusic(); setJump((j) => j + 1) }
    }
    window.addEventListener('pointerdown', on, true)
    return () => window.removeEventListener('pointerdown', on, true)
  }, [])
  useEffect(() => { if (jump && data) setBloom(true) }, [jump, data])
  const C = HOME.considered, L = HOME.languages
  const ticks = useMemo(() => { const t = languages.filter((l) => l.font === 'latin').map((l) => l.text); return [t.slice(0, Math.ceil(t.length / 2)), t.slice(Math.ceil(t.length / 2))] }, [])
  const bb = (i) => HOME.bunnyBefore.includes(i + 1)
  const items = []
  QUIZ.forEach((q, i) => {
    if (i > solved) return
    if (bb(i)) items.push(<BunnySection key={'b' + i} idx={HOME.bunnyBefore.indexOf(i + 1)} onCaught={() => setCaught((c) => new Set(c).add(i))} />)
    if (!bb(i) || caught.has(i)) items.push(<Question key={i} n={i + 1} {...q} onCorrect={() => setSolved((v) => Math.max(v, i + 1))} />)
  })
  return (
    <>
      <div className="sky">{stars.map((s, i) => <i key={i} style={s} />)}</div>
      {bloom ? <Bloom key={jump} data={data} instant={jump > 0} /> : (
        <div className="frame">
          <div className="chrome"><i style={{ background: '#ff5f57' }} /><i style={{ background: '#febc2e' }} /><i style={{ background: '#28c840' }} /><span>{TITLE}</span><b style={{ width: prog * 100 + '%' }} /></div>
          <main ref={mainRef} onScroll={(e) => setProg(e.target.scrollTop / Math.max(1, e.target.scrollHeight - e.target.clientHeight))}>
            <section><div className="pane">
              <Reveal>
                <p className="eyebrow">{HOME.eyebrow}</p>
                <h1>{rich(HOME.title)}</h1>
                <p className="lede">{rich(HOME.lede)}</p>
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
