import type { Dados } from '../lib/dados.ts'

// Página /dados, "De onde vêm os dados" (o "Status" do america.gov): as bases que o site usa, o que cada uma
// consegue mostrar e se está em dia. Antes havia também uma seção com o mesmo nome na página inicial.
// O workflow Dados roda todo dia 20 e refaz tudo; passou de 45 dias sem rodar, está atrasado.
// Os tempos de viagem só são recalculados quando os horários ou o mapa mudam, por isso o prazo
// vale para a geração do bairros.json, que roda todo mês.

type Estado = 'ok' | 'atrasado' | 'fixa' | 'coleta'

// O estado não aparece escrito nos cartões: quem vê tem o ícone, e o leitor de tela lê este rótulo nele.
const ROTULO: Record<Estado, string> = {
  ok: 'Em dia',
  atrasado: 'Atualização atrasada',
  fixa: 'Fonte mais recente disponível',
  coleta: 'Ainda não disponível',
}

export const data = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

export const emDia = (iso: string, agora = Date.now()) => agora - Date.parse(iso) <= 45 * 864e5

/** Fontes da página, em até 3 linhas cada: de onde vem, de quando e o que mostra ou deixa de fora. */
export function itens({ bairros, indice }: Dados, agora = Date.now()): [string, string, Estado][] {
  const p = bairros.periodos
  const mensal: Estado = emDia(bairros.geradoEm, agora) ? 'ok' : 'atrasado'
  // mês dos horários da BHTrans, da frase gerada com os tempos ("...da BHTrans de dez/2026.")
  const horarios = indice.modos.onibus.fonte.match(/de (\p{L}+\/\d{4})/u)?.[1]
  // semana da gravação usada no carro e no ônibus ("…semana de 21/12/2026…"), se houver
  const medida = indice.modos.carro.fonte.match(
    /(?:semana de|de) (\d\d\/\d\d\/\d{4}(?: a \d\d\/\d\d\/\d{4})?)/,
  )?.[1]
  return [
    [
      'Preços de venda',
      `Vendas registradas na Prefeitura de BH, ${p.vendas}. O preço pedido nos anúncios pode ser diferente.`,
      mensal,
    ],
    [
      'Aluguel estimado',
      `Calculado pelo preço de venda do bairro e por anúncios de aluguel de apartamentos, ${p.aluguel}. É uma referência, não o valor de um imóvel.`,
      mensal,
    ],
    [
      'Segurança',
      `Furtos e roubos registrados pela polícia de Minas Gerais, ${p.seguranca}, comparados pelo tamanho do bairro. Nem todo furto é registrado.`,
      mensal,
    ],
    [
      'Comércio e feiras',
      `Mercados, padarias, farmácias e restaurantes com alvará na Prefeitura, e as feiras livres, ${p.cadastros}. O comércio informal fica de fora.`,
      mensal,
    ],
    [
      'Silêncio',
      `Bares e casas de show com alvará na Prefeitura, ${p.cadastros}, a até duas quadras. Também contam a rota dos aviões da Pampulha e as linhas de trem.`,
      mensal,
    ],
    ['Saúde', `Centros de saúde, UPAs e hospitais da Prefeitura, ${p.cadastros}.`, mensal],
    [
      'Parques e ciclovias',
      `Parques e ciclovias da Prefeitura, ${p.cadastros}. Mostra quanto do bairro tem parque a até 10 minutos a pé.`,
      mensal,
    ],
    [
      'Ônibus e metrô',
      `Horários da BHTrans${horarios ? ' de ' + horarios : ''} e do metrô, no pico de um dia útil, com caminhada, espera e até duas baldeações. O atraso de cada linha vem da posição dos ônibus.`,
      mensal,
    ],
    [
      'A pé, de bicicleta, de carro e de moto',
      'Ruas do OpenStreetMap e relevo da Prefeitura: subida deixa o caminho mais lento. O carro usa o tipo de rua e a medida dos ônibus; a moto, 30% menos.',
      mensal,
    ],
    ['Estações', `Estações de ônibus, do MOVE e do metrô, da Prefeitura, ${p.cadastros}.`, mensal],
    [
      'Alagamentos',
      'Áreas sujeitas a alagamento mapeadas pela Defesa Civil de BH em 2019. O aviso vale para a parte do bairro perto delas.',
      'fixa',
    ],
    ['Moradores', 'Censo 2022 do IBGE: quantas pessoas moram em cada bairro.', 'fixa'],
    medida
      ? [
          'Trânsito medido',
          `Posição dos ônibus gravada na semana de ${medida}: dá o atraso de cada linha e os trechos em que o carro anda mais devagar no pico.`,
          'fixa',
        ]
      : [
          'Trânsito medido',
          'Lentidão medida pela posição dos próprios ônibus, para corrigir os tempos no pico. A gravação começou em dez/2026.',
          'coleta',
        ],
  ]
}

const D: Record<Estado, string> = {
  ok: 'M5 12l5 5 9-10',
  atrasado: 'M12 7v6M12 17h.01',
  // relógio: fonte antiga, sem versão mais nova
  fixa: 'M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M12 8v4l2.8 1.8',
  // X: o dado ainda não existe
  coleta: 'M7.5 7.5l9 9M16.5 7.5l-9 9',
}

const Icone = ({ e, rotulo }: { e: Estado; rotulo?: string }) => (
  <span
    className={'st-icone st-' + e}
    {...(rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true })}
  >
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d={D[e]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
)

export function Atualizacoes({ dados }: { dados: Dados }) {
  const lista = itens(dados)
  const emDiaN = lista.filter(([, , e]) => e === 'ok').length
  // Verde se nada do que se atualiza todo mês está atrasado: fontes antigas ou que ainda não existem
  // não têm como ser atualizadas, então só entram na contagem do texto.
  const resumo: Estado = lista.some(([, , e]) => e === 'atrasado') ? 'atrasado' : 'ok'
  return (
    <section className="atualizacoes">
      <h1 id="title" tabIndex={-1}>
        De onde vêm os dados
      </h1>
      <p className="st-sub">O que usamos e o que cada informação consegue mostrar.</p>
      <div className={'st-resumo st-' + resumo}>
        <Icone e={resumo} />
        <p>
          {emDiaN === lista.length
            ? 'Todos os dados estão em dia'
            : `${emDiaN} de ${lista.length} fontes em dia${resumo === 'atrasado' ? ': há atualização atrasada' : ''}`}
        </p>
        <p>
          Gerados em <time dateTime={dados.bairros.geradoEm}>{data(dados.bairros.geradoEm)}</time>
        </p>
      </div>
      <h2>Fontes</h2>
      <ul className="st-lista">
        {lista.map(([titulo, frase, e]) => (
          <li key={titulo}>
            <Icone e={e} rotulo={ROTULO[e]} />
            <div>
              <h3>{titulo}</h3>
              <p>{frase}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
