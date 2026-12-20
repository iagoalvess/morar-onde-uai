// Origens (bairros, cada um com até 8 pontos espalhados) e destinos (lugares).
// Lê site/public/dados/bairros.json e lugares.json; sem eles, usa os bairros da PBH e fixture-lugares.json.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DADOS_SITE, baixarBairrosPbh } from './baixar.ts'
import { lerCsv } from './csv.ts'

export type Anel = [number, number][]

export interface BairroTempos {
  nome: string
  areaKm2: number
  /** polígonos (cada um: contorno e buracos), em UTM */
  poligonos: Anel[][]
  pontos: [number, number][]
}

export interface LugarTempos {
  nome: string
  e: number
  n: number
  /** id do bairro quando o lugar é o próprio bairro (os primeiros do contrato) */
  bairro?: number | null
  tipo?: string
}

export const chaveNome = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** "MULTIPOLYGON (((x y, x y), (buraco)), ((...)))" → polígonos. */
export function lerWkt(wkt: string): Anel[][] {
  const corpo = wkt.slice(wkt.indexOf('(')).trim()
  return corpo
    .slice(1, -1)
    .split(/\)\)\s*,\s*\(\(/)
    .map((pol) =>
      pol
        .replace(/^\(+|\)+$/g, '')
        .split(/\)\s*,\s*\(/)
        .map((anel) =>
          anel
            .replace(/[()]/g, '')
            .split(',')
            .map((par) => par.trim().split(/\s+/).map(Number) as [number, number]),
        ),
    )
}

export function dentro(poligonos: Anel[][], e: number, n: number): boolean {
  let c = false
  for (const pol of poligonos)
    for (const anel of pol)
      for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
        const [xi, yi] = anel[i]!
        const [xj, yj] = anel[j]!
        if (yi > n !== yj > n && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) c = !c
      }
  return c
}

/**
 * Até `max` pontos bem espalhados no bairro: grade fina dentro do polígono, agrupada por k-médias; de cada grupo
 * fica o ponto da grade mais perto do centro do grupo (assim o ponto está sempre dentro do bairro).
 * Bairro pequeno ganha menos pontos (um a cada ~0,05 km²).
 */
export function amostrar(poligonos: Anel[][], areaKm2: number, max = 8): [number, number][] {
  const k = Math.min(max, Math.max(1, Math.ceil(areaKm2 / 0.05)))
  let emin = Infinity
  let emax = -Infinity
  let nmin = Infinity
  let nmax = -Infinity
  for (const pol of poligonos)
    for (const [e, n] of pol[0] ?? []) {
      emin = Math.min(emin, e)
      emax = Math.max(emax, e)
      nmin = Math.min(nmin, n)
      nmax = Math.max(nmax, n)
    }
  let passo = Math.max(5, Math.sqrt((areaKm2 * 1e6) / 200))
  let grade: [number, number][] = []
  for (let tentativa = 0; tentativa < 4 && grade.length < k; tentativa++, passo /= 2) {
    grade = []
    for (let e = emin + passo / 2; e < emax; e += passo)
      for (let n = nmin + passo / 2; n < nmax; n += passo) if (dentro(poligonos, e, n)) grade.push([e, n])
  }
  if (grade.length === 0) return [poligonos[0]![0]![0]!]
  // k-médias com início determinístico (pontos igualmente espaçados na lista da grade)
  let centros = Array.from(
    { length: Math.min(k, grade.length) },
    (_, i) => grade[Math.floor(((i + 0.5) * grade.length) / k)]!,
  )
  const grupo = new Int32Array(grade.length)
  for (let it = 0; it < 15; it++) {
    grade.forEach(([e, n], g) => {
      let m = 0
      let dm = Infinity
      centros.forEach(([ce, cn], c) => {
        const d = (ce - e) ** 2 + (cn - n) ** 2
        if (d < dm) {
          dm = d
          m = c
        }
      })
      grupo[g] = m
    })
    centros = centros.map((c, ci) => {
      let se = 0
      let sn = 0
      let q = 0
      grade.forEach(([e, n], g) => {
        if (grupo[g] !== ci) return
        se += e
        sn += n
        q++
      })
      return q ? [se / q, sn / q] : c
    })
  }
  return centros.map(([ce, cn]) => {
    let melhor = grade[0]!
    let dm = Infinity
    for (const p of grade) {
      const d = (p[0] - ce) ** 2 + (p[1] - cn) ** 2
      if (d < dm) {
        dm = d
        melhor = p
      }
    }
    return [Math.round(melhor[0]), Math.round(melhor[1])] as [number, number]
  })
}

export async function carregarEntrada(): Promise<{
  bairros: BairroTempos[]
  lugares: LugarTempos[]
  fonte: string
}> {
  const csv = lerCsv(readFileSync(await baixarBairrosPbh(), 'utf8'), ';')
  const pbh = new Map(csv.map((r) => [chaveNome(r.NOME ?? ''), r]))
  const arqB = join(DADOS_SITE, 'bairros.json')
  const arqL = join(DADOS_SITE, 'lugares.json')
  const temSite = existsSync(arqB) && existsSync(arqL)
  const nomes = temSite
    ? (JSON.parse(readFileSync(arqB, 'utf8')) as { bairros: { nome: string }[] }).bairros.map((b) => b.nome)
    : csv.map((r) => r.NOME ?? '').toSorted((a, b) => a.localeCompare(b, 'pt-BR'))
  const bairros = nomes.map((nome) => {
    const r = pbh.get(chaveNome(nome))
    if (!r) throw new Error(`bairro "${nome}" não está no CSV da PBH`)
    const poligonos = lerWkt(r.GEOMETRIA ?? '')
    const areaKm2 = Number(r.AREA_KM2)
    return { nome, areaKm2, poligonos, pontos: amostrar(poligonos, areaKm2) }
  })
  if (temSite) {
    const lugares = JSON.parse(readFileSync(arqL, 'utf8')) as LugarTempos[]
    return {
      bairros,
      lugares: lugares.map(({ nome, e, n, bairro, tipo }) => ({ nome, e, n, bairro, tipo })),
      fonte: 'site/public/dados',
    }
  }
  // Fixture de desenvolvimento: os bairros (no ponto mais central) e alguns lugares conhecidos.
  const extras = JSON.parse(
    readFileSync(join(import.meta.dirname, 'fixture-lugares.json'), 'utf8'),
  ) as LugarTempos[]
  const lugares = [
    ...bairros.map((b, i) => {
      const [e, n] = amostrar(b.poligonos, b.areaKm2, 1)[0]!
      return { nome: b.nome, e, n, bairro: i, tipo: 'Bairro' }
    }),
    ...extras,
  ]
  return { bairros, lugares, fonte: 'fixture (bairros da PBH + fixture-lugares.json)' }
}
