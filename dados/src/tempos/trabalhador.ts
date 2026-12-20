// Trabalhador (worker_threads): recebe `tipo` e `dados` no início e depois uma tarefa por mensagem.

import { parentPort, workerData } from 'node:worker_threads'
import { Dijkstra } from './dijkstra.ts'
import { contem, cortarVia } from './osm.ts'
import type { TarefaPbf } from './osm.ts'
import { type Caixa, decodificar, lerBloco } from './pbf.ts'
import { type Rede, type TarefaRaptor, rodarTarefa } from './raptor.ts'
import type { Adjacencia } from './vias.ts'

export interface DadosVias {
  n: number
  adj: Record<string, Adjacencia>
  /** vértice de cada ponto de bairro, por modo */
  alvos: Record<string, Int32Array>
  maxArestas: number
}

export interface TarefaVias {
  /** chave em `adj`, ex.: "pe:volta" */
  grafo: string
  modo: string
  fonte: number
}

const { tipo, dados } = workerData as { tipo: string; dados: unknown }
const porta = parentPort!

if (tipo === 'pbf') {
  const { caixa, ids } = dados as { caixa: Caixa; ids?: Float64Array }
  porta.on('message', (t: TarefaPbf) => {
    const r = decodificar(lerBloco(t.caminho, t.pos, t.tam), caixa, t.querVias)
    if (!t.querVias) porta.postMessage({ nos: r.nos, temVias: r.temVias }, [])
    else
      porta.postMessage(
        r.vias.flatMap((v) => cortarVia(v, (id) => contem(ids!, id))),
        [],
      )
  })
} else if (tipo === 'vias') {
  const d = dados as DadosVias
  const dj = new Dijkstra(d.n, d.maxArestas)
  porta.on('message', (t: TarefaVias) => {
    const dist = dj.rodar(d.adj[t.grafo]!, t.fonte)
    const alvos = d.alvos[t.modo]!
    const r = new Float32Array(alvos.length)
    for (let i = 0; i < alvos.length; i++) r[i] = alvos[i]! < 0 ? Infinity : dist[alvos[i]!]!
    porta.postMessage(r, [r.buffer])
  })
} else if (tipo === 'raptor') {
  const rede = dados as Rede
  porta.on('message', (t: TarefaRaptor) => {
    const r = rodarTarefa(rede, t)
    porta.postMessage(r, [r.buffer as ArrayBuffer])
  })
}
