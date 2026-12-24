// Peças puras do gerador: leitura de CSV, nomes, geometria, índice espacial e janelas de tempo.

export type Ponto = [number, number]

// ---------- texto ----------

/** Nome comparável: sem acento, maiúsculo, só letras e números. */
export const exato = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Nome comparável e sem prefixos como "Vila" ou "Bairro" (a Sejusp às vezes omite, às vezes acrescenta). */
export const norm = (s: string): string =>
  exato(s)
    .replace(/^(BAIRRO|VILA|CONJUNTO|JARDIM|DOS|DAS|DO|DA|DE) /, '')
    .trim()

/**
 * Casa um nome de bairro escrito por outra base com o bairro da PBH: primeiro o nome exato; sem ele, o nome sem
 * prefixo, mas só se esse nome apontar para um único bairro ("Vila Paraíso" e "Paraíso" são bairros diferentes).
 * Mesma regra do Segurança em BH.
 */
export function casarBairros(nomes: string[]): (escrito: string) => number | undefined {
  const porExato = new Map(nomes.map((n, i) => [exato(n), i]))
  const porNorm = new Map<string, number | null>()
  nomes.forEach((n, i) => {
    const k = norm(n)
    porNorm.set(k, porNorm.has(k) ? null : i)
  })
  return (escrito) => porExato.get(exato(escrito)) ?? porNorm.get(norm(escrito)) ?? undefined
}

/** CSV separado por ";" com cabeçalho, como os da PBH (cabeçalhos sem espaços nas pontas). */
export function lerCsv(texto: string): Record<string, string>[] {
  const linhas = texto
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(Boolean)
  const cab = (linhas[0] ?? '').split(';').map((c) => c.trim())
  return linhas.slice(1).map((l) => Object.fromEntries(l.split(';').map((v, i) => [cab[i] ?? String(i), v])))
}

/** Número no formato brasileiro ("305.000,00", "112,4"). */
export const numBr = (s: string | undefined): number =>
  Number(
    String(s ?? '')
      .trim()
      .replace(/\./g, '')
      .replace(',', '.'),
  )

