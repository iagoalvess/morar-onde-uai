// Fontes em frase curta: aparecem sempre na ficha e em "De onde vêm os dados".
import { FOLGA_PICO } from './tempos.ts'
import type { BairrosJson, IndiceTempos, Modo } from './tipos.ts'

export type Fontes = ReturnType<typeof fontes>

export function fontes(periodos: BairrosJson['periodos'], indice: IndiceTempos) {
  const cad = periodos.cadastros
  const folga = ' Como o ônibus atrasa no trânsito, somamos uma folga de 50% ao tempo da tabela.'
  const modos = Object.fromEntries(
    Object.entries(indice.modos).map(([m, v]) => [m, v.fonte + (FOLGA_PICO[m as Modo] ? folga : '')]),
  ) as Record<Modo, string>
  return {
    preco: `Vendas registradas na Prefeitura, ${periodos.vendas}. O preço do anúncio pode ser diferente.`,
    diaADia: `Comércio com alvará na Prefeitura e feiras livres, ${cad}. O comércio informal fica de fora.`,
    silencio: `Bares e casas de show com alvará na Prefeitura, ${cad}.`,
    seguranca: `Furtos e roubos registrados pela polícia, ${periodos.seguranca}. Nem todo furto é registrado.`,
    escolas: `Escolas e creches cadastradas na Prefeitura, ${cad}. Estar perto não garante vaga.`,
    saude: `Centros de saúde, UPAs e hospitais da Prefeitura, ${cad}.`,
    verde: `Parques e ciclovias da Prefeitura, ${cad}.`,
    alagamento: 'Áreas de alagamento mapeadas pela Defesa Civil de BH, 2019.',
    estacoes: `Estações de ônibus e metrô da Prefeitura, ${cad}.`,
    moradores: 'Censo 2022, IBGE.',
    aluguel: `Estimativa feita a partir das vendas do bairro e de anúncios de aluguel de apartamentos, ${periodos.aluguel}.`,
    modos,
  }
}

/** Lista de "De onde vêm os dados": prioridades primeiro, depois o resto. */
export function referencias(F: Fontes): [string, string][] {
  const m = F.modos
  return [
    ['Custo-benefício', F.preco],
    ['Perto do dia a dia', F.diaADia],
    ['Silêncio', F.silencio],
    ['Segurança', F.seguranca],
    ['Escolas', F.escolas],
    ['Hospitais', F.saude],
    ['Parques', F.verde],
    // ônibus+metrô já cobre os dois; a pé cobre a bicicleta (mesmo mapa e relevo)
    ['Ônibus e metrô', m.onibus_metro],
    [
      'A pé, de bicicleta e de carro',
      `${m.pe} De carro: ${m.carro.replace(/^[^.]*\.\s*/, '').replace(/^./, (c) => c.toLowerCase())}`,
    ],
    ['Alagamentos', F.alagamento],
    ['Mapa e estações', F.estacoes],
    ['Moradores', F.moradores],
    ['Aluguel estimado', F.aluguel],
  ]
}
