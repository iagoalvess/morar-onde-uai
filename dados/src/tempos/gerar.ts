// Gera site/public/dados/tempos/: indice.json e os .bin (Uint16, minutos; linha = bairro, coluna = lugar).
// Uso: npm run tempos -w dados. Método e fontes: LEIAME.md.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Fatores } from '../transito/analise.ts'
import { SAIDA } from './baixar.ts'
import { carregarVias } from './osm.ts'
import { emParalelo } from './paralelo.ts'
import { carregarEntrada } from './pontos.ts'
import { mediana } from './raptor.ts'
import type { TarefaRaptor } from './raptor.ts'
import { carregarRelevo } from './relevo.ts'
import type { DadosVias, TarefaVias } from './trabalhador.ts'
import { VEL_CAMINHADA, montarRede } from './transporte.ts'
import { paraUtm } from './utm.ts'
import { validar } from './validar.ts'
import { type Grafo, type ModoVia, Grade, MODOS_VIA, montarGrafo } from './vias.ts'

export type Modo = 'onibus' | 'metro' | 'onibus_metro' | 'pe' | 'bicicleta' | 'carro'
export const SEM_ROTA = 65535
const PRACA_SETE: [number, number] = [611089, 7797109]

export type Matrizes = Record<Modo, { ida: Uint16Array; volta: Uint16Array }>

/** Segundos → minutos inteiros (65535 = sem rota). */
export const minutos = (s: number) =>
  Number.isFinite(s) ? Math.min(SEM_ROTA - 1, Math.round(s / 60)) : SEM_ROTA

/**
 * Junta os pontos de cada bairro: `valor(ponto, lugar)` em segundos → matriz bairro × lugar com a mediana dos pontos.
 */
export function porBairro(
  pontosDoBairro: number[][],
  nLugares: number,
  valor: (p: number, l: number) => number,
): Uint16Array {
  const m = new Uint16Array(pontosDoBairro.length * nLugares)
  pontosDoBairro.forEach((ps, b) => {
    for (let l = 0; l < nLugares; l++) m[b * nLugares + l] = minutos(mediana(ps.map((p) => valor(p, l))))
  })
  return m
}

/** `dados/transito/fatores.json`, ou null se não existir (o CI não tem). */
export function carregarFatores(
  arquivo = new URL('../../transito/fatores.json', import.meta.url),
): Fatores | null {
  return existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, 'utf8')) as Fatores) : null
}

// Textos de fonte que o site mostra: linguagem simples (o método técnico fica no LEIAME).
const FONTE_CARRO =
  'Mapa de ruas do OpenStreetMap, respeitando a mão de direção. A lentidão no horário de pico é uma estimativa por tipo de rua. Não inclui o tempo para estacionar.'

/** "2027-02-01" → "01/02/2027" */
const br = (d: string) => d.split('-').toReversed().join('/')

/** Fonte do modo carro: diz de onde veio a lentidão. */
export function fonteCarro(f: Fatores | null): string {
  if (!f || Object.keys(f.celulas).length === 0) return FONTE_CARRO
  const dias = f.dias
  const quando =
    dias.length === 0
      ? ''
      : Date.parse(dias.at(-1)!) - Date.parse(dias[0]!) < 7 * 864e5
        ? `, semana de ${br(dias[0]!)}`
        : `, dias úteis de ${br(dias[0]!)} a ${br(dias.at(-1)!)}`
  return (
    'Mapa de ruas do OpenStreetMap, respeitando a mão de direção. A lentidão no horário de pico é uma estimativa por tipo de rua, ajustada pela posição dos ônibus, publicada pela Prefeitura de BH' +
    quando +
    ': mais lenta onde eles andaram mais devagar que o normal da cidade. Não inclui o tempo para estacionar.'
  )
}

