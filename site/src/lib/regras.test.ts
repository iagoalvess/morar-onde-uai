import { describe, expect, it } from 'vitest'
import { bairrosFixture, indiceFixture, lugaresFixture, matrizFixture } from '../fixtures.ts'
import {
  BUSCA_INICIAL,
  escreverBusca,
  lerBusca,
  limitesAuxiliares,
  modosDosMeios,
  type Busca,
} from './busca.ts'
import {
  atende,
  cabe,
  METROS_MINIMOS,
  ordenar,
  poucaOferta,
  reordenar,
  segurancaComparavel,
  sugerir,
} from './regras.ts'
import { arquivoDe, coluna, melhoresTrajetos, noProprioBairro } from './tempos.ts'
import type { Bairro } from './tipos.ts'

const { cidade, bairros } = bairrosFixture
const savassi = bairros.find((b) => b.nome === 'Savassi')!
const vendaNova = bairros.find((b) => b.nome === 'Venda Nova')!
const praca = lugaresFixture.find((l) => l.nome === 'Praça Sete')!.id

const trajetos = (busca: Busca) =>
  melhoresTrajetos(
    modosDosMeios(busca.meios).map((modo) => ({
      modo,
      ida: matrizFixture(arquivoDe(modo)),
      volta: matrizFixture(arquivoDe(modo), true),
    })),
    indiceFixture.origens,
    indiceFixture.destinos,
    busca.lugares,
  )

const so = (meios: number[]) => trajetos({ ...BUSCA_INICIAL, meios, lugares: [praca] })[savassi.id]![0]!
const vinte = Array.from({ length: 20 }, (_, id) => ({ ...lugaresFixture[0]!, id, nome: `Lugar ${id}` }))
const ruim = (x: unknown) => lerBusca('#busca=' + encodeURIComponent(JSON.stringify(x)), vinte)

describe('orçamento', () => {
  it('aluguel usa aluguel.m2 e compra usa preco.m2Meio', () => {
    expect(cabe(savassi, 5000, false)).toBe(Math.round(5000 / savassi.aluguel!.m2))
    expect(cabe(savassi, 900000, true)).toBe(Math.round(900000 / savassi.preco!.m2Meio))
  })
  it('sem limite ou sem preço confiável não calcula', () => {
    expect(cabe(savassi, 0, false)).toBeNull()
    expect(cabe(vendaNova, 5000, false)).toBeNull()
    expect(cabe(vendaNova, 900000, true)).toBeNull()
  })
  it('bairro só entra se cabem 30 m² ou mais', () => {
    const busca: Busca = { ...BUSCA_INICIAL, comprar: true, preco: 3, prioridades: [0] } // R$ 250 mil
    const nomes = ordenar(bairrosFixture, null, busca).map((r) => r.b.nome)
    for (const b of bairros)
      expect(nomes.includes(b.nome)).toBe((cabe(b, 250000, true) ?? 0) >= METROS_MINIMOS)
    expect(nomes).toContain('Barreiro') // 250000 / 3500 = 71 m²
    expect(nomes).not.toContain('Savassi') // 250000 / 9800 = 26 m²
  })
})

const mudar = (b: Bairro, extra: Partial<Bairro>) => (x: Bairro) => (x === b ? { ...x, ...extra } : x)
/** Confere que os de pouca oferta vêm todos depois e devolve a marcação de cada linha. */
const ordemPorOferta = (linhas: ReturnType<typeof ordenar>, b: Busca) => {
  const f = linhas.map((r) => poucaOferta(r, b))
  expect(f).toEqual(f.toSorted((x, y) => Number(x) - Number(y)))
  return f
}
const matriz1 = (t: number) => {
  const v = new DataView(new ArrayBuffer(2))
  v.setUint16(0, t, true)
  return v.buffer
}

