# Tempos de viagem

`npm run tempos -w dados` gera `site/public/dados/tempos/` (formato em `CONTRATO.md`, seção `tempos/`): `indice.json`
e 12 matrizes `.bin` (6 modos × ida/volta), `Uint16` little-endian, minutos, linha = bairro, coluna = lugar,
`65535` = sem rota. No fim, `validar.ts` confere casos conhecidos e **a geração falha** se algum sair da faixa.

Só usa módulos nativos do Node. Downloads ficam em `dados/brutos/tempos/` (fora do git); `node dados/src/tempos/baixar-tudo.ts`
só baixa.

## Tempo e tamanho

| etapa                                                        | tempo           |
| ------------------------------------------------------------ | --------------- |
| 1ª vez: downloads (~1,1 GB, quase tudo o PBF do Sudeste)     | depende da rede |
| 1ª vez: recorte de BH do PBF (cache `vias-bh.json`)          | ~18 s           |
| 1ª vez: relevo a partir das curvas (cache `relevo-10m.bin`)  | ~18 s           |
| a pé, bicicleta, carro (4.326 Dijkstras em 11 trabalhadores) | ~20 s           |
| leitura do GTFS (stop_times em fluxo)                        | ~16 s           |
| ônibus e metrô (9.756 rRAPTORs)                              | ~105 s          |
| **total com cache**                                          | **~2 min 20 s** |

Saída: 493 × 721 × 2 bytes = 711 KB por arquivo, **8,5 MB** no total. Abaixo dos 12 MB: não foi preciso formato
compacto. (Se um dia passar, a saída mais simples é `Uint8` com 254 = "mais de 4 h" e 255 = sem rota, cortando pela
metade; o site leria `Uint8Array` em vez de `Uint16Array`.)

## Origens e destinos (`pontos.ts`)

- Bairros na ordem de `site/public/dados/bairros.json`; polígonos (UTM) do CSV "bairro-popular" da PBH, casados pelo nome.
- Cada bairro vira **até 8 pontos** espalhados: grade fina dentro do polígono, agrupada por k-médias; de cada grupo fica
  o ponto da grade mais perto do centro do grupo. Bairro pequeno ganha menos (um ponto a cada ~0,05 km²): 2.531 pontos.
- O tempo do bairro é a **mediana** dos seus pontos (com quantidade par, média dos dois do meio; se o de cima não tem
  rota, vale o de baixo; só fica "sem rota" se metade ou mais dos pontos não tiver rota).
- Destino = o ponto (`e`, `n`) de cada lugar de `lugares.json`. Para os lugares que são bairros, é o ponto que o
  gerador de lugares escolheu.
- Sem `bairros.json`/`lugares.json` (desenvolvimento), usa os bairros da PBH em ordem alfabética, cada um como lugar, mais
  os pontos de `fixture-lugares.json`.

## A pé, bicicleta e carro (`osm.ts`, `pbf.ts`, `relevo.ts`, `vias.ts`)

- **Vias:** OpenStreetMap, recorte do Sudeste da Geofabrik (`sudeste-latest.osm.pbf`), lido por um leitor mínimo de
  PBF (protobuf + zlib) e cortado na caixa de BH com folga (lat −20,07 a −19,77; lon −44,07 a −43,85). A API
  Overpass foi tentada primeiro, mas estava lotada (502/406) — o PBF é estável. 59.691 vias, 247.067 nós.
- **Relevo:** curvas de nível de 5 m da PBH (dataset `curva-de-nivel-de-5m`, do levantamento a laser), em grade de
  10 m: as células por onde passam curvas ficam fixas e o resto é preenchido pela equação de Laplace (multigrade).
  Entre duas curvas dá uma rampa; erro de até ~1 % do desnível entre curvas (teste). Conferência: Praça Sete 853 m,
  Savassi 894 m, Praça do Papa 1.068 m, Lagoa da Pampulha 805 m. As curvas de 1 m da PBH só existem em shapefile no
  acervo do BHGEO (sem download direto); o SRTM de 30 m ficou desnecessário.
- **Grafo:** vértices nos cruzamentos e a cada ~60 m ao longo das vias; cada trecho é amostrado a cada 20 m e a
  inclinação de cada pedaço (limitada a ±30 %) define a velocidade. Pontes e túneis: altitude em reta entre as pontas.
- **A pé:** função de Tobler (≈5 km/h no plano, mais lenta subindo); escada 0,4 m/s subindo e 0,55 descendo; sem
  `motorway`/`motorway_link`, sem `foot=no` e sem acesso privado.
