// Relevo de BH: grade de 10 m interpolada das curvas de nível de 5 m da PBH (levantamento a laser).
// As curvas são rasterizadas (células por onde passam ficam fixas) e o resto é preenchido resolvendo a equação de
// Laplace (cada célula = média das vizinhas), em multigrade. Entre duas curvas isso dá uma rampa suave, que é o que
// importa para a inclinação das ruas. Cache: brutos/tempos/relevo-10m.bin.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BRUTOS, URLS, baixar } from './baixar.ts'

export interface Relevo {
  e0: number
  n0: number
  passo: number
  w: number
  h: number
  /** altitude (m); linha 0 = norte n0, coluna 0 = oeste e0 */
  z: Float32Array
}

export function altitude(r: Relevo, e: number, n: number): number {
  const x = Math.min(r.w - 1.001, Math.max(0, (e - r.e0) / r.passo))
  const y = Math.min(r.h - 1.001, Math.max(0, (r.n0 - n) / r.passo))
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const z = r.z
  const k = j * r.w + i
  return (
    z[k]! * (1 - fx) * (1 - fy) +
    z[k + 1]! * fx * (1 - fy) +
    z[k + r.w]! * (1 - fx) * fy +
    z[k + r.w + 1]! * fx * fy
  )
}

/** Preenche as células não fixas com a solução de Laplace (multigrade: resolve no grosso, refina no fino). */
export function preencher(z: Float32Array, fixo: Uint8Array, w: number, h: number): void {
  if (w <= 48 || h <= 48) {
    let soma = 0
    let n = 0
    for (let k = 0; k < z.length; k++)
      if (fixo[k]) {
        soma += z[k]!
        n++
      }
    const media = n ? soma / n : 0
    for (let k = 0; k < z.length; k++) if (!fixo[k]) z[k] = media
    relaxar(z, fixo, w, h, 400)
    return
  }
  const w2 = Math.ceil(w / 2)
  const h2 = Math.ceil(h / 2)
  const z2 = new Float32Array(w2 * h2)
  const f2 = new Uint8Array(w2 * h2)
  const cont = new Uint8Array(w2 * h2)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i
      if (!fixo[k]) continue
      const k2 = (j >> 1) * w2 + (i >> 1)
      z2[k2]! += z[k]!
      cont[k2]!++
      f2[k2] = 1
    }
  for (let k = 0; k < z2.length; k++) if (cont[k]) z2[k]! /= cont[k]!
  preencher(z2, f2, w2, h2)
  // Ponto de partida no fino: interpolação bilinear do grosso (centro da célula grossa = 2i + 0,5 no fino).
  for (let j = 0; j < h; j++) {
    const y = Math.min(h2 - 1, Math.max(0, (j - 0.5) / 2))
    const j0 = Math.min(h2 - 2, Math.floor(y))
    const fy = y - j0
    for (let i = 0; i < w; i++) {
      const k = j * w + i
      if (fixo[k]) continue
      const x = Math.min(w2 - 1, Math.max(0, (i - 0.5) / 2))
      const i0 = Math.min(w2 - 2, Math.floor(x))
      const fx = x - i0
      const c = j0 * w2 + i0
      z[k] =
        z2[c]! * (1 - fx) * (1 - fy) +
        z2[c + 1]! * fx * (1 - fy) +
        z2[c + w2]! * (1 - fx) * fy +
        z2[c + w2 + 1]! * fx * fy
    }
  }
  relaxar(z, fixo, w, h, 40)
}

function relaxar(z: Float32Array, fixo: Uint8Array, w: number, h: number, voltas: number): void {
  const omega = 1.7 // sobre-relaxação: converge bem mais rápido que Gauss-Seidel puro
  for (let v = 0; v < voltas; v++)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = j * w + i
        if (fixo[k]) continue
        const n = (i > 0 ? 1 : 0) + (i < w - 1 ? 1 : 0) + (j > 0 ? 1 : 0) + (j < h - 1 ? 1 : 0)
        const s =
          (i > 0 ? z[k - 1]! : 0) +
          (i < w - 1 ? z[k + 1]! : 0) +
          (j > 0 ? z[k - w]! : 0) +
          (j < h - 1 ? z[k + w]! : 0)
        z[k] = z[k]! + omega * (s / n - z[k]!)
      }
}