describe('pouca oferta', () => {
  const semVendas = { anuncios: 0, preco: { ...savassi.preco!, confiavel: false } }
  // Savassi atende comércio e viria cedo; sem vendas nem anúncios, cai para depois de todos os outros.
  const dados = { ...bairrosFixture, bairros: bairros.map(mudar(savassi, semVendas)) }
  const busca: Busca = { ...BUSCA_INICIAL, comprar: false, prioridades: [1], preco: 0 }
  it('no aluguel, sem vendas e sem anúncios vai para o fim', () => {
    const f = ordemPorOferta(ordenar(dados, null, busca), busca)
    expect(f).toContain(true)
    expect(f[0]).toBe(false)
  })
  it('sem anúncios mas com vendas não cai (a referência de anúncios é uma fonte só)', () => {
    const soVendas = { ...bairrosFixture, bairros: bairros.map(mudar(savassi, { anuncios: 0 })) }
    const r = ordenar(soVendas, null, busca).find((x) => x.b.id === savassi.id)!
    expect(poucaOferta(r, busca)).toBe(false)
  })
  it('na compra, sem vendas suficientes vai para o fim', () => {
    const compra = { ...busca, comprar: true }
    expect(ordemPorOferta(ordenar(dados, null, compra), compra)).toContain(true)
  })
})

describe('bairros sem moradores e segurança', () => {
  it('área sem moradores não entra', () => {
    const dados = {
      ...bairrosFixture,
      bairros: bairros.map((b) => (b === savassi ? { ...b, populacao: 0 } : b)),
    }
    const busca: Busca = { ...BUSCA_INICIAL, prioridades: [1], preco: 0 }
    expect(ordenar(dados, null, busca).map((r) => r.b.id)).not.toContain(savassi.id)
  })
  it('com poucos registros, segurança não conta como atendida', () => {
    const s = { ...savassi.seguranca!, roubos12m: 2, furtos12m: 3, porKm2: 1 }
    expect(segurancaComparavel({ ...savassi, seguranca: s })).toBe(false)
    expect(atende({ ...savassi, seguranca: s }, cidade)[3]).toBe(false)
  })
})
describe('prioridades', () => {
  it('segue os limites do protótipo', () => {
    const ok = atende(savassi, cidade)
    expect(ok[0]).toBe(false) // m² acima da mediana
    expect(ok[1]).toBe(true) // comércio em quase todo o bairro
    expect(ok[2]).toBe(false) // muitos bares
    const quieto: Bairro = { ...savassi, perto: { ...savassi.perto, bar2quadras: 14 } }
    expect(atende(quieto, cidade)[2]).toBe(true)
    expect(atende({ ...quieto, silencio: { rotaDeAviao: true, ferroviaPerto: false } }, cidade)[2]).toBe(
      false,
    )
  })
})

const crescente = (xs: number[]) => expect(xs).toEqual(xs.toSorted((a, b) => a - b))

describe('ordenação', () => {
  it('mais prioridades primeiro, depois a viagem mais longa menor', () => {
    const busca: Busca = { ...BUSCA_INICIAL, lugares: [praca], meios: [0, 4], tempo: 6, prioridades: [1, 2] }
    const rows = ordenar(bairrosFixture, trajetos(busca), busca)
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1]!, rows[i]!]
      expect(
        a.atendidas.length > b.atendidas.length ||
          (a.atendidas.length === b.atendidas.length && a.maisLongo <= b.maisLongo),
      ).toBe(true)
    }
  })
  it('corta pelo tempo máximo', () => {
    const busca: Busca = { ...BUSCA_INICIAL, lugares: [praca], meios: [2], tempo: 1, prioridades: [1] } // a pé, 20 min
    const rows = ordenar(bairrosFixture, trajetos(busca), busca)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.maisLongo <= 20)).toBe(true)
    expect(rows.map((r) => r.b.nome)).not.toContain('Venda Nova')
  })
  it('tempo é o menor entre os modos marcados', () => {
    const pe = so([2])
    const carro = so([4])
    const ambos = so([2, 4])
    expect(ambos.ida).toBe(Math.min(pe.ida, carro.ida))
    expect(ambos.modo).toBe(pe.ida <= carro.ida ? 'pe' : 'carro')
  })
  it('a pessoa pode reordenar por tempo, preço ou segurança; empate fica na ordem recomendada', () => {
    const busca: Busca = { ...BUSCA_INICIAL, lugares: [praca], meios: [0, 4], tempo: 6, prioridades: [0, 3] }
    const rows = ordenar(bairrosFixture, trajetos(busca), busca)
    expect(reordenar(rows, 0)).toBe(rows)
    crescente(reordenar(rows, 1).map((r) => r.maisLongo))
    crescente(reordenar(rows, 2).map((r) => r.total ?? Infinity))
    const seguro = reordenar(rows, 3)
    crescente(seguro.map((r) => (segurancaComparavel(r.b) ? r.b.seguranca!.porKm2 : Infinity)))
    // sem registros suficientes para comparar vai para o fim, na ordem recomendada
    const semDado = seguro.filter((r) => !segurancaComparavel(r.b))
    expect(semDado).toEqual(rows.filter((r) => !segurancaComparavel(r.b)))
    expect(reordenar(rows, 1)).toHaveLength(rows.length)
  })
})

