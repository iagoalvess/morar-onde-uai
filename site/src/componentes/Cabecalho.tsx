import { useEffect, useRef, useState } from 'react'

export function Marca() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor">
      <g transform="translate(0 -3)">
        <path d="M2 56Q27 16 59 29Q68 32 73 41L99 51 69 51Q28 48 24 74Q13 62 30 44Q14 48 2 56Z" />
        <circle className="olho" cx="56" cy="39" r="6" />
        <circle cx="57" cy="39" r="3.12" />
        <path transform="translate(26.7 28) scale(.66)" d="M11 81Q31 15 55 59Q67 42 76 65Q85 53 90 81Z" />
      </g>
    </svg>
  )
}

const TEXTOS = {
  como: [
    'Como funciona',
    'Escolha até três lugares aonde você vai na rotina, como você se desloca e quanto quer pagar. O site compara os bairros de BH pelo tempo de viagem e pelo que mais importa para você.',
    'Os tempos, preços e demais informações vêm de dados públicos da Prefeitura, da polícia e do IBGE. Toda informação mostra de onde veio.',
    'Ao abrir um portal de anúncios, você leva o bairro, o tipo de negócio e o preço escolhido. Confira os filtros ao chegar.',
  ],
  privacidade: [
    'Privacidade',
    'Não pedimos nome, e-mail, renda nem endereço. Não há conta, cookies nem ferramentas de rastreamento.',
    'A busca é feita no seu próprio navegador: suas respostas não são enviadas nem guardadas por nós.',
    'O link copiado leva a busca no próprio endereço. Só quem recebe o link vê as respostas.',
    'Se você escolher o tema claro ou escuro, essa escolha fica salva no seu navegador.',
    'Como qualquer site, a hospedagem (Cloudflare) registra dados técnicos de acesso, como o endereço IP, para funcionar e se proteger de ataques.',
  ],
  termos: [
    'Termos de uso',
    'O site é gratuito e independente. Não é da Prefeitura, da BHTrans, da polícia nem de nenhum portal de imóveis.',
    'Tempos, preços e aluguéis são estimativas feitas com dados públicos. Podem estar desatualizados ou não valer para um imóvel específico: confira antes de decidir.',
    'Os anúncios ficam nos portais, que têm suas próprias regras. Não intermediamos aluguel nem venda.',
  ],
} as const

type Texto = keyof typeof TEXTOS

/** Abre o menu, já num dos textos se pedido (o rodapé usa para Privacidade e Termos). */
export const abrirMenu = (texto: Texto | null = null) =>
  dispatchEvent(new CustomEvent('menu', { detail: texto }))

type Tema = 'auto' | 'claro' | 'escuro'

// Mesma lógica do script no index.html, que aplica o tema antes da primeira pintura e acompanha o sistema no automático.
const lerTema = (): Tema => {
  try {
    const t = localStorage.getItem('tema')
    return t === 'claro' || t === 'escuro' ? t : 'auto'
  } catch {
    return 'auto'
  }
}
const aplicarTema = (t: Tema) => {
  try {
    if (t === 'auto') localStorage.removeItem('tema')
    else localStorage.setItem('tema', t)
  } catch {
    // Sem localStorage (modo privado restrito): o tema vale só nesta visita.
  }
  document.documentElement.dataset.tema =
    t !== 'auto' ? t : matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
}

const icone = (d: string) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
)
const TEMAS: [Tema, string, React.ReactNode][] = [
  ['auto', 'Tema automático', icone('M3 5h18v11H3zM8 20h8M12 16v4')],
  [
    'claro',
    'Tema claro',
    icone(
      'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    ),
  ],
  ['escuro', 'Tema escuro', icone('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z')],
]

export function Cabecalho() {
  const menu = useRef<HTMLDialogElement>(null)
  const [texto, setTexto] = useState<Texto | null>(null)
  const [tema, setTema] = useState(lerTema)
  const fechar = () => menu.current?.close()
  const ir = (id: string | null) => {
    fechar()
    // Fora da página inicial (em /atualizacoes), volta para ela.
    if (location.pathname !== '/') location.assign('/' + (id ? '#' + id : ''))
    else if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    else scrollTo({ top: 0, behavior: 'smooth' })
  }
  useEffect(() => {
    const abrir = (e: Event) => {
      setTexto((e as CustomEvent<Texto | null>).detail)
      menu.current?.showModal()
      // Foco inicial no ✕, como antes do seletor de tema (senão o anel de foco parece um segundo tema ativo).
      menu.current?.querySelector<HTMLElement>('[aria-label="Fechar menu"]')?.focus()
    }
    addEventListener('menu', abrir)
    return () => removeEventListener('menu', abrir)
  }, [])
  return (
    <header>
      <a className="brand" href="/" aria-label="Morar onde, uai? · página inicial">
        <Marca />
        Morar onde, uai?
      </a>
      <button type="button" className="blue" onClick={() => abrirMenu()}>
        Menu
      </button>
      {/* Clique fora do painel (no fundo) fecha; pelo teclado, o Esc nativo do <dialog> já fecha. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
      <dialog
        ref={menu}
        className="menu"
        aria-label="Menu"
        onClick={(e) => e.target === e.currentTarget && fechar()}
      >
        <div className="menu-topo">
          <div className="tema" role="group" aria-label="Tema">
            {TEMAS.map(([t, rotulo, svg]) => (
              <button
                key={t}
                type="button"
                aria-label={rotulo}
                aria-pressed={tema === t}
                onClick={() => {
                  aplicarTema(t)
                  setTema(t)
                }}
              >
                {svg}
              </button>
            ))}
          </div>
          {texto && (
            <button
              type="button"
              className="menu-x"
              aria-label="Voltar ao menu"
              onClick={() => setTexto(null)}
            >
              ←
            </button>
          )}
          <button type="button" className="menu-x" aria-label="Fechar menu" onClick={fechar}>
            ✕
          </button>
        </div>
        {texto ? (
          <div className="menu-texto">
            <h2>{TEXTOS[texto][0]}</h2>
            {TEXTOS[texto].slice(1).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        ) : (
          <nav className="menu-links">
            <button type="button" onClick={() => ir(null)}>
              Início
            </button>
            <button type="button" onClick={() => setTexto('como')}>
              Como funciona
            </button>
            <button type="button" onClick={() => ir('guide')}>
              Como é viver em BH
            </button>
            <button type="button" onClick={() => ir('sources')}>
              De onde vêm os dados
            </button>
          </nav>
        )}
        {!texto && (
          <div className="menu-pe">
            <button type="button" onClick={() => setTexto('termos')}>
              Termos de uso
            </button>
            <button type="button" onClick={() => setTexto('privacidade')}>
              Privacidade
            </button>
          </div>
        )}
      </dialog>
    </header>
  )
}
