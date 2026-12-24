# Contrato de dados

O que `dados/` gera e o que `site/` lê. Tudo vai para `site/public/dados/`. Quem muda um formato muda este arquivo no mesmo commit.

## Sistemas de coordenadas

- **Mapa:** o mesmo do Segurança em BH: caixa de 1000 × 1444 (`svg` e `centro` dos bairros, `x`/`y` dos lugares). Origem no canto superior esquerdo, norte para cima.
- **UTM:** SIRGAS 2000 / UTM 23S (EPSG:31983), em metros. É o sistema das bases da PBH. Usado só dentro de `dados/`, e publicado em `lugares.json` para quem precisar calcular distância.

## `bairros.json`

```ts
{
  geradoEm: string                 // ISO 8601
  periodos: {                      // textos curtos para as fontes
    vendas: string                 // ex.: "dez/2025 a nov/2026"
    seguranca: string
    cadastros: string              // alvarás, saúde, parques…
    aluguel: string                // mês das referências de aluguel (dados/src/aluguel/referencias-AAAA-MM.json)
  }
  cidade: {
    m2Meio: number                 // R$/m² de venda, mediana de BH
    aluguelK: number               // razão aluguel/venda típica da cidade (só referência; o aluguel do bairro vem do modelo)
    roubosEFurtos12mPorKm2: number
    densidade: number              // pessoas/km²
  }
  bairros: Bairro[]                // ordem estável; o índice é o "id" usado nas matrizes de tempo
}

type Bairro = {
  id: number                       // = posição no array
  nome: string                     // grafia da PBH (Bairro Popular)
  regional: 'BA'|'CS'|'LE'|'NE'|'NO'|'NT'|'OE'|'PA'|'VN'
  areaKm2: number
  svg: string                      // path no sistema do mapa
  centro: [number, number]         // ponto para o marcador, dentro do bairro
  populacao: number | null         // Censo 2022
  densidade: number | null
  preco: {                         // vendas residenciais (ITBI), últimos 12 meses
    vendas: number; apartamentos: number; casas: number
    m2Baixo: number; m2Meio: number; m2Alto: number      // p25, mediana, p75
    m2ApartamentoMeio: number | null; m2CasaMeio: number | null
    confiavel: boolean             // vendas >= 20
  } | null
  aluguel: { m2: number; m2Baixo: number; m2Alto: number } | null   // aluguel pedido de apartamento, R$/m²/mês; null se incerto demais (desvio > 25%) ou sem vendas nem anúncios
  anuncios: number                 // anúncios de aluguel (apartamento + casa) na A Corrida dos Bairros; 0 = menos de 5 ou nenhum
  seguranca: {
    roubos12m: number; furtos12m: number; roubosAno: number; furtosAno: number
    porPeriodo: [number, number, number, number]  // madrugada, manhã, tarde, noite
    porKm2: number
  } | null                       // null: nenhum registro da Sejusp em 24 meses (vila sem nome nas bases); não é zero
  perto: {                         // medido no bairro inteiro (grade de 75 m)
    cob: Record<Categoria, number> // % do bairro com um deles a até 800 m (~10 min a pé)
    med: Record<Categoria, number> // distância típica (m) até o mais próximo
    nomes: Partial<Record<'hospital'|'upa'|'parque'|'metro'|'move', string>>  // o mais próximo mais comum
    moveTipo: 'MOVE' | 'ônibus' | null
    bar2quadras: number            // % do bairro com bar/casa de show a até 200 m
    feira: { nome: string; quando: string } | null
    centroDeSaude: string | null
    linhasOnibus: string[]         // todas as linhas com parada no bairro, da com mais paradas para a com menos
    ciclovia: string | null        // nome da via com ciclovia mais próxima, se a até 1 km
  }
  silencio: { rotaDeAviao: boolean; ferroviaPerto: boolean }
  alagamento: { onde: string; ano: number }[] | null
}

type Categoria = 'mercado'|'padaria'|'farmacia'|'restaurante'|'hospital'|'upa'|'parque'|'metro'|'move'|'feira'
```

