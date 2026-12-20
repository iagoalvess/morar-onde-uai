// Confere os JSONs gerados e versionados em site/public/dados/ contra o CONTRATO.md.
// Não depende de dados/brutos/: roda no CI.
import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { FIPEZAP, errosDeixandoUmDeFora } from './aluguel.ts'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'site', 'public', 'dados')
const ler = (n: string) => JSON.parse(readFileSync(join(DIR, n), 'utf8'))
// oxlint-disable-next-line typescript/no-explicit-any -- é justamente o formato que está sendo conferido
type Qualquer = any
const B: Qualquer = ler('bairros.json')
const L: Qualquer[] = ler('lugares.json')
const bairros: Qualquer[] = B.bairros

const CATS = [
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
]
const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const chaves = (o: object) => Object.keys(o).toSorted()
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const numOuNulo = (x: unknown) => x === null || num(x)

describe('bairros.json', () => {
  it('tem o formato do contrato no topo', () => {
    expect(chaves(B)).toEqual(['bairros', 'cidade', 'geradoEm', 'periodos'])
    expect(Number.isNaN(Date.parse(B.geradoEm))).toBe(false)
    expect(chaves(B.periodos)).toEqual(['aluguel', 'cadastros', 'seguranca', 'vendas'])
    expect(chaves(B.cidade)).toEqual(['aluguelK', 'densidade', 'm2Meio', 'roubosEFurtos12mPorKm2'])
    for (const v of Object.values(B.cidade)) expect(num(v)).toBe(true)
  })

  it('tem os 493 bairros, com id igual à posição', () => {
    expect(bairros).toHaveLength(493)
    bairros.forEach((b, i) => expect(b.id).toBe(i))
    expect(new Set(bairros.map((b) => b.nome)).size).toBe(493)
  })

  it('cada bairro segue o contrato', () => {
    for (const b of bairros) {
      expect(chaves(b)).toEqual(
        [
          'alagamento',
          'aluguel',
          'areaKm2',
          'centro',
          'densidade',
          'id',
          'nome',
          'perto',
          'populacao',
          'preco',
          'regional',
          'seguranca',
          'silencio',
          'svg',
        ].toSorted(),
      )
      expect(['BA', 'CS', 'LE', 'NE', 'NO', 'NT', 'OE', 'PA', 'VN']).toContain(b.regional)
      expect(b.areaKm2).toBeGreaterThan(0)
      expect(b.svg).toMatch(/^M[\d. L]+Z/)
      const [x, y] = b.centro
      expect(x >= 0 && x <= 1000 && y >= 0 && y <= 1444).toBe(true)
      expect(numOuNulo(b.populacao) && numOuNulo(b.densidade)).toBe(true)
      // aluguel em todo bairro com preço confiável; também onde há anúncios suficientes
      expect(!b.preco?.confiavel || b.aluguel !== null).toBe(true)
      const p = b.perto
      expect(chaves(p)).toEqual(
        [
          'bar2quadras',
          'centroDeSaude',
          'ciclovia',
          'cob',
          'escolasNoBairro',
          'feira',
          'linhasOnibus',
          'med',
          'moveTipo',
          'nomes',
        ].toSorted(),
      )
      expect(chaves(p.cob)).toEqual(CATS.toSorted())
      expect(chaves(p.med)).toEqual(CATS.toSorted())
      for (const k of CATS) {
        expect(p.cob[k]).toBeGreaterThanOrEqual(0)
        expect(p.cob[k]).toBeLessThanOrEqual(100)
        expect(num(p.med[k])).toBe(true)
      }
      expect(p.bar2quadras >= 0 && p.bar2quadras <= 100).toBe(true)
      expect([null, 'MOVE', 'ônibus']).toContain(p.moveTipo)
      expect(chaves(p.escolasNoBairro)).toEqual(['infantis', 'nomes', 'particulares', 'publicas'])
      expect(p.escolasNoBairro.nomes.length).toBeLessThanOrEqual(3)
      expect(Array.isArray(p.linhasOnibus)).toBe(true)
      expect(chaves(b.silencio)).toEqual(['ferroviaPerto', 'rotaDeAviao'])
    }
  })

  it('preço, aluguel, segurança, feira e alagamento, quando existem, seguem o contrato', () => {
    for (const { preco: p } of bairros.filter((b) => b.preco)) {
      expect(chaves(p)).toEqual(
        [
          'apartamentos',
          'casas',
          'confiavel',
          'm2ApartamentoMeio',
          'm2Alto',
          'm2Baixo',
          'm2CasaMeio',
          'm2Meio',
          'vendas',
        ].toSorted(),
      )
      expect(p.m2Baixo <= p.m2Meio && p.m2Meio <= p.m2Alto).toBe(true)
      expect(p.confiavel).toBe(p.vendas >= 20)
    }
    for (const { aluguel: a } of bairros.filter((b) => b.aluguel))
      expect(chaves(a)).toEqual(['m2', 'm2Alto', 'm2Baixo'])
    for (const { seguranca: s } of bairros.filter((b) => b.seguranca)) {
      expect(chaves(s)).toEqual(['furtos12m', 'furtosAno', 'porKm2', 'porPeriodo', 'roubos12m', 'roubosAno'])
      expect(s.porPeriodo).toHaveLength(4)
      expect(s.porPeriodo.reduce((t: number, v: number) => t + v, 0)).toBeLessThanOrEqual(
        s.roubos12m + s.furtos12m,
      )
    }
    for (const { perto } of bairros.filter((b) => b.perto.feira))
      expect(chaves(perto.feira)).toEqual(['nome', 'quando'])
    for (const a of bairros.flatMap((b) => b.alagamento ?? [])) expect(chaves(a)).toEqual(['ano', 'onde'])
  })

  it('tem preço confiável em pelo menos 170 bairros', () => {
    expect(bairros.filter((b) => b.preco?.confiavel).length).toBeGreaterThanOrEqual(170)
  })

  it('estima o aluguel com erro médio abaixo de 15%, deixando um bairro do FipeZAP de fora', () => {
    const pares = Object.entries(FIPEZAP.bairros).map(([nome, aluguel]) => {
      const b = bairros.find((x) => x.nome === nome)
      return { nome, aluguel, venda: b.preco.m2Meio as number }
    })
    const erros = errosDeixandoUmDeFora(pares).map((e) => Math.abs(e.erro))
    expect(erros.reduce((s, e) => s + e, 0) / erros.length).toBeLessThan(0.15)
  })

  it('fica abaixo de 2 MB', () => {
    expect(statSync(join(DIR, 'bairros.json')).size).toBeLessThan(2e6)
  })

  it('cobre o básico: segurança, população e coisas perto na maioria dos bairros', () => {
    expect(bairros.filter((b) => b.seguranca).length).toBeGreaterThan(450)
    expect(bairros.filter((b) => b.populacao !== null).length).toBeGreaterThan(450)
    expect(bairros.filter((b) => b.perto.cob.mercado > 0).length).toBeGreaterThan(400)
  })
})

