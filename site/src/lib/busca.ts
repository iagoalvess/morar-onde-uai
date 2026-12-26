// As respostas da pessoa e como elas viajam no endereço, para o link copiado abrir igual:
// #alugar&perto=lourdes&de=onibus&ate=45min&prefere=custo-beneficio&preco=2000
import { slug } from './nomes.ts'
import type { Lugar, Modo } from './tipos.ts'

export const MEIOS = ['Ônibus', 'Metrô', 'A pé', 'Bicicleta', 'Carro', 'Moto'] as const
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
  // "Escolas" saiu em dez/2026: 97% dos bairros têm escola a até 10 min a pé, não separava nada. Saiu também da ficha e dos dados.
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
  if (m.has(5)) out.push('moto')
  // Auxiliares: o metrô sozinho (às vezes melhor que a combinação) e a caminhada curta, que dispensa o ônibus
  // (limite em limitesAuxiliares).
  if (m.has(0) && m.has(1)) out.push('metro')
  if ((m.has(0) || m.has(1)) && !m.has(2)) out.push('pe')
  return out
}

/** Quando um modo auxiliar vale: até `max` minutos de ida. */
export type Auxiliar = { max: number }
/**
 * As tabelas de ônibus e metrô só têm trajetos com ao menos um embarque. Quem marcou ônibus ou metrô e o lugar
 * está perto vai a pé: a caminhada entra até este limite (é o que a pessoa faria).
 */
// 30, não 20: São Francisco → UFMG dá 26 a pé e 35 de ônibus no pico; com 20 o site mandava pegar o ônibus.
export const CAMINHADA_NO_LUGAR_DO_TRANSPORTE = 30
export const limitesAuxiliares = (meios: number[]): Partial<Record<Modo, Auxiliar>> =>
  (meios.includes(0) || meios.includes(1)) && !meios.includes(2)
    ? { pe: { max: CAMINHADA_NO_LUGAR_DO_TRANSPORTE } }
    : {}

/** O endereço traz uma busca. A mesma regra está em public/tema.js, que roda antes deste código. */
export const temBusca = (hash: string) => /^#(alugar&|comprar&|busca=)/.test(hash)

const nomes = (ids: number[], de: readonly string[]) => ids.map((i) => slug(de[i] ?? '')).join(',')

export function escreverBusca(b: Busca, lugares: Lugar[]) {
  return [
    b.comprar ? '#comprar' : '#alugar',
    b.lugares.length && 'perto=' + b.lugares.map((id) => slug(lugares[id]?.nome ?? '')).join(','),
    'de=' + nomes(b.meios, MEIOS),
    `ate=${TEMPOS[b.tempo]}min`,
    'prefere=' + nomes(b.prioridades, PRIORIDADES),
    b.preco && `preco=${limite(b)}`, // sem limite: não aparece
  ]
    .filter(Boolean)
    .join('&')
}

/** Dos nomes do endereço para os números da busca. Nome desconhecido vira -1, que a validação recusa. */
function lerNomes(hash: string, lugares: Lugar[]): unknown[] {
  const [acao, ...resto] = hash.slice(1).split('&')
  const p = new URLSearchParams(resto.join('&'))
  const c = acao === 'comprar' ? 1 : 0
  const indices = (chave: string, de: readonly string[]) => {
    const slugs = de.map(slug)
    return (p.get(chave) || null)?.split(',').map((n) => slugs.indexOf(n)) ?? []
  }
  const precos: readonly number[] = PRECOS[c]
  return [
    c,
    indices(
      'perto',
      lugares.map((l) => l.nome),
    ),
    indices('de', MEIOS),
    TEMPOS.findIndex((t) => `${t}min` === p.get('ate')),
    indices('prefere', PRIORIDADES),
    precos.indexOf(Number(p.get('preco') ?? 0)),
    VERSAO,
  ]
}

// Links antigos (#busca=[...], até dez/2026) continuam abrindo.
// 2: sem "Escolas" nas prioridades. Link antigo (6 itens) tinha Escolas no 4: some, e Hospitais e Parques sobem um.
const VERSAO = 2
const prioridadesV1 = (p: unknown) =>
  Array.isArray(p) ? p.filter((i) => i !== 4).map((i) => (typeof i === 'number' && i > 4 ? i - 1 : i)) : p

const ok = (v: unknown, n: number): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < n

/** Lê e valida o estado do endereço. Qualquer coisa fora do esperado vira null (começa do zero). */
export function lerBusca(hash: string, todos: Lugar[]): Busca | null {
  if (!temBusca(hash)) return null
  let s: unknown
  try {
    s = hash.startsWith('#busca=') ? JSON.parse(decodeURIComponent(hash.slice(7))) : lerNomes(hash, todos)
  } catch {
    return null
  }
  const lista = (v: unknown, n: number, max: number, min = 0): v is number[] =>
    Array.isArray(v) &&
    v.length >= min &&
    v.length <= max &&
    v.every((x) => ok(x, n)) &&
    new Set(v).size === v.length
  if (!Array.isArray(s) || !(s.length === 6 || (s.length === 7 && s[6] === VERSAO))) return null
  const [c, lugares, meios, tempo, p, preco] = s
  const prioridades: unknown = s.length === 6 ? prioridadesV1(p) : p
  if (
    !ok(c, 2) ||
    !lista(lugares, todos.length, MAX_LUGARES) ||
    !lista(meios, MEIOS.length, MEIOS.length, 1) ||
    !ok(tempo, TEMPOS.length) ||
    !lista(prioridades, PRIORIDADES.length, MAX_PRIORIDADES, 1) ||
    !ok(preco, PRECOS[c === 1 ? 1 : 0].length)
  )
    return null
  return { comprar: c === 1, lugares, meios, tempo, prioridades, preco }
}
