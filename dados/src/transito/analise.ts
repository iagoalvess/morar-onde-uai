// Lentidão no pico medida pelos ônibus. Para cada par de leituras seguidas do mesmo ônibus na
// mesma viagem, a velocidade do trecho é ΔDT/ΔHR (DT = metros desde o início da viagem). O trecho
// conta nas células de 250 m (UTM 23S) que a reta entre as duas posições cruza, com peso igual ao
// tempo que passou em cada uma. Por célula e faixa horária guardamos um histograma de velocidades;
// o fator de uma célula é a velocidade "andando" no horário livre ÷ a do pico.
import { ehDiaUtil, textoDia } from '../../../transito/src/calendario.ts'
import { paraUtm } from '../tempos/utm.ts'
import type { Leitura } from './ler.ts'

export type Faixa = 'manha' | 'tarde' | 'livre'
export const FAIXAS: readonly Faixa[] = ['manha', 'tarde', 'livre']

export interface Parametros {
  /** lado da célula, m */
  celula: number
  /** faixas horárias, em minutos desde a meia-noite: [início, fim) */
  faixas: Record<Faixa, [number, number][]>
  /** só dias úteis fora de feriado */
  apenasDiasUteis: boolean
  /** intervalo aceito entre duas leituras do mesmo ônibus, s */
  intervalo: [number, number]
  /** menos que isso no intervalo = ônibus parado o tempo todo (ponto, terminal, semáforo): fora */
  distanciaMinima: number
  /** mais que isso num intervalo = salto do DT ou do GPS */
  distanciaMaxima: number
  /** velocidades aceitas, km/h */
  velocidade: [number, number]
  /** percentil (por tempo) usado como "velocidade andando" */
  percentil: number
  /** trechos por faixa para a célula entrar (livre e ao menos um pico) */
  minimoAmostras: number
  /** teto do fator (acima disso é ruído) */
  fatorMaximo: number
  /** caixa de BH (lat, lon); posições fora dela são descartadas */
  caixa: { lat: [number, number]; lon: [number, number] }
}

export const PADRAO: Parametros = {
  celula: 250,
  faixas: {
    manha: [[7 * 60, 8 * 60 + 30]],
    tarde: [[17 * 60, 18 * 60 + 30]],
    // Madrugada também é livre, se um dia houver gravação nela.
    livre: [
      [10 * 60, 15 * 60],
      [0, 5 * 60],
    ],
  },
  apenasDiasUteis: true,
  intervalo: [20, 150],
  distanciaMinima: 30,
  distanciaMaxima: 3000,
  velocidade: [1.5, 80],
  percentil: 0.75,
  minimoAmostras: 30,
  fatorMaximo: 4,
  caixa: { lat: [-20.07, -19.75], lon: [-44.08, -43.84] },
}

/** Histograma de velocidade: classes de 0,5 km/h de 0 a 80 km/h, em segundos passados na célula. */
const CLASSE = 0.5
const CLASSES = 161

export interface Contagem {
  leituras: number
  repetidas: number
  trechos: number
  descartados: Record<string, number>
  dias: Set<string>
}

interface Anterior {
  l: Leitura
  e: number
  n: number
}

interface Acumulado {
  tempo: Float64Array // CLASSES por faixa, faixas em sequência
  trechos: Uint32Array // por faixa
}

const distancia = (a: Anterior, b: { e: number; n: number }) => Math.hypot(b.e - a.e, b.n - a.n)

export class Analise {
  readonly p: Parametros
  readonly contagem: Contagem = { leituras: 0, repetidas: 0, trechos: 0, descartados: {}, dias: new Set() }
  private readonly ultima = new Map<number, Anterior>()
  private readonly celulas = new Map<number, Acumulado>()
  private readonly diaUtil = new Map<string, boolean>()

  constructor(p: Partial<Parametros> = {}) {
    this.p = { ...PADRAO, ...p }
  }

  private descartar(motivo: string) {
    this.contagem.descartados[motivo] = (this.contagem.descartados[motivo] ?? 0) + 1
  }

