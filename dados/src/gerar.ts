// Gera site/public/dados/bairros.json e site/public/dados/lugares.json a partir de dados/brutos/
// (baixados por "npm run baixar"). Formato em CONTRATO.md; método de cada campo em dados/DADOS.md.
// Uso: npm run gerar
import { createReadStream, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARQUIVO_ALUGUEL, FIPEZAP, REF_ALUGUEL } from './aluguel.ts'
import { ajustar, estimar, observacoes, resumir, tercos, validar } from './aluguel/modelo.ts'
import {
  BAIRRO_COMO_LUGAR,
  REFERENCIAS,
  UNIVERSIDADES,
  UNIVERSIDADES_OUTRAS,
  type TipoLugar,
  ehHospital,
  nomeAeroporto,
  nomeAtrativo,
  nomeEstacao,
  nomeHospital,
  nomeShopping,
} from './lugares.ts'
import {
  type Caixa,
  Indice,
  type Ponto,
  aneis,
  aneisExternos,
  caixa,
  casarBairros,
  categoriaComercio,
  centroide,
  densificar,
  dentro,
  exato,
  grade,
  janelas,
  lerCsv,
  linhasGeo,
  llParaUtm,
  mediana,
  naCaixa,
  nomeLimpo,
  nomeVia,
  numBr,
  pontosGeo,
  quandoFeira,
  quantil,
  rotuloMes,
  simplificarAnel,
} from './util.ts'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BRUTOS = join(RAIZ, 'dados', 'brutos')
const SAIDA = join(RAIZ, 'site', 'public', 'dados')

const caminhoBruto = (n: string) => {
  const p = join(BRUTOS, n)
  if (!existsSync(p)) throw new Error(`Falta ${p}. Rode "npm run baixar".`)
  return p
}
const arquivo = (n: string) => readFileSync(caminhoBruto(n), 'utf8')
const csv = (n: string) => lerCsv(arquivo(n))
type Feicao = { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } | null }
const wfs = (n: string) =>
  (JSON.parse(arquivo(n)) as { features: Feicao[] }).features.filter((f) => f.geometry)
const prop = (f: Feicao, k: string) => String(f.properties[k] ?? '').trim()
/** Ponto de uma feição: o próprio ponto ou o centro da caixa da geometria. */
const pontoDe = (f: Feicao): Ponto => {
  const ps = pontosGeo(f.geometry!.coordinates)
  if (ps.length === 1) return ps[0]!
  const [x0, y0, x1, y1] = caixa(ps)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}
const r1 = (x: number) => Math.round(x * 10) / 10
const r50 = (x: number) => Math.round(x / 50) * 50

// ================= bairros e mapa =================
const PASSO = 75 // grade de pontos dentro de cada bairro, em metros
const regs = csv('regionais.csv').map((r) => ({
  sigla: r.SIGLA ?? '',
  aneis: aneisExternos(r.GEOMETRIA ?? ''),
}))
const bairros = csv('bairros.csv').map((r) => {
  const rs = aneis(r.GEOMETRIA ?? '')
  return {
    nome: (r.NOME ?? '').trim(),
    area: Number(r.AREA_KM2),
    ext: aneisExternos(r.GEOMETRIA ?? ''),
    rs,
    cx: caixa(rs.flat()),
    pts: grade(rs, PASSO),
  }
})
const casar = casarBairros(bairros.map((b) => b.nome))

// projeção do BH em Foco: caixa de 1000 de largura com o norte para cima, sobre regionais e bairros
const todos = [...regs.flatMap((r) => r.aneis), ...bairros.flatMap((b) => b.ext)].flat()
const [minX, , maxX, maxY] = caixa(todos)
const ESC = 1000 / (maxX - minX)
const mapa = ([x, y]: Ponto): Ponto => [r1((x - minX) * ESC), r1((maxY - y) * ESC)]
const svg = (rs: Ponto[][]) =>
  rs
    .map(
      (r) =>
        'M' +
        simplificarAnel(r, 15)
          .map(mapa)
          .map((p) => p.join(' '))
          .join('L') +
        'Z',
    )
    .join('')

