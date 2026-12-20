// Leitor mínimo de .osm.pbf (protobuf + zlib), só o que o grafo de vias precisa:
// nós dentro de uma caixa e vias com tag highway. Formato: https://wiki.openstreetmap.org/wiki/PBF_Format

import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

/** Leitor de protobuf sobre um Uint8Array. Inteiros de 64 bits viram number (ids do OSM cabem em 2^53). */
export class Pb {
  pos = 0
  readonly b: Uint8Array
  fim: number
  constructor(b: Uint8Array, fim = b.length) {
    this.b = b
    this.fim = fim
  }
  get acabou() {
    return this.pos >= this.fim
  }
  uv(): number {
    let r = 0
    let m = 1
    let c: number
    do {
      c = this.b[this.pos++] ?? 0
      r += (c & 0x7f) * m
      m *= 128
    } while (c & 0x80)
    return r
  }
  sv(): number {
    const n = this.uv()
    return n % 2 === 1 ? -(n + 1) / 2 : n / 2
  }
  bytes(): Uint8Array {
    const n = this.uv()
    const s = this.b.subarray(this.pos, this.pos + n)
    this.pos += n
    return s
  }
  pular(tipo: number) {
    if (tipo === 0) this.uv()
    else if (tipo === 1) this.pos += 8
    else if (tipo === 2) {
      const n = this.uv() // (não dá para escrever `pos += uv()`: o pos antigo seria lido antes do uv avançar)
      this.pos += n
    } else if (tipo === 5) this.pos += 4
    else throw new Error(`protobuf: tipo ${tipo}`)
  }
  /** Lista "packed" de varints (com sinal ou não). */
  lista(sinal: boolean): number[] {
    const fim = this.uv() + this.pos
    const r: number[] = []
    while (this.pos < fim) r.push(sinal ? this.sv() : this.uv())
    return r
  }
}

/** Posição e tamanho de cada bloco OSMData no arquivo. */
export function listarBlocos(caminho: string): { pos: number; tam: number }[] {
  const fd = openSync(caminho, 'r')
  const total = fstatSync(fd).size
  const blocos: { pos: number; tam: number }[] = []
  const quatro = Buffer.alloc(4)
  let p = 0
  while (p < total) {
    readSync(fd, quatro, 0, 4, p)
    const tamCab = quatro.readUInt32BE(0)
    const cab = Buffer.alloc(tamCab)
    readSync(fd, cab, 0, tamCab, p + 4)
    const pb = new Pb(cab)
    let tipo = ''
    let tam = 0
    while (!pb.acabou) {
      const k = pb.uv()
      if (k >> 3 === 1) tipo = new TextDecoder().decode(pb.bytes())
      else if (k >> 3 === 3) tam = pb.uv()
      else pb.pular(k & 7)
    }
    if (tipo === 'OSMData') blocos.push({ pos: p + 4 + tamCab, tam })
    p += 4 + tamCab + tam
  }
  closeSync(fd)
  return blocos
}

export function lerBloco(caminho: string, pos: number, tam: number): Uint8Array {
  const fd = openSync(caminho, 'r')
  const buf = Buffer.alloc(tam)
  readSync(fd, buf, 0, tam, pos)
  closeSync(fd)
  const pb = new Pb(buf)
  while (!pb.acabou) {
    const k = pb.uv()
    if (k >> 3 === 1) return pb.bytes() // sem compressão
    if (k >> 3 === 3) return inflateSync(pb.bytes())
    pb.pular(k & 7)
  }
  throw new Error('bloco sem dados (só zlib é suportado)')
}

export interface Caixa {
  s: number
  n: number
  o: number
  l: number
}

export interface NosLidos {
  ids: number[]
  lat: number[]
  lon: number[]
}

export interface ViaLida {
  tags: Record<string, string>
  refs: number[]
}

