// Monta a rede do transporte público para o RAPTOR: ônibus do GTFS da BHTrans (dia útil) + linhas 1 e 2 do metrô.

import { existsSync, readFileSync } from 'node:fs'
import { type Fatores as AtrasoOnibus, type Pico, fatorDe, picoDe } from '../transito/onibus.ts'
import { URLS, baixar } from './baixar.ts'
import { type Registro, dividirCsv, lerCsv, segundos } from './csv.ts'
import { type Rede, INF } from './raptor.ts'
import { paraUtm } from './utm.ts'
import { Grade } from './vias.ts'
import { linhasNoZip, textoNoZip } from './zip.ts'

/** Caminhada no transporte público: 4,5 km/h em linha reta × 1,3 (desvio das ruas). */
export const VEL_CAMINHADA = 4.5 / 3.6 / 1.3
/** Até onde se anda para pegar o ônibus/metrô, em linha reta. Ir só a pé fica na tabela pe (o site combina). */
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

// ---------- atraso do ônibus no pico ----------

/**
 * Quanto o ônibus leva a mais que a tabela da BHTrans, dentro do veículo, no pico da manhã de uma semana normal.
 * Vem da linha 64 (Venda Nova → UFMG): 39 min na tabela, ~60 na prática (relato do autor). É o nível; o atraso
 * medido pelos ônibus (dados/transito/onibus.json) diz quanto cada linha e o pico da tarde fogem dele.
 * ponytail: nível de uma linha só; trocar pelo medido quando houver gravação de uma semana fora de férias
 * (a de 21–22/12/2026, festas, mediu 1,12 na cidade, com ruas vazias).
 */
export const NIVEL_PICO = 1.5

export interface Atraso {
  /** fator por sublinha ("5201-03") e pico, já no nível de semana normal */
  fator: (sub: string, pico: Pico) => number
  descricao: string
}

/** Atraso por linha medido (onibus.json) ou, sem ele, o nível único para todas. */
export function carregarAtraso(arquivo = new URL('../../transito/onibus.json', import.meta.url)): Atraso {
  if (!existsSync(arquivo)) return { fator: () => NIVEL_PICO, descricao: `atraso único de ${NIVEL_PICO}` }
  const f = JSON.parse(readFileSync(arquivo, 'utf8')) as AtrasoOnibus & { dias: string[] }
  // correção de férias: a semana medida pode ser mais leve que a normal; o nível fica o de NIVEL_PICO
  const correcao = NIVEL_PICO / f.cidade.manha
  return {
    fator: (sub, pico) => fatorDe(f, sub, pico) * correcao,
    descricao: `atraso por linha medido em ${f.dias.join(', ')} (${Object.keys(f.linhas).length} sublinhas), × ${correcao.toFixed(2)} de correção de férias`,
  }
}

// ---------- metrô ----------

/**
 * Linha 1, de Novo Eldorado a Vilarinho, com os nomes da camada ESTACAO_METRO da PBH (sem acento).
 * Novo Eldorado abriu em 10/02/2026; Nova Suíça (parada da linha 1 e baldeação para a linha 2) em 03/07/2026.
 */
