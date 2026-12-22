// Grafo de vias do OSM com custo (segundos) por modo: a pé, bicicleta e carro.
// Os vértices são os nós do OSM onde vias se cruzam, mais um a cada ~60 m ao longo de cada via, para o ponto de
// partida nunca ficar longe de um vértice. A inclinação vem do relevo, amostrado a cada 20 m.

import type { Fatores } from '../transito/analise.ts'
import type { ViaLida } from './pbf.ts'
import { type Relevo, altitude } from './relevo.ts'

export type ModoVia = 'pe' | 'bicicleta' | 'carro'
export const MODOS_VIA: ModoVia[] = ['pe', 'bicicleta', 'carro']

// ---------- velocidades ----------

/** A pé: função de Tobler (km/h → m/s). Plano ≈ 5 km/h; o pico (6 km/h) é numa leve descida de 5 %. */
export const velPe = (s: number) => (6 * Math.exp(-3.5 * Math.abs(s + 0.05))) / 3.6
/** Escada (m/s na horizontal). */
export const velEscada = (s: number) => (s > 0 ? 0.4 : 0.55)

/**
 * Bicicleta: potência constante de 110 W, 85 kg (ciclista + bicicleta), Crr 0,006, CdA 0,5 m².
 * No plano dá ~22 km/h (limite); na descida, no máximo 30 km/h.
 */
export function velBici(s: number): number {
  if (s < -0.02) return Math.min(30 / 3.6, 5.5 + -s * 60)
  const P = 110
  const m = 85
  const g = 9.81
  const crr = 0.006
  const k = 0.5 * 1.2 * 0.5
  let v = 4
  for (let i = 0; i < 30; i++) {
    const f = m * g * (s + crr) * v + k * v ** 3 - P
    const df = m * g * (s + crr) + 3 * k * v * v
    v = Math.max(0.8, v - f / df)
  }
  return Math.min(v, 22 / 3.6)
}

/**
 * Carro: velocidade livre (km/h) por tipo de via e fator de lentidão no pico (dia útil, 7h–8h30 e 17h–18h30).
 * Os fatores são uma estimativa (documentada no LEIAME): já embutem semáforos e cruzamentos, e põem as avenidas
 * arteriais em torno de 17–23 km/h no pico. Onde há lentidão medida (`dados/transito/fatores.json`),
 * `velCarroPico` multiplica esta tabela pelo ajuste relativo da célula (`fatorDa`); sem medida, vale a tabela.
 */
export const CARRO: Record<string, { livre: number; pico: number }> = {
  motorway: { livre: 80, pico: 0.4 },
  motorway_link: { livre: 50, pico: 0.45 },
  trunk: { livre: 60, pico: 0.38 },
  trunk_link: { livre: 40, pico: 0.45 },
  primary: { livre: 45, pico: 0.4 },
  primary_link: { livre: 30, pico: 0.45 },
  secondary: { livre: 40, pico: 0.42 },
  secondary_link: { livre: 30, pico: 0.5 },
  tertiary: { livre: 35, pico: 0.48 },
  tertiary_link: { livre: 25, pico: 0.55 },
  unclassified: { livre: 30, pico: 0.55 },
  residential: { livre: 25, pico: 0.6 },
  living_street: { livre: 15, pico: 0.7 },
  service: { livre: 15, pico: 0.7 },
  road: { livre: 25, pico: 0.6 },
}
export const velCarro = (highway: string): number => {
  const c = CARRO[highway]
  return c ? (c.livre * c.pico) / 3.6 : 0
}

/**
 * Ajuste do carro no pico pela lentidão medida pelos ônibus: quanto a célula de 250 m do ponto (e, n) é mais lenta
 * ou mais rápida que a célula típica da cidade, no mesmo pico. Multiplica a velocidade da tabela CARRO; null se
 * não houver medida.
 *
 * Relativo, e não `livre ÷ fator`: o fator compara o pico com o meio do dia (que já tem semáforo e trânsito) e
 * mede o nível de uma semana só (a de festas de 2026 quase não teve lentidão). O nível geral fica o da tabela,
 * validado; a medida diz onde o pico é pior ou melhor que o típico.
 * Encolhido pela quantidade de trechos (célula com poucos fica perto de 1) e limitado a 0,6–1,4.
 */