- **Bicicleta:** potência constante de 110 W, 85 kg, Crr 0,006, CdA 0,5 m²; teto de 22 km/h no plano e 30 km/h na
  descida; 8 km/h em calçadão/trilha sem permissão explícita; sem escadas nem vias expressas; **na contramão de mão
  única vai empurrada** (tempo de quem anda).
- **Carro:** mão de direção (`oneway`, rotatórias, `motorway`). Não inclui tempo para estacionar. Velocidade no pico:
  - **com lentidão medida** (`dados/transito/fatores.json`, gerado pela análise de `transito/LEIAME.md`): velocidade
    livre do tipo de via ÷ fator da célula de 250 m onde fica o meio da aresta (meio da reta entre as pontas). A ida usa
    o fator da `manha` e a volta o da `tarde`, então o carro passa a ter dois custos: as arestas invertidas (de onde sai
    a ida) levam o da manhã, e as para frente (de onde sai a volta), o da tarde;
  - **sem medida** (célula ausente, fator `null` ou arquivo sem células): velocidade por tipo de via × fator de lentidão
    da tabela `CARRO` em `vias.ts`. Esses fatores são **estimativa** (põem as arteriais em 17–23 km/h no pico e já
    embutem semáforos), iguais de manhã e à tarde. Com `celulas: {}`, as tabelas de carro saem idênticas às de antes da
    medida.
  - A `fonte` do carro em `indice.json` diz se houve medida e de que semana.
- **Encaixe:** cada ponto vai ao vértice mais próximo da maior componente fortemente conexa do modo; a distância entra
  como caminhada (4,5 km/h × 1,3).
- **Cálculo:** para cada lugar e modo, um Dijkstra nas arestas invertidas dá o tempo de todo ponto **até** o lugar (ida)
  e um Dijkstra para a frente dá o tempo **do** lugar a todo ponto (volta). Ida e volta diferem pela subida (a pé e de
  bicicleta), pela mão de direção e, de carro, pela lentidão medida de manhã e à tarde.

## Ônibus e metrô (`transporte.ts`, `raptor.ts`)

- **Ônibus:** GTFS estático da BHTrans (convencional e suplementar), lido em fluxo do zip (leitor mínimo de Central
  Directory + `inflateRaw`). Dia útil de referência: a próxima quarta-feira sem exceção em `calendar_dates`. Ficam as
  viagens que rodam entre 6h–12h e 16h–22h (19.941). Viagens do mesmo trajeto que se ultrapassam viram rotas separadas.
