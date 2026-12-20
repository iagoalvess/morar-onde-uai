// Dijkstra sobre adjacência compacta (CSR), com heap binário e remoção preguiçosa.

import type { Adjacencia } from './vias.ts'

export class Dijkstra {
  readonly dist: Float64Array
  private heapNo: Int32Array
  private heapCusto: Float64Array
  constructor(n: number, maxArestas: number) {
    this.dist = new Float64Array(n)
    this.heapNo = new Int32Array(maxArestas + 1)
    this.heapCusto = new Float64Array(maxArestas + 1)
  }

  /** Preenche `dist` com o custo de `fonte` até cada vértice (Infinity se não alcança). */
  rodar(adj: Adjacencia, fonte: number): Float64Array {
    const { dist, heapNo: hn, heapCusto: hc } = this
    const { ini, dest, custo } = adj
    dist.fill(Infinity)
    dist[fonte] = 0
    let tam = 0
    const empilhar = (no: number, c: number) => {
      let i = tam++
      while (i > 0) {
        const p = (i - 1) >> 1
        if (hc[p]! <= c) break
        hn[i] = hn[p]!
        hc[i] = hc[p]!
        i = p
      }
      hn[i] = no
      hc[i] = c
    }
    empilhar(fonte, 0)
    while (tam > 0) {
      const u = hn[0]!
      const cu = hc[0]!
      // tira o topo
      tam--
      const ultNo = hn[tam]!
      const ultC = hc[tam]!
      let i = 0
      for (;;) {
        let f = 2 * i + 1
        if (f >= tam) break
        if (f + 1 < tam && hc[f + 1]! < hc[f]!) f++
        if (hc[f]! >= ultC) break
        hn[i] = hn[f]!
        hc[i] = hc[f]!
        i = f
      }
      hn[i] = ultNo
      hc[i] = ultC
      if (cu > dist[u]!) continue
      for (let k = ini[u]!, fim = ini[u + 1]!; k < fim; k++) {
        const v = dest[k]!
        const nc = cu + custo[k]!
        if (nc < dist[v]!) {
          dist[v] = nc
          empilhar(v, nc)
        }
      }
    }
    return dist
  }
}
