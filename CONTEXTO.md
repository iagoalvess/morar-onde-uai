# Contexto do projeto

Leia isto antes de mexer. É o resumo do que foi decidido e de onde o projeto está. Os detalhes técnicos ficam em [README.md](README.md), [CONTRATO.md](CONTRATO.md), [dados/DADOS.md](dados/DADOS.md), [dados/src/tempos/LEIAME.md](dados/src/tempos/LEIAME.md) e [transito/LEIAME.md](transito/LEIAME.md).

## O que é

**Morar em BH** é um site que sugere bairros de Belo Horizonte para morar a partir da rotina da pessoa:

- aonde ela vai todo dia (até 3 lugares);
- como vai (ônibus, metrô, a pé, bicicleta ou carro);
- o tempo máximo de viagem;
- se vai alugar ou comprar, e até quanto quer pagar;
- de 1 a 3 prioridades: custo-benefício, perto do dia a dia, silêncio, segurança, hospitais e parques. Escolas saiu em dez/2026: 97% dos bairros têm escola a até 10 min a pé, então não separava nada; deixou de ser medida.

O resultado mostra os bairros com mapa e ficha de cada um, com todo dado acompanhado da fonte, e links para os portais de anúncio.

O site é estático e faz toda a conta no navegador. Não tem servidor, conta nem banco de dados. É gratuito: Cloudflare Pages para o site e Cloudflare Worker com R2 para o gravador de trânsito.

## Decisões que valem para tudo

- **Privacidade:** não perguntar nada sensível (renda, nome, contato, idade, família ou endereço exato) e não guardar respostas. A busca só vai para o endereço da página (`#alugar&perto=...`) se a pessoa copiar o link. A única coisa guardada no navegador é a escolha de tema.
- **Tom:** sério, claro e sem jargão. O jeito mineiro fica só no nome. Termos técnicos (mediana, GTFS, base, algoritmo) não aparecem para o usuário; as notas de fonte também são em linguagem simples. Frases curtas, no máximo três linhas por bloco.
- **Visual:** inspirado ao máximo no america.gov:
  - preto com texto branco, mais o tema claro opcional;
  - caixa central sobre a foto e carrossel que começa tocando (pausado só para quem pede menos movimento), com controles pequenos;
  - crédito de cada foto num ⓘ pequeno;
  - cartões de foto só informativos, sem nada interativo abaixo da busca;
  - menu em painel no canto superior direito, com links grandes;
  - fotos em HD, de domínio público ou licença livre (ver [CREDITOS.md](CREDITOS.md)).
- **Ícone:** a Casa Kubitschek, na Pampulha, com o telhado em "V" (`marca/icone.svg`; o `favicon.svg` tem menos janelas para ler em tamanho pequeno). Escolhida em 24/12/2026 no lugar do Edifício Niemeyer. A garça com a igrejinha é só do Segurança em BH.
- **Dados:** só dados reais e conferidos, com data. Ficou de fora o que é velho ou pouco útil: ladeiras, iluminação, nota do IDEB, risco geológico de 1996. Nada que estigmatize bairros (renda do IBGE, rótulo de vila ou favela).
- **"Perto":** é medido no bairro inteiro, numa grade de 75 m, e não a partir do centro. Por isso os textos dizem "em quase todo o bairro" e evitam números precisos falsos.
- **Comércio:** é classificado pela atividade principal do alvará (o primeiro CNAE). Contar as atividades secundárias inflava os números.

## Estado em 20/12/2026

**Pronto e no repositório:**

- **Site completo:** os 6 passos, o resultado com mapa, cartões e ficha, a comparação, os links dos portais e o menu.
- **Dados:** 493 bairros e 721 lugares.
- **Tempos de viagem:** 6 meios, ida no pico da manhã e volta no da tarde.
- **Aluguel:** modelo calibrado com anúncios (A Corrida dos Bairros) e conferido com o FipeZAP. Erro médio de 13,6% no geral e 6,7% nos bairros baratos; 220 bairros com estimativa. Só estima com 5 vendas de casa ou apartamento, ou com anúncios no bairro: com menos que isso, o Maria Goretti saía a R$ 14/m².
- **Preço:** linha deslizante de R$ 600 a sem limite. Começa em "Até R$ 2.000" (na compra, em R$ 400 mil), com a parte preenchida em branco.
- **Tamanho mínimo:** o bairro entra se o orçamento der para pelo menos 30 m², o tamanho de uma kitnet ou de um quarto e sala. Com 40 m², a periferia sumia dos orçamentos baixos: com R$ 1.000 apareciam 13 bairros; com 30 m², 104.
- **Ônibus no pico:** folga provisória de 50% sobre a tabela da BHTrans (ver "Depois de 8/1/2027").
- **Visual:**
  - tema claro e escuro, com seletor no Menu e padrão automático;
  - menu em painel no canto superior direito;
  - caixa de busca que acompanha a rolagem e aceita lugares;
  - carrossel em todos os passos;
  - topo nas medidas do america.gov.