// Palavras que as bases da PBH escrevem sem acento (ou em caixa alta) e que aparecem nos nomes publicados.
const ACENTOS: Record<string, string> = {
  SAO: 'São',
  JOAO: 'João',
  JOSE: 'José',
  SAUDE: 'Saúde',
  ESTACAO: 'Estação',
  ANTONIO: 'Antônio',
  CONCEICAO: 'Conceição',
  SEBASTIAO: 'Sebastião',
  CLINICAS: 'Clínicas',
  CLINICA: 'Clínica',
  EVANGELICO: 'Evangélico',
  FELICIO: 'Felício',
  JULIA: 'Júlia',
  MARIO: 'Mário',
  CELIO: 'Célio',
  CRIANCA: 'Criança',
  URGENCIA: 'Urgência',
  UNIVERSITARIO: 'Universitário',
  CIENCIAS: 'Ciências',
  MEDICAS: 'Médicas',
  POLICIA: 'Polícia',
  VITORIA: 'Vitória',
  PRACA: 'Praça',
  INES: 'Inês',
  EFIGENIA: 'Efigênia',
  SUICA: 'Suíça',
  SUISSA: 'Suíça',
  CANDIDO: 'Cândido',
  ESPIRITO: 'Espírito',
  TUPINAMBAS: 'Tupinambás',
  CARIJOS: 'Carijós',
  MINEIRAO: 'Mineirão',
  UNIAO: 'União',
  FAMILIA: 'Família',
  CANDELARIA: 'Candelária',
  OPERARIOS: 'Operários',
  AMERICO: 'Américo',
  VESPUCIO: 'Vespúcio',
  BRANDAO: 'Brandão',
  GUIMARAES: 'Guimarães',
  COLEGIO: 'Colégio',
  JUSTINOPOLIS: 'Justinópolis',
  IBIRITE: 'Ibirité',
  PUBLICA: 'Pública',
  EDUCACAO: 'Educação',
  BASICA: 'Básica',
  PEDAGOGICO: 'Pedagógico',
  TECNICO: 'Técnico',
  SERVICO: 'Serviço',
  FATIMA: 'Fátima',
  LOURENCO: 'Lourenço',
  GONCALVES: 'Gonçalves',
  ASSUNCAO: 'Assunção',
  LUCIA: 'Lúcia',
  CECILIA: 'Cecília',
  ANGELA: 'Ângela',
  MONICA: 'Mônica',
  PATRICIA: 'Patrícia',
  VALERIA: 'Valéria',
  MARCIA: 'Márcia',
  SIMOES: 'Simões',
  MAGALHAES: 'Magalhães',
  ARAUJO: 'Araújo',
  INACIO: 'Inácio',
  VINICIUS: 'Vinícius',
  ESPERANCA: 'Esperança',
  CORACAO: 'Coração',
  NAZARE: 'Nazaré',
  CRISTOVAO: 'Cristóvão',
  ESTEVAO: 'Estevão',
  GLORIA: 'Glória',
  ANDRE: 'André',
  HELIO: 'Hélio',
  OTAVIO: 'Otávio',
  FLAVIO: 'Flávio',
  ASSISTENCIA: 'Assistência',
  NUCLEO: 'Núcleo',
  INFANCIA: 'Infância',
  CRIANCAS: 'Crianças',
  COMUNITARIA: 'Comunitária',
  ALIANCA: 'Aliança',
  ANUNCIACAO: 'Anunciação',
  BELEM: 'Belém',
  CAMARA: 'Câmara',
  PADUA: 'Pádua',
  JACARE: 'Jacaré',
  JATOBA: 'Jatobá',
  INDUSTRIAS: 'Indústrias',
  ITAPOA: 'Itapoã',
  CORREGO: 'Córrego',
  LIBANIO: 'Libânio',
  ONIBUS: 'Ônibus',
  METRO: 'Metrô',
  TEOFILO: 'Teófilo',
  HIPOLITO: 'Hipólito',
  PIAUI: 'Piauí',
  PARA: 'Pará',
  GRAO: 'Grão',
  AMAZONIA: 'Amazônia',
  SERGIO: 'Sérgio',
  CESAR: 'César',
  VENANCIO: 'Venâncio',
  GRAJAU: 'Grajaú',
  FE: 'Fé',
  MACAUBAS: 'Macaúbas',
  SAPUCAI: 'Sapucaí',
  ALVARES: 'Álvares',
  OTACILIO: 'Otacílio',
  NELIO: 'Nélio',
  BARAO: 'Barão',
  MARILIA: 'Marília',
  RIBEIRAO: 'Ribeirão',
}
// Siglas que ficam em maiúsculas.
const SIGLAS = new Set([
  'UFMG',
  'PUC',
  'MG',
  'BH',
  'MOVE',
  'UPA',
  'UEMG',
  'CEFET',
  'FUMEC',
  'UNA',
  'EMEI',
  'CEMEI',
  'IAPI',
  'SENAI',
  'SESC',
  'SESI',
  'CCBB',
  'MRV',
  'FEB',
  'MM',
  'BDMG',
  'UMEI',
  'APAE',
  'CS',
  'PBH',
  'IPSEMG',
  'SUS',
  'CRAS',
  'BRT',
  'TV',
  'JK',
  'ED',
  'II',
  'III',
  'IV',
  'VI',
  'VII',
  'VIII',
  'IX',
  'XI',
  'XII',
  'XXIII',
  'COLTEC',
  'CEPSI',
  'SOCOR',
  'RG',
])
const SUFIXOS: [RegExp, string][] = [
  [/cao$/, 'ção'],
  [/coes$/, 'ções'],
  [/ao$/, 'ão'],
  [/encia$/, 'ência'],
  [/ancia$/, 'ância'],
  [/ario$/, 'ário'],
  [/oria$/, 'ória'],
  [/ogic([oa])$/, 'ógic$1'],
  [/ilia$/, 'ília'],
  [/onio$/, 'ônio'],
  [/enio$/, 'ênio'],
]
// Abreviações dos cadastros de escolas: no começo do nome ("EE ...") e em qualquer posição ("INF").
const INICIO: Record<string, string> = {
  EE: 'Escola Estadual',
  EM: 'Escola Municipal',
  ESC: 'Escola',
  COL: 'Colégio',
  INST: 'Instituto',
}
const ABREVIACOES: Record<string, string> = {
  INF: 'Infantil',
  EDUC: 'Educacional',
  PROF: 'Professor',
  PROFA: 'Professora',
  DR: 'Dr.',
  DRA: 'Dra.',
}
const MINUSCULAS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'à',
  'às',
  'ao',
  'aos',
  'com',
  'para',
])

