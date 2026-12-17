import { KEYWORDS } from '../content'
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const re = new RegExp('\\*([^*]+)\\*|(?<![\\w])(' + [...KEYWORDS].sort((a, b) => b.length - a.length).map(esc).join('|') + ')(?![\\w])', 'gi')
// pink italic highlight for *starred* words and the KEYWORDS list
export function rich(text) {
  const out = []
  let last = 0, m, i = 0
  re.lastIndex = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(<em className="hl" key={i++}>{m[1] ?? m[2]}</em>)
    last = m.index + m[0].length
  }
  out.push(text.slice(last))
  return out
}
