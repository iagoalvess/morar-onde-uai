// Frases da ficha do bairro. Cada parágrafo é um texto simples; **assim** vira negrito.
import { type Busca, limite } from './busca.ts'
import { type Fontes } from './fontes.ts'
import { METROS, segurancaComparavel, type Linha } from './regras.ts'
import type { BairrosJson, Modo } from './tipos.ts'

export const dinheiro = (n: number) => 'R$\u00a0' + Math.round(n).toLocaleString('pt-BR')
export const mil = (n: number) =>
  n >= 1e6
    ? 'R$\u00a0' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' milhão'
    : 'R$\u00a0' + Math.round(n / 1000).toLocaleString('pt-BR') + ' mil'

/** "nenhuma venda", "1 venda", "1.234 vendas". */
export const pl = (n: number, um: string, varios: string, nenhum?: string) =>
  n === 0 ? (nenhum ?? 'nenhum ' + um) : n === 1 ? '1 ' + um : n.toLocaleString('pt-BR') + ' ' + varios

/** "a", "a e b", "a, b e c". */
export const lista = (xs: (string | null | undefined)[]) => {
  const v = xs.filter((x): x is string => !!x)
  return v.length > 1 ? v.slice(0, -1).join(', ') + ' e ' + v.at(-1) : (v[0] ?? '')
}

export const nivel = (c: number) =>
  c >= 90
    ? 'Em quase todo o bairro'
    : c >= 60
      ? 'Na maior parte do bairro'
      : c >= 30
        ? 'Em parte do bairro'
        : 'Em uma pequena parte do bairro'