export interface Curva {
  cota: number
  linhas: number[][][]
}

export function montarRelevo(curvas: Curva[], passo = 10): Relevo {
  let emin = Infinity
  let emax = -Infinity
  let nmin = Infinity
  let nmax = -Infinity
  for (const c of curvas)
    for (const l of c.linhas)
      for (const [e = 0, n = 0] of l) {
        emin = Math.min(emin, e)
        emax = Math.max(emax, e)
        nmin = Math.min(nmin, n)
        nmax = Math.max(nmax, n)
      }
  // Folga de 3 km: ruas da borda (Contagem, Nova Lima) ganham relevo extrapolado, sem buraco.
  const e0 = Math.floor(emin / passo) * passo - 3000
  const n0 = Math.ceil(nmax / passo) * passo + 3000
  const w = Math.ceil((emax + 3000 - e0) / passo) + 1
  const h = Math.ceil((n0 - (nmin - 3000)) / passo) + 1
  const soma = new Float32Array(w * h)
  const cont = new Uint16Array(w * h)
  for (const c of curvas)
    for (const l of c.linhas)
      for (let p = 0; p + 1 < l.length; p++) {
        const [ea = 0, na = 0] = l[p]!
        const [eb = 0, nb = 0] = l[p + 1]!
        const passos = Math.max(1, Math.ceil(Math.hypot(eb - ea, nb - na) / (passo / 2)))
        for (let s = 0; s <= passos; s++) {
          const e = ea + ((eb - ea) * s) / passos
          const n = na + ((nb - na) * s) / passos
          const k = Math.round((n0 - n) / passo) * w + Math.round((e - e0) / passo)
          soma[k]! += c.cota
          cont[k]!++
        }
      }
  const fixo = new Uint8Array(w * h)
  for (let k = 0; k < soma.length; k++)
    if (cont[k]) {
      soma[k]! /= cont[k]!
      fixo[k] = 1
    }
  preencher(soma, fixo, w, h)
  return { e0, n0, passo, w, h, z: soma }
}

/** Lê o GeoJSON das curvas sem montar o objeto inteiro (são 235 MB). */
export function lerCurvas(texto: string): Curva[] {
  const curvas: Curva[] = []
  const re = /"coordinates":(\[\[\[.*?\]\]\])\},.*?"COTA":(-?[\d.]+)/g
  for (const m of texto.matchAll(re))
    curvas.push({ cota: Number(m[2]), linhas: JSON.parse(m[1]!) as number[][][] })
  return curvas
}

export async function carregarRelevo(): Promise<Relevo> {
  const cache = join(BRUTOS, 'relevo-10m.bin')
  if (existsSync(cache)) {
    const b = readFileSync(cache)
    const cab = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + 40))
    const [e0 = 0, n0 = 0, passo = 0, w = 0, h = 0] = cab
    return {
      e0,
      n0,
      passo,
      w,
      h,
      z: new Float32Array(b.buffer.slice(b.byteOffset + 40, b.byteOffset + 40 + w * h * 4)),
    }
  }
  const arq = await baixar(URLS.curvas, 'curva_de_nivel_5m.json')
  console.log('montando relevo a partir das curvas de nível...')
  const curvas = lerCurvas(readFileSync(arq, 'utf8'))
  console.log(`  ${curvas.length} curvas`)
  const r = montarRelevo(curvas)
  writeFileSync(
    cache,
    Buffer.concat([
      Buffer.from(new Float64Array([r.e0, r.n0, r.passo, r.w, r.h]).buffer),
      Buffer.from(r.z.buffer),
    ]),
  )
  return r
}
