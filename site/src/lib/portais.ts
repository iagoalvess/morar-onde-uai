// Links para os portais de anúncio, já com o bairro, o tipo de negócio e o preço escolhido.
// ponytail: endereços montados a partir do formato público de cada portal; ainda precisam de teste externo.
import { semAcento } from './regras.ts'

export type Portal = { nome: string; logo: string; url: string }

export function portais(bairro: string, comprar: boolean, valor: number): Portal[] {
  const slug = semAcento(bairro)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const tipo = comprar ? 'venda' : 'aluguel'
  const q = valor ? '?precoMaximo=' + valor : ''
  return [
    {
      nome: 'QuintoAndar',
      logo: 'quintoandar',
      url: `https://www.quintoandar.com.br/${comprar ? 'comprar' : 'alugar'}/imovel/${slug}-belo-horizonte-mg-brasil${q}`,
    },
    {
      nome: 'ZAP',
      logo: 'zap',
      url: `https://www.zapimoveis.com.br/${tipo}/imoveis/mg+belo-horizonte++${slug}/${q}`,
    },
    {
      nome: 'OLX',
      logo: 'olx',
      url: `https://www.olx.com.br/imoveis/${tipo}/estado-mg/belo-horizonte-e-regiao/belo-horizonte?q=${slug}${valor ? '&pe=' + valor : ''}`,
    },
    {
      nome: 'Netimóveis',
      logo: 'netimoveis',
      url: `https://www.netimoveis.com/${tipo}/minas-gerais/belo-horizonte/${slug}${q}`,
    },
  ]
}