/**
 * Grafia normal para nomes que vêm em CAIXA ALTA ("HOSPITAL JOAO XXIII" → "Hospital João XXIII"), sem razão social
 * ("LTDA", "S/A", "EIRELI", "- ME"). Nomes que já vêm em caixa mista só perdem a razão social.
 */
export function nomeLimpo(s: string): string {
  let t = s
    .replace(/_/g, ' ')
    .replace(/\s+(S\/?A|S\.A\.?|LTDA\.?|EIRELI|EPP)\b\.?/gi, '')
    .replace(/\s+-?\s*ME$/, '')
    .replace(/\s*-\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  // caixa mista: só os conectivos ("Museu Da Moda" → "Museu da Moda")
  if (t !== t.toUpperCase()) return t.replace(/ (Da|De|Do|Das|Dos|E|Em)(?= )/g, (m) => m.toLowerCase())
  t = t
    .toLowerCase()
    .split(' ')
    .map((p, i) => {
      const cru = exato(p)
      if (i === 0 && INICIO[cru]) return INICIO[cru]
      if (ABREVIACOES[cru]) return ABREVIACOES[cru]
      if (SIGLAS.has(p.toUpperCase()) || SIGLAS.has(cru)) return p.toUpperCase()
      if (i > 0 && MINUSCULAS.has(p)) return p
      if (ACENTOS[cru]) return ACENTOS[cru]
      // terminações que em português quase sempre levam acento ("FORMACAO", "PROVIDENCIA", "OLEGARIO")
      let w = p
      if (w === cru.toLowerCase() && w.length > 3) for (const [re, s2] of SUFIXOS) w = w.replace(re, s2)
      return w.replace(/(^|[(/-])(\p{L})/gu, (_, a: string, c: string) => a + c.toUpperCase())
    })
    .join(' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const TIPOS_VIA: Record<string, string> = {
  AVE: 'Avenida',
  AV: 'Avenida',
  RUA: 'Rua',
  ROD: 'Rodovia',
  PCA: 'Praça',
  AL: 'Alameda',
  TRV: 'Travessa',
  VIA: 'Via',
  ANE: 'Anel',
  VDT: 'Viaduto',
  EST: 'Estrada',
  BEC: 'Beco',
  ELP: 'Elevado',
}
/** "AVE TERESA CRISTINA" → "Avenida Teresa Cristina". */
export function nomeVia(s: string): string {
  const [tipo, ...resto] = s.trim().split(/\s+/)
  const t = TIPOS_VIA[(tipo ?? '').toUpperCase()]
  return t ? `${t} ${nomeLimpo(resto.join(' '))}` : nomeLimpo(s)
}

const SEMANA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo', 'feriado']
const ordem = (d: string) => SEMANA.findIndex((dia) => d.startsWith(dia))
const lista = (ds: string[]) => (ds.length > 1 ? ds.slice(0, -1).join(', ') + ' e ' + ds.at(-1) : ds[0]!)
const hora = (hh: string, mm: string) => `${Number(hh)}h${mm === '00' ? '' : mm}`
/** "QUARTA-FEIRA DE 07:00 ÀS 13:00" → "Quarta-feira, das 7h às 13h". */
export function quandoFeira(s: string): string {
  const t = s
    .trim()
    .toLowerCase()
    .replace(
      / de (\d\d):(\d\d) às (\d\d):(\d\d)/g,
      (_, h1: string, m1: string, h2: string, m2: string) => `, das ${hora(h1, m1)} às ${hora(h2, m2)}`,
    )
  // A PBH repete o horário por dia e fora de ordem ("quarta…, das 7h às 15h e terça…, das 7h às 15h"):
  // junta os dias de cada horário e põe em ordem de segunda a domingo.
  const partes = [...t.matchAll(/(.+?), das (\S+) às (\S+?)(?: e |$)/g)]
  if (partes.map((m) => m[0]).join('') !== t) return t.charAt(0).toUpperCase() + t.slice(1)
  const porHorario = new Map<string, string[]>()
  for (const [, dias, ini, fim] of partes) {
    const h = `das ${ini} às ${fim}`
    porHorario.set(h, [...(porHorario.get(h) ?? []), ...dias!.split(/, | e /)])
  }
  const out = [...porHorario]
    .map(([h, ds]) => [[...new Set(ds)].toSorted((a, b) => ordem(a) - ordem(b)), h] as const)
    .toSorted((a, b) => ordem(a[0][0]!) - ordem(b[0][0]!))
    .map(([ds, h]) => `${lista(ds)}, ${h}`)
    .join('; ')
  return out.charAt(0).toUpperCase() + out.slice(1)
}

// ---------- comércio (alvarás) ----------

/**
 * Atividade principal do alvará: o primeiro código do campo CNAE_ATIV_EXERCIDA_LOCAL, nos 7 dígitos da subclasse.
 * O campo lista várias atividades ("561120100 RESTAURANTES..., 472110200 PADARIA..."); só a primeira é a principal.
 * Campo vazio ou começando por vírgula: sem atividade principal.
 */
export function cnaePrincipal(campo: string | undefined): string | null {
  const m = (campo ?? '').trim().match(/^(\d{7})/)
  return m ? m[1]! : null
}

export type Comercio = 'mercado' | 'padaria' | 'farmacia' | 'restaurante' | 'bar'
const CNAE: Record<Comercio, string[]> = {
  mercado: ['4711301', '4711302', '4712100', '4724500'], // hiper, super, minimercado/mercearia, hortifrúti
  padaria: ['1091102', '4721102'], // padaria e confeitaria (fabricação e revenda)
  farmacia: ['4771701', '4771702'], // drogarias
  restaurante: ['5611201', '5611203'], // restaurantes, lanchonetes
  bar: ['5611204', '5611205', '9329801'], // bares, casas de show/danceterias
}
const PORCNAE = new Map(Object.entries(CNAE).flatMap(([k, cs]) => cs.map((c) => [c, k as Comercio])))
export const categoriaComercio = (campo: string | undefined): Comercio | null =>
  PORCNAE.get(cnaePrincipal(campo) ?? '') ?? null

// ---------- números ----------

/** Quantil por posição (sem interpolação), como no protótipo validado. */
export function quantil(v: number[], p: number): number | null {
  if (!v.length) return null
  const s = v.toSorted((a, b) => a - b)
  return s[Math.floor((s.length - 1) * p)]!
}
export const mediana = (v: number[]) => quantil(v, 0.5)

// ---------- geometria (UTM 23S, metros) ----------

/** Anéis externos de um WKT POLYGON/MULTIPOLYGON (para desenhar). */
export const aneisExternos = (wkt: string): Ponto[][] =>
  [...wkt.matchAll(/\(\(([^()]+)\)/g)].map((m) => pares(m[1] ?? ''))

/** Todos os anéis (externos e buracos) de um WKT, para testar se um ponto está dentro. */
export const aneis = (wkt: string): Ponto[][] =>
  [...wkt.matchAll(/\(([^()]+)\)/g)].map((m) => pares(m[1] ?? ''))

const pares = (s: string): Ponto[] =>
  s.split(',').map((p) => {
    const [x, y] = p.trim().split(/\s+/).map(Number)
    return [x ?? 0, y ?? 0]
  })

/** Todos os pontos de uma geometria GeoJSON (coordenadas aninhadas). */
export function pontosGeo(coords: unknown): Ponto[] {
  const out: Ponto[] = []
  const vai = (c: unknown) => {
    if (Array.isArray(c) && typeof c[0] === 'number') out.push([c[0], c[1] as number])
    else if (Array.isArray(c)) c.forEach(vai)
  }
  vai(coords)
  return out
}

/** Linhas de uma geometria GeoJSON (LineString/MultiLineString/Polygon...): cada uma é uma lista de pontos. */
export function linhasGeo(coords: unknown): Ponto[][] {
  if (!Array.isArray(coords)) return []
  if (Array.isArray(coords[0]) && typeof coords[0][0] === 'number') return [coords as Ponto[]]
  return coords.flatMap(linhasGeo)
}

/** Pontos a cada `passo` metros ao longo das linhas (para medir distância até uma linha com o índice de pontos). */
export function densificar(linhas: Ponto[][], passo: number): Ponto[] {
  const out: Ponto[] = []
  for (const l of linhas)
    for (let i = 0; i < l.length; i++) {
      const a = l[i]!
      out.push(a)
      const b = l[i + 1]
      if (!b) continue
      const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / passo)
      for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
    }
  return out
}

/** Ponto dentro do conjunto de anéis (par-ímpar: buracos e várias partes funcionam). */
export function dentro([x, y]: Ponto, rs: Ponto[][]): boolean {
  let c = false
  for (const r of rs)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]!
      const [xj, yj] = r[j]!
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
    }
  return c
}

export type Caixa = [number, number, number, number]
export function caixa(ps: Ponto[]): Caixa {
  const c: Caixa = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of ps) {
    if (x < c[0]) c[0] = x
    if (y < c[1]) c[1] = y
    if (x > c[2]) c[2] = x
    if (y > c[3]) c[3] = y
  }
  return c
}
export const naCaixa = ([x, y]: Ponto, c: Caixa) => x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3]