export function fatorDa(f: Fatores | null, e: number, n: number, pico: 'manha' | 'tarde'): number | null {
  if (!f) return null
  const lado = f.grade.lado
  const c = f.celulas[`${Math.floor(e / lado) * lado}_${Math.floor(n / lado) * lado}`]
  const fator = c?.[pico]
  if (!c || !fator) return null
  const tipico = tipicoDe(f)[pico]
  if (!tipico) return null
  const amostras = c.n[pico === 'manha' ? 1 : 2]
  const peso = amostras / (amostras + AJUSTE.confianca)
  return Math.min(AJUSTE.limites[1], Math.max(AJUSTE.limites[0], 1 + peso * (tipico / fator - 1)))
}

export const AJUSTE = { confianca: 60, limites: [0.6, 1.4] as [number, number] }

const tipicos = new WeakMap<Fatores, Record<'manha' | 'tarde', number | null>>()
/** Fator mediano das células medidas, por pico. */
export function tipicoDe(f: Fatores) {
  let t = tipicos.get(f)
  if (!t) {
    const med = (k: 'manha' | 'tarde') => {
      const xs = Object.values(f.celulas)
        .map((c) => c[k])
        .filter((x): x is number => !!x)
        .toSorted((a, b) => a - b)
      return xs.length ? xs[Math.floor(xs.length / 2)]! : null
    }
    tipicos.set(f, (t = { manha: med('manha'), tarde: med('tarde') }))
  }
  return t
}

/** Velocidade de carro no pico (m/s): `padrao` (livre × pico da tabela) × ajuste medido, se houver. */
export function velCarroPico(highway: string, padrao: number, ajuste: number | null): number {
  return CARRO[highway] && ajuste ? padrao * ajuste : padrao
}

// ---------- permissões ----------

const NAO = new Set(['no', 'private'])
const SIM = new Set(['yes', 'designated', 'permissive', 'destination'])

export interface Regras {
  pe: boolean
  bici: boolean
  /** teto da bicicleta (m/s): em calçadão/trilha a pessoa empurra ou vai devagar */
  biciMax: number
  carro: number
  /** 0 = mão dupla; 1 = só no sentido da via; -1 = só contra */
  mao: number
  escada: boolean
  /** ponte ou túnel: a altitude é a reta entre as pontas, não o terreno */
  plano: boolean
}

export function regras(t: Record<string, string>): Regras | null {
  const h = t.highway ?? ''
  if (
    !h ||
    t.area === 'yes' ||
    [
      'construction',
      'proposed',
      'platform',
      'corridor',
      'elevator',
      'bus_stop',
      'raceway',
      'abandoned',
      'razed',
    ].includes(h)
  )
    return null
  const fechado = NAO.has(t.access ?? '')
  const expressa = h === 'motorway' || h === 'motorway_link'
  const pe = (!expressa && !fechado && t.foot !== 'no') || SIM.has(t.foot ?? '')
  const calcada = ['footway', 'pedestrian', 'path', 'steps', 'track', 'bridleway'].includes(h)
  const bici =
    h !== 'steps' &&
    ((!expressa && !fechado && t.bicycle !== 'no') || SIM.has(t.bicycle ?? '')) &&
    h !== 'bridleway'
  const biciMax = h === 'cycleway' || SIM.has(t.bicycle ?? '') || !calcada ? 22 / 3.6 : 8 / 3.6
  const carroOk = !fechado || SIM.has(t.motor_vehicle ?? '') || SIM.has(t.motorcar ?? '')
  const carro =
    carroOk && t.motor_vehicle !== 'no' && !['parking_aisle', 'drive-through'].includes(t.service ?? '')
      ? velCarro(h)
      : 0
  let mao = 0
  if (
    ['yes', 'true', '1'].includes(t.oneway ?? '') ||
    t.junction === 'roundabout' ||
    (h === 'motorway' && t.oneway !== 'no')
  )
    mao = 1
  if (t.oneway === '-1' || t.oneway === 'reverse') mao = -1
  const plano = (t.bridge !== undefined && t.bridge !== 'no') || (t.tunnel !== undefined && t.tunnel !== 'no')
  return { pe, bici, biciMax, carro, mao, escada: h === 'steps', plano }
}

