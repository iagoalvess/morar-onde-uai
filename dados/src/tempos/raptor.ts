// RAPTOR por faixa de horário (rRAPTOR, Delling et al. 2012): um só cálculo por origem cobre todas as saídas da janela.
// As saídas são processadas da mais tarde para a mais cedo e os rótulos não são zerados entre elas: sair às 7h e
// esperar o ônibus das 7h20 é uma opção válida, então o tempo inclui a espera no ponto.

export const INF = 0x3fffffff

export interface Rede {
  nParadas: number
  nRotas: number
  /** paradas de cada rota (padrão de viagem): rotaParadas[rotaIni[r] .. rotaIni[r+1]] */
  rotaIni: Int32Array
  rotaParadas: Int32Array
  rotaViagens: Int32Array
  /** início da tabela de horários da rota em `chegada`/`partida`: [inicio + viagem * nParadasDaRota + posição] */
  rotaTempoIni: Int32Array
  /** bit do tipo: 1 = ônibus, 2 = metrô */
  rotaTipo: Uint8Array
  chegada: Int32Array
  partida: Int32Array
  /** rotas que passam em cada parada, e em que posição */
  paradaRotasIni: Int32Array
  paradaRotas: Int32Array
  paradaPos: Int32Array
  /** transferências a pé entre paradas (segundos) */
  transfIni: Int32Array
  transfDest: Int32Array
  transfTempo: Int32Array
  /** caminhada de cada ponto de bairro até as paradas próximas */
  pontoIni: Int32Array
  pontoParada: Int32Array
  pontoTempo: Int32Array
  /** idem, para cada lugar (destino) */
  lugarIni: Int32Array
  lugarParada: Int32Array
  lugarTempo: Int32Array

  partidasIda: number[]
  partidasVolta: number[]
  /** baldeações + 1 */
  maxViagens: number
}

export interface TarefaRaptor {
  sentido: 'ida' | 'volta'
  /** ponto de bairro (ida) ou lugar (volta) */
  origem: number
  /** máscara de `rotaTipo` aceitos */
  tipos: number
}

/** Mediana; com quantidade par, média dos dois do meio (se o de cima não tiver rota, vale o de baixo). */
export function mediana(v: ArrayLike<number>): number {
  const s = Array.from(v).toSorted((a, b) => a - b)
  if (s.length === 0) return Infinity
  const m = (s.length - 1) >> 1
  if (s.length % 2 === 1) return s[m]!
  const a = s[m]!
  const b = s[m + 1]!
  return Number.isFinite(b) ? (a + b) / 2 : a
}

export class Raptor {
  private tau: Int32Array
  private melhor: Int32Array
  /** chegada mais cedo a cada parada usando ao menos uma viagem (o que vai para as tabelas) */
  private embarcou: Int32Array
  private marcada: Uint8Array
  private marcadas: number[] = []
  private qPos: Int32Array
  private rede: Rede
  constructor(rede: Rede) {
    this.rede = rede
    this.tau = new Int32Array((rede.maxViagens + 1) * rede.nParadas)
    this.melhor = new Int32Array(rede.nParadas)
    this.embarcou = new Int32Array(rede.nParadas)
    this.marcada = new Uint8Array(rede.nParadas)
    this.qPos = new Int32Array(rede.nRotas).fill(-1)
  }

  private marcar(p: number) {
    if (!this.marcada[p]) {
      this.marcada[p] = 1
      this.marcadas.push(p)
    }
  }