- **Metrô (linha 1, 21 estações, Novo Eldorado–Vilarinho; linha 2, Nova Suíça–Amazonas):** não está no GTFS; os
  horários são montados em `transporte.ts`:
  - estações novas de 2026: Novo Eldorado (aberta em 10/02, ponta oeste da linha 1, em Contagem), Nova Suíça (parada
    da linha 1 entre Gameleira e Calafate e baldeação para a linha 2) e Amazonas (linha 2, desde 03/07; a linha vai
    até o Barreiro, previsão 2028). Fontes: Wikipédia (estações Novo Eldorado, Nova Suíça e Amazonas; Linha 2),
    Estado de Minas e O Tempo, 2026;
  - posições: camada `ESTACAO_METRO` da PBH (WFS), as duas linhas; Eldorado pelo nó `railway=station` do OSM e
    Novo Eldorado pela Wikipédia (-19,93056, -44,04139), as duas fora da camada;
  - Novo Eldorado → Eldorado: **1,5 min** (imprensa na inauguração; uma fonte diz 3 min). A parada nova em Nova Suíça
    não soma tempo ao trecho Eldorado → Central de 2023;
  - linha 2: intervalo de **15 min** (Metrô BH, 2026); sem tempo oficial entre as estações, usa a velocidade média do
    Eldorado → Central;
  - tempos: Eldorado → Central **18 min 54 s** e Vilarinho → Central **25 min 30 s** (Agência Minas, jun/2023, dados da
    concessionária: <https://www.agenciaminas.mg.gov.br/noticia/metro-da-regiao-metropolitana-de-bh-diminui-tempo-de-viagem-entre-estacoes>),
    repartidos entre as estações pela distância; total ~44 min, coerente com os 46 min de linha inteira citados um ano
    depois (Diário do Comércio, mar/2024: <https://diariodocomercio.com.br/variedades/concessao-metro-belo-horizonte-um-ano/>);
  - intervalo no pico: **7,5 min** (Estado de Minas, jul/2024, citando a Metrô BH:
    <https://www.em.com.br/gerais/2024/07/6896586-obras-praticamente-dobram-intervalo-entre-trens-no-metro-de-bh.html>);
    a camada da PBH dá 280 viagens por dia útil, ~7,7 min em média. Simulado 5h15–23h, sempre a 7,5 min.
  - O site da operadora (metrobh.com.br) não respondia (DNS) quando isto foi feito.
- **Caminhada:** 4,5 km/h em linha reta × 1,3. Acesso e saída até **1 km** em linha reta (~17 min); baldeação a pé
  entre paradas até **400 m**. Só conta trajeto com **ao menos um embarque**: ir a pé (direto ou de parada em parada)
  fica na tabela `pe`, que usa ruas e relevo; o site junta as duas.
- **Roteamento:** rRAPTOR (RAPTOR por faixa de horário), até **2 baldeações**, com os horários do GTFS. Saídas a cada
  10 min: **7h00–8h30** na ida (bairro → lugar) e **17h00–18h30** na volta (lugar → bairro). O tempo inclui caminhada e
  espera; vale a **mediana das 10 saídas**. Modos: `onibus` (só ônibus), `metro` (só metrô + caminhada),
  `onibus_metro` (os dois). Cada rodada compara só com chegadas da mesma rodada (com o limite de baldeações,
  podar pela melhor chegada de qualquer rodada perdia caminhos; corrigido em dez/2026).
- **Atraso do ônibus no pico** (`carregarAtraso` em `transporte.ts`): os horários de cada viagem se esticam a partir da
  partida pelo fator da sublinha no pico (`dados/transito/onibus.json`, ver `transito/LEIAME.md`), vezes a correção
  de férias (`NIVEL_PICO` ÷ fator da cidade de manhã). Só o tempo dentro do ônibus; caminhada e espera não.
  O metrô não muda. Sem `onibus.json`, todas as linhas levam `NIVEL_PICO` (1,5).

## Validação (última geração, 22/12/2026)

Os tempos de ônibus já incluem o atraso do pico (antes de dez/2026 eram da tabela pura, e o site somava 50% depois).

| caso                                                    | resultado  | faixa aceita  |
| ------------------------------------------------------- | ---------- | ------------- |
| Floresta → Praça Sete, ônibus, ida                      | 17 min     | 10–20         |
| Barreiro → Praça Sete, ônibus, ida                      | 69 min     | 45–80         |
| Praça Sete → Barreiro, ônibus, volta                    | 74 min     | 45–85         |
| Venda Nova → UFMG, ônibus, ida                          | 45 min     | 40–80         |
| Santa Efigênia → Estação Vilarinho, metrô, ida          | 41 min     | 25–50         |
| Savassi → Praça do Papa a pé, subindo (referência ~44)  | 43 min     | 32–55         |
| Praça do Papa → Savassi a pé, descendo (referência ~36) | 34 min     | 24 – subida−3 |
| pares de bairros vizinhos sem rota a pé                 | 0 de 1.039 | 0             |
| carro: mediana de ida ÷ volta                           | 1,00       | 0,90–1,10     |
| ônibus+metrô mais de 2 min pior que só ônibus           | 0 ‰        | ≤ 5 ‰         |

A faixa de 0,90–1,10 da razão de carro vale também com lentidão medida: ela é a **mediana** sobre todos os pares, e a
diferença entre os picos aparece em parte da cidade e para os dois lados (centro mais lento de manhã para quem chega,
à tarde para quem sai). Se a medida real tirar a mediana da faixa, é sinal de erro (ex.: manhã e tarde trocadas) antes
de ser trânsito: confira os fatores médios de cada pico em `fatores.json` antes de alargar a faixa.

Outros valores para conferir a olho: Savassi → Praça Sete de carro 9 min, Venda Nova → Praça Sete de carro 38 min,
Centro → Mangabeiras de bicicleta 40 min subindo e 15 descendo.

Sem rota na ida: ônibus 0,3 % (o bairro Serra do Curral, quase todo mata, e o lugar Granja Werneck, sem ponto de ônibus
a 1 km do ponto escolhido); metrô 91 % (normal: só quem mora a até 1 km de uma estação); a pé, bicicleta e carro 0 %.

## Testes

`npx vitest run dados/src/tempos` roda `tempos.test.ts`, só com fixtures pequenas (o CI não baixa dados): UTM, protobuf,
zip, interpolação do relevo, velocidades, mão única e contramão de bicicleta no grafo, lentidão medida do carro (`fixture-fatores.json`: célula lenta
de manhã deixa a ida mais lenta que a volta; célula ausente usa o padrão), Dijkstra, RAPTOR com baldeação e
espera, mediana, amostragem de pontos, calendário e tempos do metrô.