export function centroide(r: Ponto[]): Ponto {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xj, yj] = r[j]!
    const [xi, yi] = r[i]!
    const f = xj * yi - xi * yj
    a += f
    cx += (xj + xi) * f
    cy += (yj + yi) * f
  }
  return [cx / (3 * a), cy / (3 * a)]
}

/** Grade de pontos a cada `passo` metros dentro dos anéis; se nenhum cair dentro, o centro da caixa. */
export function grade(rs: Ponto[][], passo: number): Ponto[] {
  const [x0, y0, x1, y1] = caixa(rs.flat())
  const out: Ponto[] = []
  for (let x = x0 + passo / 2; x < x1; x += passo)
    for (let y = y0 + passo / 2; y < y1; y += passo) if (dentro([x, y], rs)) out.push([x, y])
  return out.length ? out : [[(x0 + x1) / 2, (y0 + y1) / 2]]
}

/** Douglas-Peucker. */
export function simplificar(pts: Ponto[], tol: number): Ponto[] {
  if (pts.length < 4) return pts
  const manter = new Uint8Array(pts.length)
  manter[0] = manter[pts.length - 1] = 1
  const pilha: [number, number][] = [[0, pts.length - 1]]
  while (pilha.length) {
    const [a, b] = pilha.pop()!
    const [x1, y1] = pts[a]!
    const [x2, y2] = pts[b]!
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    let md = 0
    let mi = -1
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i]!
      const d = Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / len
      if (d > md) {
        md = d
        mi = i
      }
    }
    if (md > tol) {
      manter[mi] = 1
      pilha.push([a, mi], [mi, b])
    }
  }
  return pts.filter((_, i) => manter[i])
}

