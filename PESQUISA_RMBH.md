# Pesquisa: expandir para a região metropolitana

Levantamento de 20/12/2026. Ainda não há código nem decisão. A pergunta é se existem dados para responder, em Contagem, Betim e Nova Lima, as mesmas perguntas que o site faz em BH. Também foram olhadas Ribeirão das Neves, Santa Luzia, Vespasiano, Sabará, Ibirité e Lagoa Santa, como bônus.

Legenda: **✓** confirmado abrindo ou baixando o dado nesta data · **~** visto só em busca ou em fonte de terceiros.

## Resposta curta

- **Dá para fazer o mínimo, exceto no preço:**
  - o **preço por bairro**, principalmente o aluguel;
  - ~~o ônibus metropolitano~~: resolvido. A página pública da Mobilibus (projeto `1sb79`) dá horários, paradas com coordenada e tempo real (ver "Decisão e validação").
- O resto tem fonte aberta: limites de bairro, segurança, comércio, escolas, saúde, parques, inundação, ruas e metrô. Em geral são fontes nacionais (IBGE, CNES, Sejusp, SGB), e não das prefeituras.
- **Contagem é a cidade mais completa:** tem GTFS próprio, o metrô chega lá, a prefeitura tem um servidor de mapas aberto e um modelo de terreno de 0,5 m.
- **Nova Lima** depende pouco de ônibus, porque quem procura condomínio anda de carro. Em compensação, é a cidade com menos dado de preço.
- **Betim** é a única das três com bairros oficiais no IBGE e com planta de valores por bairro em vigor.

## O que o site precisa, pergunta por pergunta

| Pergunta ao usuário           | O que o cálculo usa                           | Mínimo para a região                                                                                                                      |
| ----------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Aonde vai todo dia            | pontos de `lugares.json`                      | bairros novos, mais destinos fora de BH (PUC Contagem e Betim, Fiat, Cidade Industrial, shoppings, escritórios do Vila da Serra, Confins) |
| Como vai e o tempo máximo     | 12 matrizes de tempo (6 meios × ida e volta)  | carro, a pé, bicicleta e metrô: há dados. Ônibus: só em Contagem e dentro de BH                                                           |
| Alugar ou comprar, até quanto | `preco.m2Meio` (ITBI) e `aluguel.m2` (modelo) | **lacuna**: um bairro sem preço some quando o usuário põe um valor                                                                        |
| Custo-benefício               | preço confiável ≤ mediana da cidade           | depende do preço                                                                                                                          |
| Perto do dia a dia            | mercado, padaria e farmácia a até 800 m       | CNEFE (nomes com coordenada)                                                                                                              |
| Silêncio                      | bares, avião, ferrovia                        | CNEFE para bares e OSM para ferrovia. O ruído da Pampulha não chega lá                                                                    |
| Segurança                     | roubos e furtos por km²                       | Sejusp, a mesma base                                                                                                                      |
| Escolas                       | cobertura a até 800 m                         | CNEFE espécie 4 e INEP                                                                                                                    |
| Hospitais                     | hospital ou UPA a até 1,5 km                  | CNES                                                                                                                                      |
| Parques                       | cobertura a até 800 m da borda                | OSM, com filtro                                                                                                                           |

## Fonte por fonte

### Limites dos bairros

| Cidade    | Fonte                                                                             | Situação                                                                                                                                                                                                                                                                                                                            |
| --------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Betim     | IBGE, Malha de Bairros 2022 (`MG_bairros_CD2022.zip`, 2,2 MB)                     | ✓ 126 bairros oficiais                                                                                                                                                                                                                                                                                                              |
| Contagem  | Prefeitura, ArcGIS `Hosted/Bairros_Reais` (`geoprocessamento.contagem.mg.gov.br`) | ✓ 259 polígonos editados em 06/2026, alguns com "NOME DESCONHECIDO". Não é lei. A delimitação oficial com a Prodabel ainda não saiu (~)                                                                                                                                                                                             |
| Nova Lima | nenhum mapa oficial                                                               | ✓ não está no IBGE. Alternativa: o CNEFE 2022 traz o bairro (`DSC_LOCALIDADE`) em cada endereço com coordenada. São 122 nomes, 94 com 50 ou mais endereços, e os condomínios aparecem como bairro (Jardim Canadá, Vila da Serra, Alphaville Lagoa dos Ingleses, Vale do Sereno). Dá para desenhar o polígono a partir dos endereços |
| Demais    | nenhum no IBGE                                                                    | mesma saída do CNEFE                                                                                                                                                                                                                                                                                                                |

✓ A malha do IBGE de MG tem só 55 municípios com bairros. BH aparece com 476, e não com os 493 da PBH: em BH continua valendo o cadastro da PBH.

### Segurança (Sejusp/REDS): pronto

✓ É o mesmo arquivo que o projeto já baixa (`dados/brutos/roubos.csv` e `furtos-*.csv`), e ele cobre Minas inteira. Números de 11/2025 a 10/2026:

| Cidade         | Roubos | Furtos | Furtos sem bairro | Bairros com 10 ou mais furtos |
| -------------- | ------ | ------ | ----------------- | ----------------------------- |
| Belo Horizonte | 3.909  | 55.577 | 0,8%              | 309                           |
| Contagem       | 913    | 9.542  | 4,2%              | 113                           |
| Betim          | 383    | 4.243  | 3,9%              | 90                            |
| Nova Lima      | 37     | 1.237  | 12,6%             | 17                            |

O nome do bairro casa com os da Sejusp. Em Nova Lima aparecem Jardim Canadá, Vila da Serra, Vale do Sereno e Alphaville. Muda só o filtro de município: Contagem tem o código 311860, Betim 310670 e Nova Lima 314480.

### Preço: a lacuna principal

