import { describe, expect, it } from 'vitest'
import { bairrosFixture, indiceFixture } from '../fixtures.ts'
import { BUSCA_INICIAL } from './busca.ts'
import { fontes } from './fontes.ts'
import type { Linha } from './regras.ts'
import { blocos, distancia, lista, pl, resumo, type Contexto } from './textos.ts'
import type { Bairro } from './tipos.ts'

const F = fontes(bairrosFixture.periodos, indiceFixture)
const base = bairrosFixture.bairros[1]!
const linha = (b: Bairro, extra: Partial<Linha> = {}): Linha => ({
  b,
  trajetos: [{ ida: 18, volta: 22, modo: 'onibus_metro' }],
  maisLongo: 18,
  atendidas: [],
  cabe: null,
  total: b.aluguel ? b.aluguel.m2 * 65 : null,
  ...extra,
})
const ctx: Contexto = {
  busca: { ...BUSCA_INICIAL, prioridades: [0] },
  cidade: bairrosFixture.cidade,
  lugares: ['Praça Sete'],
  fontes: F,
}
const texto = (b: Bairro, titulo: string, c = ctx, l = linha(b)) =>
  blocos(l, c)
    .find((x) => x.titulo === titulo)!
    .texto.join(' ')

describe('singular e plural', () => {
  it('pl', () => {
    expect(pl(0, 'venda', 'vendas', 'nenhuma venda')).toBe('nenhuma venda')
    expect(pl(0, 'furto', 'furtos')).toBe('nenhum furto')
    expect(pl(1, 'casa', 'casas')).toBe('1 casa')
    expect(pl(1234, 'casa', 'casas')).toBe('1.234 casas')
  })
  it('lista', () => {
    expect(lista(['a'])).toBe('a')
    expect(lista(['a', null, 'b'])).toBe('a e b')
    expect(lista(['a', 'b', 'c'])).toBe('a, b e c')
    expect(lista([])).toBe('')
  })
  it('distância', () => {
    expect(distancia(640)).toBe('cerca de 600 m')
    expect(distancia(2350)).toBe('cerca de 2,4 km')
  })
  it('vendas, apartamentos e casas', () => {
    const b: Bairro = { ...base, preco: { ...base.preco!, vendas: 1, apartamentos: 1, casas: 0 } }
    expect(texto(b, 'Preço de venda', { ...ctx, busca: { ...ctx.busca, comprar: true } })).toContain(
      'foram 1 venda: 1 apartamento e nenhuma casa.',
    )
  })
  it('poucas vendas', () => {
    const b: Bairro = { ...base, preco: { ...base.preco!, vendas: 1, confiavel: false } }
    expect(texto(b, 'Preço de venda', { ...ctx, busca: { ...ctx.busca, comprar: true } })).toBe(
      'Houve só 1 venda no último ano, pouco para estimar o preço.',
    )
  })
  it('escolas dentro do bairro', () => {
    const b: Bairro = {
      ...base,
      perto: {
        ...base.perto,
        escolasNoBairro: { particulares: 1, publicas: 0, infantis: 2, nomes: ['Colégio A', 'Escola B'] },
      },
    }
    expect(texto(b, 'Escolas')).toBe(
      'Dentro do bairro: 1 escola particular, nenhuma pública e 2 creches ou pré-escolas. Entre elas, Colégio A e Escola B.',
    )
  })
  it('furtos e roubos', () => {
    const b: Bairro = {
      ...base,
      seguranca: {
        roubos12m: 1,
        furtos12m: 0,
        roubosAno: 0,
        furtosAno: 0,
        porPeriodo: [0, 0, 0, 1],
        porKm2: 1,
      },
    }
    expect(texto(b, 'Segurança')).toBe(
      'Há menos furtos e roubos aqui do que na média de BH, considerando o tamanho do bairro. No último ano, a polícia registrou nenhum furto e 1 roubo. O número subiu em relação ao ano anterior. A maior parte aconteceu à noite.',
    )
  })
})

describe('ficha', () => {
  it('trajeto com ida, volta e meio', () => {
    expect(texto(base, 'Trajetos')).toBe('**18 min** até Praça Sete, de ônibus e metrô. Na volta, 22 min.')
  })
  it('aluguel ou compra, nunca os dois', () => {
    const t = blocos(linha(base), ctx).map((b) => b.titulo)
    expect(t).toContain('Aluguel estimado')
    expect(t).not.toContain('Preço de venda')
  })
  it('aluguel com limite mostra os m² que cabem', () => {
    const c: Contexto = { ...ctx, busca: { ...ctx.busca, preco: 4 } }
    expect(texto(base, 'Aluguel estimado', c, linha(base, { cabe: 112 }))).toContain(
      'dá para alugar cerca de **112 m²** aqui.',
    )
  })
  it('resumo do cartão', () => {
    expect(resumo(linha(base), ctx)[0]).toBe('**18 min** até Praça Sete')
    expect(resumo(linha(base), ctx)[1]).toMatch(/por mês para 65 m²$/)
  })
  it('fonte sempre presente', () => {
    expect(blocos(linha(base), ctx).every((b) => b.fonte)).toBe(true)
  })
})
