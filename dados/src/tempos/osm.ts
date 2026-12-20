// Recorta do PBF do Sudeste as vias (highway) de BH com folga. Resultado em cache: brutos/tempos/vias-bh.json.

import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BRUTOS, CAIXA_BH, URLS, baixar, lerJson } from './baixar.ts'
import { emParalelo } from './paralelo.ts'
import { type NosLidos, type ViaLida, listarBlocos } from './pbf.ts'

export interface ViasBH {
  nos: NosLidos
  vias: ViaLida[]
}

export interface TarefaPbf {
  caminho: string
  pos: number
  tam: number
  querVias: boolean
}

export async function carregarVias(): Promise<ViasBH> {
  const cache = join(BRUTOS, 'vias-bh.json')
  if (existsSync(cache)) return lerJson<ViasBH>(cache)
  const pbf = await baixar(URLS.osm, 'sudeste.osm.pbf')
  console.log('recortando BH do PBF...')
  const blocos = listarBlocos(pbf)

  // 1ª passada: nós dentro da caixa (e quais blocos têm vias).
  const coords = new Map<number, [number, number]>()
  const comVias: number[] = []
  await emParalelo<TarefaPbf, { nos: NosLidos; temVias: boolean }>(
    'pbf',
    { caixa: CAIXA_BH },
    blocos.map((b) => ({ caminho: pbf, ...b, querVias: false })),
    (r, i) => {
      r.nos.ids.forEach((id, j) => coords.set(id, [r.nos.lat[j] ?? 0, r.nos.lon[j] ?? 0]))
      if (r.temVias) comVias.push(i)
    },
  )
  console.log(`  ${coords.size} nós na caixa; ${comVias.length} blocos com vias`)

  // 2ª passada: vias, cortadas nos trechos com nós dentro da caixa.
  const ids = new Float64Array(new SharedArrayBuffer(coords.size * 8))
  ids.set([...coords.keys()].toSorted((a, b) => a - b))
  const vias: ViaLida[] = []
  await emParalelo<TarefaPbf, ViaLida[]>(
    'pbf',
    { caixa: CAIXA_BH, ids },
    comVias.map((i) => ({ caminho: pbf, ...blocos[i]!, querVias: true })),
    (r) => vias.push(...r),
  )
  const usados = new Set(vias.flatMap((v) => v.refs))
  const nos: NosLidos = { ids: [], lat: [], lon: [] }
  for (const id of usados) {
    const c = coords.get(id)!
    nos.ids.push(id)
    nos.lat.push(c[0])
    nos.lon.push(c[1])
  }
  console.log(`  ${vias.length} vias, ${nos.ids.length} nós`)
  const r = { nos, vias }
  writeFileSync(cache, JSON.stringify(r))
  return r
}

/** Busca binária num Float64Array ordenado. */
export function contem(ordenado: Float64Array, x: number): boolean {
  let lo = 0
  let hi = ordenado.length - 1
  while (lo <= hi) {
    const m = (lo + hi) >> 1
    const v = ordenado[m]!
    if (v === x) return true
    if (v < x) lo = m + 1
    else hi = m - 1
  }
  return false
}

/** Corta a via nos trechos contínuos de nós conhecidos (a via pode sair da caixa e voltar). */
export function cortarVia(via: ViaLida, conhecido: (id: number) => boolean): ViaLida[] {
  const partes: ViaLida[] = []
  let atual: number[] = []
  for (const r of via.refs) {
    if (conhecido(r)) atual.push(r)
    else {
      if (atual.length >= 2) partes.push({ tags: via.tags, refs: atual })
      atual = []
    }
  }
  if (atual.length >= 2) partes.push({ tags: via.tags, refs: atual })
  return partes
}