describe('matrizes de tempo', () => {
  it('lê Uint16 little-endian por coluna e troca 65535 por Infinity', () => {
    const v = new DataView(new ArrayBuffer(2 * 3 * 2))
    ;[10, 20, 65535, 40, 50, 300].forEach((t, i) => v.setUint16(i * 2, t, true))
    expect([...coluna(v.buffer, 2, 3, 0)]).toEqual([10, 40])
    expect([...coluna(v.buffer, 2, 3, 2)]).toEqual([Infinity, 300])
    expect(() => coluna(v.buffer, 3, 3, 0)).toThrow('tamanho inesperado')
  })
  it('ônibus e metrô juntos usam o arquivo combinado, mais o metrô sozinho e a caminhada', () => {
    expect(modosDosMeios([0, 1, 4])).toEqual(['onibus_metro', 'carro', 'metro', 'pe'])
    expect(modosDosMeios([0, 2])).toEqual(['onibus', 'pe'])
    expect(modosDosMeios([1])).toEqual(['metro', 'pe'])
    expect(modosDosMeios([4])).toEqual(['carro'])
    expect(limitesAuxiliares([0])).toEqual({ pe: { max: 30 } })
    expect(limitesAuxiliares([1, 4])).toEqual({ pe: { max: 30 } })
    expect(limitesAuxiliares([0, 2])).toEqual({})
  })
  it('sem volta no modo da ida, usa a melhor volta de outro e diz qual', () => {
    const metro = { modo: 'metro' as const, ida: matriz1(20), volta: matriz1(65535) }
    const om = { modo: 'onibus_metro' as const, ida: matriz1(30), volta: matriz1(45) }
    expect(melhoresTrajetos([om, metro], 1, 1, [0])[0]![0]).toEqual({
      ida: 20,
      volta: 45,
      modo: 'metro',
      modoVolta: 'onibus_metro',
    })
    expect(melhoresTrajetos([metro], 1, 1, [0])[0]![0]).toEqual({ ida: 20, volta: Infinity, modo: 'metro' })
    // volta a pé auxiliar também respeita o limite; mais de 3 h vira sem rota
    const pe = (v: number) => ({ modo: 'pe' as const, ida: matriz1(60), volta: matriz1(v) })
    const aux = { pe: { max: 20 } }
    expect(melhoresTrajetos([metro, pe(46)], 1, 1, [0], 65535, aux)[0]![0]!.volta).toBe(Infinity)
    expect(melhoresTrajetos([metro, pe(18)], 1, 1, [0], 65535, aux)[0]![0]!.volta).toBe(18)
    expect(melhoresTrajetos([{ ...metro, ida: matriz1(476) }], 1, 1, [0])[0]![0]!.ida).toBe(Infinity)
  })
  it('caminhada auxiliar só até o limite; a volta é a do modo da ida', () => {
    // 1 bairro, 1 lugar. Ônibus: 15 min (já com o atraso do pico), volta 18. A pé: 14 de ida, 20 de volta.
    const onibus = { modo: 'onibus' as const, ida: matriz1(15), volta: matriz1(18) }
    const t = (pe: number) =>
      melhoresTrajetos([onibus, { modo: 'pe', ida: matriz1(pe), volta: matriz1(20) }], 1, 1, [0], 65535, {
        pe: { max: 15 },
      })[0]![0]!
    expect(t(14)).toEqual({ ida: 14, volta: 20, modo: 'pe' })
    expect(t(16)).toEqual({ ida: 15, volta: 18, modo: 'onibus' })
  })
  it('São Francisco → UFMG: 26 min a pé ganha dos 35 de ônibus no pico', () => {
    const onibus = { modo: 'onibus' as const, ida: matriz1(35), volta: matriz1(35) }
    const pe = { modo: 'pe' as const, ida: matriz1(26), volta: matriz1(28) }
    expect(melhoresTrajetos([onibus, pe], 1, 1, [0], 65535, limitesAuxiliares([0]))[0]![0]).toEqual({
      ida: 26,
      volta: 28,
      modo: 'pe',
    })
  })
  it('lugar que é bairro, visto do próprio bairro: tempo 0; ponto dentro do bairro mantém o tempo', () => {
    const t = { ida: 7, volta: 8, modo: 'carro' as const }
    const r = noProprioBairro(
      [
        [t, t],
        [t, t],
      ],
      [
        { tipo: 'Bairro', bairro: 1 },
        { tipo: 'Referência', bairro: 1 },
      ],
    )
    expect(r[0]).toEqual([t, t])
    expect(r[1]).toEqual([{ ida: 0, volta: 0, modo: 'carro', aqui: true }, t])
  })
})