/** Bairro onde fica o ponto (índice), ou null fora de BH. */
function localizar(p: Ponto): number | null {
  for (let i = 0; i < bairros.length; i++) {
    const b = bairros[i]!
    if (naCaixa(p, b.cx) && dentro(p, b.rs)) return i
  }
  return null
}

const REGIONAIS = new Set(['BA', 'CS', 'LE', 'NE', 'NO', 'NT', 'OE', 'PA', 'VN'])
const geo = bairros.map((b) => {
  const maior = b.ext.reduce((a, r) => (r.length > a.length ? r : a))
  const c = centroide(maior)
  // marcador dentro do bairro: o centroide, ou o ponto da grade mais perto dele
  const centro = dentro(c, b.rs)
    ? c
    : b.pts.reduce((a, p) =>
        Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.hypot(a[0] - c[0], a[1] - c[1]) ? p : a,
      )
  const reg = regs.find((g) => dentro(c, g.aneis)) ?? regs.find((g) => maior[0] && dentro(maior[0], g.aneis))
  // o Hipercentro (HC) é uma divisão interna da Centro-Sul
  const sigla = reg?.sigla === 'HC' ? 'CS' : (reg?.sigla ?? '')
  if (!REGIONAIS.has(sigla)) throw new Error(`Regional desconhecida para ${b.nome}: "${sigla}"`)
  return { centro, sigla }
})

// ================= preço (ITBI) =================
const mesesItbi = readdirSync(BRUTOS)
  .map((n) => n.match(/^itbi-(\d{4})(\d{2})\.csv$/))
  .filter((m) => m !== null)
  .map((m) => ({ arquivo: m[0], mes: `${m[1]}-${m[2]}` }))
  .toSorted((a, b) => a.mes.localeCompare(b.mes))
  .slice(-12)
if (mesesItbi.length < 12) throw new Error('Faltam meses do ITBI em dados/brutos/. Rode "npm run baixar".')
type Venda = { m2: number; tipo: string }
const vendas: Venda[][] = bairros.map(() => [])
let vendasSemBairro = 0
for (const { arquivo: a } of mesesItbi)
  for (const r of csv(a)) {
    if (r['Descrição Tipo Ocupacao (Unidade)'] !== 'RESIDENCIAL') continue
    const area = numBr(r['Area Construida Adquirida'])
    const valor = numBr(r['Valor Declarado'])
    if (!(area >= 20 && valor >= 30000)) continue // tira vagas, frações e registros sem valor
    const i = casar(r.Bairro ?? '')
    if (i === undefined) {
      vendasSemBairro++
      continue
    }
    vendas[i]!.push({ m2: valor / area, tipo: r['Tipo Construtivo Preponderante'] ?? '' })
  }
const rq = (v: number[], p: number) => {
  const q = quantil(v, p)
  return q === null ? null : Math.round(q)
}
const preco = vendas.map((v) => {
  if (!v.length) return null
  const m = v.map((x) => x.m2)
  const ap = v.filter((x) => x.tipo === 'AP')
  const ca = v.filter((x) => x.tipo === 'CA')
  return {
    vendas: v.length,
    apartamentos: ap.length,
    casas: ca.length,
    m2Baixo: rq(m, 0.25)!,
    m2Meio: rq(m, 0.5)!,
    m2Alto: rq(m, 0.75)!,
    m2ApartamentoMeio: rq(
      ap.map((x) => x.m2),
      0.5,
    ),
    m2CasaMeio: rq(
      ca.map((x) => x.m2),
      0.5,
    ),
    confiavel: v.length >= 20,
  }
})
const m2Cidade = Math.round(mediana(vendas.flat().map((x) => x.m2)) ?? 0)