| Fonte                                                | Cobertura na região                                                                 | Situação                                                                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ITBI aberto                                          | nenhuma das três publica                                                            | ✓ os portais de dados abertos de Contagem e Betim só têm contratos e licitações. Nova Lima: só o decreto do procedimento |
| A Corrida dos Bairros (aluguel e venda, CC BY 4.0)   | só BH e Uberaba em MG                                                               | ✓ 404 nas 10 cidades; sitemap de 05/12/2026                                                                              |
| FipeZAP venda, nov/2026                              | Contagem R$ 6.383/m² e Betim R$ 5.171/m², só a média da cidade                      | ✓ Nova Lima fora. A Fipe não publica por bairro                                                                          |
| FipeZAP locação, nov/2026                            | nenhuma das três                                                                    | ✓                                                                                                                        |
| Portas/Loft, "bairros mais valorizados" 2025         | Contagem, Betim, Nova Lima e Lagoa Santa, bairros com 100 ou mais anúncios de venda | ✓ dados de jan–ago/2025. Só os rankings estão visíveis e não há licença: é preciso pedir à Loft                          |
| Planta de Valores de Betim (Lei 7.735/2024, Anexo I) | cerca de 270 bairros, R$/m² de **terreno**                                          | ✓ valor venal, não de mercado. Serve como posição relativa entre bairros                                                 |
| Planta de Valores de Contagem e Nova Lima            | —                                                                                   | ~ defasadas: Contagem é de 2009 com correção pelo IPCA; a de Nova Lima de 2017 foi suspensa na Justiça                   |
| Caixa (imóveis retomados)                            | Contagem 60, Betim 27, Nova Lima 6                                                  | ✓ amostra pequena demais e enviesada                                                                                     |
| IPEAD/UFMG, QuintoAndar, Secovi                      | só BH ou pago                                                                       | ✓/~                                                                                                                      |

**Aluguel por bairro fora de BH não tem nenhuma fonte aberta.** Caminhos, do mais promissor ao menos:

1. **Pedir à A Corrida dos Bairros** que inclua Contagem, Betim e Nova Lima. A base deles já cobre 109 cidades, a licença permite o uso e o modelo de aluguel do projeto já foi calibrado com ela.
2. **Pedir o ITBI pela Lei de Acesso à Informação** às três prefeituras, sem nome nem endereço completo, só bairro, área e valor. Porto Alegre, Fortaleza, Recife e São Paulo publicam esses dados e servem de argumento. Há risco de recusa por sigilo fiscal.
3. **Pedir a tabela da Loft** (Portas) por bairro.
4. Se só houver a venda, o modelo atual (`aluguel = a · venda^b · região`) converte em aluguel. Mas ele foi calibrado em BH e não há como conferir fora, porque não há anúncios.

Sem preço, o bairro só aparece quando o usuário não põe limite de valor. A ficha diria "sem dado de preço".

### Ônibus e metrô: a segunda lacuna

| Sistema                                         | Fonte                                                                                   | Situação                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contagem, linhas municipais                     | GTFS da Transcon (`servicos.cittati.com.br/GTFS_PLATAFORMA/TRANSCON/GTFS_TRANSCON.zip`) | ✓ **usável**: regerado todo dia, válido até 20/04/2027, 41 rotas, 977 viagens em dia útil, horário em toda parada (estimado fora da primeira), com shapes                                                                                                                                                                                 |
| BH, convencional e suplementar                  | GTFS da BHTrans e da SUMOB (já usado)                                                   | ✓ ~246 paradas fora de BH, quase todas na divisa. Não cobre as outras cidades                                                                                                                                                                                                                                                             |
| **Metropolitano (DER-MG/Seinfra), ~700 linhas** | **sem GTFS público**: existe um, privado (ver abaixo)                                   | ✓ o sistema de consulta do DER (`consultas.der.mg.gov.br/grgx/sgtm/consulta_linha.xhtml`) mostra o quadro de horários por dia e por ponto de controle, mais as ruas e as paradas em texto, sem coordenadas. O único pedido pela LAI, de 2016, não rendeu GTFS. O "RMBH" do Mobility Database (mdb-687) é, na verdade, o suplementar de BH |
| Betim, linhas municipais                        | Mobilibus (`editor.mobilibus.com/web/bus2you/58mjg`)                                    | ✓ 46 linhas em JSON aberto, mas não documentado: partidas e traçado, sem horário por parada                                                                                                                                                                                                                                               |
| Nova Lima, linhas municipais                    | Via Ouro (`viaourocoletivos.com.br/horarios`)                                           | ✓ só partidas, sem paradas nem traçado                                                                                                                                                                                                                                                                                                    |
| Traçados de 2020 (Agência RMBH)                 | IDE-Sisema, camadas metropolitana (1.054) e municipal (1.169, 23 cidades)               | ✓ GeoJSON e shapefile, sem horário e de 2020                                                                                                                                                                                                                                                                                              |
| Demanda por linha metropolitana                 | dados.mg.gov.br, "Demanda ônibus metropolitano"                                         | ✓ mensal até 10/2026: serve para escolher as linhas que importam                                                                                                                                                                                                                                                                          |
| Metrô                                           | —                                                                                       | ✓ Eldorado e **Novo Eldorado** (aberta em 10/02/2026) ficam em Contagem                                                                                                                                                                                                                                                                   |

**Isso importa mesmo sem expansão:** o metrô montado à mão em `transporte.ts` está desatualizado. A linha 1 ganhou a estação Novo Eldorado (20 estações), e a **linha 2 (Nova Suíça–Amazonas)** funciona desde 03/07/2026, todos os dias das 5h15 às 23h desde novembro. Ainda não achei o intervalo entre trens. As próximas estações (Nova Gameleira, Nova Cintra e Vista Alegre) estão previstas para 2027.

Quem mora em Contagem, Betim ou Nova Lima e trabalha em BH usa quase sempre linha metropolitana. Sem ela, o tempo de ônibus dessas cidades até BH sai errado: "sem rota", ou longo demais pela troca na divisa.

#### O GTFS metropolitano existe, mas não é público