  /** Recebe leituras em ordem de gravação (arquivo a arquivo). */
  adicionar(leituras: readonly Leitura[]) {
    const { caixa } = this.p
    // Dentro de um arquivo a ordem é a do feed; por veículo, o tempo só anda para a frente.
    const ordenadas = leituras.toSorted((a, b) => a.t - b.t)
    for (const l of ordenadas) {
      this.contagem.leituras++
      const anterior = this.ultima.get(l.veiculo)
      if (anterior && l.t <= anterior.l.t) {
        // Mesmo HR: a mesma leitura gravada de novo (ônibus sem sinal novo). HR anterior: fora de ordem.
        if (l.t === anterior.l.t) this.contagem.repetidas++
        else this.descartar('fora de ordem')
        continue
      }
      if (l.lat < caixa.lat[0] || l.lat > caixa.lat[1] || l.lon < caixa.lon[0] || l.lon > caixa.lon[1]) {
        this.descartar('fora de BH')
        this.ultima.delete(l.veiculo)
        continue
      }
      const [e, n] = paraUtm(l.lat, l.lon)
      const atual = { l, e, n }
      if (anterior) this.trecho(anterior, atual)
      this.ultima.set(l.veiculo, atual)
    }
  }

  /** Começa outra gravação independente (outra pasta): esquece a última leitura de cada ônibus. */
  novaFonte() {
    this.ultima.clear()
  }

