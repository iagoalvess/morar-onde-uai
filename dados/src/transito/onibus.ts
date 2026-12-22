// Atraso real dos ônibus no pico, linha por linha: tempo real ÷ tempo da tabela da BHTrans para a mesma distância.
//
// Real: pares de leituras seguidas do mesmo ônibus na mesma viagem (feed da PBH). Conta o tempo parado no ponto
// e no trânsito (a tabela também conta), mas não a espera no terminal (começo e fim da viagem).
// Tabela: as viagens do GTFS da mesma sublinha (ex.: 5201-03) que passam pelo meio do pico.
// Fator da linha = velocidade da tabela ÷ velocidade real. Linha com pouca medição puxa para o fator da cidade.
import { ehDiaUtil } from '../../../transito/src/calendario.ts'
import type { Leitura } from './ler.ts'

export type Pico = 'manha' | 'tarde'
export const PICOS: readonly Pico[] = ['manha', 'tarde']

/** Faixas do pico, em minutos do dia (as mesmas da análise de lentidão e das saídas do cálculo de rotas). */
export const FAIXA: Record<Pico, [number, number]> = {
  manha: [7 * 60, 8 * 60 + 30],
  tarde: [17 * 60, 18 * 60 + 30],
}

export const PARAMETROS = {
  /** intervalo aceito entre duas leituras do mesmo ônibus, s */
  intervalo: [20, 150] as [number, number],
  /** mais que isso num intervalo é salto do DT */
  saltoMaximo: 3000,
  /** DT abaixo disso: ônibus ainda no terminal de saída */
  terminalInicio: 300,
  /** parado com DT acima desta fração do comprimento da sublinha: já no terminal de chegada */
  terminalFim: 0.95,
  /** DT ≈ 0,976 × shape_dist_traveled (cade-o-busao/docs/fase-0.md): converte para a escala da tabela */
  escalaDt: 0.976,
  /** horas de medição que valem tanto quanto o fator da cidade (encolhimento) */
  horasDeConfianca: 0.5,
  /** fator aceito, depois do encolhimento */
  limites: [0.7, 2.5] as [number, number],
}

/** Distância (m, escala da tabela) e tempo (s) somados. */
export interface Soma {
  dist: number
  tempo: number
}
const soma = (): Soma => ({ dist: 0, tempo: 0 })
const somar = (a: Soma, b: Soma) => {
  a.dist += b.dist
  a.tempo += b.tempo
}

export const picoDe = (minuto: number): Pico | null =>
  PICOS.find((p) => minuto >= FAIXA[p][0] && minuto < FAIXA[p][1]) ?? null

const minutoDoDia = (t: number) => Math.floor((((t % 86400) + 86400) % 86400) / 60)

/**
 * Medida real por NL (código da linha no feed), pico e grupo de veículos (NV par = 0, ímpar = 1).
 * O grupo separa treino e teste na validação: ônibus diferentes nas mesmas ruas e horários.
 */
export class MedidaReal {
  readonly somas = new Map<string, Soma>()
  descartados: Record<string, number> = {}
  usados = 0
  private readonly ultima = new Map<number, Leitura>()
  private readonly util = new Map<number, boolean>()

  /** `comprimento(nl)`: comprimento da sublinha na tabela (m), para achar o terminal de chegada. */
  private readonly comprimento: (nl: number) => number | undefined
  constructor(comprimento: (nl: number) => number | undefined) {
    this.comprimento = comprimento
  }

  private fora(motivo: string) {
    this.descartados[motivo] = (this.descartados[motivo] ?? 0) + 1
  }

  private diaUtil(t: number) {
    const dia = Math.floor(t / 86400)
    let u = this.util.get(dia)
    if (u === undefined) {
      const d = new Date(t * 1000)
      u = ehDiaUtil({
        ano: d.getUTCFullYear(),
        mes: d.getUTCMonth() + 1,
        dia: d.getUTCDate(),
        diaDaSemana: d.getUTCDay(),
      })
      this.util.set(dia, u)
    }
    return u
  }

  adicionar(leituras: readonly Leitura[]) {
    for (const l of leituras.toSorted((a, b) => a.t - b.t)) {
      const a = this.ultima.get(l.veiculo)
      if (a && l.t <= a.t) continue // leitura repetida (mesmo HR) ou fora de ordem
      this.ultima.set(l.veiculo, l)
      if (a) this.par(a, l)
    }
  }

  /** Outra gravação independente: esquece a última leitura de cada ônibus. */
  novaFonte() {
    this.ultima.clear()
  }

  private par(a: Leitura, b: Leitura) {
    const P = PARAMETROS
    if (![1, 2].includes(a.sentido) || a.sentido !== b.sentido || a.linha !== b.linha)
      return this.fora('fora de viagem')
    const dt = b.t - a.t
    if (dt < P.intervalo[0] || dt > P.intervalo[1]) return this.fora('intervalo')
    const dd = b.distancia - a.distancia
    if (!Number.isFinite(dd) || dd < 0) return this.fora('DT voltou')
    if (dd > P.saltoMaximo) return this.fora('salto')
    if (a.distancia < P.terminalInicio) return this.fora('terminal de saída')
    const total = this.comprimento(a.linha)
    if (total === undefined) return this.fora('linha fora da tabela')
    if (dd === 0 && a.distancia > P.terminalFim * total) return this.fora('terminal de chegada')
    const pico = picoDe(minutoDoDia(a.t + dt / 2))
    if (!pico) return this.fora('fora do pico')
    if (!this.diaUtil(a.t)) return this.fora('fim de semana ou feriado')
    const k = `${a.linha}|${pico}|${a.veiculo % 2}`
    let s = this.somas.get(k)
    if (!s) this.somas.set(k, (s = soma()))
    s.dist += dd / P.escalaDt
    s.tempo += dt
    this.usados++
  }

