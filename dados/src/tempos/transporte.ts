// Monta a rede do transporte público para o RAPTOR: ônibus do GTFS da BHTrans (dia útil) + linha 1 do metrô.

import { readFileSync } from 'node:fs'
import { URLS, baixar } from './baixar.ts'
import { type Registro, dividirCsv, lerCsv, segundos } from './csv.ts'
import { type Rede, INF } from './raptor.ts'
import { paraUtm } from './utm.ts'
import { Grade } from './vias.ts'
import { linhasNoZip, textoNoZip } from './zip.ts'

/** Caminhada no transporte público: 4,5 km/h em linha reta × 1,3 (desvio das ruas). */
export const VEL_CAMINHADA = 4.5 / 3.6 / 1.3
/** Até onde se anda para pegar o ônibus/metrô (ou ir direto a pé), em linha reta. */
export const ACESSO_MAX = 1000
/** Baldeação a pé entre paradas diferentes. */
export const BALDEACAO_MAX = 400
export const MAX_VIAGENS = 3 // até 2 baldeações

const h = (hh: number, mm = 0) => hh * 3600 + mm * 60
/** Saídas a cada 10 min nas janelas de pico. */
export const PARTIDAS_IDA = Array.from({ length: 10 }, (_, i) => h(7) + i * 600)
export const PARTIDAS_VOLTA = Array.from({ length: 10 }, (_, i) => h(17) + i * 600)
/** Viagens guardadas: cobrem as janelas e até 3 h depois da última saída. */
const FAIXAS: [number, number][] = [
  [h(6), h(12)],
  [h(16), h(22)],
]

// ---------- metrô ----------

/** Linha 1, de Eldorado a Vilarinho, com os nomes da camada ESTACAO_METRO da PBH. */
export const ESTACOES_L1 = [
  'ELDORADO',
  'CIDADE INDUSTRIAL',
  'VILA OESTE',
  'GAMELEIRA',
  'CALAFATE',
  'CARLOS PRATES',
  'LAGOINHA',
  'CENTRAL',
  'SANTA EFIGENIA',
  'SANTA TEREZA',
  'HORTO',
  'SANTA INES',
  'JOSE CANDIDO',
  'MINAS SHOPPING',
  'SAO GABRIEL',
  'PRIMEIRO DE MAIO',
  'WALDOMIRO LOBO',
  'FLORAMAR',
  'VILARINHO',
]
/** Eldorado fica em Contagem e não está na camada da PBH: posição do nó railway=station do OSM. */
const ELDORADO_LATLON: [number, number] = [-19.9387649, -44.0292937]
/**
 * Tempos oficiais (Agência Minas, jun/2023, dados da concessionária Metrô BH): Eldorado → Central 18 min 54 s;
 * Vilarinho → Central 25 min 30 s. Dentro de cada trecho, o tempo é dividido pela distância entre as estações.
 * Intervalo no pico: 7,5 min (Estado de Minas, jul/2024, citando a Metrô BH); a camada da PBH dá 280 viagens por
 * dia útil (~7,7 min de intervalo médio). Funcionamento simulado 5h15–23h.
 */
export const METRO = {
  eldoradoCentral: 18 * 60 + 54,
  centralVilarinho: 25 * 60 + 30,
  intervalo: 450,
  abre: h(5, 15),
  fecha: h(23),
}

