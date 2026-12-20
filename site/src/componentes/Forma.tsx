import type { Bairro } from '../lib/tipos.ts'

const MATIZ: Record<Bairro['regional'], number> = {
  BA: 24,
  CS: 205,
  LE: 150,
  NE: 265,
  NO: 40,
  NT: 330,
  OE: 180,
  PA: 95,
  VN: 5,
}

/** Tom da regional: claro para os bairros do resultado, escuro para o resto do mapa. */
export const tom = (b: Bairro, forte: boolean) => `hsl(${MATIZ[b.regional]} ${forte ? '60% 80%' : '26% 33%'})`

/** Silhueta do bairro, recortada no próprio contorno. */
export function Forma({ b }: { b: Bairro }) {
  const n = (b.svg.match(/-?[0-9.]+/g) ?? []).map(Number)
  const x = n.filter((_, i) => i % 2 === 0)
  const y = n.filter((_, i) => i % 2 === 1)
  const [a, c] = [Math.min(...x), Math.min(...y)]
  const [w, h] = [Math.max(...x) - a, Math.max(...y) - c]
  const m = Math.max(w, h) * 0.12
  return (
    <svg
      className="forma"
      style={{ color: tom(b, true) }}
      aria-hidden="true"
      viewBox={`${a - m} ${c - m} ${w + 2 * m} ${h + 2 * m}`}
    >
      <path d={b.svg} fill="currentColor" />
    </svg>
  )
}

/** Texto com **negrito**. */
export function Negrito({ t }: { t: string }) {
  return t.split('**').map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))
}