O site [nuuh.app](https://nuuh.app/), de rotas e rastreio de ônibus, mostra as linhas metropolitanas. Conferido em 20/12/2026, abrindo a página e o backend público dela (`uai.nuuh.app`):

- ✓ `GET /v1/lines` lista 1.117 linhas, separadas por origem dos dados:
  - `gtfs-emerald`: BH convencional (317);
  - `gtfs-amethyst`: suplementar (23);
  - **`gtfs-topaz`: 611 "Linhas Metropolitanas", 27 "Linhas BRT Metropolitano" e 138 "Linhas Municipais" de outras cidades.**
- ✓ As paradas de uma linha metropolitana (`/v1/lines/{id}/stops`) vêm com **coordenada** e com a origem `api-mobilibus-otimo`.
- ✓ O quadro de horários (`/v1/lines/{id}/timetable`) traz a **partida e a chegada de cada viagem** por dia da semana, num serviço chamado "Dias Úteis - DER". Exemplo: Terminal Ibirité, partida 05:35 e chegada 07:12.
- Conclusão: a **Mobilibus** mantém um GTFS completo do sistema metropolitano para o **Ótimo**, o consórcio de bilhetagem, com os dados do DER. Esse GTFS provavelmente também alimenta Google Maps e Moovit (~). O nuuh o consome, mas ele **não está publicado** em nenhum catálogo (Mobility Database, Transitland, dados.mg.gov.br).
- O backend do nuuh é de terceiro, sem licença nem documentação. Não serve como fonte do projeto, só como prova de que o dado existe.

**Dá para pegar direto da Mobilibus?** Não de forma aberta. Conferido em 20/12/2026:

- ✓ A Mobilibus publica cada sistema como um projeto, identificado por uma chave.
  - **BH** (`4ch6j`): a chave é oficial e aparece com `accesskey` no conjunto GTFS-RT do dados.pbh.gov.br.
  - **Betim** (`58mjg`): a página de horários da prefeitura aponta para `editor.mobilibus.com/web/bus2you/58mjg`. Essa página usa `/web/timetable-by-service/`, `/web/get-route-info` e também **`/web/get-route-realtime-info`**, de tempo real.
- ✓ O site do Ótimo (`otimoonline.com.br`) não publica chave nenhuma. Para as linhas metropolitanas, aponta só para a consulta do DER; para as municipais, para os sites de cada prefeitura.
- A chave do projeto metropolitano só existe dentro do Ótimo+App e de apps de terceiros.
- ✓ O site público da Mobilibus por cidade (`bus2.info/mg/contagem`, `/mg/betim`, `bus2.mobilibus.com.br/mg/belohorizonte`) fica atrás do **Cloudflare Turnstile**, um bloqueio contra robôs. Não foi contornado.

**E a licença?** Os dados em si não precisam de licença:

- Horários, itinerários e paradas são fatos e "informações de uso comum", que o art. 8º da Lei 9.610/98 exclui da proteção autoral. A proteção de base de dados (art. 7º, XIII) cobre a seleção e a organização, não os dados.
- A Lei 12.587/2012, art. 14, III, garante ao usuário a informação gratuita sobre itinerários, horários e tarifas.
- ✓ Não há termos de uso publicados da Mobilibus nem `robots.txt` que proíba.

O problema não é o dado, é **como chegar nele**:

- A chave metropolitana não é publicada, e o site público tem bloqueio contra robôs.
- Usar uma chave tirada de app, ou contornar o bloqueio, é diferente de ler um endpoint publicado e cria risco operacional: a chave pode ser trocada e o endpoint pode mudar.
- Na extensão publicada na Chrome Web Store, isso ainda exigiria mudar a política de privacidade e as permissões.

O nuuh consegue, mas não se sabe se tem acordo com a Mobilibus.

**Caminho mais rápido:** pedir à **Mobilibus** o feed do projeto Ótimo/RMBH (GTFS e GTFS-RT) para um projeto gratuito e aberto. A empresa já entrega esses dados ao Google, à Here e ao Moovit, e entrega os da PBH como dado aberto. Em paralelo, fazer o pedido pela Lei de Acesso à Informação, abaixo.

**Betim** é outro caso: a própria prefeitura publica o link com a chave (`58mjg`), sem bloqueio. Ler horários e traçados de lá uma vez por mês, na hora de gerar os dados, é aceitável.

#### Segunda pesquisa (20/12/2026)

Feita por outro modelo, com as mesmas regras: sem contornar bloqueio, sem descompilar app, sem varrer chave.

- **Chaves publicadas por órgão oficial**, no mesmo caso de Betim:
  - **Contagem** `2x19t`: o SigaBus da Transcon aponta para `bus2.info/reports/2you/2x19t` (✓ link conferido).
  - **Lagoa Santa** `1yrgn`: a página de horários da prefeitura.
- **Pista metropolitana** `1sb79`: aparece num portal comunitário (Sementinhas de Amor), não oficial, no link da linha 3948. Não se sabe se é o projeto metropolitano inteiro. Serve para citar ao pedir à Mobilibus, não para usar.
- **Termos da Bus2** (`bus2.me/tos`, 25/08/2023): falam da licença dos clientes do editor. Não proíbem nem autorizam o uso por terceiros, e não há programa de API pública.
- **O GTFS metropolitano existe oficialmente:**
  - o edital SEED de 15/12/2020 (desafio 3 da Agência RMBH) cita "GPS em tempo real e arquivo GTFS" do transporte metropolitano;
  - a auditoria da CGE-MG de 2021 registra que a Seinfra e o DER tinham acesso limitado à base dos consórcios.
- **A obrigação é da Seinfra:** o Decreto MG 49.124/2025, art. 24, X, dá à diretoria de informações de transporte metropolitano a tarefa de "transparência e dados abertos". O Decreto MG 48.383/2022 permite a qualquer pessoa pedir a abertura de bases estaduais.
- **Outros apps:** ✓ o PAVION diz usar a "API Bus2 (Mobilibus)" para o tempo real e o DER/MG para os horários. O Moovit diz receber os dados direto da Seinfra. Nenhum dos dois publica as condições de acesso.
- **Contatos:**
  - Mobilibus: `contato@mobilibus.com.br`
  - Bus2: `suporte@bus2.me`
  - Ótimo: `faleotimo@otimoonline.com.br`
  - Seinfra: e-SIC MG

**Veredito:** não há meio publicado e liberado para o conjunto metropolitano. Contagem, Betim e Lagoa Santa têm chave publicada pela prefeitura. Para o resto, fazer os dois pedidos em paralelo:

1. à Seinfra, pelo e-SIC, citando o edital SEED de 2020 e o Decreto 49.124/2025;
2. à Mobilibus e ao Ótimo, pedindo acesso autorizado e citando a pista `1sb79`.

Isso muda o pedido: em vez de "existe GTFS?", pedir **"o GTFS e o GTFS-RT do sistema metropolitano que a Mobilibus produz para o Ótimo/DER, publicados como os da PBH"**. A PBH publica o GTFS e o tempo real dela, feitos pela mesma empresa, com licença CC-BY no dados.pbh.gov.br: é o precedente para o pedido.

Opções, da melhor para a pior:

- **A.** Pedir esse GTFS:
  - à **Seinfra/DER-MG** pela Lei de Acesso à Informação: é dado público de concessão, e o grupo técnico de integração ônibus e metrô foi criado em 29/09/2026;
  - e/ou diretamente à Mobilibus ou ao Ótimo.
- **B.** Falar com o autor do nuuh, que já resolveu a coleta, sobre como ele obtém o feed.
- **C.** Montar um GTFS aproximado a partir da consulta do DER: horários por ponto de controle, traçados da IDE-Sisema e tempo entre paradas pela distância. Dá muito trabalho, quebra quando o site mudar, e a qualidade fica bem abaixo da de BH.
- **D.** Mostrar ônibus como "sem dado" nos bairros fora de BH e de Contagem, mantendo carro, metrô, a pé e bicicleta. Para Nova Lima, que tem perfil de carro, perde-se pouco.

#### Decisão e validação: coletar pela página pública da Mobilibus (20/12/2026)

**Decisão do autor:** não há proibição escrita, a página não tem bloqueio contra robôs e outros projetos (PAVION, nuuh) já usam a mesma fonte. Por isso a coleta é feita pela página pública `editor.mobilibus.com/web/bus2you/{projeto}`, só com chaves que aparecem em páginas públicas.

| Projeto                                                           | Chave   | Onde foi publicada                             | Linhas |
| ----------------------------------------------------------------- | ------- | ---------------------------------------------- | ------ |
| Metropolitano (DER/Ótimo, inclui BRT e algumas linhas municipais) | `1sb79` | portal Sementinhas de Amor, link da linha 3948 | ✓ 779  |
| Contagem (Transcon)                                               | `2x19t` | SigaBus da Transcon                            | ✓ 45   |
| Betim (Transbetim/ECOS)                                           | `58mjg` | página de horários da prefeitura               | ✓ 50   |
| Lagoa Santa                                                       | `1yrgn` | página de horários da prefeitura               | ✓ 20   |

✓ Nenhuma das quatro páginas tem Cloudflare Turnstile. O `1sb79` é o sistema metropolitano inteiro. Exemplos:

- 3831 Nova Lima/BH;
- linhas 5xxx do MOVE Metropolitano (Justinópolis, Terminal Vilarinho, Morro Alto);
- linhas de Betim, Ibirité, Confins, Vespasiano, Lagoa Santa e Sabará;
- municipais de Vespasiano (0114, 0214…).

Os nomes usam bairros, então a contagem por cidade pelo nome subestima. São 779 linhas, contra as 776 do nuuh.

**Endpoints**, conferidos com a linha 3948 (Água Limpa/Belo Horizonte, rota `hf7q`):

| Para quê             | Chamada                                                                                 | O que vem                                                                                                                                                                                                                            |
| -------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| lista de linhas      | `GET /web/bus2you/{projeto}` (HTML)                                                     | `<option value="{rota}">{número} - {nome}`                                                                                                                                                                                           |
| quadro de horários   | `GET /web/timetable-by-service/{projeto}/{rota}`                                        | ✓ `services[]` por tipo de dia ("Dias Úteis - DER", "Sábados - DER", "Domingos - DER"), cada um com `directions[].departures[]` (`time`, `tripId`, `tripHash`, `accessible`). Também `tripTemplate` com as ruas de cada sentido      |
| paradas e traçado    | `POST /web/get-route-info`, com o corpo igual à rota em texto puro (`hf7q`, sem aspas)  | ✓ por sentido: `stops[]` com `lat`, `lon`, `stopId`, `stopName`, `dist` (km) e **`time` (segundos desde a saída)**, além de `totalTime`, `tripId` e `shape` (polyline). Na 3948 são 64 paradas, Guaranis → Av. Washington em 6.215 s |
| horários de uma data | `POST /web/get-timetable-by-day`, corpo `{"route","day":"AAAA-MM-DD","project"}`        | ✓ partidas daquele dia (`d`, `seconds`, `id`)                                                                                                                                                                                        |
| tempo real           | `POST /web/get-route-realtime-info`, corpo `{"project","route","stopId":0,"routeName"}` | ✓ `vehicles[]` com `lat`, `lon`, `pt` (hora da leitura, em ms), `tid` (viagem), `dir` (rumo) e `id`; e `departures[]`                                                                                                                |

**GTFS:**

- Dá para montar um GTFS completo: `routes` vêm da lista; `stops` e `shapes`, do `get-route-info`; `trips` e `stop_times`, das partidas mais o `time` de cada parada; `calendar`, dos tipos de dia.
- É mais rico que a consulta do DER, porque tem coordenada e tempo **por parada**.
- Custo: 2 chamadas por linha, ~1.560 no projeto metropolitano. A 1 chamada por segundo, ~26 min, uma vez por mês.

**Limites vistos:**

1. Os horários por parada são programados, otimistas como os da BHTrans. Vale a mesma folga de pico.
2. O 25/12/2026 voltou igual a um dia útil: os feriados talvez não estejam cadastrados. Para o pico de dia útil, não importa.
3. ~~No tempo real, os ônibus pareciam com a última leitura de ~3 h antes~~: era fuso horário (item 7). Na validação, cada ônibus manda posição nova a cada ~38 s e a leitura chega com ~50 s de idade.
4. Contagem e Betim, testados com uma linha cada no mesmo horário, vieram sem veículo em circulação. Falta conferir num dia útil.
5. O endpoint não é documentado e pode mudar: o gerador tem que falhar alto se o formato mudar, como já faz com as outras fontes.
6. As chamadas não usam acesso nem token.
7. O `pt` do tempo real vem com a hora de Brasília escrita como UTC: parece 3 h velho, mas não é. O `dir` é o rumo do ônibus em graus (conferido contra o movimento real: diferença de 0° a 46°).
8. A `dist` dos pontos vem quebrada em alguns padrões; na 5375, por exemplo, 11 pontos seguidos vêm com 0. Recalcular projetando cada ponto no traçado resolve: a diferença mediana é de 105 m.
9. Muitas linhas têm, além da ida e da volta, uma viagem de ida e volta completa, e é essa que boa parte dos ônibus informa no tempo real. Na ida e volta pela mesma avenida, a volta passa por cima da ida. A implementação e a validação disso estão no Uai, cadê o busão? (`docs/rmbh.md` daquele repositório).

**Para o Uai, cadê o busão?** Feito em 20/12/2026; está no `docs/rmbh.md` daquele repositório:

- linhas metropolitanas na extensão, com o tempo real da Mobilibus;
- o DT do ônibus sai da projeção da posição no traçado, usando também o rumo;
- permissão nova e política de privacidade atualizadas;
- validação ao vivo.

### Ruas, carro, a pé e bicicleta

- ✓ O OSM do Sudeste já baixado cobre tudo: basta aumentar a área do corte em `vias.ts`.
- **Relevo:**
  - Contagem: ✓ a prefeitura publica um modelo de terreno de 0,5 m (`MDT_0_5m`, ImageServer aberto, exportação em GeoTIFF testada), melhor que as curvas de 5 m de BH.
  - Betim e Nova Lima: ✓ só 30 m (ANADEM ou Copernicus GLO-30), ou ~ o modelo de terreno que vem nas cartas do SGB. Com 30 m, a subida a pé e de bicicleta fica grosseira: Nova Lima é muito acidentada.
- A lentidão medida (gravador de trânsito) só cobre BH. Fora, valem os fatores estimados por tipo de rua.

### Comércio (perto do dia a dia e bares)

| Fonte                              | Situação                                                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alvarás das prefeituras            | ✓ nenhuma das três publica                                                                                                                                                                        |
| **CNEFE 2022 (IBGE)**              | ✓ **usável**: coordenada e nome do estabelecimento em cada endereço, sem CNAE. Pelo nome, em Contagem: 181 supermercados, 448 padarias, 219 farmácias, 576 restaurantes e ~1.900 bares. É de 2022 |
| CNPJ da Receita (mensal, dez/2026) | ✓ tem CNAE principal e situação, mas não tem coordenada. Daria para geocodificar pelo CNEFE (CEP + rua + número)                                                                                  |
| OpenStreetMap                      | ✓ não serve: em Contagem tem 15 padarias e 20 farmácias                                                                                                                                           |

O método muda de "CNAE do alvará" para "nome no CNEFE" ou "CNAE do CNPJ geocodificado". Antes de misturar, rodar o método novo em BH e comparar com os alvarás.

### Escolas, saúde e parques

- **Escolas:**
  - ✓ CNEFE espécie 4: Contagem 454, Betim 299, Nova Lima 75.
  - ✓ camada ESCOLAS da prefeitura de Contagem: 351.
  - ~ o Catálogo de Escolas do INEP talvez traga coordenada (não foi testado).
- **Saúde:**
  - ✓ CNES (`cnes_estabelecimentos_csv.zip`, 18/12/2026), com coordenada em 91% dos registros.
  - Unidades ativas: Contagem 70 UBS, 5 hospitais gerais e 7 UPAs; Betim 42, 4 e 5; Nova Lima 22, 5 e 2.
  - Áreas de abrangência das UBS: só Contagem tem (79 polígonos).
- **Parques:**
  - ✓ OSM `leisure=park`: Contagem 150, Betim 187, Nova Lima 59. Inclui praças e áreas de condomínio, então precisa de filtro.
  - Contagem também publica uma camada de parques com 9 polígonos.

### Inundação, ruído e ferrovia

- **Inundação:**
  - ✓ SGB, camada `inundacao` (2019, alta, média e baixa): Contagem 530 polígonos, Betim 1.097, Nova Lima 864.
  - Há também setores de risco geológico e as cartas de suscetibilidade de 2014/2015.
  - Na ficha, a fonte é outra que a de BH (Defesa Civil): dizer qual.
- **Ruído:**
  - ✓ o plano de ruído da Pampulha (CCR, 2024) fica dentro de BH.
  - Confins: ✓ não foi achado publicado. Por ora, as cidades novas ficam sem zona de ruído de aeroporto.
- **Ferrovia:** ✓ OSM `railway=rail` cobre Contagem e Betim. Nova Lima não tem ferrovia ativa no OSM.

## Toda a região metropolitana: o que dá para ter em cada um dos 34 municípios

Levantamento de 20/12/2026, com os arquivos baixados e contados, não estimados. É o que existe **hoje** em fonte aberta ou pública para responder às perguntas do site em cada município da RMBH.

**Como ler o quadro:**

- **Bairros:**
  - "IBGE" = bairros oficiais na Malha de Bairros 2022, que só existe para BH e Betim;
  - "CNEFE" = nomes de bairro do cadastro de endereços do Censo 2022 com 50 ou mais endereços, que dão para desenhar o polígono a partir dos endereços;
  - em Contagem também há o mapa da prefeitura.
- **Segurança:** roubos e furtos consumados da Sejusp de 11/2025 a 10/2026 e a fração sem bairro preenchido. É o mesmo arquivo que o projeto já baixa.
- **Comércio:** estabelecimentos do CNEFE (espécie 6) contados pelo nome (supermercado, mercearia, sacolão; padaria, panificadora; farmácia, drogaria). É de 2022 e subestima: muito comércio não tem o tipo no nome.
- **Escolas:** endereços de ensino do CNEFE (espécie 4). Hospitais e UPAs: CNES de 18/12/2026, só unidades ativas.
- **Inundação e risco:** polígonos de inundação e setores de risco geológico do Serviço Geológico do Brasil.
- **Ônibus metropolitano:** paradas e linhas do projeto `1sb79` da Mobilibus dentro do limite do município (malha do IBGE). As linhas que só passam pela cidade também contam.

| Município            | Bairros                         | Segurança (registros 12 m · sem bairro) | Mercados / padarias / farmácias | Escolas | UBS / hospitais / UPA | Inundação · risco (setores) | Ônibus metropolitano (paradas · linhas) | Ônibus municipal                  | Preço                                             |
| -------------------- | ------------------------------- | --------------------------------------- | ------------------------------- | ------- | --------------------- | --------------------------- | --------------------------------------- | --------------------------------- | ------------------------------------------------- |
| Baldim               | CNEFE (24)                      | 58 · 41%                                | 26 / 9 / 4                      | 11      | 2 / 0 / 0             | — · —                       | 0 · 0                                   | —                                 | —                                                 |
| Belo Horizonte       | PBH (493)                       | 59.486 · 1%                             | alvarás PBH                     | PBH     | 165 / 39 / 11         | 694 · —                     | 2.239 · 455                             | GTFS BHTrans                      | ITBI + anúncios                                   |
| Betim                | IBGE (126)                      | 4.626 · 4%                              | 635 / 256 / 118                 | 299     | 42 / 4 / 5            | 1.097 · 180                 | 1.864 · 146                             | Mobilibus `58mjg`                 | FipeZAP (cidade), Loft (venda), planta de valores |
| Brumadinho           | CNEFE (77)                      | 382 · 35%                               | 59 / 16 / 4                     | 36      | 18 / 1 / 1            | — · 4                       | 268 · 12                                | —                                 | —                                                 |
| Caeté                | CNEFE (42)                      | 279 · 29%                               | 74 / 23 / 16                    | 36      | 11 / 1 / 0            | — · 37                      | 248 · 9                                 | —                                 | —                                                 |
| Capim Branco         | CNEFE (19)                      | 44 · 11%                                | 29 / 7 / 3                      | 16      | 4 / 0 / 0             | — · —                       | 116 · 6                                 | —                                 | —                                                 |
| Confins              | CNEFE (14)                      | 248 · 20%                               | 9 / 4 / 4                       | 7       | 4 / 0 / 0             | — · —                       | 125 · 33                                | —                                 | —                                                 |
| Contagem             | prefeitura (259) ou CNEFE (185) | 10.455 · 4%                             | 877 / 418 / 213                 | 454     | 70 / 5 / 7            | 530 · 28                    | 2.126 · 309                             | GTFS Transcon + Mobilibus `2x19t` | FipeZAP (cidade), Loft (venda)                    |
| Esmeraldas           | CNEFE (100)                     | 544 · 14%                               | 215 / 55 / 16                   | 67      | 17 / 1 / 0            | — · 55                      | 864 · 62                                | —                                 | —                                                 |
| Florestal            | CNEFE (20)                      | 76 · 42%                                | 12 / 2 / 3                      | 8       | 2 / 0 / 1             | — · —                       | 30 · 4                                  | —                                 | —                                                 |
| Ibirité              | CNEFE (78)                      | 925 · 8%                                | 292 / 128 / 43                  | 116     | 27 / 1 / 1            | 139 · 110                   | 838 · 72                                | Mobilibus (chave não publicada)   | —                                                 |
| Igarapé              | CNEFE (79)                      | 448 · 11%                               | 96 / 30 / 19                    | 39      | 11 / 0 / 1            | — · 6                       | 596 · 44                                | —                                 | —                                                 |
| Itaguara             | CNEFE (37)                      | 77 · 49%                                | 27 / 12 / 12                    | 12      | 6 / 1 / 0             | — · 11                      | 37 · 1                                  | —                                 | —                                                 |
| Itatiaiuçu           | CNEFE (25)                      | 213 · 43%                               | 21 / 8 / 4                      | 13      | 5 / 0 / 0             | — · —                       | 65 · 2                                  | —                                 | —                                                 |
| Jaboticatubas        | CNEFE (90)                      | 174 · 37%                               | 53 / 9 / 5                      | 25      | 6 / 1 / 0             | — · —                       | 246 · 6                                 | —                                 | —                                                 |
| Juatuba              | CNEFE (34)                      | 327 · 13%                               | 81 / 24 / 9                     | 28      | 13 / 0 / 1            | — · —                       | 214 · 12                                | —                                 | —                                                 |
| Lagoa Santa          | CNEFE (80)                      | 824 · 7%                                | 92 / 38 / 20                    | 65      | 20 / 2 / 1            | — · —                       | 497 · 40                                | Mobilibus `1yrgn`                 | Loft (venda)                                      |
| Mário Campos         | CNEFE (19)                      | 85 · 12%                                | 22 / 17 / 3                     | 15      | 5 / 0 / 1             | — · —                       | 109 · 9                                 | —                                 | —                                                 |
| Mateus Leme          | CNEFE (40)                      | 391 · 15%                               | 101 / 22 / 10                   | 27      | 15 / 1 / 1            | — · —                       | 97 · 8                                  | —                                 | —                                                 |
| Matozinhos           | CNEFE (28)                      | 254 · 11%                               | 76 / 17 / 12                    | 33      | 11 / 1 / 1            | — · —                       | 342 · 22                                | —                                 | —                                                 |
| Nova Lima            | CNEFE (94)                      | 1.274 · 13%                             | 133 / 42 / 15                   | 75      | 22 / 5 / 2            | 864 · 15                    | 406 · 42                                | Via Ouro (só partidas)            | Loft (venda)                                      |
| Nova União           | CNEFE (20)                      | 31 · 32%                                | 22 / 4 / 4                      | 9       | 2 / 0 / 1             | — · —                       | 72 · 3                                  | —                                 | —                                                 |
| Pedro Leopoldo       | CNEFE (46)                      | 447 · 9%                                | 78 / 32 / 19                    | 60      | 21 / 2 / 1            | — · —                       | 745 · 69                                | —                                 | —                                                 |
| Raposos              | CNEFE (22)                      | 55 · 16%                                | 33 / 11 / 3                     | 15      | 4 / 0 / 0             | — · 7                       | 85 · 7                                  | —                                 | —                                                 |
| Ribeirão das Neves   | CNEFE (127)                     | 2.095 · 3%                              | 619 / 216 / 79                  | 239     | 72 / 1 / 2            | — · 25                      | 1.420 · 131                             | —                                 | —                                                 |
| Rio Acima            | CNEFE (21)                      | 71 · 28%                                | 30 / 6 / 3                      | 12      | 3 / 0 / 0             | — · 7                       | 39 · 5                                  | —                                 | —                                                 |
| Rio Manso            | CNEFE (23)                      | 12 · 25%                                | 14 / 4 / 2                      | 5       | 3 / 0 / 0             | — · —                       | 113 · 3                                 | —                                 | —                                                 |
| Sabará               | CNEFE (87)                      | 862 · 12%                               | 251 / 86 / 31                   | 86      | 20 / 2 / 1            | 671 · 27                    | 460 · 47                                | —                                 | —                                                 |
| Santa Luzia          | CNEFE (92)                      | 1.817 · 6%                              | 343 / 103 / 67                  | 148     | 30 / 2 / 1            | 484 · 75                    | 1.232 · 122                             | —                                 | —                                                 |
| São Joaquim de Bicas | CNEFE (47)                      | 367 · 12%                               | 74 / 18 / 11                    | 17      | 12 / 0 / 1            | — · —                       | 287 · 37                                | —                                 | —                                                 |
| São José da Lapa     | CNEFE (14)                      | 162 · 10%                               | 48 / 13 / 5                     | 18      | 9 / 0 / 0             | — · —                       | 213 · 32                                | —                                 | —                                                 |
| Sarzedo              | CNEFE (30)                      | 257 · 9%                                | 52 / 24 / 9                     | 30      | 11 / 1 / 1            | — · —                       | 252 · 23                                | —                                 | —                                                 |
| Taquaraçu de Minas   | CNEFE (24)                      | 56 · 57%                                | 8 / 6 / 1                       | 4       | 3 / 0 / 0             | — · —                       | 135 · 19                                | —                                 | —                                                 |
| Vespasiano           | CNEFE (52)                      | 977 · 3%                                | 222 / 75 / 32                   | 106     | 22 / 1 / 1            | — · 5                       | 606 · 83                                | —                                 | —                                                 |

**Valem para todos os municípios, sem exceção:**

- **Ruas** (OpenStreetMap): os tempos de carro, a pé e de bicicleta.
- **Relevo** de 30 m (ANADEM ou Copernicus). Contagem tem o de 0,5 m.
- **Parques e ferrovia** pelo OpenStreetMap.
- **População** pelo Censo 2022: por bairro só em BH e Betim; nos outros, por setor censitário ou contando os domicílios do CNEFE.

**O que falta, por pergunta:**

| Pergunta         | Falta onde                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preço de aluguel | em todos menos BH: não há fonte aberta por bairro                                                                                                                                                   |
| Preço de compra  | por bairro, só a amostra de anúncios da Loft em Contagem, Betim, Nova Lima e Lagoa Santa. Média da cidade (FipeZAP) em Contagem e Betim                                                             |
| Ônibus           | as linhas municipais fora de Contagem, Betim e Lagoa Santa. Nos outros municípios, só as metropolitanas. Baldim não tem parada metropolitana; Itaguara, Itatiaiuçu e Florestal têm muito pouco      |
| Segurança        | nos municípios rurais (Baldim, Florestal, Itaguara, Itatiaiuçu, Taquaraçu de Minas, Jaboticatubas, Brumadinho) 35% a 57% dos registros não têm bairro: o dado é bom para a cidade, fraco por bairro |
| Inundação        | só 7 municípios têm mancha mapeada pelo SGB. Nos outros, a ficha diria "sem mapeamento", não "não alaga"                                                                                            |

**Leitura prática:**

- Contagem, Betim, Ribeirão das Neves, Santa Luzia, Vespasiano, Ibirité, Sabará, Nova Lima e Lagoa Santa têm volume para responder quase tudo **menos o preço**.
- Os municípios pequenos e rurais (Baldim, Florestal, Rio Manso, Taquaraçu, Nova União, Itaguara) têm pouco bairro, pouco ônibus e pouco registro. Para o perfil do site, de quem procura bairro para morar e trabalhar ou estudar em BH, não valem o esforço na primeira expansão.

## Quais cidades entram: as 9 de onde mais gente vai para BH

O fluxo casa-trabalho do Censo 2022 por município ainda não foi publicado; o do Censo 2010 é velho. A medida usada aqui é mais recente:

- **fonte:** passageiros de outubro de 2026 nas linhas metropolitanas que entram em BH ("Demanda ônibus metropolitano", Seinfra, dados.mg.gov.br);
- **atribuição:** cada linha conta para a cidade fora de BH onde ela tem mais paradas (traçados da Mobilibus).

| Cidade             | Passageiros/mês em linhas para BH |
| ------------------ | --------------------------------- |
| Contagem           | 2,14 milhões                      |
| Ribeirão das Neves | 1,20 milhão                       |
| Sabará             | 826 mil                           |
| Ibirité            | 704 mil                           |
| Santa Luzia        | 560 mil                           |
| Betim              | 539 mil                           |
| Nova Lima          | 520 mil                           |
| Vespasiano         | 321 mil                           |
| Esmeraldas         | 115 mil                           |
| Lagoa Santa        | 103 mil                           |

**Cuidados:**

- 146 linhas não casaram o código com a demanda (ex.: "100 PL"), então algumas cidades ficam subestimadas.
- Contagem não conta quem vai de metrô.
- O número é de passageiros nos dois sentidos, não de pessoas, e não inclui quem vai de carro.

**Lista escolhida:** Contagem, Ribeirão das Neves, Sabará, Ibirité, Santa Luzia, Betim, Nova Lima, Vespasiano e Lagoa Santa.

- As oito primeiras somam mais de 90% do fluxo.
- Lagoa Santa entra pelo perfil: quem procura casa e condomínio, como em Nova Lima. Também tem preço de venda da Loft.

**O que essas 9 têm:**

- ✓ **Em todas:** bairros, segurança, comércio, escolas, saúde, parques, ruas, relevo e ônibus metropolitano.
- **Bairros:** oficiais só em Betim. Contagem tem o mapa da prefeitura; as outras usam o CNEFE.
- **Relevo:** de 0,5 m só em Contagem; nas outras, de 30 m.
- **Inundação:** falta em Ribeirão das Neves, Vespasiano e Lagoa Santa.
- **Ônibus municipal:** só Contagem, Betim e Lagoa Santa.
- **Preço:** falta aluguel por bairro em todas. A compra por bairro existe só em Contagem, Betim, Nova Lima e Lagoa Santa, por amostra de anúncios. É o único bloqueio.

## Mínimo viável por cidade

| Cidade        | Bairros          | Tempo: carro, a pé, bicicleta | Metrô | Ônibus                                                       | Preço de venda               | Aluguel | Prioridades |
| ------------- | ---------------- | ----------------------------- | ----- | ------------------------------------------------------------ | ---------------------------- | ------- | ----------- |
| **Contagem**  | prefeitura (259) | ✓ relevo de 0,5 m             | ✓     | municipal ✓; metropolitano ✓ (Mobilibus)                     | ✗ sem fonte por bairro       | ✗       | ✓ todas     |
| **Betim**     | IBGE (126)       | ✓ relevo de 30 m              | —     | municipal ✓ (Mobilibus `58mjg`); metropolitano ✓ (Mobilibus) | só posição relativa (planta) | ✗       | ✓ todas     |
| **Nova Lima** | CNEFE (~94)      | ✓ relevo de 30 m              | —     | metropolitano ✓ (Mobilibus); municipal Via Ouro ✗            | ✗                            | ✗       | ✓ todas     |

**Conclusão:** cinco das sete prioridades e os tempos de carro, a pé, de bicicleta e de metrô dão para fazer agora, só com fontes abertas. O que trava é o **preço**: sem ele, o passo "até quanto quer pagar", que é o motivo de quem olha para Contagem e Betim, não funciona. Antes de qualquer código:

1. escrever para A Corrida dos Bairros pedindo as três cidades;
2. pedir pela LAI o ITBI de Contagem, Betim e Nova Lima, e à Seinfra o GTFS metropolitano que a Mobilibus produz para o Ótimo;
3. atualizar o metrô de BH (Novo Eldorado e linha 2), que já vale hoje.

Se o preço vier, a ordem sugerida é Contagem, depois Nova Lima (só carro e metrô no ônibus) e, por último, Betim.

## Custos técnicos previstos

- **Tamanho das tabelas:** +~480 bairros e +~30 lugares. As matrizes vão de 8,5 MB para ~18 MB. É hora do formato `Uint8` descrito em `dados/src/tempos/LEIAME.md`.
- **Trava do `gerar`:** o número fixo de 493 bairros e o "preço confiável em pelo menos 170" viram regras por cidade.
- **Mapa:** o SVG usa a caixa das regionais de BH. Seria preciso refazer a projeção para a região, e BH fica menor na tela.
- **Comparação justa:** em BH, o comércio vem dos alvarás e a inundação da Defesa Civil; fora, do CNEFE e do SGB. "Média da cidade" passa a ser a de cada município, ou da região, uma decisão de produto ainda aberta.

## Fontes

- IBGE, Malha de Bairros 2022: <https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/26565-malhasde-setores-censitarios-divisoes-intramunicipais.html>
- IBGE, CNEFE 2022 por município: <https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/31_MG/>
- Receita Federal, CNPJ: <https://arquivos.receitafederal.gov.br/index.php/s/YggdBLfdninEJX9>
- CNES: <https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos_csv.zip>
- SGB, gestão territorial: <https://geoportal.sgb.gov.br/server/rest/services/gestaoterritorial/>
- ANADEM: <https://www.ufrgs.br/hge/download-anadem/>
- Transcon, GTFS de Contagem: <https://www.transcon.contagem.mg.gov.br/portal/servicos/1025/transporte-coletivo/>
- DER-MG, consulta de linhas: <https://www.consultas.der.mg.gov.br/grgx/sgtm/consulta_linha.xhtml>
- DER-MG, pedido de GTFS de 2016: <https://www.der.mg.gov.br/respostas-portal-da-transparencia/1331-planilha-aberta-com-as-informacoes-dos-numeros-e-nomes-dos-onibus-da-rmbh>
- IDE-Sisema, linhas metropolitanas: <https://idesisema.meioambiente.mg.gov.br/geonetwork/srv/api/records/9749d033-d545-4497-867d-78ee102a3d13>
- IDE-Sisema, linhas municipais: <https://idesisema.meioambiente.mg.gov.br/geonetwork/srv/api/records/33b03975-d5cf-45ae-8f97-46813370bedd>
- Betim, horários: <https://www.betim.mg.gov.br/horarios-de-onibus--rotativo-e-educacao-para-o-transito>
- Via Ouro (Nova Lima): <https://www.viaourocoletivos.com.br/horarios/index.html>
- Novo Eldorado: <https://www.mg.gov.br/pro-brumadinho/noticias/governo-de-minas-inaugura-estacao-novo-eldorado-do-metro-da-rmbh>
- Linha 2: <https://www.agenciaminas.mg.gov.br/noticia/governo-de-minas-inaugura-estacoes-nova-suica-e-amazonas-da-linha-2-do-metro-marco-na-mobilidade-para-belo-horizonte> e <https://www.em.com.br/gerais/2026/09/7505989-obras-no-metro-bh-veja-o-funcionamento-da-linha-2.html>
- Grupo técnico da Seinfra: <https://diariodotransporte.com.br/2026/10/19/seinfra-cria-grupo-tecnico-para-integrar-onibus-municipais-metropolitanos-e-metro-na-grande-belo-horizonte/>
- nuuh.app (prova de que o GTFS metropolitano existe): <https://nuuh.app/>
- FipeZAP venda, nov/2026: <https://downloads.fipe.org.br/indices/fipezap/fipezap-202611-residencial-venda.pdf>
- A Corrida dos Bairros, metodologia e licença: <https://acorridadosbairros.com.br/metodologia/>
- Portas/Loft: <https://portas.com.br/dados-inteligencia/bairros-mais-valorizados-brasil-2025/>
- Betim, Lei 7.735/2024 (planta de valores): <https://legislativo.camarabetim.mg.gov.br/NormaJuridica/ShowNormaJuridica/80650>
- IPEAD/UFMG: <https://site.ipead.face.ufmg.br/divulgacoes/mercado-imobiliario-bh/>
