# Dados: bairros e lugares

Como `dados/` gera `site/public/dados/bairros.json` e `site/public/dados/lugares.json`. O formato está em [`CONTRATO.md`](../CONTRATO.md); aqui ficam as fontes, o método de cada campo e os limites. Os tempos de viagem (`tempos/`) têm documentação própria.

## Como rodar

```sh
npm run baixar   # baixa as fontes para dados/brutos/ (cerca de 600 MB, fora do git)
npm run gerar    # refaz bairros.json e lugares.json a partir de dados/brutos/ (menos de 1 minuto)
npm run test     # confere o formato dos JSONs versionados e as funções puras (não precisa dos brutos)
```

`npm run gerar` para com erro, sem gravar nada, se algo sair do esperado: menos ou mais de 493 bairros, menos de 170 bairros com preço confiável, aluguel fora da validação (ver a seção do aluguel), mais de 10% dos registros da Sejusp sem bairro, ou lugares fora da ordem do contrato.

Para atualizar o aluguel todo mês (fora do CI): `cd dados && node src/aluguel/atualizar.ts && npm run gerar`. O `atualizar` grava um `src/aluguel/referencias-AAAA-MM.json` novo; o bloco do FipeZAP nele é copiado do mês anterior e se atualiza à mão pelo PDF do informe.

### Arquivos

| Arquivo                            | O que faz                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| [`src/baixar.ts`](src/baixar.ts)   | baixa cada fonte para `dados/brutos/` (pula o que já está atualizado)          |
| [`src/gerar.ts`](src/gerar.ts)     | cruza as bases por bairro e grava os dois JSONs                                |
| [`src/util.ts`](src/util.ts)       | peças puras: CSV, nomes, geometria, índice espacial, janelas de tempo          |
| [`src/aluguel.ts`](src/aluguel.ts) | carrega o `src/aluguel/referencias-AAAA-MM.json` mais recente                  |
| [`src/aluguel/`](src/aluguel/)     | modelo do aluguel, validação, referências versionadas e o `atualizar` mensal   |
| [`src/lugares.ts`](src/lugares.ts) | curadoria dos lugares da busca: universidades, shoppings, hospitais, atrativos |
| `src/*.test.ts`                    | testes (Vitest)                                                                |

## Fontes

Todas são dados abertos. As da PBH usam coordenadas SIRGAS 2000 / UTM 23S (EPSG:31983).

