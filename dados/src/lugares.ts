// Curadoria dos lugares que a pessoa pode buscar (além dos bairros): regras e listas, sem leitura de arquivo.
import { exato, nomeLimpo } from './util.ts'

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

/**
 * Referências que não têm camada própria na PBH. Coordenadas (lat/lon) aproximadas, vindas do protótipo: o centro
 * da praça e a entrada da rodoviária. Caem no Centro, e a Praça da Liberdade na Savassi pelo mapa de bairros da PBH.
 */
export const REFERENCIAS: [string, number, number][] = [
  ['Praça Sete', -19.9192, -43.9386],
  ['Praça da Liberdade', -19.932, -43.938],
  ['Praça da Estação', -19.9165, -43.9331],
  ['Rodoviária', -19.9172, -43.9418],
  ['Hipercentro', -19.92, -43.94],
]

/** Bairro da PBH que é o próprio campus: na busca, aparece com o nome da universidade, sem um ponto repetido. */
export const BAIRRO_COMO_LUGAR: Record<string, string> = { 'Campus UFMG': 'UFMG · Campus Pampulha' }

/**
 * Universidades no cadastro de ensino superior da PBH (camada ENSINO_SUPERIOR): nome publicado, regra sobre
 * "NOME_FANTASIA NOME" e, quando a instituição tem vários endereços, regra sobre o bairro.
 */
export const UNIVERSIDADES: [string, RegExp, RegExp?][] = [
  ['UFMG · Faculdade de Direito', /FACULDADE DE DIREITO.*UNIVERSIDADE FEDERAL DE MINAS/],
  ['UFMG · Escola de Arquitetura', /ESCOLA DE ARQUITETURA.*UNIVERSIDADE FEDERAL DE MINAS/],
  ['PUC Minas · Coração Eucarístico', /PONTIFICIA UNIVERSIDADE CATOLICA/, /CORACAO/],
  ['PUC Minas · São Gabriel', /PUC MINAS - CAMPUS SAO GABRIEL/],
  ['PUC Minas · Barreiro', /PUC MINAS - CAMPUS BARREIRO/],
  ['PUC Minas · Praça da Liberdade', /PUC MINAS LOURDES/],
  ['UEMG', /\bUEMG\b|UNIVERSIDADE DO ESTADO DE MINAS/],
  ['Universidade FUMEC', /FUMEC/],
  ['UNA · Barreiro', /UNA BARREIRO/],
  ['Centro Universitário UNI-BH', /\bUNI BH\b|CENTRO UNIVERSITARIO DE BELO HORIZONTE/],
  ['Centro Universitário Dom Helder', /DOM HELDER/],
  ['Ciências Médicas de MG', /CIENCIAS MEDICAS DE MINAS GERAIS(?! -)/],
  ['Izabela Hendrix', /IZABELA/],
  ['Newton Paiva', /NEWTON/],
  ['Faculdade Arnaldo Janssen', /ARNALDO JANSSEN/],
  ['Faculdade Santa Casa BH', /FACULDADE DE SAUDE SANTA CASA/],
  ['Estácio', /ESTACIO/],
  ['Pitágoras', /PITAGORAS/],
]

/** Universidades que estão em outras camadas oficiais: [nome, camada, regra sobre o nome na camada]. */
export const UNIVERSIDADES_OUTRAS: [string, 'hospitais' | 'escolas-federais', RegExp][] = [
  // o Campus Saúde não tem endereço próprio no cadastro; o Hospital das Clínicas fica nele
  ['UFMG · Campus Saúde', 'hospitais', /^HOSPITAL DAS CLINICAS DA UFMG/],
  // CEFET-MG, Campus I (Av. Amazonas), no cadastro de escolas federais
  ['CEFET-MG · Nova Suíça', 'escolas-federais', /^UNIDADE BH - CAMPUS I$/],
]

/** Hospital de verdade: fica de fora o que é clínica, hospital-dia, cirurgia plástica ou oftalmologia. */
export function ehHospital(nome: string): boolean {
  const n = exato(nome)
  if (/HOSPITAL DIA|OLHOS|OFTALMO|MATER DAI|CIRURGIA|PREMIER|PHDPACE/.test(n)) return false
  return /\bHOSPITAL\b|MATERNIDADE|SANTA CASA|SARAH|MATER DEI|LIFECENTER|FELICIO ROCHO|BIOCOR|COMPLEXO HOSPITALAR/.test(
    n,
  )
}