// ================= aluguel (anúncios + ITBI; ver src/aluguel/modelo.ts) =================
// Modelo a partir de 5 vendas de casa ou apartamento: abaixo disso a mediana não diz nada, e outras vendas (lote,
// barracão) baixam o m² (Maria Goretti saía a R$ 14/m² com 3 casas). Quem decide se publica é a incerteza.
const entAluguel = preco.map((p, i) => ({
  regional: geo[i]!.sigla,
  venda: p && p.apartamentos + p.casas >= 5 ? p : null,
}))
const refAluguel = observacoes(REF_ALUGUEL, casar)
const coefAluguel = ajustar(refAluguel.obs, entAluguel)
const obsPorBairro = new Map(refAluguel.obs.map((o) => [o.i, o]))
const aluguel = entAluguel.map((e, i) => {
  const a = estimar(coefAluguel, e, obsPorBairro.get(i))
  return a && { m2: a.m2, m2Baixo: a.m2Baixo, m2Alto: a.m2Alto }
})
const errosAluguel = resumir(
  validar(refAluguel.obs, entAluguel),
  tercos(preco.flatMap((p) => (p?.confiavel ? [p.m2Meio] : []))),
)
// aluguelK do contrato: razão aluguel/venda típica da cidade (o modelo não é mais uma razão única)
const K = mediana(preco.flatMap((p, i) => (p?.confiavel && aluguel[i] ? [aluguel[i].m2 / p.m2Meio] : [])))!
// conferência externa: a estimativa final contra o FipeZAP (outra fonte), razão mediana nos 10 bairros
const razaoFipe = mediana(
  Object.entries(FIPEZAP.bairros).map(([nome, v]) => (aluguel[casar(nome) ?? -1]?.m2 ?? 0) / v),
)!

// ================= população (Censo 2022) =================
const populacao: (number | null)[] = bairros.map(() => null)
for (const r of csv('populacao.csv')) {
  const i = casar(r.BAIRRO ?? '')
  if (i !== undefined) populacao[i] = Number(r.POPULACAO)
}

// ================= segurança (Sejusp, REDS) =================
type Registro = { mes: string; hora: number; bairro: string }
/** Lê um CSV grande da Sejusp em fluxo e devolve só as linhas de Belo Horizonte. */
async function lerSejusp(nome: string): Promise<Registro[]> {
  const linhas = createInterface({
    input: createReadStream(caminhoBruto(nome), 'utf8'),
    crlfDelay: Infinity,
  })[Symbol.asyncIterator]()
  const primeira = (await linhas.next()).value as string | undefined
  const cab = Object.fromEntries(
    (primeira ?? '').split(';').map((h, i) => [h.replace(/^\uFEFF/, '').trim(), i]),
  )
  const col = (f: string[], k: string) => f[cab[k] ?? -1] ?? ''
  const out: Registro[] = []
  for await (const l of { [Symbol.asyncIterator]: () => linhas }) {
    if (!l) continue
    const f = l.split(';')
    if (col(f, 'Município') !== 'BELO HORIZONTE') continue
    out.push({
      mes: col(f, 'Ano Fato') + '-' + col(f, 'Mês Numérico Fato').padStart(2, '0'),
      hora: Number.parseInt(col(f, 'Horário Fato'), 10),
      bairro: col(f, 'Bairro - Fato Final'),
    })
  }
  return out
}
const roubos = await lerSejusp('roubos.csv')
const furtos = (
  await Promise.all(
    readdirSync(BRUTOS)
      .filter((n) => /^furtos-.*\.csv$/.test(n))
      .map(lerSejusp),
  )
).flat()
if (!furtos.length) throw new Error('Falta dados/brutos/furtos-*.csv. Rode "npm run baixar".')
const ultimoMes = roubos.reduce((m, x) => (x.mes > m ? x.mes : m), '')
const J = janelas(ultimoMes)
const seg = bairros.map(() => ({
  r12: 0,
  f12: 0,
  ra: 0,
  fa: 0,
  per: [0, 0, 0, 0] as [number, number, number, number],
}))
let segSemBairro = 0
for (const [lista, tipo] of [
  [roubos, 'r'],
  [furtos, 'f'],
] as const)
  for (const x of lista) {
    const u = J.u12(x.mes)
    if (!u && !J.a12(x.mes)) continue
    const i = x.bairro === 'DESCONHECIDO' ? undefined : casar(x.bairro)
    if (i === undefined) {
      segSemBairro++
      continue
    }
    const s = seg[i]!
    if (u) {
      if (tipo === 'r') s.r12++
      else s.f12++
      if (x.hora >= 0 && x.hora < 24) s.per[Math.floor(x.hora / 6)]!++
    } else if (tipo === 'r') s.ra++
    else s.fa++
  }

