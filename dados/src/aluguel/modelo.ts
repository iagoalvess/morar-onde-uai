// Aluguel estimado por bairro: modelo a partir do preço de venda (ITBI), calibrado em anúncios de aluguel.
//
// Não existe dado aberto de aluguel por bairro em BH. As referências (anúncios agregados por bairro e o FipeZAP)
// ficam versionadas em referencias-AAAA-MM.json; ver DADOS.md, seção "aluguel".
//
// Medida: aluguel pedido por m² ao mês de um APARTAMENTO no bairro. É a escala do FipeZAP e a de quem procura
// 40 a 65 m²; casa grande tem m² de aluguel bem mais barato e puxaria a estimativa para baixo.
//
// Modelo (tudo em log): aluguel = a · venda^b · região, ajustado por mínimos quadrados ponderados nos bairros
// com anúncios (peso = 1 / (ruído da mediana dos anúncios + variância do próprio modelo)). O efeito de região é
// encolhido para zero (ridge), para uma região com poucos bairros não mandar sozinha.
// Onde há anúncios, a estimativa final junta modelo e anúncios pesando cada um pela sua incerteza: amostra
// grande manda, amostra pequena quase não mexe.

export type Faixa = { m2: number; p25: number | null; p75: number | null; n: number }
export type Referencias = {
  data: string
  anuncios: {
    fonte: string
    coleta: string
    links: string[]
    bairros: Record<string, { ap?: Faixa; casa?: Faixa }>
  }
  fipezap: {
    referencia: string
    fonte: string
    link: string
    mediaBH: number
    anunciosBH: number
    bairros: Record<string, number>
  }
}
/** O que o modelo precisa de cada bairro (mesma ordem dos bairros). */
export type Entrada = {
  regional: string
  venda: { m2Meio: number; m2Baixo: number; m2Alto: number; vendas: number } | null
}
/** Referência de um bairro: log do aluguel de apartamento (y), variância desse log (v) e nº de anúncios de apartamento. */
// n: anúncios de apartamento e de casa somados (o site usa para dizer se há oferta no bairro)
export type Obs = { i: number; y: number; v: number; nAp: number; n: number; faixa: Faixa | null }
export type Coef = { a: number; b: number; reg: Record<string, number>; tau2: number }
export type Aluguel = { m2: number; m2Baixo: number; m2Alto: number }

const REGIONAIS = ['BA', 'CS', 'LE', 'NE', 'NO', 'NT', 'OE', 'PA', 'VN']
const X0 = Math.log(4500) // centro do eixo de venda, só para estabilidade numérica
const RIDGE_REGIAO = 30 // equivale a ~30 bairros "neutros" puxando cada região para zero
const Z50 = 0.674 // meia largura do intervalo de 50% em desvios-padrão
const EF_MEDIANA = 1.2533 // erro da mediana = 1,2533 · σ / √n (amostra normal)
const SD_SEM_FAIXA = 0.3 // dispersão (log) quando a fonte não traz p25/p75
// A variância prevista pelo modelo, conferida sorteando 5 a 20 vendas de bairros com anúncios, ficou ~15% curta
// no desvio (erro/desvio previsto com desvio 1,14 a 1,19 em vez de 1). Corrige multiplicando a variância por 1,35.
const CALIBRACAO = 1.35
/** Acima disso (≈ ±25% de erro típico) o bairro fica sem aluguel. */
export const SD_MAX = 0.25
/** Só os bairros com pelo menos esse número de anúncios de apartamento entram na validação. */
export const N_VALIDACAO = 8
/** Nomes dos anúncios que não casam sozinhos com a grafia da PBH. */
const APELIDOS: Record<string, string> = { 'Nova Suíça': 'Nova Suissa' }