  /**
   * Para cada saída (em segundos desde 0h), chama `aoChegar(partida, chegada)` com a chegada mais cedo a cada
   * parada depois de ao menos uma viagem. Ir a pé de uma parada a outra sem embarcar não conta: a caminhada pura
   * vem da tabela "a pé" (ruas e relevo).
   * `acesso` = pares [parada, segundos de caminhada].
   */
  rodar(
    acesso: [number, number][],
    partidas: number[],
    tipos: number,
    aoChegar: (t: number, melhor: Int32Array) => void,
  ): void {
    const R = this.rede
    const N = R.nParadas
    const { tau, melhor, embarcou, qPos } = this
    tau.fill(INF)
    melhor.fill(INF)
    embarcou.fill(INF)
    for (const t of partidas.toSorted((a, b) => b - a)) {
      for (const p of this.marcadas) this.marcada[p] = 0
      this.marcadas = []
      for (const [p, w] of acesso) {
        const a = t + w
        if (a < tau[p]!) {
          tau[p] = a
          if (a < melhor[p]!) melhor[p] = a
          this.marcar(p)
        }
      }
      for (let k = 1; k <= R.maxViagens && this.marcadas.length; k++) {
        const ant = (k - 1) * N
        const atual = k * N
        // rotas que passam nas paradas marcadas, a partir da primeira posição marcada
        const rotas: number[] = []
        for (const p of this.marcadas) {
          this.marcada[p] = 0
          for (let j = R.paradaRotasIni[p]!; j < R.paradaRotasIni[p + 1]!; j++) {
            const r = R.paradaRotas[j]!
            if (!(R.rotaTipo[r]! & tipos)) continue
            const pos = R.paradaPos[j]!
            if (qPos[r] === -1) {
              rotas.push(r)
              qPos[r] = pos
            } else if (pos < qPos[r]!) qPos[r] = pos
          }
        }
        this.marcadas = []
        for (const r of rotas) {
          const ini = R.rotaIni[r]!
          const np = R.rotaIni[r + 1]! - ini
          const nv = R.rotaViagens[r]!
          const base = R.rotaTempoIni[r]!
          let viagem = -1
          for (let i = qPos[r]!; i < np; i++) {
            const p = R.rotaParadas[ini + i]!
            if (viagem >= 0) {
              const a = R.chegada[base + viagem * np + i]!
              // Compara com a melhor chegada desta rodada, não com a de qualquer rodada: com o limite de
              // baldeações, chegar mais tarde com uma viagem a menos pode ser o único jeito de seguir.
              if (a < tau[atual + p]!) {
                tau[atual + p] = a
                if (a < embarcou[p]!) embarcou[p] = a
                if (a < melhor[p]!) melhor[p] = a
                this.marcar(p)
              }
            }
            const pronto = tau[ant + p]!
            if (pronto < INF && (viagem < 0 || pronto <= R.partida[base + viagem * np + i]!)) {
              // viagem mais cedo que sai daqui depois de `pronto` (as viagens da rota não se ultrapassam)
              let lo = 0
              let hi = viagem < 0 ? nv - 1 : viagem
              let achou = -1
              while (lo <= hi) {
                const m = (lo + hi) >> 1
                if (R.partida[base + m * np + i]! >= pronto) {
                  achou = m
                  hi = m - 1
                } else lo = m + 1
              }
              if (achou >= 0) viagem = achou
            }
          }
          qPos[r] = -1
        }
        // baldeações a pé
        for (const p of this.marcadas.slice()) {
          const tp = tau[atual + p]!
          for (let j = R.transfIni[p]!; j < R.transfIni[p + 1]!; j++) {
            const q = R.transfDest[j]!
            const a = tp + R.transfTempo[j]!
            if (a < tau[atual + q]!) {
              tau[atual + q] = a
              if (a < embarcou[q]!) embarcou[q] = a
              if (a < melhor[q]!) melhor[q] = a
              this.marcar(q)
            }
          }
        }
      }
      aoChegar(t, embarcou)
    }
  }
}

let cache: { rede: Rede; raptor: Raptor } | undefined

/** Tarefa de um trabalhador: mediana (sobre as saídas da janela) do tempo até cada destino, em segundos. */
export function rodarTarefa(R: Rede, t: TarefaRaptor): Float32Array {
  if (cache?.rede !== R) cache = { rede: R, raptor: new Raptor(R) }
  const ida = t.sentido === 'ida'
  const [aIni, aPar, aTem] = ida
    ? [R.pontoIni, R.pontoParada, R.pontoTempo]
    : [R.lugarIni, R.lugarParada, R.lugarTempo]
  const [dIni, dPar, dTem] = ida
    ? [R.lugarIni, R.lugarParada, R.lugarTempo]
    : [R.pontoIni, R.pontoParada, R.pontoTempo]
  const acesso: [number, number][] = []
  for (let j = aIni[t.origem]!; j < aIni[t.origem + 1]!; j++) acesso.push([aPar[j]!, aTem[j]!])
  const nDest = dIni.length - 1
  const partidas = ida ? R.partidasIda : R.partidasVolta
  const tempos = new Float64Array(nDest * partidas.length)
  let s = 0
  cache.raptor.rodar(acesso, partidas, t.tipos, (saida, melhor) => {
    for (let d = 0; d < nDest; d++) {
      let a = Infinity
      for (let j = dIni[d]!; j < dIni[d + 1]!; j++) {
        const c = melhor[dPar[j]!]!
        if (c < INF) a = Math.min(a, c - saida + dTem[j]!)
      }
      tempos[d * partidas.length + s] = a
    }
    s++
  })
  const r = new Float32Array(nDest)
  for (let d = 0; d < nDest; d++)
    r[d] = mediana(tempos.subarray(d * partidas.length, (d + 1) * partidas.length))
  return r
}