describe('moto', () => {
  it('usa a tabela do carro com 30% menos tempo', () => {
    const carro = { modo: 'carro' as const, ida: matriz1(40), volta: matriz1(30) }
    expect(melhoresTrajetos([{ ...carro, modo: 'moto' }], 1, 1, [0])[0]![0]).toEqual({
      ida: 28,
      volta: 21,
      modo: 'moto',
    })
    expect(arquivoDe('moto')).toBe('carro')
    expect(modosDosMeios([4, 5])).toEqual(['carro', 'moto'])
  })
})

describe('busca no endereço', () => {
  it('ida e volta', () => {
    const b: Busca = {
      comprar: true,
      lugares: [3, 9],
      meios: [0, 2],
      tempo: 4,
      prioridades: [5, 1],
      preco: 2,
    }
    expect(lerBusca(escreverBusca(b, vinte), vinte)).toEqual(b)
  })
  it('dá para ler, e o link antigo abre a mesma busca', () => {
    const lugares = vinte.map((l) => (l.id === 7 ? { ...l, nome: 'Santa Efigênia' } : l))
    const b = ruim([0, [7], [0, 2], 3, [0], 7, 2])!
    const link = '#alugar&perto=santa-efigenia&de=onibus,a-pe&ate=45min&prefere=custo-beneficio&preco=2000'
    expect(escreverBusca(b, lugares)).toBe(link)
    expect(lerBusca(link, lugares)).toEqual(b)
    expect(lerBusca(link.replaceAll(',', '%2C'), lugares)).toEqual(b)
    const livre = { ...b, comprar: true, lugares: [], preco: 0 } // sem lugar e sem limite de preço
    expect(lerBusca(escreverBusca(livre, lugares), lugares)).toEqual(livre)
    for (const [de, para] of [
      ['santa-efigenia', 'nao-existe'],
      ['onibus', 'jegue'],
      ['45min', '46min'],
      ['2000', '2001'],
    ] as const)
      expect(lerBusca(link.replace(de, para), lugares)).toBeNull()
  })
  it('recusa o que não faz sentido', () => {
    expect(ruim([0, [99], [0], 3, [1], 0])).toBeNull() // lugar que não existe
    expect(ruim([0, [1], [], 3, [1], 0])).toBeNull() // sem meio
    expect(ruim([0, [1], [0], 3, [], 0])).toBeNull() // sem prioridade
    expect(ruim([0, [1, 2, 3, 4], [0], 3, [1], 0])).toBeNull() // lugares demais
    expect(ruim([0, [1], [0], 3, [6], 0, 2])).toBeNull() // prioridade que não existe mais
    expect(lerBusca('#busca=%7B', vinte)).toBeNull()
    expect(lerBusca('#sources', vinte)).toBeNull()
  })
})

describe('link antigo (antes de tirar Escolas)', () => {
  it('Escolas some e Hospitais e Parques sobem uma posição', () => {
    expect(ruim([0, [1], [0], 3, [4, 6, 1], 0])!.prioridades).toEqual([5, 1])
    expect(ruim([0, [1], [0], 3, [5], 0])!.prioridades).toEqual([4])
    expect(ruim([0, [1], [0], 3, [4], 0])).toBeNull() // só Escolas: começa do zero
  })
})

describe('sugestões', () => {
  it('ignora acento e prefere bairro e começo do nome', () => {
    expect(sugerir(lugaresFixture, 'praca')[0]!.nome).toBe('Praça Sete')
    expect(sugerir(lugaresFixture, 'est').map((l) => l.nome)).toContain('Estação Barreiro')
    expect(sugerir(lugaresFixture, 'barreiro').map((l) => l.nome)).toEqual(['Barreiro', 'Estação Barreiro'])
    expect(sugerir(lugaresFixture, 'barreiro', [6]).map((l) => l.nome)).toEqual(['Estação Barreiro'])
    expect(sugerir(lugaresFixture, '  ')).toEqual([])
  })
})
