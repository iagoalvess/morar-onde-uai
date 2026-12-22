// Leitura das matrizes de tempo (Uint16 little-endian, linha = bairro de origem, coluna = lugar).
import type { Auxiliar } from './busca.ts'
import type { Lugar, Modo, ModoArquivo } from './tipos.ts'

/** Tempos de todos os bairros até um lugar: coluna `destino` da matriz. 65535 (sem rota) vira Infinity. */
export function coluna(
  buf: ArrayBuffer,
  origens: number,
  destinos: number,
  destino: number,
  semRota = 65535,
) {
  if (buf.byteLength !== origens * destinos * 2) throw new Error('Matriz de tempos com tamanho inesperado.')
  const v = new DataView(buf)
  const out = new Float64Array(origens)
  for (let o = 0; o < origens; o++) {
    const t = v.getUint16((o * destinos + destino) * 2, true)
    out[o] = t === semRota ? Infinity : t
  }
  return out
}

// O atraso do ônibus no pico já vem nas matrizes: cada linha, medida pela posição dos ônibus, só no tempo dentro
// do veículo (dados/src/tempos/transporte.ts, carregarAtraso). Antes era uma folga de 50% sobre o tempo todo, aqui.

/** Acima disso (em minutos) é rota de madrugada ou com espera absurda: vira "sem rota". */
const MAIS_DE_3H = 180

/** `modoVolta`: só quando a volta não pôde ser pelo mesmo modo da ida. `aqui`: o lugar é o próprio bairro. */
export type Trajeto = { ida: number; volta: number; modo: Modo; modoVolta?: Modo; aqui?: true }

/**
 * Lugar que é um bairro, visto do próprio bairro: tempo 0. A tabela dá o tempo dos pontos do bairro até o centro
 * dele (7 a 20 min), que não quer dizer nada para quem já mora lá. Ponto dentro do bairro (Praça Sete no Centro)
 * mantém o tempo: num bairro grande ele conta.
 */
export function noProprioBairro(t: Trajeto[][], lugares: Pick<Lugar, 'tipo' | 'bairro'>[]): Trajeto[][] {
  return t.map((linha, o) =>
    linha.map((x, j) =>
      lugares[j]?.tipo === 'Bairro' && lugares[j]?.bairro === o
        ? { ida: 0, volta: 0, modo: x.modo, aqui: true }
        : x,
    ),
  )
}

export type MatrizModo = { modo: Modo; ida: ArrayBuffer; volta: ArrayBuffer }

/**
 * Modos tirados da tabela de outro: a moto faz os caminhos do carro com 30% menos tempo no pico (passa entre os
 * carros no trânsito). ponytail: fator único, sem medida de moto; ajustar se aparecer uma fonte.
 */
export const DERIVADOS: Partial<Record<Modo, { de: ModoArquivo; fator: number }>> = {
  moto: { de: 'carro', fator: 0.7 },
}
export const arquivoDe = (m: Modo): ModoArquivo => DERIVADOS[m]?.de ?? (m as ModoArquivo)

/**
 * Para cada bairro e cada lugar escolhido, o melhor entre os modos marcados.
 * A ida decide o modo; a volta é a do mesmo modo (a pessoa volta como foi), ou a de outro se esse não tiver.
 * `auxiliares`: até quantos minutos de ida um modo auxiliar vale (busca.ts, limitesAuxiliares).
 * Resultado: [bairro][lugar].
 */
export function melhoresTrajetos(
  matrizes: MatrizModo[],
  origens: number,
  destinos: number,
  lugares: number[],
  semRota = 65535,
  auxiliares: Partial<Record<Modo, Auxiliar>> = {},
): Trajeto[][] {
  const ler = (buf: ArrayBuffer, d: number, f: number) =>
    coluna(buf, origens, destinos, d, semRota).map((t) => (t > MAIS_DE_3H ? Infinity : Math.round(t * f)))
  const cols = matrizes.map((m) => {
    const f = DERIVADOS[m.modo]?.fator ?? 1
    return {
      modo: m.modo,
      ida: lugares.map((d) => ler(m.ida, d, f)),
      volta: lugares.map((d) => ler(m.volta, d, f)),
    }
  })
  return Array.from({ length: origens }, (_, o) =>
    lugares.map((__, j) => {
      let melhor: Trajeto = { ida: Infinity, volta: Infinity, modo: matrizes[0]?.modo ?? 'onibus' }
      for (const c of cols) {
        const ida = c.ida[j]![o]!
        const max = auxiliares[c.modo]?.max
        if (max !== undefined && ida > max) continue
        if (ida < melhor.ida) melhor = { ida, volta: c.volta[j]![o]!, modo: c.modo }
      }
      // sem volta no modo da ida (ex.: o metrô fecha antes), a melhor volta entre os outros, dizendo qual
      if (melhor.volta === Infinity)
        for (const c of cols) {
          const volta = c.volta[j]![o]!
          if (volta <= (auxiliares[c.modo]?.max ?? Infinity) && volta < melhor.volta)
            melhor = { ...melhor, volta, modoVolta: c.modo }
        }
      return melhor
    }),
  )
}
