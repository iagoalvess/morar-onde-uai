import { describe, expect, it } from 'vitest'
import { portais } from './portais.ts'

const url = (bairro: string, comprar: boolean, nome: string, valor = 0) =>
  portais(bairro, comprar, valor).find((p) => p.nome === nome)!.url

describe('portais', () => {
  it('ZAP: regra padrão, abreviação da lista do ZAP e busca de BH quando o bairro não existe lá', () => {
    expect(url('Savassi', false, 'ZAP', 3000)).toBe(
      'https://www.zapimoveis.com.br/aluguel/imoveis/mg+belo-horizonte++savassi/?precoMaximo=3000',
    )
    expect(url('Santa Efigênia', true, 'ZAP')).toBe(
      'https://www.zapimoveis.com.br/venda/imoveis/mg+belo-horizonte++sta-efigenia/',
    )
    expect(url('Jardim América', false, 'ZAP')).toContain('++jd-america/')
    expect(url('Cidade Nova', false, 'ZAP')).toContain('++cid-nova/')
    expect(url('Nova Suissa', false, 'ZAP')).toContain('++nv-suissa/')
    expect(url('Lagoa da Pampulha', false, 'ZAP')).toBe(
      'https://www.zapimoveis.com.br/aluguel/imoveis/mg+belo-horizonte/',
    )
  })

  it('Netimóveis: página do bairro pelo sitemap, grafia do portal e BH inteira quando falta', () => {
    expect(url('Savassi', false, 'Netimóveis')).toBe(
      'https://www.netimoveis.com/locacao/minas-gerais/belo-horizonte/bairros/savassi',
    )
    expect(url('Nova Suissa', true, 'Netimóveis')).toBe(
      'https://www.netimoveis.com/venda/minas-gerais/belo-horizonte/bairros/nova-suissa',
    )
    expect(url('Lagoa da Pampulha', false, 'Netimóveis')).toBe(
      'https://www.netimoveis.com/locacao/minas-gerais/belo-horizonte',
    )
  })
})
