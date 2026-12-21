// Leitura das matrizes de tempo (Uint16 little-endian, linha = bairro de origem, coluna = lugar).
import type { Auxiliar } from './busca.ts'
import type { Lugar, Modo } from './tipos.ts'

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

/**
 * Folga de pico provisória: os horários oficiais da BHTrans são o tempo planejado, e no pico o ônibus leva mais
 * (ex.: linha 64, Venda Nova → UFMG: 39 min na tabela, ~60 min na prática). Vale para ida e volta.
 * ponytail: fator único para a cidade; trocar pelo tempo medido por linha com o gravador (transito/), a partir de jan/2027.
 * O metrô dentro de onibus_metro também leva a folga; por isso, com os dois marcados, o metrô sozinho entra junto
 * (busca.ts, modosDosMeios), e com o ônibus entra a caminhada curta.
 */
export const FOLGA_PICO: Partial<Record<Modo, number>> = { onibus: 1.5, onibus_metro: 1.5 }

/** Acima disso (em minutos, antes da folga) é rota de madrugada ou com espera absurda: vira "sem rota". */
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
  const cols = matrizes.map((m) => {
    const f = FOLGA_PICO[m.modo] ?? 1
    const ler = (buf: ArrayBuffer, d: number) =>
      coluna(buf, origens, destinos, d, semRota).map((t) => (t > MAIS_DE_3H ? Infinity : Math.round(t * f)))
    return {
      modo: m.modo,
      ida: lugares.map((d) => ler(m.ida, d)),
      volta: lugares.map((d) => ler(m.volta, d)),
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