- **Rodapé:** "Projeto independente, com dados públicos", os links Privacidade, Termos de uso e Dados, e "Feito em Belo Horizonte".
- **Página Dados** (`/dados`): cada fonte com período e estado. Os estados são ✓ em dia, ! atrasada, relógio para fonte que não muda e X para ainda não disponível. O resumo fica verde quando nenhum dado mensal passou de 45 dias.

**Na Cloudflare, conta do autor:**

- o Worker `morar-onde-uai-transito`, já publicado;
- o bucket R2 `morar-onde-uai-transito`, com expiração em 180 dias.

O Worker grava o feed de posição dos ônibus nos dias úteis de 1 a 7 de cada mês, das 6h às 20h. O token R2, só de leitura, está no `.env` local, que fica fora do git.

**Ainda não feito:**

1. ~~**Publicar o site**~~ (feito em 20/12/2026): no ar em https://morar-onde-uai.pages.dev.
   - O projeto Pages foi criado pela API da Cloudflare: o `wrangler pages project create` (4.176) criou um Worker no lugar, que foi apagado, como o README avisa.
   - `npm run deploy` publica normalmente.
2. ~~**Repositório no GitHub e segredos**~~ (feito em 20/12/2026): github.com/iagoalvess/morar-em-bh.
   - Segredos `CLOUDFLARE_API_TOKEN` (só Cloudflare Pages: Edit) e `CLOUDFLARE_ACCOUNT_ID` cadastrados pela API do GitHub, porque o `gh` não está instalado.
   - Os workflows têm permissão de escrita.
3. ~~**Netimóveis**~~ (resolvido em 20/12/2026): formato `/{locacao|venda}/minas-gerais/belo-horizonte/bairros/{bairro}`, tirado do sitemap de bairros do próprio portal. 171 bairros têm página no aluguel e 237 na venda; os outros abrem a busca de BH inteira.
4. ~~**ZAP**~~ (resolvido em 20/12/2026): o ZAP abrevia palavras sem padrão fixo (`s-pedro`, `jd-america`, `cid-nova`, `n-sra-de-fatima`) e às vezes acrescenta a regional (`sta-rita-barreiro`). O endereço de cada bairro sai do guia de bairros do ZAP: 325 de 493 casam; os outros abrem a busca de BH em vez de dar 404.
   - As exceções ficam em `site/src/lib/portais-bairros.ts`, gerado por `npm run portais -w dados -- --zap <guia.html>`.
   - O ZAP recusa pedido automático (Cloudflare), então a página do guia é salva à mão pelo navegador.
   - Rodar só quando um link reclamar; não entra na rotina mensal.
5. ~~**Nome da fonte serifada**~~ (resolvido em 20/12/2026): é a Source Serif 4 da Adobe, versão variável 4.004 (OFL), lida da tabela de nomes do próprio arquivo. Crédito em CREDITOS.md e licença corrigida em `site/public/fontes/LICENCA-serifa.txt`, que dizia "Google Inc.".
6. ~~**Endereço da página Dados**~~ (resolvido em 20/12/2026): passou para `/dados`, testado no simulador do Pages (`wrangler pages dev`).
   - A página e os arquivos em `/dados/...` convivem sem conflito.
   - O único cuidado é `/dados/` com barra no fim: cairia na regra de cache de uma semana de `/dados/*` do `_headers`, então `site/public/_redirects` manda para `/dados`.
7. **Diagnóstico dos tempos de ônibus** (adiado para depois de 8/1/2027, decisão do autor: será feito junto com o tempo real gravado). Em 20/12/2026, um agente investigava por que a tabela dá Venda Nova → UFMG em 39 min, se o autor leva cerca de 60 na linha 64. Ele confere a rota escolhida, o ponto de partida e o horário programado. Se achar erro no cálculo, corrija e reveja a folga de 50%, para não contar o atraso duas vezes.
8. **Trânsito medido, em uso desde 22/12/2026** (gravação de 21–22/12; tirar `DIAS_EXTRAS` em `transito/src/calendario.ts` e o segundo cron do `wrangler.toml`). Decisão do autor: usar já. Método e validação em `transito/LEIAME.md`. **Ônibus:** atraso medido por sublinha (validação com metade dos ônibus: erro 8,7%, contra 29,4% da folga de 50% antiga), só no tempo dentro do ônibus, × correção de férias (nível `NIVEL_PICO` = 1,5, da linha 64 relatada pelo autor). **Carro:** a tabela por tipo de rua × ajuste relativo por célula (mais lento onde o pico é pior que o típico); o nível fica o da tabela, porque a semana de festas quase não teve lentidão. **Moto** (meio 5, desde 22/12/2026): os caminhos do carro com 30% menos tempo (`DERIVADOS` em `site/src/lib/tempos.ts`), decisão do autor, sem medida própria. Também corrigido o RAPTOR (podava caminhos com baldeação sobrando). **Pendente:** gravar uma semana fora de férias (março) para trocar a correção de férias pelo medido.

**Depois de 8/1/2027** (fim da primeira semana gravada):

