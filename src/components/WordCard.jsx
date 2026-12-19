import { useEffect, useRef } from 'react'
import { TRANSLATIONS, KASHMIRI, MEMORIES } from '../content'

export default function WordCard({ ph, atlas, top = false }) {
  const ref = useRef()
  useEffect(() => {
    const c = ref.current
    if (!c) return // memory cards have no canvas
    const [u0, v0, u1, v1] = ph.uv, { width: W, height: H } = atlas
    c.width = Math.round((u1 - u0) * W)
    c.height = Math.round((v1 - v0) * H)
    c.getContext('2d').drawImage(atlas, u0 * W, (1 - v1) * H, c.width, c.height, 0, 0, c.width, c.height)
  }, [ph, atlas])
  const ours = ph.lang === 'us'
  if (MEMORIES.includes(ph.text)) return <div className={'card memory' + (top ? ' top' : '')} key={ph.text}><p className="mem">{ph.text.replace(/\s*\n\s*/g, ' ')}</p></div> // a memory: just the sentence in plain italics, no translation
  return (
    <div className={'card' + (top ? ' top' : '')} key={ph.text}>
      <canvas ref={ref} aria-label={ph.text} />
      <p className="lang"><i />{KASHMIRI[ph.text] ? 'Kashmiri · Koshur' : ours ? 'Our language' : ph.lang}</p>
      <p className="eng">{ours ? TRANSLATIONS[ph.text] || ph.text : 'I love you'}</p>
    </div>
  )
}
