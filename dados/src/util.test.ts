import { describe, expect, it } from 'vitest'
import { ehHospital, nomeAtrativo, nomeHospital, nomeShopping } from './lugares.ts'
import {
  Indice,
  type Ponto,
  aneis,
  casarBairros,
  categoriaComercio,
  cnaePrincipal,
  dentro,
  grade,
  janelas,
  lerCsv,
  llParaUtm,
  nomeLimpo,
  nomeVia,
  numBr,
  quandoFeira,
  quantil,
} from './util.ts'

describe('casarBairros', () => {
  it('prefere o nome exato e só usa o nome sem prefixo quando não há ambiguidade', () => {
    const casar = casarBairros(['Paraíso', 'Vila Paraíso', 'Santo Antônio Barroquinha'])
    expect(casar('PARAISO')).toBe(0)
    expect(casar('VILA PARAISO')).toBe(1)
    expect(casar('VILA SANTO ANTONIO BARROQUINHA')).toBe(2)
    expect(casar('BAIRRO PARAISO')).toBeUndefined()
  })
})

describe('lerCsv e numBr', () => {
  it('lê CSV com ";", BOM e cabeçalho com espaços; números no formato brasileiro', () => {
    const [r] = lerCsv('\uFEFFBairro; Valor Declarado \r\nFLORESTA;305.000,00\n')
    expect(r).toEqual({ Bairro: 'FLORESTA', 'Valor Declarado': '305.000,00' })
    expect(numBr(r!['Valor Declarado'])).toBe(305000)
    expect(numBr('112,4')).toBe(112.4)
  })
})

describe('comércio pela atividade principal do alvará', () => {
  it('usa só o primeiro código do campo', () => {
    expect(cnaePrincipal('561120100 RESTAURANTES E SIMILARES , 472110200 PADARIA')).toBe('5611201')
    expect(categoriaComercio('561120100 RESTAURANTES E SIMILARES , 472110200 PADARIA')).toBe('restaurante')
    // a padaria aparece, mas como atividade secundária: não conta como padaria
    expect(categoriaComercio('702040099 CONSULTORIA , 472110200 PADARIA E CONFEITARIA')).toBeNull()
    // campo começando por vírgula: sem atividade principal
    expect(categoriaComercio('  , 477170100 COMERCIO VAREJISTA DE PRODUTOS FARMACEUTICOS')).toBeNull()
    expect(categoriaComercio(' ')).toBeNull()
    expect(categoriaComercio('561120400 BARES E OUTROS')).toBe('bar')
    expect(categoriaComercio('471130200 SUPERMERCADOS')).toBe('mercado')
  })
})

