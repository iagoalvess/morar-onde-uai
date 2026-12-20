// As respostas da pessoa e como elas viajam no endereço (#busca=...), para o link copiado abrir igual.
import type { Modo } from './tipos.ts'

export const MEIOS = ['Ônibus', 'Metrô', 'A pé', 'Bicicleta', 'Carro'] as const
export const TEMPOS = [15, 20, 30, 45, 60, 90, 120]
export const PRECOS = [
  // índice 0 = sem limite; na linha deslizante ele fica na ponta direita
  [0, 600, 800, 1000, 1200, 1500, 1800, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000],
  [
    0, 150000, 200000, 250000, 300000, 400000, 500000, 600000, 750000, 900000, 1200000, 1500000, 2000000,
    3000000,
  ],
] as const
export const PRIORIDADES = [
  'Custo-benefício',
  'Perto do dia a dia',
  'Silêncio',
  'Segurança',
  'Escolas',
  'Hospitais',
  'Parques',
] as const
export const MAX_LUGARES = 3
export const MAX_PRIORIDADES = 3

export type Busca = {
  comprar: boolean
  lugares: number[] // ids de lugares.json
  meios: number[] // índices de MEIOS
  tempo: number // índice de TEMPOS
  prioridades: number[] // índices de PRIORIDADES
  preco: number // índice de PRECOS[comprar]; 0 = sem limite
}

/** Onde a linha do preço começa: até R$ 2.000 de aluguel ou até R$ 400 mil na compra. */
export const PRECO_INICIAL = [PRECOS[0].indexOf(2000), PRECOS[1].indexOf(400000)] as const

export const BUSCA_INICIAL: Busca = {
  comprar: false,
  lugares: [],
  meios: [0],
  tempo: 3,
  prioridades: [],
  preco: PRECO_INICIAL[0],
}

export const limite = (b: Busca) => PRECOS[b.comprar ? 1 : 0][b.preco] ?? 0

/** Arquivos de tempo a carregar: ônibus e metrô marcados juntos usam o arquivo que combina os dois. */
export function modosDosMeios(meios: number[]): Modo[] {
  const m = new Set(meios)
  const out: Modo[] = []
  if (m.has(0) && m.has(1)) out.push('onibus_metro')
  else if (m.has(0)) out.push('onibus')
  else if (m.has(1)) out.push('metro')
  if (m.has(2)) out.push('pe')
  if (m.has(3)) out.push('bicicleta')
  if (m.has(4)) out.push('carro')
  return out
}

export const escreverBusca = (b: Busca) =>
  '#busca=' +
  encodeURIComponent(JSON.stringify([b.comprar ? 1 : 0, b.lugares, b.meios, b.tempo, b.prioridades, b.preco]))

const ok = (v: unknown, n: number): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < n

/** Lê e valida o estado do endereço. Qualquer coisa fora do esperado vira null (começa do zero). */
export function lerBusca(hash: string, totalLugares: number): Busca | null {
  if (!hash.startsWith('#busca=')) return null
  let s: unknown
  try {
    s = JSON.parse(decodeURIComponent(hash.slice(7)))
  } catch {
    return null
  }
  const lista = (v: unknown, n: number, max: number, min = 0): v is number[] =>
    Array.isArray(v) &&
    v.length >= min &&
    v.length <= max &&
    v.every((x) => ok(x, n)) &&
    new Set(v).size === v.length
  if (!Array.isArray(s) || s.length !== 6) return null
  const [c, lugares, meios, tempo, prioridades, preco] = s
  if (
    !ok(c, 2) ||
    !lista(lugares, totalLugares, MAX_LUGARES) ||
    !lista(meios, MEIOS.length, MEIOS.length, 1) ||
    !ok(tempo, TEMPOS.length) ||
    !lista(prioridades, PRIORIDADES.length, MAX_PRIORIDADES, 1) ||
    !ok(preco, PRECOS[c === 1 ? 1 : 0].length)
  )
    return null
  return { comprar: c === 1, lugares, meios, tempo, prioridades, preco }
}