  private faixaDe(t: number): Faixa | null {
    const d = new Date(t * 1000)
    const dia = textoDia(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
    if (this.p.apenasDiasUteis) {
      let util = this.diaUtil.get(dia)
      if (util === undefined) {
        util = ehDiaUtil({
          ano: d.getUTCFullYear(),
          mes: d.getUTCMonth() + 1,
          dia: d.getUTCDate(),
          diaDaSemana: d.getUTCDay(),
        })
        this.diaUtil.set(dia, util)
      }
      if (!util) return null
    }
    const minuto = d.getUTCHours() * 60 + d.getUTCMinutes()
    for (const f of FAIXAS) {
      if (this.p.faixas[f].some(([a, b]) => minuto >= a && minuto < b)) {
        this.contagem.dias.add(dia)
        return f
      }
    }
    return null
  }

  private trecho(a: Anterior, b: Anterior) {
    const p = this.p
    const dt = b.l.t - a.l.t
    if (b.l.sentido !== 1 && b.l.sentido !== 2) return this.descartar('fora de viagem (SV)')
    if (a.l.sentido !== b.l.sentido || a.l.linha !== b.l.linha)
      return this.descartar('mudou linha ou sentido')
    if (dt < p.intervalo[0] || dt > p.intervalo[1]) return this.descartar('intervalo')
    const percorrido = b.l.distancia - a.l.distancia
    if (percorrido < 0) return this.descartar('DT voltou (nova viagem)')
    if (percorrido < p.distanciaMinima) return this.descartar('parado')
    if (percorrido > p.distanciaMaxima) return this.descartar('salto')
    // O DT e as posições têm de concordar: a rua faz curvas (DT ≥ reta), mas não muito.
    const reta = distancia(a, b)
    if (reta > percorrido * 1.25 + 60 || reta < percorrido * 0.35 - 60) return this.descartar('DT × GPS')
    const kmh = (percorrido / dt) * 3.6
    if (kmh < p.velocidade[0] || kmh > p.velocidade[1]) return this.descartar('velocidade')
    const faixa = this.faixaDe((a.l.t + b.l.t) / 2)
    if (faixa === null) return this.descartar('fora das faixas')

    this.contagem.trechos++
    const f = FAIXAS.indexOf(faixa)
    const classe = Math.min(CLASSES - 1, Math.round(kmh / CLASSE))
    // Pontos a cada ~25 m na reta; cada um leva uma fração igual do tempo do trecho.
    const passos = Math.max(1, Math.ceil(reta / 25))
    const porPasso = dt / (passos + 1)
    const tocadas = new Set<number>()
    for (let k = 0; k <= passos; k++) {
      const x = a.e + ((b.e - a.e) * k) / passos
      const y = a.n + ((b.n - a.n) * k) / passos
      const chave = Math.floor(x / p.celula) * 100_000 + Math.floor(y / p.celula)
      let acc = this.celulas.get(chave)
      if (!acc) {
        acc = { tempo: new Float64Array(CLASSES * FAIXAS.length), trechos: new Uint32Array(FAIXAS.length) }
        this.celulas.set(chave, acc)
      }
      acc.tempo[f * CLASSES + classe]! += porPasso
      if (!tocadas.has(chave)) {
        tocadas.add(chave)
        acc.trechos[f]!++
      }
    }
  }

  /** Velocidades e fatores por célula. */
  resultado(): Fatores {
    const p = this.p
    const celulas: Record<string, Celula> = {}
    const chaves = [...this.celulas.keys()].toSorted((a, b) => a - b)
    let acimaDoTeto = 0
    for (const chave of chaves) {
      const acc = this.celulas.get(chave)!
      const n = FAIXAS.map((_, f) => acc.trechos[f]!) as [number, number, number]
      const v = FAIXAS.map((_, f) =>
        percentil(acc.tempo.subarray(f * CLASSES, (f + 1) * CLASSES), p.percentil),
      ) as [number | null, number | null, number | null]
      const [nManha, nTarde, nLivre] = n
      const [vManha, vTarde, vLivre] = v
      if (nLivre < p.minimoAmostras || vLivre === null) continue
      const fator = (vPico: number | null, nPico: number) => {
        if (nPico < p.minimoAmostras || vPico === null) return null
        const bruto = vLivre / vPico
        if (bruto > p.fatorMaximo) acimaDoTeto++
        return arredondar(Math.min(p.fatorMaximo, Math.max(1, bruto)), 2)
      }
      const manha = fator(vManha, nManha)
      const tarde = fator(vTarde, nTarde)
      if (manha === null && tarde === null) continue
      const ix = Math.floor(chave / 100_000)
      const iy = chave % 100_000
      const kmh = (x: number | null) => (x === null ? null : arredondar(x, 1))
      celulas[`${ix * p.celula}_${iy * p.celula}`] = {
        manha,
        tarde,
        n: [nLivre, nManha, nTarde],
        v: [arredondar(vLivre, 1), kmh(vManha), kmh(vTarde)],
      }
    }
    return {
      geradoEm: new Date().toISOString(),
      dias: [...this.contagem.dias].toSorted(),
      trechos: this.contagem.trechos,
      grade: { epsg: 31983, lado: p.celula },
      faixas: Object.fromEntries(
        FAIXAS.map((f) => [f, p.faixas[f].map(([a, b]) => `${minutos(a)}-${minutos(b)}`)]),
      ) as Record<Faixa, string[]>,
      minimoAmostras: p.minimoAmostras,
      percentil: p.percentil,
      fatorMaximo: p.fatorMaximo,
      acimaDoTeto,
      celulas,
    }
  }
}

export interface Celula {
  /** fator do pico da manhã (≥ 1): tempo no pico = tempo livre × fator; null = poucas amostras */
  manha: number | null
  tarde: number | null
  /** trechos de ônibus que cruzaram a célula: [livre, manhã, tarde] */
  n: [number, number, number]
  /** velocidade "andando" dos ônibus (percentil por tempo), km/h: [livre, manhã, tarde] */
  v: [number, number | null, number | null]
}

export interface Fatores {
  geradoEm: string
  dias: string[]
  trechos: number
  grade: { epsg: 31983; lado: number }
  faixas: Record<Faixa, string[]>
  minimoAmostras: number
  percentil: number
  fatorMaximo: number
  acimaDoTeto: number
  /** chave "E_N": canto sudoeste da célula em UTM 23S (m), múltiplos de `grade.lado` */
  celulas: Record<string, Celula>
}

const minutos = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

const arredondar = (x: number, casas: number) => Math.round(x * 10 ** casas) / 10 ** casas

/** Percentil ponderado de um histograma, com interpolação dentro da classe. */
export function percentil(hist: ArrayLike<number>, q: number): number | null {
  let total = 0
  for (let i = 0; i < hist.length; i++) total += hist[i]!
  if (total <= 0) return null
  const alvo = q * total
  let soma = 0
  for (let i = 0; i < hist.length; i++) {
    const h = hist[i]!
    if (soma + h >= alvo && h > 0) return (i - 0.5 + (alvo - soma) / h) * CLASSE
    soma += h
  }
  return (hist.length - 1) * CLASSE
}