// ---------- grafo ----------

export interface Adjacencia {
  ini: Int32Array
  dest: Int32Array
  custo: Float32Array
}

export interface GrafoModo {
  /** para frente: tempo saindo de u. Carro: custo do pico da tarde (a volta sai daqui). */
  frente: Adjacencia
  /**
   * ao contrário: arestas invertidas (Dijkstra a partir do destino dá o tempo de todo mundo até ele).
   * Carro: custo do pico da manhã (a ida sai daqui).
   */
  contra: Adjacencia
  /** 1 = vértice na maior componente fortemente conexa (é onde os pontos se encaixam) */
  principal: Uint8Array
}

export interface Grafo {
  n: number
  e: Float64Array
  nn: Float64Array
  modos: Record<ModoVia, GrafoModo>
}

class Arestas {
  de: number[] = []
  para: number[] = []
  /** custo da ida (pico da manhã): vai para as arestas invertidas */
  custo: number[] = []
  /** custo da volta (pico da tarde): vai para as arestas para frente. Só o carro difere. */
  custoTarde: number[] = []
  add(a: number, b: number, c: number, cTarde = c) {
    this.de.push(a)
    this.para.push(b)
    this.custo.push(c)
    this.custoTarde.push(cTarde)
  }
}

function compartilhado<T extends Int32Array | Float32Array | Uint8Array>(
  Tipo: { new (b: SharedArrayBuffer): T; BYTES_PER_ELEMENT: number },
  n: number,
): T {
  return new Tipo(new SharedArrayBuffer(Math.max(1, n) * Tipo.BYTES_PER_ELEMENT))
}

export function csr(n: number, de: number[], para: number[], custo: number[]): Adjacencia {
  const ini = compartilhado(Int32Array, n + 1)
  for (const a of de) ini[a + 1]!++
  for (let i = 0; i < n; i++) ini[i + 1]! += ini[i]!
  const pos = ini.slice(0, n)
  const dest = compartilhado(Int32Array, de.length)
  const c = compartilhado(Float32Array, de.length)
  for (let k = 0; k < de.length; k++) {
    const p = pos[de[k]!]!++
    dest[p] = para[k]!
    c[p] = custo[k]!
  }
  return { ini, dest, custo: c }
}

/** Vértices alcançáveis a partir de `s` (BFS). */
function alcance(adj: Adjacencia, n: number, s: number): Uint8Array {
  const visto = new Uint8Array(n)
  const fila = new Int32Array(n)
  let a = 0
  let b = 0
  fila[b++] = s
  visto[s] = 1
  while (a < b) {
    const u = fila[a++]!
    for (let k = adj.ini[u]!; k < adj.ini[u + 1]!; k++) {
      const v = adj.dest[k]!
      if (!visto[v]) {
        visto[v] = 1
        fila[b++] = v
      }
    }
  }
  return visto
}

export interface NosUtm {
  ids: number[]
  e: Float64Array
  n: Float64Array
}

