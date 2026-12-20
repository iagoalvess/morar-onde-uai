import { format, resolveConfig } from 'prettier'
import { describe, expect, it } from 'vitest'
import { jsonPrettier } from './json.ts'

describe('JSON no formato do Prettier', () => {
  it('o Prettier do projeto não muda nada', async () => {
    const celulas = Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [
        `${600000 + i * 250}_${7790000 + i * 250}`,
        { manha: i % 3 ? 1 + i / 37 : null, tarde: 1.5, n: [1200 + i, 300, 41], v: [24.5, 12.1, null] },
      ]),
    )
    const dados = {
      geradoEm: '2027-02-10T12:00:00.000Z',
      dias: Array.from({ length: 30 }, (_, i) => `2027-02-${String(i + 1).padStart(2, '0')}`),
      grade: { epsg: 31983, lado: 250 },
      faixas: { manha: ['07:00-08:30'], tarde: ['17:00-18:30'], livre: ['10:00-15:00', '00:00-05:00'] },
      vazio: {},
      celulas,
    }
    const texto = jsonPrettier(dados)
    const opcoes = await resolveConfig(new URL('../../transito/fatores.json', import.meta.url))
    expect(await format(texto, { ...opcoes, parser: 'json', plugins: [] })).toBe(texto)
    expect(JSON.parse(texto)).toEqual(dados)
    // uma célula por linha
    expect(texto.split('\n').filter((l) => l.includes('"n": [')).length).toBe(50)
  })
})