// ================= o que fica perto =================
type Lugar = { p: Ponto; nome?: string; extra?: string }
const catPerto = [
  'mercado',
  'padaria',
  'farmacia',
  'restaurante',
  'escola',
  'hospital',
  'upa',
  'parque',
  'metro',
  'move',
  'feira',
] as const
type Categoria = (typeof catPerto)[number]
const L: Record<Categoria | 'bar', Lugar[]> = {
  mercado: [],
  padaria: [],
  farmacia: [],
  restaurante: [],
  bar: [],
  escola: [],
  hospital: [],
  upa: [],
  parque: [],
  metro: [],
  move: [],
  feira: [],
}

// alvarás ativos, pela atividade principal
{
  const linhas = arquivo('alvaras.csv').split(/\r?\n/)
  const cab = (linhas[0] ?? '').replace(/^\uFEFF/, '').split(';')
  const iS = cab.indexOf('SITUACAO_ALVARA')
  const iA = cab.indexOf('CNAE_ATIV_EXERCIDA_LOCAL')
  const iG = cab.indexOf('GEOMETRIA')
  if (iS < 0 || iA < 0 || iG < 0) throw new Error('alvaras.csv: colunas esperadas não encontradas')
  for (const l of linhas.slice(1)) {
    const v = l.split(';')
    if (v[iS] !== 'Ativo') continue
    const k = categoriaComercio(v[iA])
    const m = k && v[iG]?.match(/POINT \(([\d.]+) ([\d.]+)\)/)
    if (k && m) L[k].push({ p: [Number(m[1]), Number(m[2])] })
  }
}

type Escola = Lugar & { t: 'particular' | 'publica' | 'infantil' }
const escolas: Escola[] = (
  [
    ['escolas-particulares.json', 'particular'],
    ['escolas-estaduais.json', 'publica'],
    ['escolas-federais.json', 'publica'],
    ['escolas-municipais.json', 'publica'],
    ['escolas-infantis.json', 'infantil'],
    ['creches.json', 'infantil'],
  ] as const
).flatMap(([a, t]) => wfs(a).map((f) => ({ p: pontoDe(f), nome: nomeLimpo(prop(f, 'NOME')), t })))
L.escola = escolas
const hospitais = wfs('hospitais.json').filter((f) => ehHospital(prop(f, 'NOME')))
L.hospital = hospitais.map((f) => ({ p: pontoDe(f), nome: nomeHospital(prop(f, 'NOME')) }))
for (const r of csv('saude.csv'))
  if (r.CATEGORIA === 'UNIDADE DE PRONTO ATENDIMENTO') {
    const m = (r.GEOMETRIA ?? '').match(/POINT \(([\d.]+) ([\d.]+)\)/)
    if (m)
      L.upa.push({
        p: [Number(m[1]), Number(m[2])],
        nome: nomeLimpo((r.NOME ?? '').replace(/^UNIDADE DE PRONTO ATENDIMENTO/, 'UPA')),
      })
  }
// parque: a borda do parque (a pessoa chega pelo portão, não pelo centro)
for (const r of csv('parques.csv'))
  if (r.IND_ABERTO_PUBLICO === 'SIM')
    for (const p of densificar(aneis(r.GEOMETRIA ?? ''), 50))
      L.parque.push({ p, nome: nomeLimpo(r.NOME_UNIDADE_FPMZB ?? '') })
for (const f of wfs('metro.json'))
  if (prop(f, 'SITUACAO') === 'IMPLANTADA')
    L.metro.push({ p: pontoDe(f), nome: nomeEstacao(prop(f, 'NOME')) })
for (const f of wfs('estacoes-onibus.json'))
  if (prop(f, 'SITUACAO') === 'EM OPERACAO' && localizar(pontoDe(f)) !== null)
    L.move.push({ p: pontoDe(f), nome: nomeEstacao(prop(f, 'NOME')), extra: prop(f, 'SISTEMA_TRONCAL') })
