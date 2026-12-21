import type { Dados } from '../lib/dados.ts'
import type { Fontes } from '../lib/fontes.ts'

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

export function itens({ bairros, indice }: Dados, F: Fontes, agora = Date.now()): [string, string, Estado][] {
  const mensal: Estado = emDia(bairros.geradoEm, agora) ? 'ok' : 'atrasado'
  const tempos = ` Tempos calculados em ${data(indice.geradoEm)}.`
  const m = F.modos
  // a pé cobre a bicicleta (mesmo mapa e relevo); do carro, só o que muda
  const carro = m.carro.replace(/^[^.]*\.\s*/, '').replace(/^./, (c) => c.toLowerCase())
  return [
    ['Preços de venda', F.preco, mensal],
    ['Aluguel estimado', F.aluguel, mensal],
    ['Segurança', F.seguranca, mensal],
    ['Comércio e feiras', F.diaADia, mensal],
    ['Bares e casas de show', F.silencio, mensal],
    ['Saúde', F.saude, mensal],
    ['Parques e ciclovias', F.verde, mensal],
    ['Ônibus e metrô', m.onibus_metro + tempos, mensal],
    ['A pé, de bicicleta e de carro', `${m.pe} De carro: ${carro}${tempos}`, mensal],
    ['Estações', F.estacoes, mensal],
    ['Alagamentos', F.alagamento, 'fixa'],
    ['Moradores', F.moradores, 'fixa'],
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

export function Atualizacoes({ dados, fontes }: { dados: Dados; fontes: Fontes }) {
  const lista = itens(dados, fontes)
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