| Em `dados/brutos/`               | Fonte                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bairros.csv`                    | PBH, [Bairro Popular](https://dados.pbh.gov.br/dataset/bairro-popular): nome, área e polígono dos 493 bairros                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `regionais.csv`                  | PBH, [Região Administrativa](https://dados.pbh.gov.br/dataset/regiao-administrativa)                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `populacao.csv`                  | PBH, [População e domicílios por bairro, Censo 2022](https://dados.pbh.gov.br/dataset/pop-domic-bairro-2022) (IBGE)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `itbi-AAAAMM.csv`                | PBH, [Relatórios do ITBI](https://dados.pbh.gov.br/dataset/itbi-relatorios): transações de imóveis, um arquivo por mês (os 12 últimos)                                                                                                                                                                                                                                                                                                                                                                                                      |
| `alvaras.csv`                    | PBH, [Alvará de Localização e Funcionamento](https://dados.pbh.gov.br/dataset/alvara-local-funcionamento): atividades (CNAE) e ponto de cada estabelecimento                                                                                                                                                                                                                                                                                                                                                                                |
| `saude.csv`                      | PBH, [Rede de Assistência à Saúde](https://dados.pbh.gov.br/dataset/rede-de-assistencia-saude) (UPAs)                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `abrangencia-saude.csv`          | PBH, [Área de Abrangência dos Centros de Saúde](https://dados.pbh.gov.br/dataset/area-de-abrangencia-saude)                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `parques.csv`                    | PBH, [Parques Municipais](https://dados.pbh.gov.br/dataset/parques-municipais) (Fundação de Parques e Zoobotânica)                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ruido-aviao.csv`                | PBH, [Zona de Ruído Aeronáutica](https://dados.pbh.gov.br/dataset/zona-de-ruido-aeronautica) (Aeroporto da Pampulha)                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `*.json`                         | PBH, [geoserver](https://geoservicos.pbh.gov.br/geoserver/wfs) (WFS, GeoJSON): escolas particulares, estaduais, federais, municipais e infantis, creches conveniadas, hospitais, estações de metrô e de ônibus, pontos de ônibus por linha, feiras livres, ferrovia, rotas cicloviárias, manchas de inundação da Defesa Civil, ensino superior, shoppings, aeroportos e atrativos turísticos. A camada de cada arquivo está em `src/baixar.ts`.                                                                                             |
| `roubos.csv`, `furtos-*.csv`     | Sejusp-MG, [dados abertos](https://www.seguranca.mg.gov.br/index.php/transparencia/dados-abertos): bases completas do REDS, "Alvo - Roubo Consumado" e "Furto Consumado" (só os arquivos que cobrem os últimos 24 meses)                                                                                                                                                                                                                                                                                                                    |
| `src/aluguel/referencias-*.json` | Anúncios de aluguel por bairro: [A Corrida dos Bairros](https://acorridadosbairros.com.br/mg/belo-horizonte/apartamentos/) ([metodologia](https://acorridadosbairros.com.br/metodologia/)), mediana, p25, p75 e nº de anúncios de apartamentos e de casas, coleta de dezembro/2026 (anúncios públicos deduplicados de 171 portais e imobiliárias). E o [FipeZAP Locação Residencial de novembro de 2026](https://downloads.fipe.org.br/indices/fipezap/fipezap-202611-residencial-locacao.pdf): 10 bairros e a média de BH, digitado à mão. |

O portal `ckan.pbh.gov.br` às vezes devolve 503; o `baixar` usa os mesmos caminhos em `dados.pbh.gov.br`, com User-Agent de navegador (os portais recusam clientes sem ele).

## Método, campo a campo

### Mapa (`svg`, `centro`, `regional`, `areaKm2`)

- Mesma projeção do BH em Foco: a caixa das regionais e dos bairros vira uma largura de 1000, com o norte para cima (1000 × 1444). Os polígonos são simplificados com Douglas-Peucker (tolerância de 15 m) e os números têm uma casa decimal. Os caminhos saem idênticos aos do BH em Foco.
- `centro`: o centroide do maior polígono do bairro; se ele cair fora (bairro em forma de "C"), o ponto da grade (abaixo) mais perto dele.
- `regional`: a regional que contém o centroide. O Hipercentro (HC) conta como Centro-Sul.
- `areaKm2`: a da PBH.

### A grade de 75 m

Quase tudo o que é "perto" é medido no **bairro inteiro**, não só no centro: o gerador espalha pontos a cada 75 m dentro do polígono do bairro (bairros minúsculos ficam com o centro da caixa) e mede a partir de cada um. Distâncias são em linha reta.

### `populacao`, `densidade`

Censo 2022 por bairro (PBH/IBGE). `densidade` = população ÷ área do bairro. Na cidade, a soma da população ÷ a soma das áreas.

### `preco` (ITBI, últimos 12 meses)

- Entram as transações com ocupação "RESIDENCIAL", área construída de 20 m² ou mais e valor declarado de R$ 30 mil ou mais (tira vagas de garagem, frações e registros sem valor).
- R$/m² = valor declarado ÷ área construída adquirida. `m2Baixo`, `m2Meio`, `m2Alto` = quartis 25%, 50% e 75%; por tipo, a mediana de apartamentos (AP) e casas (CA).
- `confiavel` = 20 vendas ou mais. O nome do bairro no ITBI casa com o da PBH pelo nome exato (sem acento) e, se não houver, sem prefixos como "Vila", desde que não haja ambiguidade (100% das vendas casaram em dez/2025–nov/2026).
- `cidade.m2Meio`: mediana de todas as vendas.

### `aluguel` (estimado)

Não existe dado aberto de aluguel por bairro. O valor é o **aluguel pedido por m² ao mês de um apartamento** no bairro (a escala do FipeZAP e de quem procura 40 a 65 m²; casa grande tem m² de aluguel mais barato e puxaria para baixo). É anúncio, não contrato.

**Referências** ([`src/aluguel/referencias-AAAA-MM.json`](src/aluguel/), versionadas com data):

- A Corrida dos Bairros, dezembro/2026: mediana, p25, p75 e nº de anúncios de aluguel em 124 bairros (apartamentos) e 79 (casas), só bairros com 5 anúncios ou mais; 134 casam com bairros da PBH ("Pampulha" é região, fica de fora). Onde só há casas, converte-se para apartamento pela razão apartamento/casa mediana dos bairros que têm os dois (1,335), com a incerteza dessa conversão somada.
- FipeZAP, novembro de 2026: 10 bairros de preço médio e alto. Não entra no ajuste; é a conferência externa de nível (a estimativa final fica, na mediana, em 0,96 do FipeZAP nesses bairros).

**Modelo** ([`src/aluguel/modelo.ts`](src/aluguel/modelo.ts)), em log: `aluguel = a · venda^b · região`, com `venda` = `preco.m2Meio` do ITBI, ajustado por mínimos quadrados ponderados nos bairros com anúncios (peso = 1 / (ruído da mediana dos anúncios + variância própria do modelo)) e efeito de região encolhido para zero. Com os dados atuais b = 0,60: o aluguel cresce menos que o preço de venda, então o rendimento é maior nos bairros baratos. Onde há anúncios, o valor final junta modelo e anúncios pesando cada um pela incerteza (amostra grande manda; 5 a 7 anúncios mexem pouco). A incerteza do modelo cresce quando o bairro tem poucas vendas; a variância foi conferida sorteando de 5 a 20 vendas de bairros com anúncios e corrigida por 1,35 para bater com o erro observado.

- **Quem tem aluguel:** bairros com 5 vendas ou mais no ITBI, ou com anúncios, desde que o desvio estimado fique em até 25%. Hoje 224 bairros (177 com preço confiável e 47 sem). `m2Baixo`/`m2Alto` juntam a variação entre imóveis do bairro (metade central dos anúncios de apartamento, ou das vendas × b) com a incerteza da estimativa (intervalo de 50%).
- **`cidade.aluguelK`:** a razão aluguel/venda mediana entre os bairros com preço confiável (0,008136). O modelo não é mais uma razão única; o número fica como referência da cidade.

**Validação** (deixando um bairro de fora: o modelo é ajustado sem ele e comparado com a mediana dos anúncios dele; 100 bairros com 8 anúncios de apartamento ou mais; terços pelo preço de venda dos bairros com preço confiável):

| Terço de preço   | Antes (K único do FipeZAP): médio / máximo / viés | Depois: médio / máximo / viés |
| ---------------- | ------------------------------------------------- | ----------------------------- |
| Mais barato (15) | 14,6% / 31% / +9%                                 | 7,6% / 21% / 0%               |
| Do meio (38)     | 19,7% / 60% / +13%                                | 15,1% / 63% / 0%              |
| Mais caro (47)   | 21,9% / 96% / +13%                                | 14,4% / 52% / −2%             |
| Todos (100)      | 20,0% / 96% / +13%                                | 13,6% / 63% / 0%              |

Parte desse erro é ruído das próprias referências (mediana de 8 a 30 anúncios). Os maiores erros são bairros com anúncios atípicos para o preço de venda (São Lucas, Alípio de Melo, São Luíz, Santa Lúcia, Barro Preto); neles, a estimativa final já usa os anúncios. Em bairros sem preço confiável, a mesma conferência com 5 a 12 vendas sorteadas dá erro médio de 15% a 16%.

**Travas do `gerar`:** para sem gravar se o erro médio deixando um de fora passar de 18% no total ou de 22% em algum terço, se houver menos de 8 bairros baratos para validar, se a estimativa sair de 0,8 a 1,2 vezes o FipeZAP nos 10 bairros dele, ou se mais de 5 nomes dos anúncios não casarem com bairros. O mesmo é conferido em `src/aluguel/modelo.test.ts`, sem `dados/brutos/`.

**Limites:** anúncio é preço pedido, não o aluguel fechado; condomínio e IPTU ficam de fora; uma só fonte de anúncios por bairro (com 5 a 10 anúncios em muitos bairros baratos); bairros sem anúncio (Lindéia, Ribeiro de Abreu, Venda Nova, vilas) dependem só do modelo. Portais grandes (ZAP, Viva Real, OLX) bloqueiam acesso automático e o Netimóveis proíbe reprodução nos termos de uso: não são consultados. O IPEAD/UFMG tem aluguel por bairro só em pacote pago; o Censo 2022 não publica aluguel por área.

### `seguranca` (Sejusp, REDS)

Mesmo cálculo do BH em Foco, refeito a partir das bases da Sejusp: registros de Belo Horizonte de roubo consumado e furto consumado; a janela de 12 meses termina no último mês da base de roubos (`roubos12m`, `furtos12m`), e `roubosAno`/`furtosAno` são os 12 meses anteriores. O bairro escrito no registro casa com o da PBH pela mesma regra do ITBI. `porPeriodo` soma roubos e furtos dos 12 meses por faixa de 6 horas (madrugada 0–5h, manhã 6–11h, tarde 12–17h, noite 18–23h). `porKm2` = (roubos + furtos) ÷ área. `cidade.roubosEFurtos12mPorKm2` = total dos bairros ÷ área total. Os números conferem com o BH em Foco no mesmo período.

`seguranca` é `null` nos bairros sem nenhum registro em 24 meses (42 vilas e conjuntos pequenos): quase sempre o nome não aparece nas bases da Sejusp, e afirmar "zero" seria enganoso. Registros com bairro "DESCONHECIDO" ou sem correspondência ficam de fora.

### `perto`

Para cada categoria, em cada ponto da grade, a distância até o lugar mais próximo (índice espacial em grade de 400 m):

- `cob`: % dos pontos do bairro com um deles a até 800 m (cerca de 10 minutos a pé).
- `med`: mediana dessas distâncias, arredondada a 50 m.
- `nomes`: para hospital, UPA, parque, metrô e estação de ônibus, o mais próximo mais comum entre os pontos do bairro.

| Categoria                                       | De onde vem                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mercado`, `padaria`, `farmacia`, `restaurante` | Alvarás ativos, pela **atividade principal**: o primeiro código do campo `CNAE_ATIV_EXERCIDA_LOCAL`, nos 7 dígitos da subclasse. Mercado: 4711-3/01, 4711-3/02, 4712-1/00, 4724-5/00; padaria: 1091-1/02, 4721-1/02; farmácia: 4771-7/01, 4771-7/02; restaurante: 5611-2/01, 5611-2/03. Uma loja de roupa que também lista "padaria" entre as atividades não conta como padaria. |
| `escola`                                        | Escolas particulares, estaduais, federais, municipais (fundamental e infantil) e creches conveniadas do geoserver                                                                                                                                                                                                                                                                |
| `hospital`                                      | Camada de hospitais, sem clínicas, hospitais-dia, oftalmologia e cirurgia plástica (regra em `src/lugares.ts`)                                                                                                                                                                                                                                                                   |
| `upa`                                           | As 9 UPAs da Rede de Assistência à Saúde                                                                                                                                                                                                                                                                                                                                         |
| `parque`                                        | Parques municipais abertos ao público, medidos até a **borda** (pontos a cada 50 m no contorno), não até o centro                                                                                                                                                                                                                                                                |
| `metro`, `move`                                 | Estações de metrô implantadas; estações de ônibus em operação dentro de BH (MOVE e convencionais). `moveTipo` diz se a estação mais comum é do MOVE                                                                                                                                                                                                                              |
| `feira`                                         | As feiras livres; `feira` é a mais próxima mais comum, com dia e horário                                                                                                                                                                                                                                                                                                         |

Outros campos:

- `bar2quadras`: % dos pontos com bar, danceteria ou casa de show (CNAE principal 5611-2/04, 5611-2/05, 9329-8/01) a até 200 m.
- `escolasNoBairro`: escolas cujo ponto fica dentro do polígono do bairro, por tipo; `nomes` traz até três (uma pública, uma particular e uma infantil primeiro).
- `centroDeSaude`: o centro de saúde cuja área de abrangência cobre mais pontos do bairro.
- `linhasOnibus`: linhas com ao menos um ponto de parada dentro do bairro (cadastro de pontos por linha da PBH), da que tem mais paradas para a que tem menos.
- `ciclovia`: nome da via da ciclovia implantada mais próxima de qualquer ponto do bairro, se a até 1 km.

### `silencio`

- `rotaDeAviao`: algum ponto do bairro dentro da zona de ruído do Aeroporto da Pampulha.
- `ferroviaPerto`: o `centro` do bairro a até 500 m de uma linha férrea.

### `alagamento`

Manchas de inundação delimitadas pela Defesa Civil (2019): o bairro entra se algum ponto da grade cai numa mancha ou se a mancha tem vértice dentro do bairro. `onde` é a referência da mancha ("Av. Vilarinho/Dr. Álvaro Camargos"); `ano`, o ano da delimitação. Ausência de mancha não garante que nenhuma rua alague.

### `periodos`

`vendas`: os 12 meses do ITBI. `seguranca`: a janela de 12 meses da Sejusp. `cadastros`: o mês em que os alvarás foram baixados (os cadastros da PBH não têm data de referência única). `aluguel`: o mês do campo `data` do `src/aluguel/referencias-AAAA-MM.json` usado.

## `lugares.json`

1. Os 493 bairros, na ordem de `bairros.json`, no `centro` de cada um. O bairro "Campus UFMG" aparece como "UFMG · Campus Pampulha" (é o próprio campus; não há um ponto repetido para a universidade).
2. Referências sem camada própria (Praça Sete, Praça da Liberdade, Praça da Estação, Rodoviária, Hipercentro): coordenadas fixas em `src/lugares.ts`.
3. Universidades: curadoria por nome no cadastro de ensino superior da PBH. O Campus Saúde da UFMG usa o ponto do Hospital das Clínicas; o CEFET-MG (Campus I, Nova Suíça) vem do cadastro de escolas federais. Não achamos posição oficial para o Campus II do CEFET nem para a Milton Campos dentro de BH.
4. Shoppings dentro de BH (a camada inclui os de cidades vizinhas, que ficam de fora); aeroportos (Pampulha e Carlos Prates; Confins fica fora de BH e não está na camada); atrativos culturais, de lazer e de compras, sem bibliotecas, lunetas, mirantes, capelas e afins, mais os parques mais procurados; hospitais (mesma regra do `perto`); estações de metrô e de ônibus/MOVE dentro de BH.

Nomes: os que vêm em CAIXA ALTA passam por `nomeLimpo` (caixa normal, siglas mantidas, razão social retirada, acentos nas palavras e terminações mais comuns). Nomes repetidos (sem acento e sem caixa) ficam só na primeira ocorrência, e os bairros vêm antes: por isso o estádio aparece como o bairro "Mineirão". `bairro` é o bairro que contém o ponto.

## Limites

- **Comércio informal** não tem alvará: a contagem de mercados, padarias e bares fica menor nas vilas e aglomerados.
- **Distâncias em linha reta**, não pela rua. Morro e avenida sem travessia pesam mais do que o número mostra.
- **Aluguel** é estimativa: preço de venda do ITBI calibrado em anúncios de aluguel (preço pedido) de 134 bairros, inclusive baratos; erro típico de 8% a 15%, maior onde há poucas vendas e nenhum anúncio.
- **Registro policial** não é o mesmo que crime ocorrido: muito furto não chega à polícia.
- **Acentos**: os cadastros da PBH vêm sem acento; a correção cobre as palavras e terminações mais comuns, não todas (ex.: "Teatro Marilia" aparece como na fonte).
- **Bases sem data única**: alvarás, escolas e equipamentos são o retrato do dia do download.

## Licenças

- Dados da Prefeitura de Belo Horizonte: portal de dados abertos e geoserver, com atribuição à PBH.
- Dados da Sejusp-MG: portal de dados abertos do Estado de Minas Gerais.
- População: IBGE, Censo Demográfico 2022, publicado por bairro pela PBH.
- FipeZAP: índice público divulgado pela Fipe e pelo Grupo ZAP; usamos só os valores por bairro publicados na imprensa, para calibrar a estimativa.
- Os JSONs gerados herdam essas atribuições; o código é MIT (ver [`LICENSE`](../LICENSE)).
