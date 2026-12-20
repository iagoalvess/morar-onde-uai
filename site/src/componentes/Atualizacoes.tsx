import type { Dados } from '../lib/dados.ts'

// Página /atualizacoes (o "Status" do america.gov): as bases que o site usa e quando cada uma foi atualizada.
// O workflow Dados roda todo dia 20 e refaz tudo; passou de 45 dias sem rodar, está atrasado.
// Os tempos de viagem só são recalculados quando os horários ou o mapa mudam, por isso o prazo
// vale para a geração do bairros.json, que roda todo mês.

type Estado = 'ok' | 'atrasado' | 'fixa' | 'coleta'

// O estado não aparece escrito nos cartões: quem vê tem o ícone, e o leitor de tela lê este rótulo nele.
const ROTULO: Record<Estado, string> = {
  ok: 'Em dia',
  atrasado: 'Atualização atrasada',
  fixa: 'Fonte mais recente disponível',
  coleta: 'Em coleta: a primeira medição sai em janeiro de 2027',
}

export const data = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

export const emDia = (iso: string, agora = Date.now()) => agora - Date.parse(iso) <= 45 * 864e5

export function itens({ bairros, indice }: Dados, agora = Date.now()): [string, string, Estado][] {
  const p = bairros.periodos
  const mensal: Estado = emDia(bairros.geradoEm, agora) ? 'ok' : 'atrasado'
  const tempos = `Tempos calculados em ${data(indice.geradoEm)}.`
  // "Horários oficiais dos ônibus da BHTrans de dez/2026 e do metrô linha 1." (só a primeira frase)
  const onibus = indice.modos.onibus_metro.fonte.split('. ')[0]
  return [
    ['Preços de venda', `Vendas de imóveis registradas na Prefeitura de BH, ${p.vendas}.`, mensal],
    [
      'Aluguel estimado',
      `Calculado a partir das vendas e de anúncios de aluguel de apartamentos, ${p.aluguel}.`,
      mensal,
    ],
    ['Segurança', `Furtos e roubos registrados pela polícia de Minas Gerais, ${p.seguranca}.`, mensal],
    ['Comércio e feiras', `Comércio com alvará e feiras livres da Prefeitura de BH, ${p.cadastros}.`, mensal],
    ['Escolas', `Escolas e creches cadastradas na Prefeitura de BH, ${p.cadastros}.`, mensal],
    ['Saúde', `Centros de saúde, UPAs e hospitais da Prefeitura de BH, ${p.cadastros}.`, mensal],
    ['Parques e ciclovias', `Parques e ciclovias da Prefeitura de BH, ${p.cadastros}.`, mensal],
    ['Ônibus e metrô', `${onibus}. ${tempos}`, mensal],
    [
      'A pé, de bicicleta e de carro',
      `Mapa de ruas do OpenStreetMap e relevo da Prefeitura de BH. ${tempos}`,
      mensal,
    ],
    ['Alagamentos', 'Áreas de alagamento mapeadas pela Defesa Civil de BH em 2019.', 'fixa'],
    ['Moradores', 'Censo 2022 do IBGE.', 'fixa'],
    // ponytail: texto fixo; trocar por 'ok' e o mês medido quando dados/transito/fatores.json entrar no carro.
    [
      'Trânsito medido',
      'Lentidão medida pelos próprios ônibus, para o tempo de carro no horário de pico.',
      'coleta',
    ],
  ]
}

const D: Record<Estado, string> = {
  ok: 'M5 12l5 5 9-10',
  atrasado: 'M12 7v6M12 17h.01',
  // relógio: fonte antiga, sem versão mais nova
  fixa: 'M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M12 8v4l2.8 1.8',
  // ampulheta: ainda em coleta
  coleta: 'M7.5 4.5h9M7.5 19.5h9M8.5 4.5c0 4 7 4.5 7 7.5s-7 3.5-7 7.5M15.5 4.5c0 4-7 4.5-7 7.5s7 3.5 7 7.5',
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
  // O pior estado manda: atrasado é âmbar; fontes antigas ou em coleta deixam o resumo neutro, nunca "tudo em dia".
  const resumo: Estado = lista.some(([, , e]) => e === 'atrasado')
    ? 'atrasado'
    : emDiaN < lista.length
      ? 'fixa'
      : 'ok'
  return (
    <section className="atualizacoes">
      <h1 id="title" tabIndex={-1}>
        Dados
      </h1>
      <div className={'st-resumo st-' + resumo}>
        <Icone e={resumo} />
        <p>
          {resumo === 'ok'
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
