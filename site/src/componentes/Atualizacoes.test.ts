import { describe, expect, it } from 'vitest'
import { bairrosFixture, indiceFixture, lugaresFixture } from '../fixtures.ts'
import { fontes } from '../lib/fontes.ts'
import { itens } from './Atualizacoes.tsx'

const dados = { bairros: bairrosFixture, lugares: lugaresFixture, indice: indiceFixture, exemplo: true }
const gerado = Date.parse(bairrosFixture.geradoEm)
const F = fontes(bairrosFixture.periodos, indiceFixture)
const estados = (dias: number) => itens(dados, F, gerado + dias * 864e5).map(([, , e]) => e)

describe('estado das atualizações', () => {
  it('fica em dia até 45 dias depois da geração e atrasa depois', () => {
    expect(estados(45).filter((e) => e === 'ok')).toHaveLength(10)
    expect(estados(46)).not.toContain('ok')
    expect(estados(46).filter((e) => e === 'atrasado')).toHaveLength(10)
  })

  it('fontes fixas e o trânsito não atrasam', () => {
    expect(estados(400).slice(-3)).toEqual(['fixa', 'fixa', 'coleta'])
  })
})
