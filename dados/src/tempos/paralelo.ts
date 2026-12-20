// Fila de tarefas sobre worker_threads. Cada trabalhador recebe `dados` uma vez (SharedArrayBuffer não é copiado)
// e depois uma tarefa por mensagem.

import { availableParallelism } from 'node:os'
import { Worker } from 'node:worker_threads'

export async function emParalelo<T, R>(
  tipo: string,
  dados: unknown,
  tarefas: T[],
  aoTerminar: (resultado: R, i: number) => void,
): Promise<void> {
  const n = Math.max(1, Math.min(tarefas.length, availableParallelism() - 1))
  let proxima = 0
  let feitas = 0
  const t0 = Date.now()
  await Promise.all(
    Array.from(
      { length: n },
      () =>
        new Promise<void>((resolver, rejeitar) => {
          const w = new Worker(new URL('./trabalhador.ts', import.meta.url), { workerData: { tipo, dados } })
          let atual = -1
          const mandar = () => {
            if (proxima >= tarefas.length) {
              void w.terminate().then(() => resolver())
              return
            }
            atual = proxima++
            w.postMessage(tarefas[atual], [])
          }
          w.on('message', (r: R) => {
            aoTerminar(r, atual)
            if (++feitas % Math.max(1, Math.floor(tarefas.length / 10)) === 0)
              console.log(
                `  ${tipo}: ${feitas}/${tarefas.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`,
              )
            mandar()
          })
          w.on('error', rejeitar)
          mandar()
        }),
    ),
  )
}