describe('lugares.json', () => {
  const TIPOS = [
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

  it('começa pelos 493 bairros, na mesma ordem', () => {
    bairros.forEach((_, i) => {
      expect(L[i].id).toBe(i)
      expect(L[i].tipo).toBe('Bairro')
      expect(L[i].bairro).toBe(i)
    })
    expect(L.length).toBeGreaterThan(493 + 50)
  })

  it('segue o contrato, com ids na ordem e sem nomes repetidos', () => {
    L.forEach((l, i) => {
      expect(chaves(l)).toEqual(['bairro', 'e', 'id', 'n', 'nome', 'tipo', 'x', 'y'])
      expect(l.id).toBe(i)
      expect(TIPOS).toContain(l.tipo)
      expect(num(l.x) && num(l.y) && num(l.e) && num(l.n)).toBe(true)
      expect(l.bairro === null || (l.bairro >= 0 && l.bairro < 493)).toBe(true)
    })
    expect(new Set(L.map((l) => semAcento(l.nome))).size).toBe(L.length)
  })

  it('não tem nome em caixa alta nem razão social', () => {
    const SIGLAS =
      /^(UFMG|PUC|MG|BH|MOVE|UPA|UEMG|CEFET-MG|FUMEC|UNA|UNI-BH|IAPI|SENAI|SESC|CCBB|MRV|FEB|BDMG|II|III|XXIII|MM|EMEI|CEMEI|COPASA|CEMIG|CDI)$/
    const gritam = (nome: string) =>
      nome
        .split(/[\s()·,]+/)
        .some((p) => p.length > 2 && p === p.toUpperCase() && /\p{L}/u.test(p) && !SIGLAS.test(p))
    expect(L.map((l) => l.nome).filter(gritam)).toEqual([])
    expect(L.map((l) => l.nome).filter((n) => /\b(LTDA|S\/A|EIRELI)\b/i.test(n))).toEqual([])
  })

  it('não repete a UFMG da Pampulha como bairro e universidade', () => {
    expect(L.filter((l) => /UFMG.*Pampulha|Campus UFMG/.test(l.nome))).toHaveLength(1)
  })

  it('tem os destinos que mais aparecem na busca', () => {
    const nomes = new Set(L.map((l) => l.nome))
    expect(
      [
        'Savassi',
        'Praça Sete',
        'Rodoviária',
        'UFMG · Campus Pampulha',
        'Mineirão',
        'Aeroporto da Pampulha',
      ].filter((n) => !nomes.has(n)),
    ).toEqual([])
    expect(
      ['Universidade', 'Shopping', 'Hospital', 'Metrô', 'Estação de ônibus'].filter(
        (t) => !L.some((l) => l.tipo === t),
      ),
    ).toEqual([])
  })
})
