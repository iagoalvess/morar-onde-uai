// Frases da ficha do bairro. Cada parágrafo é um texto simples; **assim** vira negrito.
import { type Busca, limite } from './busca.ts'
import { type Fontes } from './fontes.ts'
import { METROS, type Linha } from './regras.ts'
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
}

/** Linha curta de números do cartão e da ficha: tempos e preço. */
export function resumo(r: Linha, { busca, lugares }: Contexto): string[] {
  const valor = limite(busca)
  const t = r.trajetos.map((x, j) => `**${x.ida} min** até ${lugares[j]}`)
  if (r.cabe) t.push(`**~${r.cabe} m²** com ${dinheiro(valor)}${busca.comprar ? '' : ' por mês'}`)
  else if (r.total && busca.comprar && r.b.preco) t.push(`**${dinheiro(r.b.preco.m2Meio)}** o m²`)
  else if (r.total) t.push(`**${dinheiro(r.total)}** por mês para ${METROS} m²`)
  return t
}

export function blocos(r: Linha, ctx: Contexto): Bloco[] {
  const { busca, cidade, lugares, fontes: F } = ctx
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
            : `**${t.ida} min** até ${lugares[j]}, ${COMO[t.modo]}.` +
              (t.volta !== Infinity ? ` Na volta, ${t.volta} min.` : ''),
        )
      : ['Você pulou a escolha dos lugares.'],
    fonte: [...new Set(r.trajetos.map((t) => F.modos[t.modo]))].join(' ') || null,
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
        : ['Houve poucas vendas aqui no último ano, então não dá para estimar o aluguel.'],
    fonte: F.aluguel,
  }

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
            `No último ano, foram ${pl(p.vendas, 'venda', 'vendas', 'nenhuma venda')}: ${pl(p.apartamentos, 'apartamento', 'apartamentos')} e ${pl(p.casas, 'casa', 'casas', 'nenhuma casa')}.`,
          ],
    fonte: F.preco,
  }

  let seguranca: string[] = ['Não temos informação de segurança para este bairro.']
  if (s) {
    const diff = s.roubos12m + s.furtos12m - s.roubosAno - s.furtosAno
    const pico = Math.max(...s.porPeriodo)
    seguranca = [
      s.porKm2 < cidade.roubosEFurtos12mPorKm2
        ? 'Há menos furtos e roubos aqui do que na média de BH, considerando o tamanho do bairro.'
        : 'Há mais furtos e roubos aqui do que na média de BH, considerando o tamanho do bairro.',
      `No último ano, a polícia registrou ${pl(s.furtos12m, 'furto', 'furtos')} e ${pl(s.roubos12m, 'roubo', 'roubos')}. ` +
        (diff > 0 ? 'O número subiu' : diff < 0 ? 'O número caiu' : 'O número ficou igual') +
        ' em relação ao ano anterior.',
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

  const E = P.escolasNoBairro
  const escolas =
    E.particulares + E.publicas + E.infantis
      ? [
          'Dentro do bairro: ' +
            lista([
              pl(E.particulares, 'escola particular', 'escolas particulares', 'nenhuma escola particular'),
              pl(E.publicas, 'pública', 'públicas', 'nenhuma pública'),
              pl(E.infantis, 'creche ou pré-escola', 'creches ou pré-escolas', 'nenhuma creche'),
            ]) +
            '.',
          ...(E.nomes.length ? [`Entre elas, ${lista(E.nomes)}.`] : []),
        ]
      : [
          'Não há escolas dentro do bairro. ' +
            (P.cob.escola
              ? `${nivel(P.cob.escola)}, há escola a até 10 minutos a pé.`
              : `A mais perto fica a ${distancia(P.med.escola)}.`),
        ]

  const saude = [
    ...(P.centroDeSaude
      ? [`Centro de saúde da região: ${P.centroDeSaude.replace(/^Centro de Sa[uú]de /i, '')}.`]
      : []),
    P.cob.hospital >= 60
      ? `${nivel(P.cob.hospital)}, há hospital a até 10 minutos a pé.`
      : `O hospital mais perto costuma ficar a ${distancia(P.med.hospital)}${P.nomes.hospital ? ` (${P.nomes.hospital})` : ''}.`,
    P.nomes.upa
      ? `UPA mais perto: ${P.nomes.upa.replace(/^Unidade de Pronto Atendimento /i, '')}, a ${distancia(P.med.upa)}.`
      : `A UPA mais perto fica a ${distancia(P.med.upa)}.`,
  ]

  const parque = P.nomes.parque
  const verde = [
    P.cob.parque >= 60
      ? `${nivel(P.cob.parque)}, há parque a até 10 minutos a pé${parque ? ` (o ${parque})` : ''}.`
      : `O parque mais perto${parque ? `, o ${parque},` : ''} costuma ficar a ${distancia(P.med.parque)}.`,
    ...(P.ciclovia ? [`Tem ciclovia perto, na ${P.ciclovia}.`] : []),
  ]

  const estacao = P.moveTipo === 'MOVE' ? 'do MOVE' : 'de ônibus'
  const transporte = [
    P.cob.metro >= 30
      ? `${nivel(P.cob.metro)}, há estação de metrô a até 10 minutos a pé${P.nomes.metro ? ` (${P.nomes.metro})` : ''}.`
      : `A estação de metrô mais perto${P.nomes.metro ? `, ${P.nomes.metro},` : ''} costuma ficar a ${distancia(P.med.metro)}.`,
    P.cob.move >= 30
      ? `${nivel(P.cob.move)}, há estação ${estacao} a até 10 minutos a pé${P.nomes.move ? ` (${P.nomes.move})` : ''}.`
      : `A estação ${estacao} mais perto${P.nomes.move ? `, ${P.nomes.move},` : ''} costuma ficar a ${distancia(P.med.move)}.`,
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
    { titulo: 'Escolas', texto: escolas, fonte: F.escolas },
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
            ((b.densidade ?? 0) > cidade.densidade
              ? 'É um bairro mais cheio que a média de BH.'
              : 'É um bairro mais espaçado que a média de BH.')
          : 'Não temos a contagem de moradores.',
      ],
      fonte: F.moradores,
    },
  ]
}
