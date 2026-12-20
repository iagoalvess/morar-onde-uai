// Links para os portais de anúncio, já com o bairro, o tipo de negócio e o preço escolhido.
// Formatos conferidos à mão em 20/12/2026 (ver o teste ao lado).
import { semAcento } from './regras.ts'

export type Portal = { nome: string; logo: string; url: string }

export function portais(bairro: string, comprar: boolean, valor: number): Portal[] {
  const slug = semAcento(bairro)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const tipo = comprar ? 'venda' : 'aluguel'
  // ZAP abrevia "Santa" e "Santo" (sta-efigenia, sto-antonio).
  // ponytail: bairros com "São", "Jardim" ou "Nova" às vezes não existem no ZAP (404); sem lista oficial deles.
  const zap = slug.replace(/^santa-/, 'sta-').replace(/^santo-/, 'sto-')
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
      url: `https://www.zapimoveis.com.br/${tipo}/imoveis/mg+belo-horizonte++${zap}/${valor ? '?precoMaximo=' + valor : ''}`,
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
      // ponytail: o endereço por bairro do Netimóveis não abre resultados; por ora, a busca de BH inteira.
      url: `https://www.netimoveis.com/${comprar ? 'venda' : 'locacao'}/minas-gerais/belo-horizonte`,
    },
  ]
}
