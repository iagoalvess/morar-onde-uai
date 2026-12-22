// Testes dos algoritmos com fixtures pequenas (sem downloads). As validações com dados reais ficam em validar.ts.

import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { Dijkstra } from './dijkstra.ts'
import { SEM_ROTA, carregarFatores, fonteCarro, minutos, porBairro } from './gerar.ts'
import { Pb } from './pbf.ts'
import { amostrar, dentro, lerWkt } from './pontos.ts'
import { type Rede, Raptor, mediana } from './raptor.ts'
import { type Relevo, altitude, preencher } from './relevo.ts'
import {
  ESTACOES_L1,
  METRO,
  ESTACOES_L2,
  lista,
  semUltrapassagem,
  servicosDoDia,
  tempoAcumuladoMetro,
  tempoAcumuladoL2,
} from './transporte.ts'
import { deUtm, paraUtm } from './utm.ts'
import { csr, montarGrafo, regras, velBici, velPe } from './vias.ts'
import { textoNoZip } from './zip.ts'

describe('utm', () => {
  it('Praça Sete cai onde a PBH diz (±30 m) e ida e volta batem', () => {
    const [e, n] = paraUtm(-19.9192, -43.9386)
    expect(Math.abs(e - 611089)).toBeLessThan(30)
    expect(Math.abs(n - 7797109)).toBeLessThan(30)
    const [lat, lon] = deUtm(e, n)
    expect(lat).toBeCloseTo(-19.9192, 7)
    expect(lon).toBeCloseTo(-43.9386, 7)
  })
})

describe('protobuf', () => {
  it('lê varint, zigzag e pula campo com tamanho', () => {
    const pb = new Pb(Uint8Array.from([0xac, 0x02, 0x03, 0x03, 9, 9, 9, 0x05]))
    expect(pb.uv()).toBe(300)
    expect(pb.sv()).toBe(-2)
    pb.pular(2) // tamanho 3: pula 9 9 9
    expect(pb.sv()).toBe(-3)
    expect(pb.acabou).toBe(true)
  })
})

describe('zip', () => {
  it('lê um arquivo comprimido pelo Central Directory', async () => {
    const nome = Buffer.from('a/stops.txt')
    const dados = Buffer.from('stop_id,stop_name\n1,Praça Sete\n')
    const comp = deflateRawSync(dados)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(comp.length, 18)
    local.writeUInt32LE(dados.length, 22)
    local.writeUInt16LE(nome.length, 26)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(8, 10)
    cd.writeUInt32LE(comp.length, 20)
    cd.writeUInt32LE(dados.length, 24)
    cd.writeUInt16LE(nome.length, 28)
    cd.writeUInt32LE(0, 42)
    const posCd = 30 + nome.length + comp.length
    const fim = Buffer.alloc(22)
    fim.writeUInt32LE(0x06054b50, 0)
    fim.writeUInt16LE(1, 8)
    fim.writeUInt16LE(1, 10)
    fim.writeUInt32LE(46 + nome.length, 12)
    fim.writeUInt32LE(posCd, 16)
    const arq = join(mkdtempSync(join(tmpdir(), 'zip-')), 't.zip')
    writeFileSync(arq, Buffer.concat([local, nome, comp, cd, nome, fim]))
    expect(await textoNoZip(arq, 'stops.txt')).toBe(dados.toString())
  })
})

describe('relevo', () => {
  it('entre duas curvas a interpolação é uma rampa', () => {
    const w = 101
    const h = 60
    const z = new Float32Array(w * h)
    const fixo = new Uint8Array(w * h)
    for (let j = 0; j < h; j++) {
      fixo[j * w] = 1
      fixo[j * w + w - 1] = 1
      z[j * w + w - 1] = 100
    }
    preencher(z, fixo, w, h)
    // até 1 % do desnível de erro (a restrição para a grade grossa desloca as curvas em meia célula)
    expect(Math.abs(z[30 * w + 50]! - 50)).toBeLessThan(1)
    expect(Math.abs(z[30 * w + 25]! - 25)).toBeLessThan(1)
  })
})

describe('velocidades', () => {
  it('a pé: Tobler, ~5 km/h no plano, subir é mais lento que descer', () => {
    expect(velPe(0) * 3.6).toBeCloseTo(5.04, 1)
    expect(velPe(0.1)).toBeLessThan(velPe(-0.1))
  })
  it('bicicleta: 22 km/h no plano, devagar na subida, 30 km/h no máximo na descida', () => {
    expect(velBici(0) * 3.6).toBeCloseTo(22, 0)
    expect(velBici(0.08) * 3.6).toBeLessThan(8)
    expect(velBici(-0.15) * 3.6).toBeCloseTo(30, 5)
  })
  it('regras: escada sem bicicleta, expressa sem pedestre, mão única', () => {
    expect(regras({ highway: 'steps' })?.bici).toBe(false)
    expect(regras({ highway: 'motorway' })?.pe).toBe(false)
    expect(regras({ highway: 'residential', oneway: 'yes' })?.mao).toBe(1)
    expect(regras({ highway: 'residential', access: 'private' })?.carro).toBe(0)
  })
})