for (const f of wfs('feiras.json'))
  L.feira.push({
    p: pontoDe(f),
    nome: nomeLimpo(prop(f, 'NOME_EQUIPAMENTO')),
    extra: quandoFeira(prop(f, 'DIA_HORARIO')),
  })

const idx = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, new Indice(v)])) as Record<
  Categoria | 'bar',
  Indice<Lugar>
>

// área de abrangência dos centros de saúde
const abrangencia = csv('abrangencia-saude.csv').map((r) => {
  const rs = aneis(r.GEOMETRIA ?? '')
  return { nome: nomeLimpo(r.NOME_CENTRO_SAUDE ?? ''), rs, cx: caixa(rs.flat()) }
})
// ciclovias implantadas e ferrovia, como pontos a cada 25 m
const ciclovias = new Indice(
  wfs('ciclovias.json')
    .filter((f) => prop(f, 'SITUACAO_ROTA') === 'IMPLANTADA')
    .flatMap((f) =>
      densificar(linhasGeo(f.geometry!.coordinates), 25).map((p) => ({
        p,
        nome: nomeVia(prop(f, 'NOME_LOGRAD')),
      })),
    ),
)
const ferrovia = new Indice(
  wfs('ferrovia.json').flatMap((f) => densificar(linhasGeo(f.geometry!.coordinates), 25).map((p) => ({ p }))),
)
const ruido = csv('ruido-aviao.csv').map((r) => aneis(r.GEOMETRIA ?? ''))
const manchas = wfs('alagamento.json').map((f) => {
  const rs = linhasGeo(f.geometry!.coordinates)
  return {
    onde: prop(f, 'NOME_REFERENCIA').replace(/^Mancha\s+/i, ''),
    ano: Number(f.properties.ANO_DELIMITACAO),
    rs,
    cx: caixa(rs.flat()),
  }
})
// linhas de ônibus com ponto dentro de cada bairro (cadastro de pontos por linha da PBH)
const linhasPorBairro = bairros.map(() => new Map<string, number>())
for (const f of wfs('pontos-onibus.json')) {
  const i = localizar(pontoDe(f))
  const l = prop(f, 'COD_LINHA')
  if (i === null || !l) continue
  const m = linhasPorBairro[i]!
  m.set(l, (m.get(l) ?? 0) + 1)
}
const escolasPorBairro = bairros.map(() => [] as Escola[])
for (const e of escolas) {
  const i = localizar(e.p)
  if (i !== null) escolasPorBairro[i]!.push(e)
}

const maisComum = (nomes: (string | undefined)[]) => {
  const c = new Map<string, number>()
  for (const n of nomes) if (n) c.set(n, (c.get(n) ?? 0) + 1)
  return [...c].toSorted((a, b) => b[1] - a[1])[0]?.[0]
}

