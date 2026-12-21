// Regras do site (não são dados): o que cada prioridade exige, o que cabe no orçamento e a ordem dos bairros.
import { type Busca, limite, TEMPOS } from './busca.ts'
import type { Trajeto } from './tempos.ts'
import type { Bairro, BairrosJson, Lugar } from './tipos.ts'

export const METROS = 65 // tamanho de referência para preço e aluguel
// Tamanho de uma kitnet ou quarto e sala: com 40 m², a periferia (casas e kitnets menores) sumia dos orçamentos baixos.
export const METROS_MINIMOS = 30
// Abaixo disso não é bairro de morar (Campus UFMG, Lagoa da Pampulha, Vila Verde): sai do resultado.
export const MORADORES_MINIMOS = 20
// Com menos registros no ano, a comparação por km² não diz nada: em vilas a polícia anota o bairro vizinho.
export const REGISTROS_MINIMOS = 15

/** Furtos e roubos suficientes para comparar com a média; senão, "sem informação". */
export const segurancaComparavel = (b: Bairro) =>
  !!b.seguranca && b.seguranca.roubos12m + b.seguranca.furtos12m >= REGISTROS_MINIMOS

/** Prioridade atendida, na ordem de PRIORIDADES. */
export function atende(b: Bairro, cidade: BairrosJson['cidade']): boolean[] {
  const { cob, med, bar2quadras } = b.perto
  return [
    !!b.preco?.confiavel && b.preco.m2Meio <= cidade.m2Meio,
    cob.mercado >= 60 && cob.padaria >= 60 && cob.farmacia >= 60,
    bar2quadras < 15 && !b.silencio.rotaDeAviao && !b.silencio.ferroviaPerto,
    segurancaComparavel(b) && b.seguranca!.porKm2 < cidade.roubosEFurtos12mPorKm2,
    med.hospital <= 1500 || med.upa <= 1500,
    cob.parque >= 50,
  ]
}

/** Quantos m² o limite paga no bairro; null sem preço confiável. */
export function cabe(b: Bairro, valor: number, comprar: boolean): number | null {
  const m2 = comprar ? (b.preco?.confiavel ? b.preco.m2Meio : null) : b.aluguel?.m2
  return valor && m2 ? Math.round(valor / m2) : null
}

/** Preço de referência: compra total de 65 m² ou aluguel mensal de 65 m². */
export function total(b: Bairro, comprar: boolean): number | null {
  if (comprar) return b.preco?.confiavel ? b.preco.m2Meio * METROS : null
  return b.aluguel ? b.aluguel.m2 * METROS : null
}

export type Linha = {
  b: Bairro
  trajetos: Trajeto[] // um por lugar escolhido
  maisLongo: number
  atendidas: number[]
  cabe: number | null
  total: number | null
}

/**
 * Mercado pequeno: poucas vendas no ITBI (preço não confiável) e, no aluguel, também sem anúncios na referência.
 * Só anúncios não basta: a referência é uma fonte só e deixava de fora bairros movimentados como Venda Nova.
 */
export const poucaOferta = (r: Linha, busca: Busca) =>
  !r.b.preco?.confiavel && (busca.comprar || !r.b.anuncios)

/**
 * Bairros com moradores que respeitam o tempo e o preço. Os de pouca oferta vêm depois;
 * depois por prioridades atendidas, pela viagem mais longa e pelo nome.
 */
export function ordenar(dados: BairrosJson, trajetos: Trajeto[][] | null, busca: Busca): Linha[] {
  const valor = limite(busca)
  const max = TEMPOS[busca.tempo]!
  return dados.bairros
    .map((b): Linha => {
      const t = trajetos?.[b.id] ?? []
      const ok = atende(b, dados.cidade)
      return {
        b,
        trajetos: t,
        maisLongo: Math.max(0, ...t.map((x) => x.ida)),
        atendidas: busca.prioridades.filter((i) => ok[i]),
        cabe: cabe(b, valor, busca.comprar),
        total: total(b, busca.comprar),
      }
    })
    .filter(
      (r) =>
        (r.b.populacao ?? MORADORES_MINIMOS) >= MORADORES_MINIMOS &&
        r.maisLongo <= max &&
        (!valor || (r.cabe ?? 0) >= METROS_MINIMOS),
    )
    .toSorted(
      (x, y) =>
        Number(poucaOferta(x, busca)) - Number(poucaOferta(y, busca)) ||
        y.atendidas.length - x.atendidas.length ||
        x.maisLongo - y.maisLongo ||
        x.b.nome.localeCompare(y.b.nome, 'pt'),
    )
}

/** Ordens que a pessoa pode escolher no resultado. "Recomendados" é a de `ordenar`. */
export const ORDENS = ['Recomendados', 'Menos tempo', 'Mais barato', 'Mais seguro'] as const

/** Furtos e roubos por km²; sem registros suficientes para comparar, vai para o fim. */
const porKm2 = (r: Linha) => (segurancaComparavel(r.b) ? r.b.seguranca!.porKm2 : Infinity)

/** Reordena o resultado de `ordenar` pelo critério escolhido; empate cai na ordem recomendada. */
export function reordenar(linhas: Linha[], ordem: number): Linha[] {
  const chaves: (((r: Linha) => number) | undefined)[] = [
    undefined,
    (r) => r.maisLongo,
    (r) => r.total ?? Infinity,
    porKm2,
  ]
  const chave = chaves[ordem]
  return chave ? linhas.toSorted((x, y) => chave(x) - chave(y)) : linhas
}

const ORDEM_TIPOS = [
  'Bairro',
  'Referência',
  'Universidade',
  'Shopping',
  'Aeroporto',
  'Ponto conhecido',
  'Hospital',
  'Metrô',
  'Estação de ônibus',
]
export const semAcento = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** Até 7 lugares para o texto digitado: nome igual, começo, começo de palavra, depois qualquer trecho. */
export function sugerir(lugares: Lugar[], texto: string, fora: number[] = []): Lugar[] {
  const s = semAcento(texto.trim())
  if (!s) return []
  const nota = (n: string) => {
    const c = semAcento(n)
    return c === s ? 0 : c.startsWith(s) ? 1 : (' ' + c).includes(' ' + s) ? 2 : c.includes(s) ? 3 : 9
  }
  return lugares
    .filter((l) => !fora.includes(l.id))
    .map((l) => [l, nota(l.nome)] as const)
    .filter(([, n]) => n < 9)
    .toSorted(
      ([a, x], [b, y]) =>
        x - y || ORDEM_TIPOS.indexOf(a.tipo) - ORDEM_TIPOS.indexOf(b.tipo) || a.nome.length - b.nome.length,
    )
    .slice(0, 7)
    .map(([l]) => l)
}
