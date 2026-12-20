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
  const cols = matrizes.map((m) => ({
    modo: m.modo,
    ida: lugares.map((d) => coluna(m.ida, origens, destinos, d, semRota)),
    volta: lugares.map((d) => coluna(m.volta, origens, destinos, d, semRota)),
  }))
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