const perto = bairros.map((b, i) => {
  const cob = {} as Record<Categoria, number>
  const med = {} as Record<Categoria, number>
  const prox = {} as Record<Categoria, (Lugar | null)[]>
  for (const k of catPerto) {
    const ds: number[] = []
    prox[k] = []
    for (const p of b.pts) {
      const [o, d] = idx[k].maisProximo(p)
      ds.push(d)
      prox[k].push(o)
    }
    cob[k] = Math.round((100 * ds.filter((d) => d <= 800).length) / ds.length)
    med[k] = r50(mediana(ds)!)
  }
  const nomes: Partial<Record<'hospital' | 'upa' | 'parque' | 'metro' | 'move', string>> = {}
  for (const k of ['hospital', 'upa', 'parque', 'metro', 'move'] as const) {
    const n = maisComum(prox[k].map((o) => o?.nome))
    if (n) nomes[k] = n
  }
  const moveMaisComum = prox.move.find((o) => o?.nome === nomes.move)
  const feiraNome = maisComum(prox.feira.map((o) => o?.nome))
  const feira = prox.feira.find((o) => o?.nome === feiraNome)
  const esc = escolasPorBairro[i]!
  const porTipo = (t: Escola['t']) => esc.filter((e) => e.t === t)
  // até 3 nomes, um de cada tipo primeiro
  const nomesEsc = [
    ...new Set(
      [porTipo('publica'), porTipo('particular'), porTipo('infantil')]
        .flatMap((l) => l.slice(0, 1))
        .concat(esc)
        .map((e) => e.nome!),
    ),
  ].slice(0, 3)
  const cs = maisComum(b.pts.map((p) => abrangencia.find((a) => naCaixa(p, a.cx) && dentro(p, a.rs))?.nome))
  let ciclo: [Lugar | null, number] = [null, Infinity]
  for (const p of b.pts) {
    const r = ciclovias.maisProximo(p, 1000)
    if (r[1] < ciclo[1]) ciclo = r
  }
  return {
    cob,
    med,
    nomes,
    moveTipo: moveMaisComum
      ? /MOVE/.test(moveMaisComum.extra ?? '')
        ? ('MOVE' as const)
        : ('ônibus' as const)
      : null,
    bar2quadras: Math.round(
      (100 * b.pts.filter((p) => idx.bar.maisProximo(p, 200)[1] <= 200).length) / b.pts.length,
    ),
    escolasNoBairro: {
      particulares: porTipo('particular').length,
      publicas: porTipo('publica').length,
      infantis: porTipo('infantil').length,
      nomes: nomesEsc,
    },
    feira: feira ? { nome: feira.nome!, quando: feira.extra ?? '' } : null,
    centroDeSaude: cs ?? null,
    linhasOnibus: [...linhasPorBairro[i]!]
      .toSorted((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
      .map(([l]) => l),
    ciclovia: ciclo[0]?.nome ?? null,
  }
})

// ================= silêncio e alagamento =================
const silencio = bairros.map((b, i) => ({
  rotaDeAviao: b.pts.some((p) => ruido.some((rs) => dentro(p, rs))),
  ferroviaPerto: ferrovia.maisProximo(geo[i]!.centro, 500)[0] !== null,
}))
const alagamento = bairros.map((b) => {
  const al = manchas.filter(
    (m) =>
      intersecta(m.cx, b.cx) &&
      (b.pts.some((p) => naCaixa(p, m.cx) && dentro(p, m.rs)) ||
        m.rs.flat().some((p) => naCaixa(p, b.cx) && dentro(p, b.rs))),
  )
  return al.length ? [...new Map(al.map((m) => [m.onde, { onde: m.onde, ano: m.ano }])).values()] : null
})
function intersecta(a: Caixa, b: Caixa) {
  return a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
}

// ================= bairros.json =================
const areaTotal = bairros.reduce((s, b) => s + b.area, 0)
const comPop = bairros.filter((_, i) => populacao[i] !== null)
const saidaBairros = {
  geradoEm: new Date().toISOString(),
  periodos: {
    vendas: `${rotuloMes(mesesItbi[0]!.mes)} a ${rotuloMes(mesesItbi.at(-1)!.mes)}`,
    seguranca: `${rotuloMes(J.ini)} a ${rotuloMes(J.fim)}`,
    cadastros: rotuloMes(statSync(caminhoBruto('alvaras.csv')).mtime.toISOString().slice(0, 7)),
    aluguel: rotuloMes(REF_ALUGUEL.data.slice(0, 7)),
  },
  cidade: {
    m2Meio: m2Cidade,
    aluguelK: Number(K.toPrecision(4)),
    roubosEFurtos12mPorKm2: Math.round(seg.reduce((s, x) => s + x.r12 + x.f12, 0) / areaTotal),
    densidade: Math.round(
      comPop.reduce((s, b) => s + (populacao[bairros.indexOf(b)] ?? 0), 0) /
        comPop.reduce((s, b) => s + b.area, 0),
    ),
  },
  bairros: bairros.map((b, i) => {
    const s = seg[i]!
    const pop = populacao[i] ?? null
    return {
      id: i,
      nome: b.nome,
      regional: geo[i]!.sigla,
      areaKm2: Number(b.area.toFixed(3)),
      svg: svg(b.ext),
      centro: mapa(geo[i]!.centro),
      populacao: pop,
      densidade: pop === null ? null : Math.round(pop / b.area),
      preco: preco[i],
      aluguel: aluguel[i],
      // sem nenhum registro em 24 meses, o mais provável é o nome não casar entre as bases: melhor não afirmar zero
      seguranca:
        s.r12 + s.f12 + s.ra + s.fa === 0
          ? null
          : {
              roubos12m: s.r12,
              furtos12m: s.f12,
              roubosAno: s.ra,
              furtosAno: s.fa,
              porPeriodo: s.per,
              porKm2: Math.round((s.r12 + s.f12) / b.area),
            },
      perto: perto[i],
      silencio: silencio[i],
      alagamento: alagamento[i],
    }
  }),
}

// ================= lugares.json =================
type SaidaLugar = {
  id: number
  nome: string
  tipo: TipoLugar
  x: number
  y: number
  e: number
  n: number
  bairro: number | null
}
const lugares: SaidaLugar[] = []
const vistos = new Set<string>()
const faltou: string[] = []
function addLugar(nome: string, p: Ponto, tipo: TipoLugar, bairro = localizar(p)) {
  const k = exato(nome)
  if (vistos.has(k)) return
  vistos.add(k)
  const [x, y] = mapa(p)
  lugares.push({ id: lugares.length, nome, tipo, x, y, e: Math.round(p[0]), n: Math.round(p[1]), bairro })
}
bairros.forEach((b, i) => addLugar(BAIRRO_COMO_LUGAR[b.nome] ?? b.nome, geo[i]!.centro, 'Bairro', i))
for (const [nome, lat, lon] of REFERENCIAS) addLugar(nome, llParaUtm(lat, lon), 'Referência')

const ensino = wfs('ensino-superior.json').map((f) => ({
  t: `${prop(f, 'NOME_FANTASIA')} ${prop(f, 'NOME')}`,
  b: exato(prop(f, 'NOME_BAIRRO')),
  p: pontoDe(f),
}))
for (const [nome, re, bairro] of UNIVERSIDADES) {
  const f = ensino.find((x) => re.test(x.t) && (!bairro || bairro.test(x.b)))
  if (f) addLugar(nome, f.p, 'Universidade')
  else faltou.push(nome)
}
for (const [nome, camada, re] of UNIVERSIDADES_OUTRAS) {
  const f = wfs(`${camada}.json`).find((x) => re.test(prop(x, 'NOME')))
  if (f) addLugar(nome, pontoDe(f), 'Universidade')
  else faltou.push(nome)
}
// shoppings dentro de BH (a camada traz também os vizinhos, em vários polígonos por shopping)
const shoppings = new Map<string, Ponto[]>()
for (const f of wfs('shoppings.json')) {
  const n = prop(f, 'NOME')
  shoppings.set(n, [...(shoppings.get(n) ?? []), ...pontosGeo(f.geometry!.coordinates)])
}
for (const [n, ps] of shoppings) {
  const [x0, y0, x1, y1] = caixa(ps)
  const p: Ponto = [(x0 + x1) / 2, (y0 + y1) / 2]
  if (localizar(p) !== null) addLugar(nomeShopping(n), p, 'Shopping')
}
for (const f of wfs('aeroportos.json'))
  addLugar(nomeAeroporto(prop(f, 'NOME_REFERENCIA')), pontoDe(f), 'Aeroporto')
for (const f of wfs('atrativos.json')) {
  const n = nomeAtrativo(prop(f, 'DESCRICAO'), prop(f, 'CATEGORIA'))
  if (n && localizar(pontoDe(f)) !== null) addLugar(n, pontoDe(f), 'Ponto conhecido')
}
for (const h of L.hospital) addLugar(h.nome!, h.p, 'Hospital')
for (const m of L.metro) addLugar(`${m.nome} (metrô)`, m.p, 'Metrô')
for (const m of L.move)
  addLugar(`${m.nome} (${/MOVE/.test(m.extra ?? '') ? 'MOVE' : 'ônibus'})`, m.p, 'Estação de ônibus')

// ================= conferências (a geração falha se algo sair do esperado) =================
const confiaveis = preco.filter((p) => p?.confiavel).length
const pct = (x: number) => `${(100 * x).toFixed(1)}%`
const tercosAluguel = [
  ['mais barato', errosAluguel.barato],
  ['do meio', errosAluguel.meio],
  ['mais caro', errosAluguel.caro],
] as const
const problemas = [
  bairros.length !== 493 && `${bairros.length} bairros (esperado 493)`,
  confiaveis < 170 && `só ${confiaveis} bairros com preço confiável (esperado 170 ou mais)`,
  // aluguel: erro deixando um de fora, no total e em cada terço de preço; poucos bairros baratos para validar;
  // nível fora do FipeZAP (as duas fontes medem o mesmo aluguel pedido); muitos nomes dos anúncios sem bairro
  errosAluguel.todos.medio >= 0.18 &&
    `erro médio do aluguel deixando um de fora: ${pct(errosAluguel.todos.medio)} (limite 18%)`,
  ...tercosAluguel.map(
    ([nome, g]) => g.medio >= 0.22 && `erro médio do aluguel no terço ${nome}: ${pct(g.medio)} (limite 22%)`,
  ),
  errosAluguel.barato.n < 8 &&
    `só ${errosAluguel.barato.n} bairros baratos com anúncios para validar o aluguel (mínimo 8)`,
  (razaoFipe < 0.8 || razaoFipe > 1.2) &&
    `aluguel estimado ÷ FipeZAP = ${razaoFipe.toFixed(2)} nos 10 bairros do FipeZAP (esperado 0,8 a 1,2)`,
  refAluguel.semCasar.length > 5 &&
    `nomes dos anúncios de aluguel sem bairro: ${refAluguel.semCasar.join(', ')}`,
  segSemBairro > 0.1 * (roubos.length + furtos.length) &&
    `muitos registros da Sejusp sem bairro: ${segSemBairro}`,
  lugares.slice(0, bairros.length).some((l, i) => l.id !== i || l.tipo !== 'Bairro') &&
    'lugares: os bairros não vêm primeiro',
].filter(Boolean)
if (problemas.length) throw new Error('Geração interrompida:\n- ' + problemas.join('\n- '))

// ================= gravação =================
const gravar = (n: string, o: unknown) => {
  const p = join(SAIDA, n)
  writeFileSync(p, JSON.stringify(o))
  return `${(statSync(p).size / 1e6).toFixed(2)} MB → ${p}`
}
console.log(gravar('bairros.json', saidaBairros))
console.log(gravar('lugares.json', lugares))
console.log(
  `vendas ${saidaBairros.periodos.vendas}: ${vendas.flat().length} (sem bairro: ${vendasSemBairro}); ${confiaveis} bairros com preço confiável; m² mediano ${m2Cidade}`,
)
console.log(
  `aluguel (${ARQUIVO_ALUGUEL}): ${aluguel.filter(Boolean).length} bairros (${aluguel.filter((a, i) => a && !preco[i]?.confiavel).length} sem preço confiável); venda^${coefAluguel.b.toFixed(2)}; K típico ${K.toPrecision(4)}; ÷ FipeZAP ${razaoFipe.toFixed(2)}`,
)
console.log(
  `aluguel, erro deixando um de fora (médio / máximo, ${errosAluguel.todos.n} bairros): todos ${pct(errosAluguel.todos.medio)} / ${pct(errosAluguel.todos.maximo)}; ${tercosAluguel.map(([n, g]) => `${n} ${pct(g.medio)} / ${pct(g.maximo)} (${g.n})`).join('; ')}`,
)
if (refAluguel.semCasar.length) console.log('anúncios de aluguel sem bairro:', refAluguel.semCasar.join(', '))
console.log(`segurança ${saidaBairros.periodos.seguranca}: ${segSemBairro} registros sem bairro casado`)
const porTipo = new Map<string, number>()
for (const l of lugares) porTipo.set(l.tipo, (porTipo.get(l.tipo) ?? 0) + 1)
console.log(`lugares: ${lugares.length} (${[...porTipo].map(([k, v]) => `${k} ${v}`).join(', ')})`)
if (faltou.length) console.log('não achei:', faltou.join(', '))