/** Rampa de 10 % subindo para o norte. */
const rampa: Relevo = {
  e0: 0,
  n0: 1000,
  passo: 10,
  w: 101,
  h: 101,
  z: Float32Array.from({ length: 101 * 101 }, (_, k) => 0.1 * (1000 - Math.floor(k / 101) * 10)),
}

describe('grafo de vias', () => {
  // Dois caminhos de 0 (sul) a 2 (norte, 200 m acima no mapa): uma rua de mão dupla (0-1-2) e uma de mão única
  // para o norte (0-3-2), um pouco a leste.
  const nos = {
    ids: [10, 11, 12, 13],
    e: Float64Array.from([500, 500, 500, 520]),
    n: Float64Array.from([300, 400, 500, 400]),
  }
  const g = montarGrafo(
    nos,
    [
      { tags: { highway: 'residential' }, refs: [10, 11, 12] },
      { tags: { highway: 'residential', oneway: 'yes' }, refs: [10, 13, 12] },
    ],
    rampa,
    [500, 300],
  )
  const dj = new Dijkstra(g.n, 20)
  const t = (m: 'pe' | 'bicicleta' | 'carro', a: number, b: number) => dj.rodar(g.modos[m].frente, a)[b]!
  it('altitude bilinear', () => expect(altitude(rampa, 500, 400)).toBeCloseTo(40, 5))
  it('a pé, subir leva mais tempo que descer', () =>
    expect(t('pe', 0, 2)).toBeGreaterThan(t('pe', 2, 0) * 1.2))
  it('carro em mão dupla é simétrico', () => expect(t('carro', 0, 1)).toBeCloseTo(t('carro', 1, 0), 6))
  it('carro respeita a mão única', () => {
    const ida = dj.rodar(g.modos.carro.frente, 0)[3]!
    expect(Number.isFinite(ida)).toBe(true)
    // de 3 não dá para voltar a 0 pela mão única: tem de seguir até 2 e descer pela rua de mão dupla
    const { ini, dest } = g.modos.carro.frente
    expect(Array.from(dest.subarray(ini[3], ini[4]))).toEqual([2])
    expect(dj.rodar(g.modos.carro.frente, 3)[0]).toBeCloseTo(t('carro', 3, 2) + t('carro', 2, 0), 3)
  })
  it('bicicleta na contramão vai empurrada (tempo de quem anda)', () => {
    const contramao = dj.rodar(g.modos.bicicleta.frente, 3)[0]!
    const aPe = dj.rodar(g.modos.pe.frente, 3)[0]!
    expect(contramao).toBeCloseTo(aPe, 3)
  })
  it('arestas invertidas dão o tempo até o destino', () => {
    expect(dj.rodar(g.modos.pe.contra, 2)[0]).toBeCloseTo(t('pe', 0, 2), 3)
  })
})

describe('carro com lentidão medida (fatores.json)', () => {
  // Rua residencial de mão dupla (padrão: 25 km/h × 0,6 = 15 km/h no pico), em dois trechos de 100 m:
  // 0→1 na célula "0_0" (manhã ×2, tarde null) e 2→3 numa célula que não está no arquivo.
  // A célula típica (mediana) tem fator 1: a 0_0 é 2× mais lenta que ela; com 90 trechos, o ajuste é
  // 1 + 90/(90+60) × (1/2 − 1) = 0,7.
  const fatores = carregarFatores(new URL('./fixture-fatores.json', import.meta.url))!
  const nos = {
    ids: [1, 2, 3, 4],
    e: Float64Array.from([100, 100, 100, 100]),
    n: Float64Array.from([100, 200, 600, 700]),
  }
  const g = montarGrafo(
    nos,
    [
      { tags: { highway: 'residential' }, refs: [1, 2] },
      { tags: { highway: 'residential' }, refs: [3, 4] },
    ],
    null,
    [100, 100],
    fatores,
  )
  const dj = new Dijkstra(g.n, 8)
  // ida: arestas invertidas (pico da manhã); volta: para frente (pico da tarde)
  const ida = (a: number, b: number) => dj.rodar(g.modos.carro.contra, b)[a]!
  const volta = (a: number, b: number) => dj.rodar(g.modos.carro.frente, a)[b]!
  const padrao = 100 / (15 / 3.6)
  it('célula mais lenta que a típica de manhã: ida mais lenta que a volta', () => {
    expect(ida(0, 1)).toBeCloseTo(100 / ((15 * 0.7) / 3.6), 3) // 10,5 km/h
    expect(volta(0, 1)).toBeCloseTo(padrao, 3) // tarde null → padrão
    expect(ida(0, 1)).toBeGreaterThan(volta(0, 1))
  })
  it('célula ausente: vale o padrão nos dois sentidos', () => {
    expect(ida(2, 3)).toBeCloseTo(padrao, 3)
    expect(volta(2, 3)).toBeCloseTo(padrao, 3)
  })
  it('a fonte diz de onde veio a lentidão', () => {
    expect(fonteCarro(fatores)).toContain(
      'posição dos ônibus, publicada pela Prefeitura de BH, semana de 01/02/2027',
    )
    expect(fonteCarro({ ...fatores, celulas: {} })).not.toContain('posição dos ônibus')
    expect(fonteCarro(null)).toBe(fonteCarro({ ...fatores, celulas: {} }))
  })
})