/** Tags de via que o grafo usa; o resto é descartado para o cache ficar pequeno. */
const TAGS_UTEIS = new Set([
  'highway',
  'oneway',
  'junction',
  'foot',
  'bicycle',
  'access',
  'motor_vehicle',
  'motorcar',
  'bridge',
  'tunnel',
  'service',
  'area',
])

/** Decodifica um PrimitiveBlock: nós na caixa e, se pedido, vias highway. */
export function decodificar(
  dados: Uint8Array,
  caixa: Caixa,
  querVias: boolean,
): { nos: NosLidos; vias: ViaLida[]; temVias: boolean } {
  const pb = new Pb(dados)
  const strings: string[] = []
  const grupos: Uint8Array[] = []
  let gran = 100
  let latOff = 0
  let lonOff = 0
  const td = new TextDecoder()
  while (!pb.acabou) {
    const k = pb.uv()
    const f = k >> 3
    if (f === 1) {
      const st = new Pb(pb.b, 0)
      const fimSt = pb.uv() + pb.pos
      st.pos = pb.pos
      st.fim = fimSt
      while (!st.acabou) {
        const kk = st.uv()
        if (kk >> 3 === 1) strings.push(td.decode(st.bytes()))
        else st.pular(kk & 7)
      }
      pb.pos = fimSt
    } else if (f === 2) grupos.push(pb.bytes())
    else if (f === 17) gran = pb.uv()
    else if (f === 19) latOff = pb.sv()
    else if (f === 20) lonOff = pb.sv()
    else pb.pular(k & 7)
  }
  const nos: NosLidos = { ids: [], lat: [], lon: [] }
  const vias: ViaLida[] = []
  let temVias = false
  for (const g of grupos) {
    const pg = new Pb(g)
    while (!pg.acabou) {
      const k = pg.uv()
      const f = k >> 3
      if (f === 2) {
        // DenseNodes
        const fim = pg.uv() + pg.pos
        let ids: number[] = []
        let lats: number[] = []
        let lons: number[] = []
        while (pg.pos < fim) {
          const kk = pg.uv()
          const ff = kk >> 3
          if (ff === 1) ids = pg.lista(true)
          else if (ff === 8) lats = pg.lista(true)
          else if (ff === 9) lons = pg.lista(true)
          else pg.pular(kk & 7)
        }
        let id = 0
        let la = 0
        let lo = 0
        for (let i = 0; i < ids.length; i++) {
          id += ids[i] ?? 0
          la += lats[i] ?? 0
          lo += lons[i] ?? 0
          const lat = 1e-9 * (latOff + gran * la)
          const lon = 1e-9 * (lonOff + gran * lo)
          if (lat >= caixa.s && lat <= caixa.n && lon >= caixa.o && lon <= caixa.l) {
            nos.ids.push(id)
            nos.lat.push(lat)
            nos.lon.push(lon)
          }
        }
      } else if (f === 3) {
        temVias = true
        if (!querVias) {
          pg.pular(2)
          continue
        }
        const fim = pg.uv() + pg.pos
        let chaves: number[] = []
        let valores: number[] = []
        let refs: number[] = []
        while (pg.pos < fim) {
          const kk = pg.uv()
          const ff = kk >> 3
          if (ff === 2) chaves = pg.lista(false)
          else if (ff === 3) valores = pg.lista(false)
          else if (ff === 8) refs = pg.lista(true)
          else pg.pular(kk & 7)
        }
        const tags: Record<string, string> = {}
        let ehVia = false
        for (let i = 0; i < chaves.length; i++) {
          const c = strings[chaves[i] ?? 0] ?? ''
          if (c === 'highway') ehVia = true
          if (TAGS_UTEIS.has(c)) tags[c] = strings[valores[i] ?? 0] ?? ''
        }
        if (!ehVia) continue
        let r = 0
        vias.push({ tags, refs: refs.map((d) => (r += d)) })
      } else if (f === 1 || f === 4) {
        if (f === 4) temVias = true
        pg.pular(k & 7)
      } else pg.pular(k & 7)
    }
  }
  return { nos, vias, temVias }
}