  /** Soma por NL e pico, de um grupo (0 ou 1) ou dos dois (undefined). */
  porLinha(grupo?: 0 | 1): Map<string, Soma> {
    const out = new Map<string, Soma>()
    for (const [k, s] of this.somas) {
      const [nl, pico, g] = k.split('|')
      if (grupo !== undefined && Number(g) !== grupo) continue
      const chave = `${nl}|${pico}`
      let o = out.get(chave)
      if (!o) out.set(chave, (o = soma()))
      somar(o, s)
    }
    return out
  }
}

/** Velocidade da tabela por sublinha ("5201-03") e pico: distância e tempo somados das viagens do pico. */
export type Tabela = Map<string, Soma>

export interface Fator {
  fator: number
  /** horas de ônibus medidas */
  horas: number
}

export interface Fatores {
  cidade: Record<Pico, number>
  /** chave: sublinha ("5201-03") */
  linhas: Record<string, Partial<Record<Pico, Fator>>>
}

const limitar = (x: number) => Math.min(PARAMETROS.limites[1], Math.max(PARAMETROS.limites[0], x))
const r3 = (x: number) => Math.round(x * 1000) / 1000

/**
 * Fatores por sublinha. `real`: soma por "NL|pico"; `sublinha(nl)`: "5201-03" ou undefined.
 * Fator bruto = tempo real ÷ tempo que a tabela levaria para a mesma distância.
 * Cidade = mesma conta com tudo somado. Linha = (h·bruto + k·cidade) ÷ (h + k), h em horas medidas.
 */
export function calcular(
  real: Map<string, Soma>,
  tabela: Tabela,
  sublinha: (nl: number) => string | undefined,
): Fatores {
  const porSub = new Map<string, Soma>()
  for (const [k, s] of real) {
    const [nl, pico] = k.split('|')
    const sub = sublinha(Number(nl))
    if (!sub || !tabela.has(`${sub}|${pico}`)) continue
    const c = `${sub}|${pico}`
    let o = porSub.get(c)
    if (!o) porSub.set(c, (o = soma()))
    somar(o, s)
  }
  const cidade = {} as Record<Pico, number>
  for (const pico of PICOS) {
    let tabelaS = 0
    let realS = 0
    for (const [c, s] of porSub) {
      if (!c.endsWith('|' + pico)) continue
      const t = tabela.get(c)!
      tabelaS += (s.dist * t.tempo) / t.dist
      realS += s.tempo
    }
    cidade[pico] = tabelaS ? r3(realS / tabelaS) : 1
  }
  const linhas: Fatores['linhas'] = {}
  const k = PARAMETROS.horasDeConfianca
  for (const [c, s] of porSub) {
    const [sub, pico] = c.split('|') as [string, Pico]
    const t = tabela.get(c)!
    const bruto = s.tempo / ((s.dist * t.tempo) / t.dist)
    const h = s.tempo / 3600
    ;(linhas[sub] ??= {})[pico] = {
      fator: r3(limitar((h * bruto + k * cidade[pico]) / (h + k))),
      horas: r3(h),
    }
  }
  return { cidade, linhas }
}

/** Fator de uma sublinha no pico: o dela ou, sem medida, o da cidade. */
export const fatorDe = (f: Fatores, sub: string, pico: Pico) => f.linhas[sub]?.[pico]?.fator ?? f.cidade[pico]

export interface Erro {
  /** erro absoluto médio do tempo por linha, ponderado pelo tempo real (0,1 = 10%) */
  erro: number
  /** viés: tempo previsto total ÷ real total − 1 (negativo = otimista) */
  vies: number
  /** linhas × pico previstas (somando os dois sentidos da troca treino/teste) */
  amostras: number
}

const acumular = () => ({ abs: 0, prev: 0, real: 0, n: 0 })

/**
 * Prevê o tempo das linhas do grupo de teste com fatores tirados só do grupo de treino.
 * Compara com três referências: a tabela pura (×1), a folga antiga (×1,5) e o fator único da cidade.
 */
export function validar(
  m: MedidaReal,
  tabela: Tabela,
  sublinha: (nl: number) => string | undefined,
): Record<'porLinha' | 'cidade' | 'tabela' | 'folga50', Erro> {
  const r = { porLinha: acumular(), cidade: acumular(), tabela: acumular(), folga50: acumular() }
  for (const [treino, teste] of [
    [0, 1],
    [1, 0],
  ] as const) {
    const f = calcular(m.porLinha(treino), tabela, sublinha)
    for (const [k, s] of m.porLinha(teste)) {
      const [nl, pico] = k.split('|') as [string, Pico]
      const sub = sublinha(Number(nl))
      const t = sub && tabela.get(`${sub}|${pico}`)
      if (!sub || !t || s.tempo < 600) continue // menos de 10 min medidos: ruído
      const base = (s.dist * t.tempo) / t.dist
      const previsoes = {
        porLinha: base * fatorDe(f, sub, pico),
        cidade: base * f.cidade[pico],
        tabela: base,
        folga50: base * 1.5,
      }
      for (const [nome, p] of Object.entries(previsoes) as [keyof typeof r, number][]) {
        r[nome].abs += Math.abs(p - s.tempo)
        r[nome].prev += p
        r[nome].real += s.tempo
        r[nome].n++
      }
    }
  }
  const fim = (a: ReturnType<typeof acumular>): Erro => ({
    erro: r3(a.abs / a.real),
    vies: r3(a.prev / a.real - 1),
    amostras: a.n,
  })
  return { porLinha: fim(r.porLinha), cidade: fim(r.cidade), tabela: fim(r.tabela), folga50: fim(r.folga50) }
}