describe('dijkstra', () => {
  it('acha o caminho mais barato', () => {
    const adj = csr(4, [0, 0, 1, 2], [1, 2, 3, 3], [1, 5, 1, 1])
    expect(Array.from(new Dijkstra(4, 4).rodar(adj, 0))).toEqual([0, 1, 5, 2])
  })
})

const h = (hh: number, mm: number) => hh * 3600 + mm * 60
const viagem = (a: number, b: number) => ({ paradas: [0, 1], partida: [a, b], chegada: [a, b], tipo: 1 })

/** Rede mínima: paradas A=0, B=1, C=2; rota 0 A→B, rota 1 B→C. */
function redeTeste(): Rede {
  const rotas = [
    {
      paradas: [0, 1],
      viagens: [
        [h(7, 5), h(7, 15)],
        [h(7, 25), h(7, 35)],
      ],
    },
    {
      paradas: [1, 2],
      viagens: [
        [h(7, 20), h(7, 25)],
        [h(7, 40), h(7, 45)],
      ],
    },
  ]
  const tempos = rotas.flatMap((r) => r.viagens.flat())
  const porParada: [number, number][][] = [
    [[0, 0]],
    [
      [0, 1],
      [1, 0],
    ],
    [[1, 1]],
  ]
  const pr = lista(porParada)
  const vazio = lista([[], [], []])
  const acesso = lista([[[0, 60]]])
  const destino = lista([[[2, 0]]])
  return {
    nParadas: 3,
    nRotas: 2,
    rotaIni: Int32Array.from([0, 2, 4]),
    rotaParadas: Int32Array.from([0, 1, 1, 2]),
    rotaViagens: Int32Array.from([2, 2]),
    rotaTempoIni: Int32Array.from([0, 4]),
    rotaTipo: Uint8Array.from([1, 2]),
    chegada: Int32Array.from(tempos),
    partida: Int32Array.from(tempos),
    paradaRotasIni: pr.ini,
    paradaRotas: pr.a,
    paradaPos: pr.b,
    transfIni: vazio.ini,
    transfDest: vazio.a,
    transfTempo: vazio.b,
    pontoIni: acesso.ini,
    pontoParada: acesso.a,
    pontoTempo: acesso.b,
    lugarIni: destino.ini,
    lugarParada: destino.a,
    lugarTempo: destino.b,

    partidasIda: [h(7, 0), h(7, 10)],
    partidasVolta: [],
    maxViagens: 3,
  }
}

describe('raptor', () => {
  it('baldeação e espera entram no tempo; saídas mais tarde reaproveitam rótulos', () => {
    const R = redeTeste()
    const chegadas: Record<number, number> = {}
    new Raptor(R).rodar([[0, 60]], R.partidasIda, 3, (t, melhor) => (chegadas[t] = melhor[2]! - t))
    expect(chegadas[7 * 3600]! / 60).toBe(25) // sai 7h00, ônibus 7h05, baldeia 7h20, chega 7h25
    expect(chegadas[7 * 3600 + 600]! / 60).toBe(35) // sai 7h10, perde o das 7h05: 7h25 → 7h40 → 7h45
  })
  it('modo sem a segunda rota não chega', () => {
    const R = redeTeste()
    let c = 0
    new Raptor(R).rodar([[0, 60]], [7 * 3600], 1, (_, melhor) => (c = melhor[2]!))
    expect(c).toBeGreaterThan(1e8)
  })
  it('chegar à parada só andando não conta: tabela de transporte exige ao menos uma viagem', () => {
    const R = redeTeste()
    let c = 0
    // a pé direto até a parada 2 (1 min) e até a 0: vale o trajeto de ônibus, não a caminhada
    new Raptor(R).rodar(
      [
        [2, 60],
        [0, 60],
      ],
      [7 * 3600],
      3,
      (t, chegada) => (c = chegada[2]! - t),
    )
    expect(c / 60).toBe(25)
    new Raptor(R).rodar([[2, 60]], [7 * 3600], 3, (_, chegada) => (c = chegada[2]!))
    expect(c).toBeGreaterThan(1e8)
  })
  it('viagens que se ultrapassam viram rotas separadas', () => {
    expect(semUltrapassagem([viagem(0, 100), viagem(10, 50), viagem(20, 120)]).length).toBe(2)
  })
})