export const ESTACOES_L1 = [
  'NOVO ELDORADO',
  'ELDORADO',
  'CIDADE INDUSTRIAL',
  'VILA OESTE',
  'GAMELEIRA',
  'NOVA SUICA',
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
/** Linha 2: por ora só o primeiro trecho (desde 03/07/2026); a linha toda vai até o Barreiro (previsão 2028). */
export const ESTACOES_L2 = ['NOVA SUICA', 'AMAZONAS']
/** Em Contagem, fora da camada da PBH. Eldorado: nó railway=station do OSM; Novo Eldorado: Wikipédia. */
const FORA_DA_CAMADA: Record<string, [number, number]> = {
  ELDORADO: [-19.9387649, -44.0292937],
  'NOVO ELDORADO': [-19.93056, -44.04139],
}
/**
 * Tempos oficiais (Agência Minas, jun/2023, dados da concessionária Metrô BH): Eldorado → Central 18 min 54 s;
 * Vilarinho → Central 25 min 30 s. Dentro de cada trecho, o tempo é dividido pela distância entre as estações.
 * Intervalo no pico: 7,5 min (Estado de Minas, jul/2024, citando a Metrô BH); a camada da PBH dá 280 viagens por
 * dia útil (~7,7 min de intervalo médio). Funcionamento simulado 5h15–23h.
 * Novo Eldorado → Eldorado: ~1,5 min (imprensa na inauguração, fev/2026; uma fonte diz 3 min).
 * ponytail: a parada nova em Nova Suíça não soma tempo ao Eldorado → Central de 2023; refazer quando a Metrô BH
 * publicar tempos novos.
 * Linha 2: intervalo de 15 min (Metrô BH, 2026); sem tempo oficial entre estações, usa a velocidade média do
 * trecho Eldorado → Central da linha 1.
 */
export const METRO = {
  novoEldorado: 90,
  eldoradoCentral: 18 * 60 + 54,
  centralVilarinho: 25 * 60 + 30,
  intervalo: 450,
  intervaloL2: 900,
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

/** Posições das estações de uma linha. A camada da PBH marca Nova Suíça como linha 2; vale para as duas. */
export function estacoes(
  wfs: {
    features: { geometry: { coordinates: number[] }; properties: Record<string, unknown> }[]
  },
  nomes: string[],
): Estacao[] {
  const pos = new Map<string, [number, number]>()
  for (const f of wfs.features)
    pos.set(normalizar(String(f.properties.NOME)), [f.geometry.coordinates[0]!, f.geometry.coordinates[1]!])
  for (const [nome, ll] of Object.entries(FORA_DA_CAMADA)) pos.set(nome, paraUtm(...ll))
  return nomes.map((nome) => {
    const p = pos.get(nome)
    if (!p) throw new Error(`estação ${nome} não achada na camada ESTACAO_METRO`)
    return { nome, e: p[0], n: p[1] }
  })
}

const distancias = (est: Estacao[]) =>
  est.map((s, i) => (i === 0 ? 0 : Math.hypot(s.e - est[i - 1]!.e, s.n - est[i - 1]!.n)))

/** Tempo acumulado (s) de Novo Eldorado até cada estação da linha 1. */
export function tempoAcumuladoMetro(est: Estacao[]): number[] {
  const eld = ESTACOES_L1.indexOf('ELDORADO')
  const central = ESTACOES_L1.indexOf('CENTRAL')
  const dist = distancias(est)
  const soma = (a: number, b: number) => dist.slice(a + 1, b + 1).reduce((x, y) => x + y, 0)
  const d1 = soma(eld, central)
  const d2 = soma(central, est.length - 1)
  const t: number[] = [0]
  for (let i = 1; i < est.length; i++)
    t.push(
      t[i - 1]! +
        (i <= eld
          ? METRO.novoEldorado
          : i <= central
            ? (dist[i]! / d1) * METRO.eldoradoCentral
            : (dist[i]! / d2) * METRO.centralVilarinho),
    )
  return t
}

/** Linha 2: tempo acumulado pela velocidade média do Eldorado → Central da linha 1 (`l1`: estações da linha 1). */
export function tempoAcumuladoL2(est: Estacao[], l1: Estacao[]): number[] {
  const eld = ESTACOES_L1.indexOf('ELDORADO')
  const central = ESTACOES_L1.indexOf('CENTRAL')
  const vel =
    distancias(l1)
      .slice(eld + 1, central + 1)
      .reduce((x, y) => x + y, 0) / METRO.eldoradoCentral
  let t = 0
  return distancias(est).map((d) => (t += d / vel))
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
export function quartaDeReferencia(datas: Registro[]): string {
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

export async function montarRede(
  { pontos, lugares }: PontosRede,
  atraso: Atraso = carregarAtraso(),
): Promise<{ rede: Rede; resumo: string }> {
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
  const rotaCurta = new Map(
    (await ler('routes.txt')).map((r) => [r.route_id ?? '', (r.route_short_name ?? '').trim()]),
  )
  // viagem do dia → sublinha ("5201-03"), para o atraso medido da linha
  const viagensDia = new Map(
    (await ler('trips.txt'))
      .filter((t) => servicos.has(t.service_id ?? ''))
      .map((t) => [
        t.trip_id ?? '',
        `${rotaCurta.get(t.route_id ?? '')}-${(t.trip_short_name ?? '').trim()}`,
      ]),
  )

  // stop_times em fluxo (vem agrupado por viagem, em ordem de stop_sequence)
  const viagens: Viagem[] = []
  let col: Map<string, number> | undefined
  let atual = ''
  let v: Viagem = { paradas: [], chegada: [], partida: [], tipo: 1 }
  const fechar = () => {
    const ini = v.partida[0] ?? 0
    const fim = v.chegada.at(-1) ?? 0
    if (v.paradas.length < 2 || !FAIXAS.some(([a, b]) => fim >= a && ini <= b)) return
    // atraso só dentro do ônibus: os horários depois da partida se esticam pelo fator da linha no pico
    const pico = picoDe(Math.floor((ini + fim) / 2 / 60)) ?? (ini < h(12) ? 'manha' : 'tarde')
    const f = atraso.fator(viagensDia.get(atual) ?? '', pico)
    const esticar = (t: number) => Math.round(ini + (t - ini) * f)
    v.chegada = v.chegada.map(esticar)
    v.partida = v.partida.map(esticar)
    viagens.push(v)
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

  // metrô: estações viram paradas novas; Nova Suíça é a mesma parada nas duas linhas (baldeação sem andar)
  const camada = JSON.parse(readFileSync(await baixar(URLS.metro, 'estacao-metro.json'), 'utf8'))
  const l1 = estacoes(camada, ESTACOES_L1)
  const l2 = estacoes(camada, ESTACOES_L2)
  const paradaDaEstacao = new Map<string, number>()
  const idx = (est: Estacao[]) =>
    est.map((s) => {
      const p = paradaDaEstacao.get(s.nome)
      if (p !== undefined) return p
      pe.push(s.e)
      pn.push(s.n)
      paradaDaEstacao.set(s.nome, pe.length - 1)
      return pe.length - 1
    })
  const linhas = [
    { paradas: idx(l1), acum: tempoAcumuladoMetro(l1), intervalo: METRO.intervalo },
    { paradas: idx(l2), acum: tempoAcumuladoL2(l2, l1), intervalo: METRO.intervaloL2 },
  ]
  for (const { paradas, acum, intervalo } of linhas)
    for (let t = METRO.abre; t <= METRO.fecha; t += intervalo) {
      if (!FAIXAS.some(([a, b]) => t >= a - 3600 && t <= b)) continue
      viagens.push({
        paradas,
        chegada: acum.map((x) => t + x),
        partida: acum.map((x) => t + x),
        tipo: 2,
      })
      const total = acum.at(-1)!
      viagens.push({
        paradas: paradas.toReversed(),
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

    partidasIda: PARTIDAS_IDA,
    partidasVolta: PARTIDAS_VOLTA,
    maxViagens: MAX_VIAGENS,
  }
  if (chegada.some((x) => x >= INF)) throw new Error('horário fora da faixa')
  const resumo = `GTFS ${versao}, dia útil de referência ${dia}: ${nOnibus} viagens de ônibus nas faixas, ${viagens.length - nOnibus} de metrô, ${rotas.length} rotas, ${nParadas} paradas; ${atraso.descricao}`
  return { rede, resumo }
}