const CORRECOES: [RegExp, string][] = [
  [/\bBherens\b/g, 'Behrens'],
  [/^Sarah Belo Horizonte$/, 'Hospital Sarah'],
  [/^Hospital Metropolitano Doutor /, 'Hospital Metropolitano Dr. '],
  [/^Hospital Infantil São Camilo Unimed$/, 'Hospital Infantil São Camilo'],
]
/** Nome publicado de um hospital do cadastro ("HOSPITAL MATER DEI S/A - UNIDADE CONTORNO" → "Hospital Mater Dei · Contorno"). */
export function nomeHospital(nome: string): string {
  let n = nomeLimpo(nome.replace(/\s+-\s+UNIDADE\s+/i, ' · '))
  for (const [re, s] of CORRECOES) n = n.replace(re, s)
  return n
}

const SHOPPINGS: Record<string, string> = {
  Ponteio: 'Ponteio Lar Shopping',
  'Patio Savassi': 'Pátio Savassi',
  Diamond: 'Diamond Mall',
  Estacao: 'Shopping Estação',
  'BH Outlet': 'BH Outlet',
  Boulevard: 'Boulevard Shopping',
  'Del Rey': 'Shopping Del Rey',
}
/** Nome publicado de um shopping da camada SHOPPING_BH_VIZINHO ("Patio_Savassi" → "Pátio Savassi"). */
export function nomeShopping(nome: string): string {
  const n = nome.replace(/_/g, ' ').trim()
  if (SHOPPINGS[n]) return SHOPPINGS[n]
  return /shopping|mall|outlet/i.test(n) ? n : `Shopping ${n}`
}

const PARQUES: [RegExp, string][] = [
  [/Américo Renné Giannetti/, 'Parque Municipal'],
  [/Parque das Mangabeiras/, 'Parque das Mangabeiras'],
  [/Lagoa do Nado/, 'Parque Lagoa do Nado'],
  [/^Jardim Zoológico/, 'Jardim Zoológico'],
  [/Serra do Curral/, 'Parque da Serra do Curral'],
  [/Roberto Burle Marx/, 'Parque Roberto Burle Marx'],
  [/Fernão Dias/, 'Parque Fernão Dias'],
  [/Ursulina de Andrade Mello/, 'Parque Ursulina de Andrade Mello'],
  [/Aggeo Pio Sobrinho/, 'Parque Aggeo Pio Sobrinho'],
  [/Jacques Cousteau/, 'Parque Jacques Cousteau'],
]

/** Atrativos turísticos (camada ATRATIVO_TURISTICO) que viram destino: os conhecidos, sem bibliotecas, lunetas etc. */
export function nomeAtrativo(descricao: string, categoria: string): string | null {
  const d = descricao.trim()
  // da categoria "natural", só os parques mais procurados (a lista completa de parques entra em "perto")
  if (categoria === 'NATURAL') return PARQUES.find(([re]) => re.test(d))?.[1] ?? null
  if (!/^(CULTURAL|ENTRETENIMENTO E LAZER|GASTRONOMIA E COMPRAS)$/.test(categoria)) return null
  if (
    /biblioteca|luneta|mirante|tembici|bicicleta|^centro cultural|inquisi|arquivo|academia mineira|cemit|capela|par[óo]quia|bas[íi]lica|n[úu]cleo de forma|escola livre|centro de refer|centro de mem|casa rosada|rua do amendoim/i.test(
      d,
    )
  )
    return null
  return d
    .replace(/ - (Fundação|Estádio).*$/, '')
    .replace(/ - CAMG$/, '')
    .replace(/^MIneirinho$/, 'Mineirinho')
    .replace(/^CâmaraSete-\s*/, 'CâmaraSete · ')
    .replace(/\s+\([A-ZÀ-Ú ]+\)$/, '') // sigla entre parênteses no fim: "(FUNARTE E IPHAN)"
    .replace(/ (Da|De|Do|Das|Dos|E)(?= )/g, (m) => m.toLowerCase())
    .replace('Cidade Administrativa de Minas Gerais', 'Cidade Administrativa')
    .replace(/\s+/g, ' ')
    .trim()
}

export const nomeAeroporto = (nome: string) =>
  nomeLimpo(nome).replace('Aeroporto de Belo Horizonte Carlos Prates', 'Aeroporto Carlos Prates')

export const nomeEstacao = (nome: string) => `Estação ${nomeLimpo(nome.replace(/\s+/g, ' '))}`