/** Anel fechado: simplifica as duas metades, senão o Douglas-Peucker colapsa num ponto. */
export function simplificarAnel(r: Ponto[], tol: number): Ponto[] {
  const m = r.length >> 1
  return [...simplificar(r.slice(0, m + 1), tol), ...simplificar(r.slice(m), tol).slice(1)]
}

/** Índice espacial em grade para achar o ponto mais próximo. Busca em anéis de células até ter certeza. */
export class Indice<T extends { p: Ponto }> {
  private celulas = new Map<number, T[]>()
  private caixa: Caixa
  readonly itens: T[]
  private lado: number
  constructor(itens: T[], lado = 400) {
    this.itens = itens
    this.lado = lado
    for (const it of itens) {
      const k = this.chave(Math.floor(it.p[0] / lado), Math.floor(it.p[1] / lado))
      const c = this.celulas.get(k)
      if (c) c.push(it)
      else this.celulas.set(k, [it])
    }
    this.caixa = caixa(itens.map((i) => i.p))
  }
  private chave = (gx: number, gy: number) => gx * 100_000 + gy

  /** [mais próximo, distância em m]; [null, Infinity] se o índice está vazio ou nada está a até `limite`. */
  maisProximo(p: Ponto, limite = Infinity): [T | null, number] {
    let melhor: T | null = null
    let dm = Infinity
    const gx = Math.floor(p[0] / this.lado)
    const gy = Math.floor(p[1] / this.lado)
    if (!this.itens.length) return [null, Infinity]
    // o anel máximo alcança o canto mais distante da caixa dos dados (ou o limite, se for menor)
    const [x0, y0, x1, y1] = this.caixa
    const longe = Math.hypot(
      Math.max(Math.abs(p[0] - x0), Math.abs(p[0] - x1)),
      Math.max(Math.abs(p[1] - y0), Math.abs(p[1] - y1)),
    )
    const maxR = Math.ceil(Math.min(longe, limite) / this.lado) + 1
    for (let r = 0; r <= maxR; r++) {
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
          for (const it of this.celulas.get(this.chave(gx + i, gy + j)) ?? []) {
            const d = Math.hypot(it.p[0] - p[0], it.p[1] - p[1])
            if (d < dm) {
              dm = d
              melhor = it
            }
          }
        }
      // tudo o que falta está a mais de r células de distância
      if (melhor && dm <= r * this.lado) break
    }
    return dm <= limite ? [melhor, dm] : [null, Infinity]
  }
}