Nomes em texto vêm já em grafia normal (sem CAIXA ALTA, sem "LTDA"/"S/A").

## `lugares.json`

Tudo o que a pessoa pode buscar no primeiro passo.

```ts
type Lugar = {
  id: number // = posição no array; é o destino nas matrizes de tempo
  nome: string // ex.: "UFMG · Campus Pampulha", "Savassi", "Estação Vilarinho (metrô)"
  tipo:
    | 'Bairro'
    | 'Referência'
    | 'Universidade'
    | 'Shopping'
    | 'Aeroporto'
    | 'Ponto conhecido'
    | 'Hospital'
    | 'Metrô'
    | 'Estação de ônibus'
  x: number
  y: number // sistema do mapa
  e: number
  n: number // UTM (m)
  bairro: number | null // id do bairro onde fica
}
```

Os primeiros itens são os 493 bairros (`tipo: 'Bairro'`, `id` igual ao do bairro); depois os pontos conhecidos. Sem nomes repetidos: se um ponto tem o nome de um bairro, fica só o bairro. O nome de um bairro pode ser outro quando o bairro é o próprio lugar (o bairro Campus UFMG aparece como "UFMG · Campus Pampulha", ainda `tipo: 'Bairro'`).

## `tempos/`

Tempo de viagem, em minutos, de cada bairro (origem) até cada lugar (destino), e de volta.

- `tempos/indice.json`:
  ```ts
  {
    geradoEm: string
    origens: number // = bairros.length
    destinos: number // = lugares.length
    modos: Record<Modo, { ida: string; volta: string; fonte: string }> // nomes dos arquivos .bin
    semRota: 65535
  }
  type Modo = 'onibus' | 'metro' | 'onibus_metro' | 'pe' | 'bicicleta' | 'carro'
  ```
- Cada `.bin` é um `Uint16Array` (little-endian) de `origens × destinos`, linha = origem. `tempo = arr[origem * destinos + destino]`.
- **ida** = do bairro ao lugar no pico da manhã (7h–8h30, dia útil); **volta** = do lugar ao bairro no pico da tarde (17h–18h30). A pé e de bicicleta, ida e volta diferem pela subida; de carro, pela mão de direção e, onde há lentidão medida (`dados/transito/fatores.json`), pelo fator de cada pico.
- O tempo de um bairro é a **mediana** sobre pontos espalhados no bairro (não só o centro).
- O destino é o ponto `e`/`n` do lugar em `lugares.json`, também quando o lugar é um bairro.
- `65535` quer dizer sem rota. No metrô é o normal para quem está a mais de 1 km a pé de uma estação; não é erro.
- Transporte público inclui a caminhada até o ponto e a espera.
- O site usa a **ida** para cortar pelo tempo máximo e para ordenar; a **volta** só aparece na ficha do bairro.
- Se o modo marcado é mais de um, o site usa o menor tempo entre os arquivos dos modos marcados (`onibus_metro` cobre ônibus + metrô juntos).

## Regras que o site aplica (não são dados)

- Orçamento: `cabe = limite / (comprar ? preco.m2Meio : aluguel.m2)`; bairro entra se `cabe >= 30` m² (kitnet ou quarto e sala).
- Prioridades e ordem dos resultados: `site/src/lib/regras.ts` (`atende` e `ordenar`).

## `dados/transito/fatores.json` (só dentro de `dados/`, não publicado)

Lentidão medida pelos ônibus (feed da BHTrans gravado pelo Worker `transito/` na primeira semana útil de cada mês). Formato completo em `transito/LEIAME.md`.

- `celulas` é indexado por `"E_N"`: canto sudoeste da célula de 250 m, em UTM 23S.
- Cada célula: `manha` e `tarde` (fator ≥ 1, ou `null` com poucas amostras), `n` (trechos em livre, manhã e tarde) e `v` (velocidade dos ônibus, km/h).
- Tempo de carro no pico = tempo livre × fator. `ida` usa `manha`, `volta` usa `tarde`. Célula ausente ou `null`: vale o padrão por tipo de via de `dados/src/tempos/vias.ts`.