export function montarGrafo(
  nos: NosUtm,
  vias: ViaLida[],
  relevo: Relevo | null,
  centro: [number, number],
  fatores: Fatores | null = null,
): Grafo {
  const n = nos.ids.length
  const indice = new Map<number, number>()
  nos.ids.forEach((id, i) => indice.set(id, i))
  const usos = new Uint16Array(n)
  for (const v of vias) {
    v.refs.forEach((r, j) => {
      const i = indice.get(r)
      if (i === undefined) return
      usos[i]! += j === 0 || j === v.refs.length - 1 ? 2 : 1
    })
  }
  const z = (e: number, nn: number) => (relevo ? altitude(relevo, e, nn) : 0)
  const arestas: Record<ModoVia, Arestas> = {
    pe: new Arestas(),
    bicicleta: new Arestas(),
    carro: new Arestas(),
  }

  for (const v of vias) {
    const rg = regras(v.tags)
    if (!rg || (!rg.pe && !rg.bici && !rg.carro)) continue
    const idx = v.refs.map((r) => indice.get(r)).filter((i): i is number => i !== undefined)
    let inicio = 0
    let comprimento = 0
    for (let j = 1; j < idx.length; j++) {
      const a = idx[j - 1]!
      const b = idx[j]!
      comprimento += Math.hypot(nos.e[b]! - nos.e[a]!, nos.n[b]! - nos.n[a]!)
      if (j === idx.length - 1 || usos[b]! >= 2 || comprimento >= 60) {
        emitir(idx.slice(inicio, j + 1), rg, v.tags.highway ?? '')
        inicio = j
        comprimento = 0
      }
    }
  }

  function emitir(trecho: number[], rg: Regras, highway: string) {
    const u = trecho[0]!
    const w = trecho.at(-1)!
    if (u === w) return
    // Amostra o trecho a cada ~20 m: comprimento e desnível de cada pedaço.
    const pedacos: [number, number][] = []
    const zu = z(nos.e[u]!, nos.n[u]!)
    const zw = z(nos.e[w]!, nos.n[w]!)
    let total = 0
    for (let j = 1; j < trecho.length; j++)
      total += Math.hypot(
        nos.e[trecho[j]!]! - nos.e[trecho[j - 1]!]!,
        nos.n[trecho[j]!]! - nos.n[trecho[j - 1]!]!,
      )
    let feito = 0
    let zAnt = zu
    for (let j = 1; j < trecho.length; j++) {
      const a = trecho[j - 1]!
      const b = trecho[j]!
      const L = Math.hypot(nos.e[b]! - nos.e[a]!, nos.n[b]! - nos.n[a]!)
      const partes = Math.max(1, Math.ceil(L / 20))
      for (let p = 1; p <= partes; p++) {
        const f = p / partes
        const e = nos.e[a]! + (nos.e[b]! - nos.e[a]!) * f
        const nn = nos.n[a]! + (nos.n[b]! - nos.n[a]!) * f
        const zz = rg.plano ? zu + ((zw - zu) * (feito + L * f)) / (total || 1) : z(e, nn)
        pedacos.push([L / partes, zz - zAnt])
        zAnt = zz
      }
      feito += L
    }
    let peIda = 0
    let peVolta = 0
    let biIda = 0
    let biVolta = 0
    for (const [L, dz] of pedacos) {
      if (L <= 0) continue
      const s = Math.max(-0.3, Math.min(0.3, dz / L))
      const vp = rg.escada ? velEscada : velPe
      peIda += L / vp(s)
      peVolta += L / vp(-s)
      biIda += L / Math.min(rg.biciMax, velBici(s))
      biVolta += L / Math.min(rg.biciMax, velBici(-s))
    }
    if (rg.pe) {
      arestas.pe.add(u, w, peIda)
      arestas.pe.add(w, u, peVolta)
    }
    if (rg.bici) {
      // Na contramão de mão única a bicicleta vai empurrada (a pé), como manda o CTB.
      arestas.bicicleta.add(u, w, rg.mao === -1 ? peIda : biIda)
      arestas.bicicleta.add(w, u, rg.mao === 1 ? peVolta : biVolta)
    }
    if (rg.carro) {
      // Lentidão da célula do ponto médio da aresta (meio da reta entre as pontas).
      const me = (nos.e[u]! + nos.e[w]!) / 2
      const mn = (nos.n[u]! + nos.n[w]!) / 2
      const manha = total / velCarroPico(highway, rg.carro, fatorDa(fatores, me, mn, 'manha'))
      const tarde = total / velCarroPico(highway, rg.carro, fatorDa(fatores, me, mn, 'tarde'))
      if (rg.mao >= 0) arestas.carro.add(u, w, manha, tarde)
      if (rg.mao <= 0) arestas.carro.add(w, u, manha, tarde)
    }
  }

  // Vértice de partida das buscas de componente: o mais perto do centro que tenha arestas no modo.
  const modos = {} as Record<ModoVia, GrafoModo>
  for (const m of MODOS_VIA) {
    const a = arestas[m]
    const frente = csr(n, a.de, a.para, a.custoTarde)
    const contra = csr(n, a.para, a.de, a.custo)
    let s = -1
    let dmin = Infinity
    for (let i = 0; i < n; i++) {
      if (frente.ini[i + 1] === frente.ini[i] && contra.ini[i + 1] === contra.ini[i]) continue
      const d = Math.hypot(nos.e[i]! - centro[0], nos.n[i]! - centro[1])
      if (d < dmin) {
        dmin = d
        s = i
      }
    }
    const f = alcance(frente, n, s)
    const r = alcance(contra, n, s)
    const principal = compartilhado(Uint8Array, n)
    for (let i = 0; i < n; i++) principal[i] = f[i]! & r[i]!
    modos[m] = { frente, contra, principal }
  }
  return { n, e: nos.e, nn: nos.n, modos }
}

