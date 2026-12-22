import { describe, expect, it } from 'vitest'
import { carregarAtraso, NIVEL_PICO } from '../tempos/transporte.ts'
import type { Leitura } from './ler.ts'
import { MedidaReal, PARAMETROS, type Tabela, calcular, fatorDe, picoDe, validar } from './onibus.ts'

// quarta, 3/2/2027 (dia útil), hora local tratada como UTC, como no feed
const t0 = Date.UTC(2027, 1, 3) / 1000
const hora = (h: number, m = 0, s = 0) => t0 + h * 3600 + m * 60 + s
const ler = (veiculo: number, linha: number, t: number, distancia: number, sentido = 1): Leitura => ({
  t,
  veiculo,
  linha,
  sentido,
  lat: -19.9,
  lon: -43.9,
  velocidade: 0,
  distancia,
})

/** Um ônibus andando `vel` m/s, com leituras a cada 60 s, das 7h às 8h30, começando em DT 500. */
const viagem = (veiculo: number, linha: number, vel: number) =>
  Array.from({ length: 90 }, (_, i) => ler(veiculo, linha, hora(7, i), 500 + vel * 60 * i))

const SUB: Record<number, string> = { 1: '100-01', 2: '200-01' }
const sublinha = (nl: number) => SUB[nl]
// a tabela das duas linhas: 8 m/s (28,8 km/h)
const tabela: Tabela = new Map([
  ['100-01|manha', { dist: 8000, tempo: 1000 }],
  ['200-01|manha', { dist: 8000, tempo: 1000 }],
])

describe('medida real', () => {
  it('pico pelo minuto do dia', () => {
    expect(picoDe(7 * 60)).toBe('manha')
    expect(picoDe(8 * 60 + 30)).toBeNull()
    expect(picoDe(17 * 60 + 10)).toBe('tarde')
  })

  it('soma distância (na escala da tabela) e tempo; ignora terminal, fora de viagem e intervalo longo', () => {
    const m = new MedidaReal(() => 100_000)
    m.adicionar([
      ler(10, 1, hora(7, 0), 100), // terminal de saída (DT < 300): o par seguinte cai fora
      ler(10, 1, hora(7, 1), 400),
      ler(10, 1, hora(7, 2), 1000), // vale: 600 m em 60 s
      ler(10, 1, hora(7, 6), 2000), // 240 s: intervalo longo, fora
      ler(10, 1, hora(7, 7), 2000, 0), // fora de viagem
    ])
    const s = m.porLinha().get('1|manha')!
    expect(s.tempo).toBe(60)
    expect(s.dist).toBeCloseTo(600 / PARAMETROS.escalaDt, 6)
    expect(m.descartados['terminal de saída']).toBe(1)
    expect(m.descartados.intervalo).toBe(1)
  })

  it('parado no fim da linha não conta; parado no meio (trânsito, ponto) conta', () => {
    const m = new MedidaReal(() => 10_000)
    m.adicionar([ler(10, 1, hora(7, 0), 9800), ler(10, 1, hora(7, 1), 9800)]) // 98% do comprimento, parado
    m.adicionar([ler(11, 1, hora(7, 0), 5000), ler(11, 1, hora(7, 1), 5000)]) // parado no meio
    expect(m.descartados['terminal de chegada']).toBe(1)
    expect(m.porLinha().get('1|manha')!.tempo).toBe(60)
  })

  it('separa veículos pares e ímpares (treino e teste)', () => {
    const m = new MedidaReal(() => 100_000)
    m.adicionar([...viagem(20, 1, 8), ...viagem(21, 1, 8)])
    expect(m.porLinha(0).get('1|manha')!.tempo).toBe(m.porLinha(1).get('1|manha')!.tempo)
  })
})

describe('fatores por linha', () => {
  // linha 1 anda 4 m/s (o dobro do tempo da tabela); linha 2, 8 m/s (o tempo da tabela). Escala do DT desfeita.
  const m = new MedidaReal(() => 100_000)
  const e = PARAMETROS.escalaDt
  for (let v = 0; v < 6; v++) m.adicionar([...viagem(100 + v, 1, 4 * e), ...viagem(200 + v, 2, 8 * e)])
  const f = calcular(m.porLinha(), tabela, sublinha)

  it('fator = tempo real ÷ tempo da tabela; a cidade é a soma de tudo', () => {
    // 6 ônibus × ~1,5 h em cada linha: muita medida, quase sem encolher para a cidade
    expect(f.linhas['100-01']!.manha!.fator).toBeGreaterThan(1.85)
    expect(f.linhas['200-01']!.manha!.fator).toBeLessThan(1.15)
    // as duas rodam o mesmo tempo real R; pela tabela, a linha 1 levaria R/2 e a 2, R: cidade = 2R ÷ 1,5R
    expect(f.cidade.manha).toBeCloseTo(4 / 3, 2)
  })

  it('linha sem medida usa o fator da cidade', () => {
    expect(fatorDe(f, '999-01', 'manha')).toBe(f.cidade.manha)
  })

  it('pouca medida puxa para a cidade', () => {
    const pouco = new MedidaReal(() => 100_000)
    pouco.adicionar(viagem(1, 1, 4 * e).slice(0, 6)) // 5 min só
    pouco.adicionar([...viagem(200, 2, 8 * e), ...viagem(202, 2, 8 * e)])
    const g = calcular(pouco.porLinha(), tabela, sublinha)
    const linha = g.linhas['100-01']!.manha!.fator
    expect(linha).toBeLessThan(2) // bruto 2, mas só 5 min medidos
    expect(linha).toBeGreaterThan(g.cidade.manha)
  })

  it('validação: o fator por linha prevê a outra metade melhor que o fator único e a tabela', () => {
    const v = validar(m, tabela, sublinha)
    expect(v.porLinha.erro).toBeLessThan(0.05)
    expect(v.porLinha.erro).toBeLessThan(v.cidade.erro)
    expect(v.porLinha.erro).toBeLessThan(v.tabela.erro)
    expect(v.tabela.vies).toBeLessThan(0) // a tabela é otimista
  })
})

describe('atraso no cálculo de rotas', () => {
  it('sem medida: o nível único para todas as linhas', () => {
    const a = carregarAtraso(new URL('file:///nao-existe/onibus.json'))
    expect(a.fator('100-01', 'manha')).toBe(NIVEL_PICO)
  })
})