export const distancia = (m: number) =>
  m < 1000
    ? 'cerca de ' + Math.round(m / 100) * 100 + ' m'
    : 'cerca de ' + (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km'

const COMO: Record<Modo, string> = {
  onibus: 'de ônibus',
  metro: 'de metrô',
  onibus_metro: 'de ônibus e metrô',
  pe: 'a pé',
  bicicleta: 'de bicicleta',
  carro: 'de carro',
  moto: 'de moto',
}

/** "das 7h às 12h" no lugar de "de 07:00 às 12:00". */
const quando = (q: string) =>
  q.toLowerCase().replace(/ de (\d\d):00 às (\d\d):00/g, (_, a, b) => ', das ' + +a + 'h às ' + +b + 'h')

export type Bloco = { titulo: string; texto: string[]; fonte: string | null }

export type Contexto = {
  busca: Busca
  cidade: BairrosJson['cidade']
  lugares: string[] // nomes dos lugares escolhidos, na ordem
  fontes: Fontes
  /** Densidade do bairro típico (mediana). A média da cidade conta matas, campus e lagoa e deixa quase todo bairro "mais cheio". */
  densidadeTipica: number
}

/** Mediana da densidade dos bairros com moradores. */
export const densidadeTipica = (bairros: { densidade?: number | null }[]) => {
  const v = bairros
    .map((b) => b.densidade ?? 0)
    .filter((d) => d > 0)
    .toSorted((a, z) => a - z)
  return v[Math.floor(v.length / 2)] ?? 0
}

/** Estação a mais que isso não ajuda quem mora no bairro: a linha sai da ficha. */
const ESTACAO_LONGE = 3000

/** Linha curta de números do cartão e da ficha: tempos e preço. */
export function resumo(r: Linha, { busca, lugares }: Contexto): string[] {
  const valor = limite(busca)
  const t = r.trajetos.map((x, j) =>
    x.aqui ? `${lugares[j]} **é este bairro**` : `**${x.ida} min** até ${lugares[j]}`,
  )
  if (r.cabe) t.push(`**~${r.cabe} m²** com ${dinheiro(valor)}${busca.comprar ? '' : ' por mês'}`)
  else if (r.total && busca.comprar && r.b.preco) t.push(`**${dinheiro(r.b.preco.m2Meio)}** o m²`)
  else if (r.total) t.push(`**${dinheiro(r.total)}** por mês para ${METROS} m²`)
  return t
}

export function blocos(r: Linha, ctx: Contexto): Bloco[] {
  const { busca, cidade, lugares, fontes: F, densidadeTipica: tipica } = ctx
  const { b, cabe, total } = r
  const p = b.preco
  const s = b.seguranca
  const P = b.perto
  const valor = limite(busca)

  const trajetos: Bloco = {
    titulo: 'Trajetos',
    texto: r.trajetos.length
      ? r.trajetos.map((t, j) =>
          t.ida === Infinity
            ? `Não encontramos um trajeto até ${lugares[j]}.`
            : t.aqui
              ? `${lugares[j]} é este bairro, um dos lugares que você escolheu.`
              : `**${t.ida} min** até ${lugares[j]}, ${COMO[t.modo]}.` +
                (t.volta !== Infinity && (t.modoVolta || Math.abs(t.volta - t.ida) > 2)
                  ? ` Na volta, ${t.volta} min${t.modoVolta ? `, ${COMO[t.modoVolta]}` : ''}.`
                  : ''),
        )
      : ['Você pulou a escolha dos lugares.'],
    fonte: [...new Set(r.trajetos.filter((t) => !t.aqui).map((t) => F.modos[t.modo]))].join(' ') || null,
  }

  const aluguel: Bloco = {
    titulo: 'Aluguel estimado',
    texto:
      b.aluguel && total
        ? [
            ...(cabe ? [`Com ${dinheiro(valor)} por mês, dá para alugar cerca de **${cabe} m²** aqui.`] : []),
            `Um apartamento de ${METROS} m² costuma sair por volta de ${cabe ? dinheiro(total) : `**${dinheiro(total)}**`} por mês.`,
            `Dependendo da rua e do prédio, de ${dinheiro(b.aluguel.m2Baixo * METROS)} a ${dinheiro(b.aluguel.m2Alto * METROS)}.`,
          ]
        : ['Não há vendas nem anúncios suficientes aqui para estimar o aluguel.'],
    fonte: F.aluguel,
  }

  const outros = p ? p.vendas - p.apartamentos - p.casas : 0
  const venda: Bloco = {
    titulo: 'Preço de venda',
    texto: !p
      ? ['Não há vendas registradas aqui no último ano.']
      : !p.confiavel
        ? [
            `Houve só ${pl(p.vendas, 'venda', 'vendas', 'nenhuma venda')} no último ano, pouco para estimar o preço.`,
          ]
        : [
            ...(cabe ? [`Com ${dinheiro(valor)}, dá para comprar cerca de **${cabe} m²** aqui.`] : []),
            `Um imóvel de ${METROS} m² costuma ser vendido por volta de **${mil(p.m2Meio * METROS)}**.`,
            `Metade das vendas ficou entre ${dinheiro(p.m2Baixo)} e ${dinheiro(p.m2Alto)} o m².`,
            ...(p.m2ApartamentoMeio && p.m2CasaMeio
              ? [
                  `Apartamentos saem por volta de ${dinheiro(p.m2ApartamentoMeio)} o m², e casas, ${dinheiro(p.m2CasaMeio)}.`,
                ]
              : []),
            `No último ano, foram ${pl(p.vendas, 'venda', 'vendas', 'nenhuma venda')}: ` +
              lista([
                pl(p.apartamentos, 'apartamento', 'apartamentos'),
                pl(p.casas, 'casa', 'casas', 'nenhuma casa'),
                outros > 0
                  ? pl(outros, 'de outro tipo', 'de outros tipos') + ' (lojas, salas, terrenos)'
                  : null,
              ]) +
              '.',
          ],
    fonte: F.preco,
  }

  let seguranca: string[] = ['Não temos informação de segurança para este bairro.']
  if (s) {
    const antes = s.roubosAno + s.furtosAno
    const agora = s.roubos12m + s.furtos12m
    const pct = antes ? Math.round((100 * (agora - antes)) / antes) : 0
    const pico = Math.max(...s.porPeriodo)
    seguranca = [
      !segurancaComparavel(b)
        ? 'Há poucos registros aqui para comparar com a média de BH. Em vilas e áreas pequenas, a polícia costuma anotar o nome do bairro vizinho.'
        : s.porKm2 < cidade.roubosEFurtos12mPorKm2
          ? 'Há menos furtos e roubos aqui do que na média de BH, considerando o tamanho do bairro.'
          : 'Há mais furtos e roubos aqui do que na média de BH, considerando o tamanho do bairro.',
      `No último ano, a polícia registrou ${lista([s.furtos12m ? pl(s.furtos12m, 'furto', 'furtos') : null, s.roubos12m ? pl(s.roubos12m, 'roubo', 'roubos') : null]) || 'nenhum furto ou roubo'}, ` +
        // com poucos registros a porcentagem engana (de 1 para 2 é +100%): vai o número do ano anterior
        (antes < 20 || agora < 20
          ? `contra ${antes ? antes.toLocaleString('pt-BR') : 'nenhum'} no ano anterior.`
          : Math.abs(pct) <= 5
            ? 'quase o mesmo que no ano anterior.'
            : `${Math.abs(pct)}% ${pct > 0 ? 'mais' : 'menos'} que no ano anterior.`),
      ...(pico > 0
        ? [
            `A maior parte aconteceu ${['de madrugada', 'de manhã', 'à tarde', 'à noite'][s.porPeriodo.indexOf(pico)]}.`,
          ]
        : []),
    ]
  }

  const nomes = {
    mercado: 'mercado',
    padaria: 'padaria',
    farmacia: 'farmácia',
    restaurante: 'restaurante',
  } as const
  const grupos: string[][] = [[], [], [], [], []]
  for (const k of Object.keys(nomes) as (keyof typeof nomes)[]) {
    const c = P.cob[k]
    grupos[c >= 90 ? 0 : c >= 60 ? 1 : c >= 30 ? 2 : c > 0 ? 3 : 4]!.push(nomes[k])
  }
  const NIVEIS = [
    'Em quase todo o bairro',
    'Na maior parte do bairro',
    'Em parte do bairro',
    'Em uma pequena parte do bairro',
  ]
  const diaADia = grupos.flatMap((g, n) =>
    !g.length
      ? []
      : [
          n < 4
            ? `${NIVEIS[n]}, há ${lista(g)} a até 10 minutos a pé.`
            : `Não há ${lista(g)} a até 10 minutos a pé.`,
        ],
  )
  if (P.feira)
    diaADia.push(`Feira mais perto: ${P.feira.nome}${P.feira.quando ? ', ' + quando(P.feira.quando) : ''}.`)

  const q = P.bar2quadras
  const silencio = [
    q >= 50
      ? 'Em mais da metade do bairro, há bar ou casa de show a até duas quadras.'
      : q >= 25
        ? 'Em boa parte do bairro, há bar ou casa de show a até duas quadras.'
        : q >= 5
          ? 'Bares e casas de show aparecem só em algumas partes do bairro.'
          : 'Quase não há bares ou casas de show no bairro.',
    ...(b.silencio.rotaDeAviao ? ['Parte do bairro fica na rota dos aviões da Pampulha.'] : []),
    ...(b.silencio.ferroviaPerto ? ['Há uma linha de trem perto do bairro.'] : []),
  ]

  const saude = [
    ...(P.centroDeSaude
      ? [`Centro de saúde da região: ${P.centroDeSaude.replace(/^Centro de Sa[uú]de /i, '')}.`]
      : []),
    P.cob.hospital >= 60
      ? `${nivel(P.cob.hospital)}, há hospital a até 10 minutos a pé.`
      : `Da maior parte do bairro, o hospital mais perto fica a ${distancia(P.med.hospital)}${P.nomes.hospital ? ` (${P.nomes.hospital})` : ''}.`,
    P.nomes.upa
      ? `UPA mais perto: ${P.nomes.upa.replace(/^Unidade de Pronto Atendimento /i, '')}, a ${distancia(P.med.upa)}.`
      : `A UPA mais perto fica a ${distancia(P.med.upa)}.`,
  ]

  const parque = P.nomes.parque
  const verde = [
    P.cob.parque >= 60
      ? `${nivel(P.cob.parque)}, há parque a até 10 minutos a pé${parque ? ` (o ${parque})` : ''}.`
      : `Da maior parte do bairro, o parque mais perto${parque ? `, o ${parque},` : ''} fica a ${distancia(P.med.parque)}.`,
    ...(P.ciclovia ? [`Tem ciclovia perto, na ${P.ciclovia}.`] : []),
  ]

  const estacao = P.moveTipo === 'MOVE' ? 'do MOVE' : 'de ônibus'
  const metroLonge = P.cob.metro < 30 && P.med.metro > ESTACAO_LONGE
  const moveLonge = P.cob.move < 30 && P.med.move > ESTACAO_LONGE
  const transporte = [
    ...(metroLonge && moveLonge
      ? [`Não há estação de metrô nem ${estacao} a menos de 3 km.`]
      : [
          ...(metroLonge
            ? []
            : [
                P.cob.metro >= 30
                  ? `${nivel(P.cob.metro)}, há estação de metrô a até 10 minutos a pé${P.nomes.metro ? ` (${P.nomes.metro})` : ''}.`
                  : `Da maior parte do bairro, a estação de metrô mais perto${P.nomes.metro ? `, ${P.nomes.metro},` : ''} fica a ${distancia(P.med.metro)}.`,
              ]),
          ...(moveLonge
            ? []
            : [
                P.cob.move >= 30
                  ? `${nivel(P.cob.move)}, há estação ${estacao} a até 10 minutos a pé${P.nomes.move ? ` (${P.nomes.move})` : ''}.`
                  : `${!metroLonge && P.cob.metro < 30 ? 'A' : 'Da maior parte do bairro, a'} estação ${estacao} mais perto${P.nomes.move ? `, ${P.nomes.move},` : ''} fica a ${distancia(P.med.move)}.`,
              ]),
        ]),
    ...(P.linhasOnibus.length
      ? [`Linhas que passam pela região: ${lista(P.linhasOnibus.slice(0, 5))}.`]
      : []),
  ]

  return [
    trajetos,
    busca.comprar ? venda : aluguel,
    { titulo: 'Segurança', texto: seguranca, fonte: F.seguranca },
    { titulo: 'Dia a dia', texto: diaADia, fonte: F.diaADia },
    { titulo: 'Silêncio', texto: silencio, fonte: F.silencio },
    { titulo: 'Saúde', texto: saude, fonte: F.saude },
    { titulo: 'Verde e esporte', texto: verde, fonte: F.verde },
    {
      titulo: 'Chuva forte',
      texto: b.alagamento?.length
        ? [`Parte do bairro, perto de ${lista(b.alagamento.map((x) => x.onde))}, pode alagar em chuva forte.`]
        : [
            'O bairro não está nas áreas que a Defesa Civil marca como sujeitas a alagamento. Isso não garante que nenhuma rua alague.',
          ],
      fonte: F.alagamento,
    },
    { titulo: 'Ônibus e metrô', texto: transporte, fonte: F.estacoes },
    {
      titulo: 'Quem mora aqui',
      texto: [
        b.populacao !== null
          ? `${b.populacao.toLocaleString('pt-BR')} pessoas moravam aqui em 2022. ` +
            (!tipica || !b.densidade
              ? ''
              : b.densidade < tipica * 0.7
                ? 'É mais espaçado que a maioria dos bairros de BH.'
                : b.densidade > tipica * 1.8
                  ? 'É mais cheio que a maioria dos bairros de BH.'
                  : 'É parecido com a maioria dos bairros de BH.')
          : 'Não temos a contagem de moradores.',
      ],
      fonte: F.moradores,
    },
  ]
}
