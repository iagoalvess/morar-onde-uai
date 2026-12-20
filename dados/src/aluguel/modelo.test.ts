// Modelo do aluguel. Usa só arquivos versionados (referências e bairros.json), não dados/brutos/: roda no CI.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { REF_ALUGUEL } from '../aluguel.ts'
import { casarBairros } from '../util.ts'
import { type Entrada, type Obs, ajustar, estimar, observacoes, resumir, tercos, validar } from './modelo.ts'

const B = JSON.parse(
  readFileSync(
    join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      '..',
      'site',
      'public',
      'dados',
      'bairros.json',
    ),
    'utf8',
  ),
)
type Bairro = {
  nome: string
  regional: string
  preco: { vendas: number; m2Meio: number; m2Baixo: number; m2Alto: number; confiavel: boolean } | null
  aluguel: { m2: number; m2Baixo: number; m2Alto: number } | null
}
const bairros = B.bairros as Bairro[]
const casar = casarBairros(bairros.map((b) => b.nome))
const ent: Entrada[] = bairros.map((b) => ({
  regional: b.regional,
  venda: b.preco && b.preco.apartamentos + b.preco.casas >= 5 ? b.preco : null,
}))
const { obs, semCasar } = observacoes(REF_ALUGUEL, casar)

describe('modelo do aluguel', () => {
  it('recupera a e b de dados sintéticos sem ruído', () => {
    const e: Entrada[] = [2000, 3000, 4000, 6000, 9000].map((m2Meio) => ({
      regional: 'CS',
      venda: { m2Meio, m2Baixo: m2Meio * 0.8, m2Alto: m2Meio * 1.25, vendas: 100 },
    }))
    const o: Obs[] = e.map((x, i) => ({
      i,
      y: Math.log(0.5 * x.venda!.m2Meio ** 0.7),
      v: 0.001,
      nAp: 50,
      faixa: null,
    }))
    expect(ajustar(o, e).b).toBeCloseTo(0.7, 2)
  })

  it('amostra grande de anúncios manda; sem venda e sem anúncio não estima', () => {
    const c = ajustar(obs, ent)
    const e: Entrada = { regional: 'NE', venda: { m2Meio: 4000, m2Baixo: 3200, m2Alto: 5000, vendas: 100 } }
    const so = estimar(c, e, undefined)!.m2
    const muitos: Obs = { i: 0, y: Math.log(so * 1.5), v: 0.0001, nAp: 300, faixa: null }
    expect(estimar(c, e, muitos)!.m2).toBeGreaterThan(so * 1.45)
    expect(estimar(c, { regional: 'NE', venda: null }, undefined)).toBeNull()
  })

  it('casa os nomes dos anúncios com os bairros da PBH', () => {
    expect(semCasar.length).toBeLessThanOrEqual(5)
    expect(obs.length).toBeGreaterThan(100)
  })

  it('erra pouco deixando um bairro de fora, também nos bairros baratos (mesma trava do gerar)', () => {
    const r = resumir(
      validar(obs, ent),
      tercos(bairros.flatMap((b) => (b.preco?.confiavel ? [b.preco.m2Meio] : []))),
    )
    expect(r.todos.medio).toBeLessThan(0.18)
    expect(r.barato.n).toBeGreaterThanOrEqual(8)
    for (const g of [r.barato, r.meio, r.caro]) expect(g.medio).toBeLessThan(0.22)
    expect(Math.abs(r.todos.vies)).toBeLessThan(0.05)
  })
})

describe('referências e saída do aluguel', () => {
  it('referências versionadas têm data, fonte e amostras plausíveis', () => {
    expect(REF_ALUGUEL.data).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(REF_ALUGUEL.anuncios.links.length).toBeGreaterThan(0)
    for (const r of Object.values(REF_ALUGUEL.anuncios.bairros))
      for (const f of [r.ap, r.casa].filter((x) => x !== undefined)) {
        expect(f.n).toBeGreaterThanOrEqual(5)
        expect(f.m2 > 5 && f.m2 < 150).toBe(true)
        expect((f.p25 ?? f.m2) <= f.m2 && f.m2 <= (f.p75 ?? f.m2)).toBe(true)
      }
  })

  it('bairros.json: faixa contém o valor; só há aluguel com vendas ou anúncios', () => {
    const comRef = new Set(obs.map((o) => o.i))
    bairros.forEach((b, i) => {
      if (!b.aluguel) return
      expect(b.aluguel.m2Baixo <= b.aluguel.m2 && b.aluguel.m2 <= b.aluguel.m2Alto).toBe(true)
      expect(Boolean(ent[i]!.venda) || comRef.has(i)).toBe(true)
    })
    expect(bairros.filter((b) => b.preco?.confiavel && !b.aluguel)).toHaveLength(0)
  })
})