// ---------- encaixe de pontos ----------

/** Índice em grade para achar o vértice mais próximo. */
export class Grade {
  private celulas = new Map<number, number[]>()
  private e: Float64Array
  private n: Float64Array
  private lado: number
  constructor(e: Float64Array, n: Float64Array, aceita: (i: number) => boolean, lado = 250) {
    this.e = e
    this.n = n
    this.lado = lado
    for (let i = 0; i < e.length; i++) {
      if (!aceita(i)) continue
      const k = this.chave(Math.floor(e[i]! / lado), Math.floor(n[i]! / lado))
      const l = this.celulas.get(k)
      if (l) l.push(i)
      else this.celulas.set(k, [i])
    }
  }
  private chave(x: number, y: number) {
    return x * 100000 + y
  }
  /** Mais próximo até `raio` metros; -1 se não houver. */
  maisPerto(e: number, n: number, raio = 3000): { i: number; d: number } {
    const x0 = Math.floor(e / this.lado)
    const y0 = Math.floor(n / this.lado)
    let melhor = -1
    let dmin = Infinity
    for (let anel = 0; anel * this.lado <= raio + this.lado; anel++) {
      for (let x = x0 - anel; x <= x0 + anel; x++)
        for (let y = y0 - anel; y <= y0 + anel; y++) {
          if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) !== anel) continue
          for (const i of this.celulas.get(this.chave(x, y)) ?? []) {
            const d = Math.hypot(this.e[i]! - e, this.n[i]! - n)
            if (d < dmin) {
              dmin = d
              melhor = i
            }
          }
        }
      // Achou algo e o próximo anel já está mais longe que ele: pode parar.
      if (melhor >= 0 && dmin <= anel * this.lado) break
    }
    return dmin <= raio ? { i: melhor, d: dmin } : { i: -1, d: Infinity }
  }
  /** Todos até `raio` metros. */
  vizinhos(e: number, n: number, raio: number): { i: number; d: number }[] {
    const r: { i: number; d: number }[] = []
    const x0 = Math.floor((e - raio) / this.lado)
    const x1 = Math.floor((e + raio) / this.lado)
    const y0 = Math.floor((n - raio) / this.lado)
    const y1 = Math.floor((n + raio) / this.lado)
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (const i of this.celulas.get(this.chave(x, y)) ?? []) {
          const d = Math.hypot(this.e[i]! - e, this.n[i]! - n)
          if (d <= raio) r.push({ i, d })
        }
    return r
  }
}
