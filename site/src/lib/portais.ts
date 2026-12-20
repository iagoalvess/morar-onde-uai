// Links para os portais de anúncio, já com o bairro, o tipo de negócio e o preço escolhido.
// Formatos conferidos à mão em 20/12/2026 (ver o teste ao lado).
import { NETIMOVEIS, ZAP } from './portais-bairros.ts'
import { semAcento } from './regras.ts'

export type Portal = { nome: string; logo: string; url: string }

export function portais(bairro: string, comprar: boolean, valor: number): Portal[] {
  const slug = semAcento(bairro)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const tipo = comprar ? 'venda' : 'aluguel'
  // Endereço do bairro em cada portal: regra padrão ou a exceção de portais-bairros.ts, tirada das listas
  // públicas dos portais (dados/src/portais.ts). null = o portal não tem o bairro: busca de BH inteira.
  // ZAP abrevia "Santa" e "Santo" (sta-efigenia, sto-antonio) e, às vezes, "São", "Jardim", "Nova"...
  const zap = bairro in ZAP ? ZAP[bairro] : slug.replace(/^santa-/, 'sta-').replace(/^santo-/, 'sto-')
  const transacaoNet = comprar ? 'venda' : 'locacao'
  const lista = NETIMOVEIS[transacaoNet]
  const net = bairro in lista ? lista[bairro] : slug
  return [
    {
      nome: 'QuintoAndar',
      logo: 'quintoandar',
      // O QuintoAndar ignora ?precoMaximo; o preço vai no caminho.
      url: `https://www.quintoandar.com.br/${comprar ? 'comprar' : 'alugar'}/imovel/${slug}-belo-horizonte-mg-brasil${valor ? `/de-500-a-${valor}-reais` : ''}`,
    },
    {
      nome: 'ZAP',
      logo: 'zap',
      url: `https://www.zapimoveis.com.br/${tipo}/imoveis/mg+belo-horizonte${zap ? '++' + zap : ''}/${valor ? '?precoMaximo=' + valor : ''}`,
    },
    {
      nome: 'OLX',
      logo: 'olx',
      // Sem página por bairro: busca pelo nome (com acento) dentro de BH.
      url: `https://www.olx.com.br/imoveis/${tipo}/estado-mg/belo-horizonte?q=${encodeURIComponent(bairro)}${valor ? '&pe=' + valor : ''}`,
    },
    {
      nome: 'Netimóveis',
      logo: 'netimoveis',
      // Formato do sitemap de bairros do Netimóveis; o portal não tem filtro de preço no endereço.
      url: `https://www.netimoveis.com/${transacaoNet}/minas-gerais/belo-horizonte${net ? '/bairros/' + net : ''}`,
    },
  ]
}