/** Lat/lon (graus, SIRGAS 2000) → UTM 23S (m). Só para pontos de referência curados à mão. */
export function llParaUtm(lat: number, lon: number): Ponto {
  const a = 6378137
  const f = 1 / 298.257222101
  const k0 = 0.9996
  const e2 = f * (2 - f)
  const ep = e2 / (1 - e2)
  const r = Math.PI / 180
  const L = lat * r
  const N = a / Math.sqrt(1 - e2 * Math.sin(L) ** 2)
  const T = Math.tan(L) ** 2
  const C = ep * Math.cos(L) ** 2
  const A = Math.cos(L) * (lon * r - -45 * r)
  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * L -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * L) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * L) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * L))
  const E =
    k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5) / 120) +
    500000
  const Nn =
    k0 *
      (M +
        N *
          Math.tan(L) *
          ((A * A) / 2 +
            ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 +
            ((61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6) / 720)) +
    10000000
  return [E, Nn]
}

// ---------- tempo ----------

/** Mês "AAAA-MM" deslocado em n meses. */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const t = (a ?? 0) * 12 + (m ?? 1) - 1 + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

/** As duas janelas de 12 meses: a última (terminando em `ultimo`) e a anterior a ela. */
export function janelas(ultimo: string) {
  const ini = somarMeses(ultimo, -11)
  const antIni = somarMeses(ultimo, -23)
  const antFim = somarMeses(ultimo, -12)
  return {
    ini,
    fim: ultimo,
    u12: (k: string) => k >= ini && k <= ultimo,
    a12: (k: string) => k >= antIni && k <= antFim,
  }
}

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** "2026-11" → "nov/2026". */
export const rotuloMes = (k: string) => `${MES[Number(k.slice(5)) - 1]}/${k.slice(0, 4)}`