async function main() {
  const t0 = Date.now()
  const passo = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s] ${s}`)

  const { bairros, lugares, fonte } = await carregarEntrada()
  const pontos = bairros.flatMap((b) => b.pontos.map(([e, n]) => ({ e, n })))
  const pontosDoBairro: number[][] = []
  let k = 0
  for (const b of bairros) pontosDoBairro.push(b.pontos.map(() => k++))
  passo(`${bairros.length} bairros (${pontos.length} pontos), ${lugares.length} lugares — ${fonte}`)
  const nL = lugares.length
  const nP = pontos.length

  // ---------- a pé, bicicleta e carro ----------
  const relevo = await carregarRelevo()
  const osm = await carregarVias()
  const e = new Float64Array(osm.nos.ids.length)
  const n = new Float64Array(osm.nos.ids.length)
  osm.nos.ids.forEach((_, i) => ([e[i], n[i]] = paraUtm(osm.nos.lat[i]!, osm.nos.lon[i]!)))
  const fatores = carregarFatores()
  const grafo: Grafo = montarGrafo({ ids: osm.nos.ids, e, n }, osm.vias, relevo, PRACA_SETE, fatores)
  passo(`lentidão medida do carro: ${Object.keys(fatores?.celulas ?? {}).length} células`)
  passo(
    `grafo: ${grafo.n} nós; arestas ${MODOS_VIA.map((m) => `${m} ${grafo.modos[m].frente.dest.length}`).join(', ')}`,
  )

  // Encaixe: cada ponto vai para o vértice mais próximo da componente principal do modo; a distância até ele
  // entra como caminhada (4,5 km/h, × 1,3).
  const encaixe = {} as Record<
    ModoVia,
    { pNo: Int32Array; pPen: Float64Array; lNo: Int32Array; lPen: Float64Array }
  >
  for (const m of MODOS_VIA) {
    const g = new Grade(e, n, (i) => grafo.modos[m].principal[i] === 1, 200)
    const enc = (ps: { e: number; n: number }[]) => {
      const no = new Int32Array(ps.length)
      const pen = new Float64Array(ps.length)
      ps.forEach((p, i) => {
        const r = g.maisPerto(p.e, p.n, 2000)
        no[i] = r.i
        pen[i] = r.i < 0 ? Infinity : r.d / VEL_CAMINHADA
      })
      return { no, pen }
    }
    const p = enc(pontos)
    const l = enc(lugares)
    encaixe[m] = { pNo: p.no, pPen: p.pen, lNo: l.no, lPen: l.pen }
  }

  const adj: DadosVias['adj'] = {}
  for (const m of MODOS_VIA) {
    adj[`${m}:frente`] = grafo.modos[m].frente
    adj[`${m}:contra`] = grafo.modos[m].contra
  }
  const dadosVias: DadosVias = {
    n: grafo.n,
    adj,
    alvos: Object.fromEntries(MODOS_VIA.map((m) => [m, encaixe[m].pNo])),
    maxArestas: Math.max(...MODOS_VIA.map((m) => grafo.modos[m].frente.dest.length)),
  }
  // ida (bairro → lugar): Dijkstra do lugar nas arestas invertidas; volta (lugar → bairro): do lugar, para frente.
  const tarefasVias: (TarefaVias & { sentido: 'ida' | 'volta'; lugar: number })[] = []
  for (const m of MODOS_VIA)
    for (let l = 0; l < nL; l++)
      if (encaixe[m].lNo[l]! >= 0)
        for (const sentido of ['ida', 'volta'] as const)
          tarefasVias.push({
            grafo: `${m}:${sentido === 'ida' ? 'contra' : 'frente'}`,
            modo: m,
            fonte: encaixe[m].lNo[l]!,
            sentido,
            lugar: l,
          })
  const brutoVias: Record<string, Float32Array> = {}
  for (const m of MODOS_VIA)
    for (const s of ['ida', 'volta']) brutoVias[`${m}:${s}`] = new Float32Array(nP * nL).fill(Infinity)
  await emParalelo<TarefaVias, Float32Array>('vias', dadosVias, tarefasVias, (r, i) => {
    const t = tarefasVias[i]!
    const dest = brutoVias[`${t.modo}:${t.sentido}`]!
    const { pPen, lPen } = encaixe[t.modo as ModoVia]
    for (let p = 0; p < nP; p++) dest[p * nL + t.lugar] = r[p]! + pPen[p]! + lPen[t.lugar]!
  })
  passo('a pé, bicicleta e carro calculados')

  // ---------- transporte público ----------
  const { rede, resumo } = await montarRede({ pontos, lugares })
  passo(resumo)
  const tiposPorModo = { onibus: 1, metro: 2, onibus_metro: 3 } as const
  const tarefasTp: (TarefaRaptor & { modo: keyof typeof tiposPorModo })[] = []
  for (const [modo, tipos] of Object.entries(tiposPorModo) as [keyof typeof tiposPorModo, number][]) {
    for (let p = 0; p < nP; p++) tarefasTp.push({ sentido: 'ida', origem: p, tipos, modo })
    for (let l = 0; l < nL; l++) tarefasTp.push({ sentido: 'volta', origem: l, tipos, modo })
  }
  const brutoTp: Record<string, Float32Array> = {}
  for (const m of Object.keys(tiposPorModo))
    for (const s of ['ida', 'volta']) brutoTp[`${m}:${s}`] = new Float32Array(nP * nL)
  await emParalelo<TarefaRaptor, Float32Array>('raptor', rede, tarefasTp, (r, i) => {
    const t = tarefasTp[i]!
    const dest = brutoTp[`${t.modo}:${t.sentido}`]!
    if (t.sentido === 'ida') dest.set(r, t.origem * nL)
    else for (let p = 0; p < nP; p++) dest[p * nL + t.origem] = r[p]!
  })
  passo('ônibus e metrô calculados')

  // ---------- matrizes e arquivos ----------
  const brutos = { ...brutoVias, ...brutoTp }
  const MODOS: Modo[] = ['onibus', 'metro', 'onibus_metro', 'pe', 'bicicleta', 'carro']
  const matrizes = {} as Matrizes
  for (const m of MODOS) {
    const mat = (s: string) => {
      const b = brutos[`${m}:${s}`]!
      return porBairro(pontosDoBairro, nL, (p, l) => b[p * nL + l]!)
    }
    matrizes[m] = { ida: mat('ida'), volta: mat('volta') }
  }

  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  const ref = resumo.match(/referência (\d{4})(\d\d)/)
  const mes = ref ? ` de ${MESES[Number(ref[2]) - 1]}/${ref[1]}` : ''
  const tp = `Conta a caminhada até o ponto, a espera e até duas baldeações, no horário de pico de um dia útil (7h às 8h30 na ida, 17h às 18h30 na volta).`
  const fontes: Record<Modo, string> = {
    onibus: `Horários oficiais dos ônibus da Prefeitura de BH${mes}, com o atraso de cada linha no pico medido pela posição dos próprios ônibus. ${tp}`,
    metro: `Metrô, linha 1 (Novo Eldorado–Vilarinho) e linha 2 (Nova Suíça–Amazonas), com os tempos e intervalos divulgados pela operadora. ${tp}`,
    onibus_metro: `Horários oficiais dos ônibus da Prefeitura de BH${mes}, com o atraso de cada linha no pico medido pela posição dos próprios ônibus, e do metrô, linhas 1 e 2. ${tp}`,
    pe: 'Mapa de ruas e caminhos do OpenStreetMap e relevo da Prefeitura: as subidas deixam o caminho mais lento.',
    bicicleta:
      'Mapa de ruas do OpenStreetMap e relevo da Prefeitura, no ritmo de um ciclista comum: mais devagar nas subidas.',
    carro: fonteCarro(fatores),
  }
  mkdirSync(SAIDA, { recursive: true })
  const modos = {} as Record<Modo, { ida: string; volta: string; fonte: string }>
  let total = 0
  for (const m of MODOS) {
    for (const s of ['ida', 'volta'] as const) {
      const mat = matrizes[m][s]
      writeFileSync(join(SAIDA, `${m}-${s}.bin`), new Uint8Array(mat.buffer)) // little-endian (x86/ARM)
      total += mat.byteLength
    }
    modos[m] = { ida: `${m}-ida.bin`, volta: `${m}-volta.bin`, fonte: fontes[m] }
  }
  const indice = {
    geradoEm: new Date().toISOString(),
    origens: bairros.length,
    destinos: nL,
    modos,
    semRota: SEM_ROTA,
  }
  writeFileSync(join(SAIDA, 'indice.json'), JSON.stringify(indice, null, 2) + '\n')
  passo(`gravado em ${SAIDA}: ${(total / 1e6).toFixed(1)} MB de .bin`)

  validar({ bairros, lugares, matrizes, grafo })
  passo('validação ok')
}

if (import.meta.main) await main()