describe('nomes', () => {
  it('tira a caixa alta e a razão social, com acentos e siglas', () => {
    expect(nomeLimpo('HOSPITAL JOAO XXIII')).toBe('Hospital João XXIII')
    expect(nomeLimpo('CENTRO DE SAUDE POMPEIA')).toBe('Centro de Saúde Pompeia')
    expect(nomeLimpo('NUCLEO DE EXCELENCIA EM OFTALMOLOGIA LTDA')).toBe(
      'Núcleo de Excelência em Oftalmologia',
    )
    expect(nomeLimpo('Parque Ecológico Renato Azeredo')).toBe('Parque Ecológico Renato Azeredo')
    expect(nomeLimpo('HOSPITAL DAS CLINICAS DA UFMG')).toBe('Hospital das Clínicas da UFMG')
    expect(nomeHospital('HOSPITAL MATER DEI S/A - UNIDADE CONTORNO')).toBe('Hospital Mater Dei · Contorno')
    expect(nomeHospital('HOSPITAL ODILON BHERENS')).toBe('Hospital Odilon Behrens')
    expect(nomeLimpo('ESC ESTADUAL BARAO DE MACAUBAS')).toBe('Escola Estadual Barão de Macaúbas')
    expect(nomeLimpo('CENTRO DE FORMACAO TECNOLOGICA')).toBe('Centro de Formação Tecnológica')
    expect(nomeLimpo('Museu Da Imagem E Do Som')).toBe('Museu da Imagem e do Som')
    expect(nomeVia('AVE TERESA CRISTINA')).toBe('Avenida Teresa Cristina')
    expect(quandoFeira('QUARTA-FEIRA DE 07:00 ÀS 13:00')).toBe('Quarta-feira, das 7h às 13h')
    expect(quandoFeira('QUARTA-FEIRA DE 07:00 ÀS 15:00 E TERÇA-FEIRA DE 07:00 ÀS 15:00')).toBe(
      'Terça-feira e quarta-feira, das 7h às 15h',
    )
    expect(
      quandoFeira(
        'DOMINGO DE 07:00 ÀS 15:00 E SÁBADO DE 07:00 ÀS 15:00 E TERÇA-FEIRA E QUINTA-FEIRA DE 07:00 ÀS 15:00',
      ),
    ).toBe('Terça-feira, quinta-feira, sábado e domingo, das 7h às 15h')
    expect(quandoFeira('SÁBADO DE 07:00 ÀS 13:00 E TERÇA-FEIRA DE 16:00 ÀS 20:00')).toBe(
      'Terça-feira, das 16h às 20h; sábado, das 7h às 13h',
    )
    expect(quandoFeira('SEGUNDA-FEIRA A DOMINGO DE 07:00 ÀS 15:00')).toBe(
      'Segunda-feira a domingo, das 7h às 15h',
    )
    expect(nomeShopping('Patio_Savassi')).toBe('Pátio Savassi')
    expect(nomeShopping('Via_Brasil')).toBe('Shopping Via Brasil')
  })
  it('separa hospital de clínica e atrativo conhecido de luneta', () => {
    expect(ehHospital('HOSPITAL FELICIO ROCHO')).toBe(true)
    expect(ehHospital('HOSPITAL DIA VITORIA')).toBe(false)
    expect(ehHospital('CLINICA ORIGEN')).toBe(false)
    expect(nomeAtrativo('Mineirão - Estádio Governador Magalhães Pinto', 'ENTRETENIMENTO E LAZER')).toBe(
      'Mineirão',
    )
    expect(nomeAtrativo('Luneta - Vertedouro', 'ENTRETENIMENTO E LAZER')).toBeNull()
  })
})

describe('geometria', () => {
  const quadrado = aneis(
    'POLYGON ((0 0, 300 0, 300 300, 0 300, 0 0), (100 100, 200 100, 200 200, 100 200, 100 100))',
  )
  it('respeita buracos', () => {
    expect(dentro([50, 50], quadrado)).toBe(true)
    expect(dentro([150, 150], quadrado)).toBe(false)
  })
  it('espalha a grade só dentro do polígono', () => {
    const g = grade(quadrado, 75)
    expect(g.length).toBe(12) // 16 pontos na caixa, 4 no buraco
    expect(g.every((p) => dentro(p, quadrado))).toBe(true)
  })
  it('acha o mais próximo pelo índice, igual à força bruta', () => {
    const pts = Array.from({ length: 500 }, (_, i) => ({
      p: [(i * 7919) % 20000, (i * 104729) % 15000] as Ponto,
    }))
    const idx = new Indice(pts)
    for (const q of [
      [0, 0],
      [10000, 7000],
      [-5000, 30000],
    ] as Ponto[]) {
      const bruta = Math.min(...pts.map((o) => Math.hypot(o.p[0] - q[0], o.p[1] - q[1])))
      expect(idx.maisProximo(q)[1]).toBeCloseTo(bruta)
    }
    expect(idx.maisProximo([10000, 7000], 1)[0]).toBeNull()
  })
  it('converte lat/lon para UTM 23S', () => {
    const [e, n] = llParaUtm(-19.9192, -43.9386)
    expect(e).toBeGreaterThan(610_000)
    expect(e).toBeLessThan(612_000)
    expect(n).toBeGreaterThan(7_796_000)
    expect(n).toBeLessThan(7_798_000)
  })
})

describe('números e tempo', () => {
  it('quantil por posição', () => {
    expect(quantil([4, 1, 3, 2], 0.5)).toBe(2)
    expect(quantil([], 0.5)).toBeNull()
  })
  it('janelas de 12 meses atravessando a virada do ano', () => {
    const j = janelas('2026-10')
    expect(j.ini).toBe('2025-11')
    expect(j.u12('2026-10') && j.u12('2025-11') && !j.u12('2025-10')).toBe(true)
    expect(j.a12('2024-11') && j.a12('2025-10') && !j.a12('2025-11')).toBe(true)
  })
})
