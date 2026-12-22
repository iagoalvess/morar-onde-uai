// Quando gravar o feed, e onde guardar cada gravação. Sem dependências: o Worker e a análise
// (dados/src/transito) usam o mesmo arquivo.

/** Brasília: UTC−3 o ano todo (o horário de verão acabou em 2019). */
const FUSO_MS = -3 * 3_600_000

/** Janela de gravação: dias 1 a 7 do mês (cada dia da semana aparece uma vez), 6h às 20h. */
export const JANELA = { ultimoDia: 7, horaInicio: 6, horaFim: 20 } as const

/**
 * Dias gravados fora da primeira semana, com cron próprio no wrangler.toml.
 * 21–22/12/2026: medida antecipada, antes de janeiro (o 23 saiu: 1,5 dia já deu 672 mil trechos). Semana de festas: o trânsito é o mínimo do ano.
 * ponytail: lista fixa; tirar a data e o cron depois que passar.
 */
export const DIAS_EXTRAS = new Set(['2026-12-21', '2026-12-22'])

export interface DataLocal {
  ano: number
  mes: number // 1–12
  dia: number
  hora: number
  minuto: number
  /** 0 = domingo … 6 = sábado */
  diaDaSemana: number
}

/** Data e hora de Brasília de um instante. */
export function emBrasilia(instante: Date | number): DataLocal {
  const d = new Date((typeof instante === 'number' ? instante : instante.getTime()) + FUSO_MS)
  return {
    ano: d.getUTCFullYear(),
    mes: d.getUTCMonth() + 1,
    dia: d.getUTCDate(),
    hora: d.getUTCHours(),
    minuto: d.getUTCMinutes(),
    diaDaSemana: d.getUTCDay(),
  }
}

const dois = (n: number) => String(n).padStart(2, '0')

/** "AAAA-MM-DD" */
export const textoDia = (ano: number, mes: number, dia: number) => `${ano}-${dois(mes)}-${dois(dia)}`

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), como [mês, dia]. */
export function pascoa(ano: number): [number, number] {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return [mes, dia]
}

const FIXOS = [
  '01-01', // Confraternização Universal
  '04-21', // Tiradentes
  '05-01', // Dia do Trabalho
  '08-15', // Assunção de Nossa Senhora (BH)
  '09-07', // Independência
  '10-12', // Nossa Senhora Aparecida
  '11-02', // Finados
  '11-15', // Proclamação da República
  '11-20', // Consciência Negra
  '12-08', // Imaculada Conceição (BH)
  '12-25', // Natal
]

/** Feriados (e Carnaval, Quarta de Cinzas) em Belo Horizonte, como "AAAA-MM-DD". */
export function feriados(ano: number): Set<string> {
  const [mes, dia] = pascoa(ano)
  const domingo = Date.UTC(ano, mes - 1, dia)
  const relativo = (dias: number) => {
    const d = new Date(domingo + dias * 86_400_000)
    return textoDia(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
  }
  return new Set([
    ...FIXOS.map((md) => `${ano}-${md}`),
    relativo(-48), // segunda de Carnaval
    relativo(-47), // terça de Carnaval
    relativo(-46), // Quarta de Cinzas (meio expediente: trânsito atípico)
    relativo(-2), // Sexta-feira Santa
    relativo(60), // Corpus Christi
  ])
}

/** Dia útil: segunda a sexta, fora de feriado. */
export function ehDiaUtil(local: Pick<DataLocal, 'ano' | 'mes' | 'dia' | 'diaDaSemana'>): boolean {
  if (local.diaDaSemana === 0 || local.diaDaSemana === 6) return false
  return !feriados(local.ano).has(textoDia(local.ano, local.mes, local.dia))
}

/** O Worker grava neste instante? Dia útil da primeira semana do mês, das 6h às 20h. */
export function ehHoraDeGravar(instante: Date | number): boolean {
  const local = emBrasilia(instante)
  return (
    (local.dia <= JANELA.ultimoDia || DIAS_EXTRAS.has(textoDia(local.ano, local.mes, local.dia))) &&
    local.hora >= JANELA.horaInicio &&
    local.hora < JANELA.horaFim &&
    ehDiaUtil(local)
  )
}

/** Chave da gravação no R2 (e caminho na pasta local): "AAAA/MM/DD/hh/mm.csv.gz", hora de Brasília. */
export function chaveDoMinuto(instante: Date | number, gzip = true): string {
  const l = emBrasilia(instante)
  return `${l.ano}/${dois(l.mes)}/${dois(l.dia)}/${dois(l.hora)}/${dois(l.minuto)}.csv${gzip ? '.gz' : ''}`
}
