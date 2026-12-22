import { describe, expect, it } from 'vitest'
import { chaveDoMinuto, ehDiaUtil, ehHoraDeGravar, emBrasilia, feriados, pascoa } from './calendario.ts'

/** Instante a partir da hora de Brasília. */
const brt = (ano: number, mes: number, dia: number, hora: number, minuto = 0) =>
  Date.UTC(ano, mes - 1, dia, hora + 3, minuto)

describe('calendário', () => {
  it('Páscoa', () => {
    expect(pascoa(2026)).toEqual([4, 5])
    expect(pascoa(2027)).toEqual([3, 28])
    expect(pascoa(2028)).toEqual([4, 16])
  })

  it('feriados móveis e de BH', () => {
    const f = feriados(2027)
    expect(f.has('2027-02-08')).toBe(true) // segunda de Carnaval
    expect(f.has('2027-02-09')).toBe(true) // terça
    expect(f.has('2027-02-10')).toBe(true) // Quarta de Cinzas
    expect(f.has('2027-03-26')).toBe(true) // Sexta Santa
    expect(f.has('2027-05-27')).toBe(true) // Corpus Christi
    expect(f.has('2027-12-08')).toBe(true) // Imaculada Conceição
    expect(f.has('2027-02-11')).toBe(false)
  })

  it('hora de Brasília', () => {
    expect(emBrasilia(Date.UTC(2027, 0, 5, 2, 30))).toMatchObject({
      ano: 2027,
      mes: 1,
      dia: 4,
      hora: 23,
      minuto: 30,
    })
  })

  it('dia útil', () => {
    expect(ehDiaUtil({ ano: 2027, mes: 1, dia: 4, diaDaSemana: 1 })).toBe(true)
    expect(ehDiaUtil({ ano: 2027, mes: 1, dia: 1, diaDaSemana: 5 })).toBe(false) // 1º de janeiro
    expect(ehDiaUtil({ ano: 2027, mes: 1, dia: 2, diaDaSemana: 6 })).toBe(false)
  })

  it('grava só nos dias úteis de 1 a 7, das 6h às 20h', () => {
    // fevereiro de 2027: dia 1 é segunda
    expect(ehHoraDeGravar(brt(2027, 2, 1, 7, 15))).toBe(true)
    expect(ehHoraDeGravar(brt(2027, 2, 5, 19, 59))).toBe(true)
    expect(ehHoraDeGravar(brt(2027, 2, 1, 6, 0))).toBe(true)
    expect(ehHoraDeGravar(brt(2027, 2, 1, 5, 59))).toBe(false)
    expect(ehHoraDeGravar(brt(2027, 2, 1, 20, 0))).toBe(false)
    expect(ehHoraDeGravar(brt(2027, 2, 6, 10))).toBe(false) // sábado
    expect(ehHoraDeGravar(brt(2027, 2, 8, 10))).toBe(false) // dia 8 (e Carnaval)
    expect(ehHoraDeGravar(brt(2027, 9, 7, 10))).toBe(false) // 7 de setembro, terça
    expect(ehHoraDeGravar(brt(2027, 9, 6, 10))).toBe(true)
  })

  it('grava também nos dias extras (21–22/12/2026), e não no dia 23', () => {
    expect(ehHoraDeGravar(brt(2026, 12, 21, 17, 30))).toBe(true)
    expect(ehHoraDeGravar(brt(2026, 12, 22, 7, 0))).toBe(true)
    expect(ehHoraDeGravar(brt(2026, 12, 22, 20, 0))).toBe(false)
    expect(ehHoraDeGravar(brt(2026, 12, 23, 10))).toBe(false)
  })

  it('cada mês tem até 5 dias de gravação', () => {
    for (let mes = 1; mes <= 12; mes++) {
      let dias = 0
      for (let dia = 1; dia <= 7; dia++) if (ehHoraDeGravar(brt(2027, mes, dia, 12))) dias++
      expect(dias).toBeGreaterThanOrEqual(3)
      expect(dias).toBeLessThanOrEqual(5)
    }
  })

  it('a janela do cron (UTC) cobre a janela do código', () => {
    // cron "* 9-22 1-7 * *": de 9h a 22h59 UTC dos dias 1 a 7
    // quarta, 3/2/2027
    const horas = Array.from({ length: 24 }, (_, h) => h)
    const gravadas = horas.filter((h) => ehHoraDeGravar(Date.UTC(2027, 1, 3, h, 30)))
    expect(gravadas).toEqual(horas.filter((h) => h >= 9 && h <= 22))
  })

  it('chave por minuto, na hora de Brasília', () => {
    expect(chaveDoMinuto(brt(2027, 2, 1, 7, 5))).toBe('2027/02/01/07/05.csv.gz')
  })
})
