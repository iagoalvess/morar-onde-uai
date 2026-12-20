import { referencias, type Fontes } from '../lib/fontes.ts'
import { FOTOS_CARTOES } from '../lib/fotos.ts'
import { Credito, Imagem } from './Fotos.tsx'

// Cartões informativos da página inicial (textos revisados com o autor).
// ponytail: números fixos, conferidos à mão; recalcular dos dados se mudarem muito.
const CARTOES: [string, string, string][] = [
  [
    'Até a Praça Sete',
    'No pico da manhã, o ônibus leva cerca de 20 minutos da Floresta até a Praça Sete. Do Buritis, mais de uma hora.',
    'BHTrans · dez/2026',
  ],
  [
    'O preço muda com o bairro',
    'O valor típico do m² vendido vai de R$ 1.970 no Lindéia a R$ 7.903 no Belvedere.',
    'Prefeitura de BH · dez/2025 a nov/2026 · bairros com pelo menos 20 vendas',
  ],
  [
    'Onde mais acontecem furtos',
    'O Centro lidera: foram 7 mil furtos e roubos no último ano, 12% de toda a cidade. Depois vêm Savassi e Santa Efigênia. Em BH, o total caiu 17%.',
    'Polícia de Minas Gerais (Sejusp-MG) · nov/2025 a out/2026',
  ],
  [
    'Quando a chuva aperta',
    'Há pontos de alagamento perto das avenidas Vilarinho, Teresa Cristina e Prudente de Moraes. O alerta vale para parte do bairro.',
    'Defesa Civil de BH · 2019',
  ],
  [
    'Dia de feira',
    'BH tem 90 feiras cadastradas. A ficha do bairro mostra qual fica mais perto e quando ela funciona.',
    'Prefeitura de BH · dez/2026',
  ],
  [
    'Tudo perto de casa?',
    'Na Floresta, todo o bairro tem mercado, padaria e farmácia a até 10 minutos a pé, e quase todo ele tem hospital por perto.',
    'Prefeitura de BH · comércio com alvará e rede de saúde, dez/2026',
  ],
  [
    'Depois que escurece',
    'Na Savassi, quase metade do bairro tem bar ou casa de show a até duas quadras. No Sion, só uma em cada dez ruas.',
    'Prefeitura de BH · estabelecimentos a até 800 m, dez/2026',
  ],
]

export function Guia({ fontes }: { fontes: Fontes | null }) {
  return (
    <section id="guide">
      <h2 className="big">Como é viver em cada canto de BH?</h2>
      {CARTOES.map(([titulo, texto, fonte], k) => (
        <div key={titulo} className={'story' + (k % 2 ? ' reverse' : '')}>
          <div className="shot">
            <Imagem i={FOTOS_CARTOES[k]!} />
            <Credito i={FOTOS_CARTOES[k]!} />
          </div>
          <div>
            <h2>{titulo}</h2>
            <p>{texto}</p>
            <small>{fonte}</small>
          </div>
        </div>
      ))}
      <section id="sources">
        <h2 className="big">De onde vêm os dados</h2>
        <p>Veja o que usamos e o que cada informação consegue mostrar.</p>
        <div id="refs">
          {fontes &&
            referencias(fontes).map(([t, p]) => (
              <div key={t} className="source">
                <h3>{t}</h3>
                <p>{p}</p>
              </div>
            ))}
        </div>
      </section>
    </section>
  )
}
