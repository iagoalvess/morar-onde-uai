// Carrega site/public/dados/. No `npm run dev`, sem os dados gerados, usa as fixtures de src/fixtures.ts.
import type { BairrosJson, IndiceTempos, Lugar, Modo } from './tipos.ts'
import { arquivoDe, type MatrizModo } from './tempos.ts'

const BASE = import.meta.env.BASE_URL + 'dados/'

async function json<T>(arquivo: string): Promise<T> {
  const r = await fetch(BASE + arquivo)
  // O servidor do Vite devolve o index.html para arquivos que não existem: confere o tipo.
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error('Sem ' + arquivo)
  return r.json() as Promise<T>
}

export type Dados = { bairros: BairrosJson; lugares: Lugar[]; indice: IndiceTempos; exemplo: boolean }

export async function carregarDados(): Promise<Dados> {
  try {
    const [bairros, lugares, indice] = await Promise.all([
      json<BairrosJson>('bairros.json'),
      json<Lugar[]>('lugares.json'),
      json<IndiceTempos>('tempos/indice.json'),
    ])
    return { bairros, lugares, indice, exemplo: false }
  } catch (e) {
    if (import.meta.env.DEV) {
      const f = await import('../fixtures.ts')
      return { bairros: f.bairrosFixture, lugares: f.lugaresFixture, indice: f.indiceFixture, exemplo: true }
    }
    throw e
  }
}

const cache = new Map<string, Promise<ArrayBuffer>>()

function bin(arquivo: string): Promise<ArrayBuffer> {
  let p = cache.get(arquivo)
  if (!p) {
    p = fetch(BASE + 'tempos/' + arquivo).then((r) => {
      if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error('Sem ' + arquivo)
      return r.arrayBuffer()
    })
    p.catch(() => cache.delete(arquivo))
    cache.set(arquivo, p)
  }
  return p
}

/** Só os arquivos dos modos marcados, e só quando a pessoa chega ao resultado. */
export async function carregarMatrizes(dados: Dados, modos: Modo[]): Promise<MatrizModo[]> {
  if (import.meta.env.DEV && dados.exemplo) {
    const f = await import('../fixtures.ts')
    return modos.map((modo) => ({
      modo,
      ida: f.matrizFixture(arquivoDe(modo)),
      volta: f.matrizFixture(arquivoDe(modo), true),
    }))
  }
  return Promise.all(
    modos.map(async (modo) => {
      const m = dados.indice.modos[arquivoDe(modo)]
      const [ida, volta] = await Promise.all([bin(m.ida), bin(m.volta)])
      return { modo, ida, volta }
    }),
  )
}
