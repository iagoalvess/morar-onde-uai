// Formatos de site/public/dados/, espelho do CONTRATO.md. Quem muda o contrato muda aqui.

export type Categoria =
  | 'mercado'
  | 'padaria'
  | 'farmacia'
  | 'restaurante'
  | 'hospital'
  | 'upa'
  | 'parque'
  | 'metro'
  | 'move'
  | 'feira'

export type Regional = 'BA' | 'CS' | 'LE' | 'NE' | 'NO' | 'NT' | 'OE' | 'PA' | 'VN'

export type Bairro = {
  id: number
  nome: string
  regional: Regional
  areaKm2: number
  svg: string
  centro: [number, number]
  populacao: number | null
  densidade: number | null
  preco: {
    vendas: number
    apartamentos: number
    casas: number
    m2Baixo: number
    m2Meio: number
    m2Alto: number
    m2ApartamentoMeio: number | null
    m2CasaMeio: number | null
    confiavel: boolean
  } | null
  aluguel: { m2: number; m2Baixo: number; m2Alto: number } | null
  anuncios: number // anúncios de aluguel na A Corrida dos Bairros; 0 = menos de 5 ou nenhum
  seguranca: {
    roubos12m: number
    furtos12m: number
    roubosAno: number
    furtosAno: number
    porPeriodo: [number, number, number, number]
    porKm2: number
  } | null
  perto: {
    cob: Record<Categoria, number>
    med: Record<Categoria, number>
    nomes: Partial<Record<'hospital' | 'upa' | 'parque' | 'metro' | 'move', string>>
    moveTipo: 'MOVE' | 'ônibus' | null
    bar2quadras: number
    feira: { nome: string; quando: string } | null
    centroDeSaude: string | null
    linhasOnibus: string[]
    ciclovia: string | null
  }
  silencio: { rotaDeAviao: boolean; ferroviaPerto: boolean }
  alagamento: { onde: string; ano: number }[] | null
}

export type BairrosJson = {
  geradoEm: string
  periodos: { vendas: string; seguranca: string; cadastros: string; aluguel: string }
  cidade: { m2Meio: number; aluguelK: number; roubosEFurtos12mPorKm2: number; densidade: number }
  bairros: Bairro[]
}

export type TipoLugar =
  | 'Bairro'
  | 'Referência'
  | 'Universidade'
  | 'Shopping'
  | 'Aeroporto'
  | 'Ponto conhecido'
  | 'Hospital'
  | 'Metrô'
  | 'Estação de ônibus'

export type Lugar = {
  id: number
  nome: string
  tipo: TipoLugar
  x: number
  y: number
  e: number
  n: number
  bairro: number | null
}

export type Modo = 'onibus' | 'metro' | 'onibus_metro' | 'pe' | 'bicicleta' | 'carro' | 'moto'
/** Modos com tabela própria em dados/tempos; a moto usa a do carro (tempos.ts, DERIVADOS). */
export type ModoArquivo = Exclude<Modo, 'moto'>

export type IndiceTempos = {
  geradoEm: string
  origens: number
  destinos: number
  modos: Record<ModoArquivo, { ida: string; volta: string; fonte: string }>
  semRota: number
}
