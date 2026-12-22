// O que a tabela da BHTrans (GTFS) prevê no pico, por sublinha, e como ligar o NL do feed a ela.
import { readFileSync } from 'node:fs'
import { URLS, baixar } from '../tempos/baixar.ts'
import { dividirCsv, lerCsv, segundos } from '../tempos/csv.ts'
import { quartaDeReferencia, servicosDoDia } from '../tempos/transporte.ts'
import { linhasNoZip, textoNoZip } from '../tempos/zip.ts'
import { type Tabela, picoDe } from './onibus.ts'

/** Tabela de linhas da PBH: NumeroLinha (o NL do feed) → Linha ("5201-03"). */
const URL_BDLINHA =
  'https://ckan.pbh.gov.br/dataset/730aaa4b-d14c-4755-aed6-433cb0ad9430/resource/150bddd0-9a2c-4731-ade9-54aa56717fb6/download/bhtrans_bdlinha.csv'

export async function lerBdlinha(): Promise<Map<number, string>> {
  const texto = new TextDecoder('latin1').decode(
    readFileSync(await baixar(URL_BDLINHA, 'bhtrans_bdlinha.csv')),
  )
  return new Map(
    lerCsv(texto, ';')
      .map((r) => [Number(r.NumeroLinha), (r.Linha ?? '').trim()] as const)
      .filter(([nl, l]) => Number.isInteger(nl) && l.includes('-')),
  )
}

/**
 * Por sublinha ("5201-03") e pico: distância (m) e duração (s) somadas das viagens do dia útil de referência
 * (o mesmo do cálculo de rotas) cujo meio cai no pico. Também o comprimento de cada sublinha, para achar o
 * terminal de chegada no feed.
 */
export async function lerTabela(): Promise<{
  tabela: Tabela
  comprimento: Map<string, number>
  dia: string
}> {
  const zip = await baixar(URLS.gtfs, 'GTFSBHTRANS.zip')
  const ler = async (f: string) => lerCsv(await textoNoZip(zip, f))
  const datas = await ler('calendar_dates.txt')
  const dia = quartaDeReferencia(datas)
  const servicos = servicosDoDia(await ler('calendar.txt'), datas, dia)
  const rota = new Map(
    (await ler('routes.txt')).map((r) => [r.route_id ?? '', (r.route_short_name ?? '').trim()]),
  )
  const sub = new Map<string, string>()
  for (const t of await ler('trips.txt'))
    if (servicos.has(t.service_id ?? ''))
      sub.set(t.trip_id ?? '', `${rota.get(t.route_id ?? '')?.trim()}-${t.trip_short_name?.trim()}`)

  const tabela: Tabela = new Map()
  const comprimento = new Map<string, number>()
  let col: Map<string, number> | undefined
  let atual = ''
  let ini = { t: NaN, d: NaN }
  let fim = { t: NaN, d: NaN }
  const fechar = () => {
    const s = sub.get(atual)
    if (!s || !(fim.t > ini.t) || !(fim.d > ini.d)) return
    const dist = (fim.d - ini.d) * 1000
    comprimento.set(s, Math.max(comprimento.get(s) ?? 0, dist))
    const pico = picoDe(Math.floor((ini.t + fim.t) / 2 / 60))
    if (!pico) return
    const k = `${s}|${pico}`
    const o = tabela.get(k) ?? { dist: 0, tempo: 0 }
    o.dist += dist
    o.tempo += fim.t - ini.t
    tabela.set(k, o)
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
      ini = { t: NaN, d: NaN }
    }
    if (!sub.has(trip)) continue
    const d = Number(c[col.get('shape_dist_traveled')!])
    const chegada = segundos(c[col.get('arrival_time')!] || c[col.get('departure_time')!] || '')
    const partida = segundos(c[col.get('departure_time')!] || '') || chegada
    if (Number.isNaN(ini.t)) ini = { t: partida, d }
    fim = { t: chegada, d }
  }
  fechar()
  return { tabela, comprimento, dia }
}