const r1 = (v: number) => Math.round(v * 10) / 10
const sdFaixa = (f: Faixa) => (f.p25 && f.p75 ? Math.log(f.p75 / f.p25) / 1.349 : SD_SEM_FAIXA)
const med = (v: number[]) => {
  const s = v.toSorted((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/**
 * Referências de anúncios por bairro (índice da PBH). Onde só há casas, converte para apartamento pela razão
 * apartamento/casa mediana dos bairros que têm os dois, somando a incerteza dessa conversão.
 */
export function observacoes(ref: Referencias, casar: (nome: string) => number | undefined) {
  const ambos = Object.values(ref.anuncios.bairros).flatMap((r) =>
    r.ap && r.casa ? [Math.log(r.ap.m2 / r.casa.m2)] : [],
  )
  const apCasa = med(ambos)
  const q = ambos.toSorted((a, b) => a - b)
  const varApCasa = ((q[Math.floor(0.75 * q.length)]! - q[Math.floor(0.25 * q.length)]!) / 1.349) ** 2
  // com 5 a 10 anúncios a faixa do próprio bairro é instável: usa a média dela com a típica da cidade
  const sdTipico = med(Object.values(ref.anuncios.bairros).flatMap((r) => (r.ap ? [sdFaixa(r.ap)] : [])))
  const varMediana = (f: Faixa) => ((EF_MEDIANA * (sdFaixa(f) + sdTipico)) / 2) ** 2 / f.n
  const obs = new Map<number, Obs>()
  const semCasar: string[] = []
  for (const [nome, r] of Object.entries(ref.anuncios.bairros)) {
    const limpo = nome.replace(/ \(.*\)$/, '') // "Solar do Barreiro (Barreiro)"
    const i = casar(APELIDOS[limpo] ?? limpo)
    if (i === undefined) {
      semCasar.push(nome)
      continue
    }
    const o: Obs | null = r.ap
      ? {
          i,
          y: Math.log(r.ap.m2),
          v: varMediana(r.ap),
          nAp: r.ap.n,
          n: r.ap.n + (r.casa?.n ?? 0),
          faixa: r.ap,
        }
      : r.casa
        ? {
            i,
            y: Math.log(r.casa.m2) + apCasa,
            v: varMediana(r.casa) + varApCasa,
            nAp: 0,
            n: r.casa.n,
            faixa: null,
          }
        : null
    const atual = obs.get(i)
    if (o && (!atual || o.v < atual.v)) obs.set(i, o)
  }
  return { obs: [...obs.values()], semCasar, apCasa: Math.exp(apCasa) }
}

/** Mínimos quadrados ponderados com ridge, resolvido por eliminação de Gauss (matriz pequena). */
function wls(X: number[][], y: number[], w: number[], ridge: number[]): number[] {
  const k = X[0]!.length
  const A = Array.from({ length: k }, () => Array<number>(k).fill(0))
  const c = Array<number>(k).fill(0)
  X.forEach((r, t) => {
    for (let p = 0; p < k; p++) {
      c[p]! += w[t]! * r[p]! * y[t]!
      for (let s = 0; s < k; s++) A[p]![s]! += w[t]! * r[p]! * r[s]!
    }
  })
  ridge.forEach((l, p) => (A[p]![p]! += l))
  for (let p = 0; p < k; p++)
    for (let r = 0; r < k; r++) {
      if (r === p) continue
      const f = A[r]![p]! / A[p]![p]!
      for (let s = p; s < k; s++) A[r]![s]! -= f * A[p]![s]!
      c[r]! -= f * c[p]!
    }
  return c.map((v, p) => v / A[p]![p]!)
}

const linha = (x: number, reg: string) => [1, x - X0, ...REGIONAIS.map((r) => (r === reg ? 1 : 0))]

/** Ajusta a, b, regiões e a variância própria do modelo (tau2) nas referências que têm venda. */
export function ajustar(obs: Obs[], ent: Entrada[]): Coef {
  const us = obs.filter((o) => ent[o.i]!.venda)
  const X = us.map((o) => linha(Math.log(ent[o.i]!.venda!.m2Meio), ent[o.i]!.regional))
  const y = us.map((o) => o.y)
  const ridge = [0, 0, ...REGIONAIS.map(() => RIDGE_REGIAO)]
  let tau2 = 0.02
  let c: number[] = []
  for (let it = 0; it < 6; it++) {
    c = wls(
      X,
      y,
      us.map((o) => 1 / (o.v + tau2)),
      ridge,
    )
    // momento: o que sobra da variância dos resíduos depois de tirar o ruído das referências
    const r2 = us.map((o, t) => (y[t]! - X[t]!.reduce((s, v, p) => s + v * c[p]!, 0)) ** 2 - o.v)
    tau2 = Math.max(0.005, r2.reduce((s, v) => s + v, 0) / r2.length)
  }
  return {
    a: c[0]!,
    b: c[1]!,
    reg: Object.fromEntries(REGIONAIS.map((r, p) => [r, c[p + 2]!])),
    tau2,
  }
}

/** Previsão só do modelo (log) e sua variância, contando o ruído da mediana de venda com poucas vendas. */
export function prever(c: Coef, e: Entrada): { mu: number; v: number } | null {
  if (!e.venda) return null
  const { m2Meio, m2Baixo, m2Alto, vendas } = e.venda
  const sv = m2Alto > m2Baixo ? Math.log(m2Alto / m2Baixo) / 1.349 : SD_SEM_FAIXA
  return {
    mu: c.a + c.b * (Math.log(m2Meio) - X0) + (c.reg[e.regional] ?? 0),
    v: CALIBRACAO * (c.tau2 + c.b ** 2 * ((EF_MEDIANA * sv) ** 2 / vendas)),
  }
}

/**
 * Estimativa final de um bairro. m2Baixo e m2Alto juntam a variação entre imóveis do bairro (metade central dos
 * anúncios, ou das vendas convertidas) com a incerteza da própria estimativa. null se a incerteza passar de SD_MAX.
 */
export function estimar(c: Coef, e: Entrada, o: Obs | undefined): (Aluguel & { sd: number }) | null {
  const m = prever(c, e)
  if (!m && !o) return null
  const pm = m ? 1 / m.v : 0
  const po = o ? 1 / o.v : 0
  const mu = ((m?.mu ?? 0) * pm + (o?.y ?? 0) * po) / (pm + po)
  const sd = Math.sqrt(1 / (pm + po))
  if (sd > SD_MAX) return null
  // variação entre imóveis: dos anúncios de apartamento, se a amostra for razoável; senão das vendas × b
  const f = o?.faixa
  const [sb, sa] =
    f && f.p25 && f.p75 && f.n >= N_VALIDACAO
      ? [Math.log(f.m2 / f.p25), Math.log(f.p75 / f.m2)]
      : e.venda
        ? [c.b * Math.log(e.venda.m2Meio / e.venda.m2Baixo), c.b * Math.log(e.venda.m2Alto / e.venda.m2Meio)]
        : [Z50 * SD_SEM_FAIXA, Z50 * SD_SEM_FAIXA]
  const inc = (Z50 * sd) ** 2
  return {
    m2: r1(Math.exp(mu)),
    m2Baixo: r1(Math.exp(mu - Math.sqrt(sb ** 2 + inc))),
    m2Alto: r1(Math.exp(mu + Math.sqrt(sa ** 2 + inc))),
    sd,
  }
}

export type ErroValidacao = { i: number; venda: number; erro: number }

/**
 * Validação deixando um de fora: para cada bairro com anúncios de apartamento suficientes, ajusta o modelo sem
 * ele e compara a previsão (só modelo, sem os anúncios dele) com a mediana dos anúncios.
 */
export function validar(obs: Obs[], ent: Entrada[]): ErroValidacao[] {
  return obs
    .filter((o) => o.nAp >= N_VALIDACAO && ent[o.i]!.venda)
    .map((o) => {
      const c = ajustar(
        obs.filter((x) => x.i !== o.i),
        ent,
      )
      return { i: o.i, venda: ent[o.i]!.venda!.m2Meio, erro: Math.exp(prever(c, ent[o.i]!)!.mu - o.y) - 1 }
    })
}

/** Erro médio e máximo (absolutos) e viés (mediana com sinal) por terço de preço de venda. */
export function resumir(erros: { venda: number; erro: number }[], cortes: [number, number]) {
  const grupo = (f: (v: number) => boolean) => {
    const e = erros.filter((x) => f(x.venda)).map((x) => x.erro)
    return {
      n: e.length,
      medio: e.reduce((s, x) => s + Math.abs(x), 0) / e.length,
      maximo: Math.max(...e.map(Math.abs)),
      vies: med(e),
    }
  }
  return {
    todos: grupo(() => true),
    barato: grupo((v) => v < cortes[0]),
    meio: grupo((v) => v >= cortes[0] && v < cortes[1]),
    caro: grupo((v) => v >= cortes[1]),
  }
}

/** Cortes dos terços de preço de venda entre os bairros com preço confiável. */
export const tercos = (vendas: number[]): [number, number] => {
  const s = vendas.toSorted((a, b) => a - b)
  return [s[Math.floor(s.length / 3)]!, s[Math.floor((2 * s.length) / 3)]!]
}
