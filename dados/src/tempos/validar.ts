// Validação com dados reais, rodada no fim de gerar.ts: se algo sair do esperado, a geração falha.

import { Dijkstra } from './dijkstra.ts'
import type { Matrizes } from './gerar.ts'
import type { BairroTempos, LugarTempos } from './pontos.ts'
import { chaveNome } from './pontos.ts'
import { paraUtm } from './utm.ts'
import { type Grafo, Grade } from './vias.ts'

const SEM_ROTA = 65535

export interface Contexto {
  bairros: BairroTempos[]
  lugares: LugarTempos[]
  matrizes: Matrizes
  grafo: Grafo
}

export function validar({ bairros, lugares, matrizes, grafo }: Contexto): string[] {
  const linhas: string[] = []
  const falhas: string[] = []
  const nL = lugares.length
  const bairro = (nome: string) => {
    const i = bairros.findIndex((b) => chaveNome(b.nome) === chaveNome(nome))
    if (i < 0) throw new Error(`validação: bairro ${nome} não achado`)
    return i
  }
  const lugar = (nome: string) => {
    const i = lugares.findIndex((l) => chaveNome(l.nome) === chaveNome(nome))
    if (i < 0) throw new Error(`validação: lugar ${nome} não achado`)
    return i
  }
  const confere = (rotulo: string, v: number, min: number, max: number) => {
    const ok = v >= min && v <= max
    linhas.push(`${ok ? 'ok   ' : 'FALHA'} ${rotulo}: ${v} (esperado ${min}–${max})`)
    if (!ok) falhas.push(rotulo)
  }
  const t = (modo: keyof Matrizes, s: 'ida' | 'volta', b: number, l: number) => matrizes[modo][s][b * nL + l]!

  const sete = lugar('Praça Sete')
  confere('Floresta → Praça Sete, ônibus, ida (min)', t('onibus', 'ida', bairro('Floresta'), sete), 10, 20)
  // Ônibus no pico, já com o atraso medido de cada linha (o que o site mostra). Antes de dez/2026 as faixas eram
  // da tabela pura (Barreiro 30–55), mas o site somava 50% depois: mostrava 51 × 1,5 = 76 min.
  confere('Barreiro → Praça Sete, ônibus, ida (min)', t('onibus', 'ida', bairro('Barreiro'), sete), 45, 80)
  confere(
    'Praça Sete → Barreiro, ônibus, volta (min)',
    t('onibus', 'volta', bairro('Barreiro'), sete),
    45,
    85,
  )
  // Relato do autor: na linha 64, Venda Nova → UFMG leva ~60 min no pico. Aqui é a mediana dos pontos do bairro,
  // porta a porta e pelo melhor caminho (nem sempre a 64): 39 na tabela pura, 45 com o atraso medido.
  const ufmg = lugares.findIndex((l) => l.nome === 'UFMG · Campus Pampulha')
  if (ufmg >= 0)
    confere('Venda Nova → UFMG, ônibus, ida (min)', t('onibus', 'ida', bairro('Venda Nova'), ufmg), 40, 80)
  const vil = lugares.findIndex((l) => /Vilarinho/i.test(l.nome) && /metr/i.test(l.nome))
  if (vil >= 0)
    confere(
      'Santa Efigênia → Estação Vilarinho, metrô, ida (min)',
      t('metro', 'ida', bairro('Santa Efigênia'), vil),
      25,
      50,
    )

  // Savassi → Praça do Papa a pé, de ponto a ponto (referência do teste em imovel-bh: ~44 min ida, ~36 volta).
  const ponto = (lat: number, lon: number) => {
    const [e, n] = paraUtm(lat, lon)
    return new Grade(grafo.e, grafo.nn, (i) => grafo.modos.pe.principal[i] === 1).maisPerto(e, n).i
  }
  const savassi = ponto(-19.9387, -43.9347)
  const papa = ponto(-19.9533, -43.9196)
  const dj = new Dijkstra(grafo.n, grafo.modos.pe.frente.dest.length)
  const subida = Math.round(dj.rodar(grafo.modos.pe.frente, savassi)[papa]! / 60)
  const descida = Math.round(dj.rodar(grafo.modos.pe.frente, papa)[savassi]! / 60)
  confere('Savassi → Praça do Papa a pé, subindo (min)', subida, 32, 55)
  confere('Praça do Papa → Savassi a pé, descendo (min)', descida, 24, subida - 3)

  // Nenhum "sem rota" a pé entre bairros vizinhos (os primeiros lugares são os próprios bairros).
  const mesmos = bairros.every((_, i) => lugares[i]?.tipo === 'Bairro' && lugares[i].bairro === i)
  if (mesmos) {
    const vert: { b: number; e: number; n: number }[] = []
    bairros.forEach((b, i) =>
      b.poligonos.forEach((p) => p[0]!.forEach(([e, n], k) => k % 3 === 0 && vert.push({ b: i, e, n }))),
    )
    const g = new Grade(
      Float64Array.from(vert.map((v) => v.e)),
      Float64Array.from(vert.map((v) => v.n)),
      () => true,
      100,
    )
    const pares = new Set<string>()
    vert.forEach((v) => {
      for (const { i } of g.vizinhos(v.e, v.n, 25))
        if (vert[i]!.b !== v.b) pares.add(`${Math.min(v.b, vert[i]!.b)},${Math.max(v.b, vert[i]!.b)}`)
    })
    let sem = 0
    for (const p of pares) {
      const [a = 0, b = 0] = p.split(',').map(Number)
      for (const s of ['ida', 'volta'] as const)
        if (t('pe', s, a, b) === SEM_ROTA || t('pe', s, b, a) === SEM_ROTA) sem++
    }
    confere(`bairros vizinhos sem rota a pé (${pares.size} pares)`, sem, 0, 0)
  }

  // Carro: em média quase simétrico (as mãos únicas desviam um pouco em cada sentido). Com lentidão medida, manhã e
  // tarde diferem por região e para os dois lados; a mediana fora da faixa aponta erro (ex.: picos trocados). LEIAME.
  const razoes: number[] = []
  const { ida, volta } = matrizes.carro
  for (let i = 0; i < ida.length; i++)
    if (ida[i]! !== SEM_ROTA && volta[i]! !== SEM_ROTA && ida[i]! >= 10) razoes.push(ida[i]! / volta[i]!)
  razoes.sort((a, b) => a - b)
  confere('carro: mediana de ida/volta (×100)', Math.round(100 * (razoes[razoes.length >> 1] ?? 0)), 90, 110)

  // Juntos nunca é bem pior que separados.
  let pior = 0
  const om = matrizes.onibus_metro.ida
  const on = matrizes.onibus.ida
  for (let i = 0; i < om.length; i++)
    if (om[i]! !== SEM_ROTA && on[i]! !== SEM_ROTA && om[i]! > on[i]! + 2) pior++
  confere(
    'ônibus+metrô pior que só ônibus (+2 min), em ‰ das células',
    Math.round((1000 * pior) / om.length),
    0,
    5,
  )

  // Cobertura de cada modo.
  for (const [m, { ida: a }] of Object.entries(matrizes)) {
    let sem = 0
    for (const v of a) if (v === SEM_ROTA) sem++
    linhas.push(`      ${m}: ${((100 * sem) / a.length).toFixed(1)} % sem rota na ida`)
  }

  console.log(linhas.join('\n'))
  if (falhas.length) throw new Error(`validação falhou: ${falhas.join('; ')}`)
  return linhas
}
