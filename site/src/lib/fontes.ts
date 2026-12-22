// Fontes em frase curta, na ficha do bairro. A página /dados tem os textos dela (Atualizacoes.tsx).
import type { BairrosJson, IndiceTempos, Modo } from './tipos.ts'

export type Fontes = ReturnType<typeof fontes>

export function fontes(periodos: BairrosJson['periodos'], indice: IndiceTempos) {
  const cad = periodos.cadastros
  const modos = Object.fromEntries(Object.entries(indice.modos).map(([m, v]) => [m, v.fonte])) as Record<
    Modo,
    string
  >
  modos.moto =
    'Os mesmos caminhos do carro, com 30% menos tempo no pico: a moto passa entre os carros no trânsito. Não inclui o tempo para estacionar.'
  return {
    preco: `Vendas registradas na Prefeitura, ${periodos.vendas}. O preço do anúncio pode ser diferente.`,
    diaADia: `Comércio com alvará na Prefeitura e feiras livres, ${cad}. O comércio informal fica de fora.`,
    silencio: `Bares e casas de show com alvará na Prefeitura, ${cad}.`,
    seguranca: `Furtos e roubos registrados pela polícia, ${periodos.seguranca}. Nem todo furto é registrado.`,
    saude: `Centros de saúde, UPAs e hospitais da Prefeitura, ${cad}.`,
    verde: `Parques e ciclovias da Prefeitura, ${cad}.`,
    alagamento: 'Áreas de alagamento mapeadas pela Defesa Civil de BH, 2019.',
    estacoes: `Estações de ônibus e metrô da Prefeitura, ${cad}.`,
    moradores: 'Censo 2022, IBGE.',
    aluguel: `Estimativa feita a partir das vendas do bairro e de anúncios de aluguel de apartamentos, ${periodos.aluguel}.`,
    modos,
  }
}