export interface Estacao {
  nome: string
  e: number
  n: number
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()

export function estacoesL1(wfs: {
  features: { geometry: { coordinates: number[] }; properties: Record<string, unknown> }[]
}): Estacao[] {
  const pos = new Map<string, [number, number]>()
  for (const f of wfs.features) {
    if (f.properties.LINHA_METRO_ESTACAO !== 'LINHA 1') continue
    pos.set(normalizar(String(f.properties.NOME)), [f.geometry.coordinates[0]!, f.geometry.coordinates[1]!])
  }
  pos.set('ELDORADO', paraUtm(...ELDORADO_LATLON))
  return ESTACOES_L1.map((nome) => {
    const p = pos.get(nome)
    if (!p) throw new Error(`estação ${nome} não achada na camada ESTACAO_METRO`)
    return { nome, e: p[0], n: p[1] }
  })
}

/** Tempo acumulado (s) de Eldorado até cada estação. */
export function tempoAcumuladoMetro(est: Estacao[]): number[] {
  const central = ESTACOES_L1.indexOf('CENTRAL')
  const dist = est.map((s, i) => (i === 0 ? 0 : Math.hypot(s.e - est[i - 1]!.e, s.n - est[i - 1]!.n)))
  const soma = (a: number, b: number) => dist.slice(a + 1, b + 1).reduce((x, y) => x + y, 0)
  const d1 = soma(0, central)
  const d2 = soma(central, est.length - 1)
  const t: number[] = [0]
  for (let i = 1; i < est.length; i++)
    t.push(
      t[i - 1]! +
        (i <= central ? (dist[i]! / d1) * METRO.eldoradoCentral : (dist[i]! / d2) * METRO.centralVilarinho),
    )
  return t
}

// ---------- montagem ----------

interface Viagem {
  paradas: number[]
  chegada: number[]
  partida: number[]
  tipo: number
}

/** Dia útil de referência: serviços de quarta-feira válidos na data, com as exceções do calendar_dates. */
export function servicosDoDia(calendar: Registro[], datas: Registro[], dia: string): Set<string> {
  const s = new Set<string>()
  for (const c of calendar)
    if (c.wednesday === '1' && (c.start_date ?? '') <= dia && dia <= (c.end_date ?? ''))
      s.add(c.service_id ?? '')
  for (const d of datas) {
    if (d.date !== dia) continue
    if (d.exception_type === '1') s.add(d.service_id ?? '')
    else s.delete(d.service_id ?? '')
  }
  return s
}

/** Próxima quarta-feira sem exceção no calendar_dates (feriados), no formato AAAAMMDD. */
function quartaDeReferencia(datas: Registro[]): string {
  const comExcecao = new Set(datas.map((d) => d.date))
  const d = new Date()
  for (;;) {
    d.setDate(d.getDate() + 1)
    const s = d.toISOString().slice(0, 10).replaceAll('-', '')
    if (d.getDay() === 3 && !comExcecao.has(s)) return s
  }
}

/** Separa as viagens de um mesmo padrão em grupos onde nenhuma ultrapassa a outra (exigência do RAPTOR). */
export function semUltrapassagem(viagens: Viagem[]): Viagem[][] {
  const grupos: Viagem[][] = []
  for (const v of viagens.toSorted((a, b) => (a.partida[0] ?? 0) - (b.partida[0] ?? 0))) {
    const g = grupos.find((gr) => {
      const u = gr.at(-1)!
      return v.partida.every((t, i) => t >= u.partida[i]! && v.chegada[i]! >= u.chegada[i]!)
    })
    if (g) g.push(v)
    else grupos.push([v])
  }
  return grupos
}

/** Listas de pares por índice → formato compacto (início de cada índice + duas colunas). */
export function lista(l: [number, number][][]) {
  const ini = new Int32Array(l.length + 1)
  const a: number[] = []
  const b: number[] = []
  l.forEach((x, i) => {
    ini[i] = a.length
    for (const [p, q] of x) {
      a.push(p)
      b.push(q)
    }
  })
  ini[l.length] = a.length
  return { ini, a: Int32Array.from(a), b: Int32Array.from(b) }
}

export interface PontosRede {
  pontos: { e: number; n: number }[]
  lugares: { e: number; n: number }[]
}

export async function montarRede({ pontos, lugares }: PontosRede): Promise<{ rede: Rede; resumo: string }> {
  const zip = await baixar(URLS.gtfs, 'GTFSBHTRANS.zip')
  const ler = async (f: string) => lerCsv(await textoNoZip(zip, f))
  const datas = await ler('calendar_dates.txt')
  const dia = quartaDeReferencia(datas)
  const servicos = servicosDoDia(await ler('calendar.txt'), datas, dia)
  const versao = (await ler('feed_info.txt'))[0]?.feed_version ?? '?'

  // paradas
  const paradaIdx = new Map<string, number>()
  const pe: number[] = []
  const pn: number[] = []
  for (const s of await ler('stops.txt')) {
    const [e, n] = paraUtm(Number(s.stop_lat), Number(s.stop_lon))
    paradaIdx.set(s.stop_id ?? '', pe.length)
    pe.push(e)
    pn.push(n)
  }
  const viagensDia = new Set(
    (await ler('trips.txt')).filter((t) => servicos.has(t.service_id ?? '')).map((t) => t.trip_id ?? ''),
  )

  // stop_times em fluxo (vem agrupado por viagem, em ordem de stop_sequence)
  const viagens: Viagem[] = []
  let col: Map<string, number> | undefined
  let atual = ''
  let v: Viagem = { paradas: [], chegada: [], partida: [], tipo: 1 }
  const fechar = () => {
    const ini = v.partida[0] ?? 0
    const fim = v.chegada.at(-1) ?? 0
    if (v.paradas.length >= 2 && FAIXAS.some(([a, b]) => fim >= a && ini <= b)) viagens.push(v)
  }
  for await (const linha of linhasNoZip(zip, 'stop_times.txt')) {
    if (!col) {
      col = new Map(dividirCsv(linha.replace(/^\uFEFF/, '')).map((c, i) => [c.trim(), i]))
      continue
    }
    if (!linha) continue
    const c = dividirCsv(linha)
    const trip = c[col.get('trip_id')!] ?? ''
    if (trip !== atual) {
      fechar()
      atual = trip
      v = { paradas: [], chegada: [], partida: [], tipo: 1 }
    }
    if (!viagensDia.has(trip)) continue
    const p = paradaIdx.get(c[col.get('stop_id')!] ?? '')
    if (p === undefined) continue
    const ch = c[col.get('arrival_time')!] || c[col.get('departure_time')!] || ''
    const pa = c[col.get('departure_time')!] || ch
    v.paradas.push(p)
    v.chegada.push(segundos(ch))
    v.partida.push(segundos(pa))
  }
  fechar()
  const nOnibus = viagens.length

  // metrô: estações viram paradas novas
  const est = estacoesL1(JSON.parse(readFileSync(await baixar(URLS.metro, 'estacao-metro.json'), 'utf8')))
  const acum = tempoAcumuladoMetro(est)
  const idxEst = est.map((s) => {
    pe.push(s.e)
    pn.push(s.n)
    return pe.length - 1
  })
  for (let t = METRO.abre; t <= METRO.fecha; t += METRO.intervalo) {
    if (!FAIXAS.some(([a, b]) => t >= a - 3600 && t <= b)) continue
    viagens.push({
      paradas: idxEst,
      chegada: acum.map((x) => t + x),
      partida: acum.map((x) => t + x),
      tipo: 2,
    })
    const total = acum.at(-1)!
    viagens.push({
      paradas: idxEst.toReversed(),
      chegada: acum.toReversed().map((x) => t + total - x),
      partida: acum.toReversed().map((x) => t + total - x),
      tipo: 2,
    })
  }

  // padrões → rotas sem ultrapassagem
  const padroes = new Map<string, Viagem[]>()
  for (const x of viagens) {
    const k = x.tipo + ':' + x.paradas.join(',')
    const l = padroes.get(k)
    if (l) l.push(x)
    else padroes.set(k, [x])
  }
  const rotas = [...padroes.values()].flatMap(semUltrapassagem)
  const nParadas = pe.length
  const rotaIni = new Int32Array(rotas.length + 1)
  const rotaViagens = new Int32Array(rotas.length)
  const rotaTempoIni = new Int32Array(rotas.length)
  const rotaTipo = new Uint8Array(rotas.length)
  const rotaParadas: number[] = []
  const chegada: number[] = []
  const partida: number[] = []
  rotas.forEach((vs, r) => {
    const p0 = vs[0]!
    rotaIni[r] = rotaParadas.length
    rotaParadas.push(...p0.paradas)
    rotaViagens[r] = vs.length
    rotaTempoIni[r] = chegada.length
    rotaTipo[r] = p0.tipo
    for (const x of vs) {
      chegada.push(...x.chegada)
      partida.push(...x.partida)
    }
  })
  rotaIni[rotas.length] = rotaParadas.length

  // parada → rotas
  const porParada: [number, number][][] = Array.from({ length: nParadas }, () => [])
  rotas.forEach((vs, r) => vs[0]!.paradas.forEach((p, i) => porParada[p]!.push([r, i])))
  const pr = lista(porParada)

  // caminhadas
  const usadas = new Uint8Array(nParadas)
  for (const r of rotaParadas) usadas[r] = 1
  const grade = new Grade(Float64Array.from(pe), Float64Array.from(pn), (i) => usadas[i] === 1)
  const perto = (e: number, n: number, raio: number, exceto = -1): [number, number][] =>
    grade
      .vizinhos(e, n, raio)
      .filter((x) => x.i !== exceto)
      .map((x) => [x.i, Math.round(x.d / VEL_CAMINHADA)])
  const tr = lista(pe.map((e, i) => (usadas[i] ? perto(e, pn[i]!, BALDEACAO_MAX, i) : [])))
  const po = lista(pontos.map((p) => perto(p.e, p.n, ACESSO_MAX)))
  const lu = lista(lugares.map((p) => perto(p.e, p.n, ACESSO_MAX)))

  const rede: Rede = {
    nParadas,
    nRotas: rotas.length,
    rotaIni,
    rotaParadas: Int32Array.from(rotaParadas),
    rotaViagens,
    rotaTempoIni,
    rotaTipo,
    chegada: Int32Array.from(chegada),
    partida: Int32Array.from(partida),
    paradaRotasIni: pr.ini,
    paradaRotas: pr.a,
    paradaPos: pr.b,
    transfIni: tr.ini,
    transfDest: tr.a,
    transfTempo: tr.b,
    pontoIni: po.ini,
    pontoParada: po.a,
    pontoTempo: po.b,
    lugarIni: lu.ini,
    lugarParada: lu.a,
    lugarTempo: lu.b,
    pontoE: Float64Array.from(pontos.map((p) => p.e)),
    pontoN: Float64Array.from(pontos.map((p) => p.n)),
    lugarE: Float64Array.from(lugares.map((p) => p.e)),
    lugarN: Float64Array.from(lugares.map((p) => p.n)),
    caminhadaMax: ACESSO_MAX,
    velCaminhada: VEL_CAMINHADA,
    partidasIda: PARTIDAS_IDA,
    partidasVolta: PARTIDAS_VOLTA,
    maxViagens: MAX_VIAGENS,
  }
  if (chegada.some((x) => x >= INF)) throw new Error('horário fora da faixa')
  const resumo = `GTFS ${versao}, dia útil de referência ${dia}: ${nOnibus} viagens de ônibus nas faixas, ${viagens.length - nOnibus} de metrô, ${rotas.length} rotas, ${nParadas} paradas`
  return { rede, resumo }
}
