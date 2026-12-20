// Leitura das matrizes de tempo (Uint16 little-endian, linha = bairro de origem, coluna = lugar).
import type { Modo } from './tipos.ts'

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
 * O metrô dentro de onibus_metro também leva a folga, o que pesa um pouco a mais nesse modo.
 */
export const FOLGA_PICO: Partial<Record<Modo, number>> = { onibus: 1.5, onibus_metro: 1.5 }

export type Trajeto = { ida: number; volta: number; modo: Modo }

export type MatrizModo = { modo: Modo; ida: ArrayBuffer; volta: ArrayBuffer }

/**
 * Para cada bairro e cada lugar escolhido, o melhor entre os modos marcados.
 * A ida decide o modo mostrado; a volta é a menor entre os mesmos modos.
 * Resultado: [bairro][lugar].
 */
export function melhoresTrajetos(
  matrizes: MatrizModo[],
  origens: number,
  destinos: number,
  lugares: number[],
  semRota = 65535,
): Trajeto[][] {
  const cols = matrizes.map((m) => {
    const f = FOLGA_PICO[m.modo] ?? 1
    const ler = (buf: ArrayBuffer, d: number) =>
      coluna(buf, origens, destinos, d, semRota).map((t) => Math.round(t * f))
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
        if (ida < melhor.ida) melhor = { ...melhor, ida, modo: c.modo }
        melhor.volta = Math.min(melhor.volta, c.volta[j]![o]!)
      }
      return melhor
    }),
  )
}
