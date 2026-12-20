// Fotos do Wikimedia Commons (autores e licenças em CREDITOS.md). As quatro primeiras são do carrossel.
export type Foto = { nome: string; autor: string; licenca: string; url: string; arquivo: string }

const PV = 'Pedro Vilela / Ministério do Turismo'
const WC = 'https://commons.wikimedia.org/wiki/File:'

export const FOTOS: Foto[] = [
  {
    nome: 'Lagoa da Pampulha e Mineirão',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Lagoa_da_Pampulha_Belo_Horizonte_MG_(40158074024).jpg',
    arquivo: 'lagoa',
  },
  {
    nome: 'Igreja de São Francisco de Assis, Pampulha',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Igreja_de_S%C3%A3o_Francisco_de_Assis_Belo_Horizonte_MG_(39056601620).jpg',
    arquivo: 'igrejinha',
  },
  {
    nome: 'Praça da Liberdade',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Pra%C3%A7a_da_Liberdade_Belo_Horizonte_MG_(40158082374).jpg',
    arquivo: 'liberdade',
  },
  {
    nome: 'Praça da Estação',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Pra%C3%A7a_da_Esta%C3%A7%C3%A3o_Belo_Horizonte_MG_(26996129248).jpg',
    arquivo: 'estacao',
  },
  {
    nome: 'Ônibus do MOVE',
    autor: 'Felipe Fernandes Ladislau',
    licenca: 'by-sa/4.0',
    url: WC + 'Move_Articulado_BHTRANS.jpg',
    arquivo: 'move',
  },
  {
    nome: 'Edifício Niemeyer',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Edif%C3%ADcio_Niemeyer_Belo_Horizonte_MG_(40825054892).jpg',
    arquivo: 'edificio',
  },
  {
    nome: 'Ribeirão Arrudas após chuva intensa',
    autor: 'Sudhertzen',
    licenca: 'by-sa/4.0',
    url: WC + 'Chuva_em_Belo_Horizonte_24_01_2020_03.jpg',
    arquivo: 'arrudas',
  },
  {
    nome: 'Mercado Central',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Mercado_Central_Belo_Horizonte_MG_(40825031962).jpg',
    arquivo: 'mercado',
  },
  {
    nome: 'Escola de Arquitetura da UFMG',
    autor: 'Paulo SP / Wikimedia',
    licenca: 'by-sa/4.0',
    url: WC + 'Escola_de_Arquitetura_da_UFMG,_Belo_Horizonte,_Minas_Gerais_-_2023-11-03_-_DSC01297.jpg',
    arquivo: 'escola',
  },
  {
    nome: 'Belo Horizonte ao anoitecer',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Vista_geral_Belo_Horizonte_MG_(40158133894).jpg',
    arquivo: 'vista-noturna',
  },
  {
    nome: 'Parque Municipal',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Parque_Am%C3%A9rico_Renne_Giannetti_Belo_Horizonte_MG_(39972601635).jpg',
    arquivo: 'parque',
  },
  {
    nome: 'Praça da Savassi',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Pra%C3%A7a_da_Savassi_Belo_Horizonte_MG_(25994235517).jpg',
    arquivo: 'savassi',
  },
  {
    nome: 'Palácio da Liberdade',
    autor: PV,
    licenca: 'pd',
    url: WC + 'PedroVilela_Pal%C3%A1cio_da_Liberdade_Belo_Horizonte_MG_(40866382571).jpg',
    arquivo: 'palacio',
  },
]

const F = Object.fromEntries(FOTOS.map((f, i) => [f.arquivo, i])) as Record<string, number>

/** Foto de cada linha da ficha, pelo título. */
export const FOTO_DO_TEMA: Record<string, number> = {
  Trajetos: F.move!,
  'Aluguel estimado': F.edificio!,
  'Preço de venda': F.edificio!,
  Segurança: F.savassi!,
  'Dia a dia': F.mercado!,
  Silêncio: F['vista-noturna']!,
  Escolas: F.escola!,
  Saúde: F.liberdade!,
  'Verde e esporte': F.parque!,
  'Chuva forte': F.arrudas!,
  'Ônibus e metrô': F.estacao!,
  'Quem mora aqui': F.palacio!,
}

/** Fotos dos cartões da página inicial, na ordem dos cartões. */
export const FOTOS_CARTOES = [
  'move',
  'edificio',
  'savassi',
  'arrudas',
  'mercado',
  'escola',
  'vista-noturna',
].map((a) => F[a]!)
