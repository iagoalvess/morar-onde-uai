// Validação da lentidão por célula: duas metades independentes dos ônibus (NV par e ímpar) veem o mesmo padrão?
// Compara o ajuste do carro (tempos/vias.ts, fatorDa) calculado com cada metade, nas células medidas pelas duas.
import { type Fatores } from './analise.ts'
import { fatorDa } from '../tempos/vias.ts'

export interface Concordancia {
  celulas: number
  /** correlação de Pearson do ajuste entre as metades */
  correlacao: number
  /** fração das células em que as duas metades dizem o mesmo: mais lenta (< 1) ou mais rápida (> 1) que a típica */
  mesmaDirecao: number
  /** mediana de |ajuste A − ajuste B| */
  diferencaMediana: number
}

const r3 = (x: number) => Math.round(x * 1000) / 1000

export function validarCelulas(a: Fatores, b: Fatores): Record<'manha' | 'tarde', Concordancia> {
  const out = {} as Record<'manha' | 'tarde', Concordancia>
  for (const pico of ['manha', 'tarde'] as const) {
    const pares: [number, number][] = []
    for (const chave of Object.keys(a.celulas)) {
      if (!b.celulas[chave]) continue
      const [e, n] = chave.split('_').map(Number) as [number, number]
      const x = fatorDa(a, e + 1, n + 1, pico)
      const y = fatorDa(b, e + 1, n + 1, pico)
      if (x !== null && y !== null) pares.push([x, y])
    }
    const m = (i: 0 | 1) => pares.reduce((s, p) => s + p[i], 0) / pares.length
    const [mx, my] = [m(0), m(1)]
    let sxy = 0
    let sxx = 0
    let syy = 0
    for (const [x, y] of pares) {
      sxy += (x - mx) * (y - my)
      sxx += (x - mx) ** 2
      syy += (y - my) ** 2
    }
    const difs = pares.map(([x, y]) => Math.abs(x - y)).toSorted((p, q) => p - q)
    const comDirecao = pares.filter(([x, y]) => Math.abs(x - 1) > 0.02 && Math.abs(y - 1) > 0.02)
    out[pico] = {
      celulas: pares.length,
      correlacao: r3(sxy / Math.sqrt(sxx * syy)),
      mesmaDirecao: r3(comDirecao.filter(([x, y]) => x < 1 === y < 1).length / comDirecao.length),
      diferencaMediana: r3(difs[Math.floor(difs.length / 2)] ?? 0),
    }
  }
  return out
}