1. rodar `node --env-file=.env dados/src/transito/gerar.ts`;
2. conferir os fatores dos corredores (Antônio Carlos, Cristiano Machado, Amazonas, Contorno);
3. regenerar os tempos (`npm run tempos`) e publicar;
4. **Ônibus no pico:** hoje os tempos de ônibus levam uma folga provisória de 50% (`FOLGA_PICO` em `site/src/lib/tempos.ts`), porque a tabela da BHTrans é otimista no pico (linha 64, Venda Nova → UFMG: 39 min na tabela, ~60 na prática). Medir o tempo real por linha com o feed gravado e trocar a folga pelo fator medido;
5. em `site/src/componentes/Atualizacoes.tsx`, trocar o "Ainda não disponível" (ícone X) do trânsito por "Em dia", com o mês da medição.

O carro passa então a usar a lentidão medida em vez da estimativa por tipo de rua. Janeiro é férias escolares: troque pelos dados de fevereiro quando saírem.

## Rotina mensal

- **Dia 20:** o workflow **Dados** baixa as fontes, regenera e publica sozinho, depois que o GitHub estiver configurado.
- **Aluguel:** `cd dados && node src/aluguel/atualizar.ts && npm run gerar`. Os números do FipeZAP entram à mão, a partir do PDF do mês.
- **Trânsito:** depois do dia 7, rodar a análise e versionar `dados/transito/fatores.json`.

## Visão de futuro

Em ordem de valor para quem usa:

1. **Trânsito medido:** fatores por mês e por faixa horária, com a média de vários meses para tirar o efeito das férias. Considerar as faixas exclusivas de ônibus, onde o ônibus anda mais rápido que o carro.
2. **Aluguel cada vez mais certo:**
   - mais fontes de anúncios e histórico mensal;
   - estimativa separada para kitnet, apartamento e casa: hoje o m² vem de anúncios de apartamento, e a kitnet costuma ser mais cara por m² e a casa da periferia, um pouco mais barata;
   - mostrar a tendência do bairro, subindo ou caindo.
3. **Páginas por bairro** (`/bairro/savassi`): a ficha completa com endereço próprio, boa para busca no Google e para compartilhar.
4. **Mais horários:** ônibus à noite e no fim de semana, para quem trabalha em turno ou estuda à noite.
5. **Extensão do Chrome (v2):** nos anúncios do QuintoAndar, ZAP, OLX e Netimóveis, mostrar a ficha do bairro do imóvel e o tempo até os lugares da pessoa. Reaproveita os mesmos dados e a experiência do "Busão em BH".
6. **Busca por endereço:** recusada por enquanto. Bairros e pontos conhecidos bastam; voltar a pensar se houver pedido.
7. **Alertas:** avisar quando o preço de um bairro mudar muito. Exige guardar um contato, o que vai contra a regra de não guardar nada; só com consentimento explícito.
8. **Outras cidades da região metropolitana:** levantamento completo em [PESQUISA_RMBH.md](PESQUISA_RMBH.md) (20/12/2026).
   - **Cidades:** as 9 de onde mais gente vai para BH: Contagem, Ribeirão das Neves, Sabará, Ibirité, Santa Luzia, Betim, Nova Lima, Vespasiano e Lagoa Santa.
   - **Ônibus metropolitano:** resolvido pela página pública da Mobilibus. O Busão em BH já usa.
   - **Demais dados:** quase tudo tem fonte nacional (IBGE/CNEFE, CNES, Sejusp, SGB, OSM).
   - **Bloqueio:** o preço por bairro (aluguel em nenhuma; venda parcial em 4).
   - **Antes de programar:** pedir as cidades à A Corrida dos Bairros e o ITBI às prefeituras pela Lei de Acesso à Informação.

**Recusados de propósito:** escolas e nota do IDEB (quase todo bairro tem escola perto), ladeiras, iluminação pública e perguntas sobre renda ou família.

## Infraestrutura e limites gratuitos

| Serviço           | Uso                                                    | Limite gratuito                                                     |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------------------- |
| Cloudflare Pages  | site estático                                          | requisições ilimitadas; 500 publicações por mês; 25 MiB por arquivo |
| Cloudflare Worker | gravador, ~5.900 execuções por mês, 1–2 ms de CPU cada | 100 mil execuções por dia; 10 ms de CPU                             |
| R2                | ~690 MB por mês, expira em 180 dias (~4 GB no total)   | 10 GB; 1 milhão de gravações por mês                                |
| GitHub Actions    | CI, dados e publicação                                 | ilimitado em repositório público                                    |

O feed da PBH às vezes recusa pedidos vindos da Cloudflare (403). O gravador tenta de novo depois de 5 s e de 15 s.

## Onde estão as coisas fora do repositório

- `C:\Projetos\Pessoais\imovel-bh\privado`: o protótipo HTML aprovado (`design/prototipo.html`), a validação dos dados (`VALIDACAO.md`), as direções de design (`design/DIRECOES.md`) e os scripts de teste dos dados (`dados-teste/`). É o arquivo histórico; o site atual já substitui o protótipo.
- `dados/brutos/` (~1,8 GB, fora do git): o cache dos downloads. Pode ser apagado; o `npm run baixar` baixa de novo.