describe('mediana e minutos', () => {
  it('mediana trata sem rota', () => {
    expect(mediana([1, 2, 3, Infinity])).toBe(2.5)
    expect(mediana([1, 2, Infinity, Infinity])).toBe(2)
    expect(mediana([1, Infinity, Infinity])).toBe(Infinity)
  })
  it('bairro = mediana dos pontos, em minutos; sem rota vira 65535', () => {
    const m = porBairro([[0, 1, 2], [3]], 1, (p) => [600, 660, 6000, Infinity][p]!)
    expect(Array.from(m)).toEqual([11, SEM_ROTA])
    expect(minutos(29.9)).toBe(0)
  })
})

describe('pontos dos bairros', () => {
  const wkt =
    'MULTIPOLYGON (((0 0, 1000 0, 1000 1000, 0 1000, 0 0), (400 400, 600 400, 600 600, 400 600, 400 400)), ((2000 0, 2010 0, 2010 10, 2000 10, 2000 0)))'
  const pol = lerWkt(wkt)
  it('lê multipolígono com buraco', () => {
    expect(pol.length).toBe(2)
    expect(pol[0]!.length).toBe(2)
    expect(dentro(pol, 100, 100)).toBe(true)
    expect(dentro(pol, 500, 500)).toBe(false)
    expect(dentro(pol, 2005, 5)).toBe(true)
  })
  it('até 8 pontos distintos dentro do bairro; bairro pequeno ganha menos', () => {
    const ps = amostrar(pol, 0.96)
    expect(ps.length).toBe(8)
    expect(new Set(ps.map((p) => p.join())).size).toBe(8)
    for (const [e, n] of ps) expect(dentro(pol, e, n)).toBe(true)
    expect(amostrar(pol, 0.04).length).toBe(1)
  })
})

describe('calendário e metrô', () => {
  it('serviços de dia útil, menos os cancelados no dia', () => {
    const cal = [
      { service_id: 'U', wednesday: '1', start_date: '20240101', end_date: '20301231' },
      { service_id: 'D', wednesday: '0', start_date: '20240101', end_date: '20301231' },
    ]
    expect([...servicosDoDia(cal, [], '20261223')]).toEqual(['U'])
    expect([
      ...servicosDoDia(cal, [{ service_id: 'U', date: '20261223', exception_type: '2' }], '20261223'),
    ]).toEqual([])
  })
  it('tempos do metrô batem com os oficiais nas pontas e na Central', () => {
    const est = ESTACOES_L1.map((nome, i) => ({ nome, e: i * 1000, n: 0 }))
    const t = tempoAcumuladoMetro(est)
    expect(t[ESTACOES_L1.indexOf('ELDORADO')]).toBe(METRO.novoEldorado)
    expect(t[ESTACOES_L1.indexOf('CENTRAL')]).toBeCloseTo(METRO.novoEldorado + METRO.eldoradoCentral, 6)
    expect(t.at(-1)).toBeCloseTo(METRO.novoEldorado + METRO.eldoradoCentral + METRO.centralVilarinho, 6)
  })
  it('linha 2 anda na velocidade média do Eldorado → Central', () => {
    const l1 = ESTACOES_L1.map((nome, i) => ({ nome, e: i * 1000, n: 0 }))
    const vel =
      (1000 * (ESTACOES_L1.indexOf('CENTRAL') - ESTACOES_L1.indexOf('ELDORADO'))) / METRO.eldoradoCentral
    const l2 = ESTACOES_L2.map((nome, i) => ({ nome, e: 0, n: i * 900 }))
    expect(tempoAcumuladoL2(l2, l1)).toEqual([0, 900 / vel])
    expect(ESTACOES_L1).toContain(ESTACOES_L2[0]) // Nova Suíça: baldeação entre as linhas
  })
})
