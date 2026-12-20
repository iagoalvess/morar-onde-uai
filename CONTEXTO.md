# Contexto do projeto

Leia isto antes de mexer. É o resumo do que foi decidido e de onde o projeto está. Os detalhes técnicos ficam em [README.md](README.md), [CONTRATO.md](CONTRATO.md), [dados/DADOS.md](dados/DADOS.md), [dados/src/tempos/LEIAME.md](dados/src/tempos/LEIAME.md) e [transito/LEIAME.md](transito/LEIAME.md).

## O que é

**Morar onde, uai?** é um site que sugere bairros de Belo Horizonte para morar a partir da rotina da pessoa:

- aonde ela vai todo dia (até 3 lugares);
- como vai (ônibus, metrô, a pé, bicicleta ou carro);
- o tempo máximo de viagem;
- se vai alugar ou comprar, e até quanto quer pagar;
- de 1 a 3 prioridades: custo-benefício, perto do dia a dia, silêncio, segurança, escolas, hospitais e parques.

O resultado mostra os bairros com mapa e ficha de cada um, com todo dado acompanhado da fonte, e links para os portais de anúncio.

O site é estático e faz toda a conta no navegador. Não tem servidor, conta nem banco de dados. É gratuito: Cloudflare Pages para o site e Cloudflare Worker com R2 para o gravador de trânsito.

## Decisões que valem para tudo

- **Privacidade:** não perguntar nada sensível (renda, nome, contato, idade, família ou endereço exato) e não guardar respostas. A busca só vai para o endereço da página (`#busca=`) se a pessoa copiar o link. A única coisa guardada no navegador é a escolha de tema.
- **Tom:** sério, claro e sem jargão. O jeito mineiro fica só no nome. Termos técnicos (mediana, GTFS, base, algoritmo) não aparecem para o usuário; as notas de fonte também são em linguagem simples. Frases curtas, no máximo três linhas por bloco.
- **Visual:** inspirado ao máximo no america.gov:
  - preto com texto branco, mais o tema claro opcional;
  - caixa central sobre a foto e carrossel que começa pausado, com controles pequenos;
  - crédito de cada foto num ⓘ pequeno;
  - cartões de foto só informativos, sem nada interativo abaixo da busca;
  - menu em painel no canto superior direito, com links grandes;
  - fotos em HD, de domínio público ou licença livre (ver [CREDITOS.md](CREDITOS.md)).
- **Ícone:** uma garça ("debaixo da asa") com a igrejinha da Pampulha, sem torre nem porta, logo abaixo (`marca/icone.svg`).
- **Dados:** só dados reais e conferidos, com data. Ficou de fora o que é velho ou pouco útil: ladeiras, iluminação, nota do IDEB, risco geológico de 1996. Nada que estigmatize bairros (renda do IBGE, rótulo de vila ou favela).
- **"Perto":** é medido no bairro inteiro, numa grade de 75 m, e não a partir do centro. Por isso os textos dizem "em quase todo o bairro" e evitam números precisos falsos.
- **Comércio:** é classificado pela atividade principal do alvará (o primeiro CNAE). Contar as atividades secundárias inflava os números.

## Estado em 20/12/2026

**Pronto e no repositório:**

- **Site completo:** os 6 passos, o resultado com mapa, cartões e ficha, a comparação, os links dos portais e o menu.
- **Dados:** 493 bairros e 721 lugares.
- **Tempos de viagem:** 6 meios, ida no pico da manhã e volta no da tarde.
- **Aluguel:** modelo calibrado com anúncios. Erro médio de 13,6% no geral e 7,6% nos bairros baratos; 224 bairros com estimativa.
- **Preço:** linha deslizante de R$ 600 a sem limite.

**Na Cloudflare, conta do autor:**

- o Worker `morar-onde-uai-transito`, já publicado;
- o bucket R2 `morar-onde-uai-transito`, com expiração em 180 dias.

O Worker grava o feed de posição dos ônibus nos dias úteis de 1 a 7 de cada mês, das 6h às 20h. O token R2, só de leitura, está no `.env` local, que fica fora do git.

**Ainda não feito:**

1. **Publicar o site.** O autor valida localmente (`npm run dev`) e depois a publicação é feita com `npm run deploy` (os passos estão no README). O projeto Pages `morar-onde-uai` ainda não existe.
2. **Criar o repositório público no GitHub** e os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`. O `gh` não está instalado nesta máquina.
3. **Caixa de busca que acompanha a rolagem** na página inicial, como no america.gov: quando a caixa inicial sai da tela, aparece uma fixa embaixo.
4. **Termos de uso e privacidade** como links pequenos no pé do menu. O texto de privacidade deve dizer que a hospedagem (Cloudflare) registra dados técnicos de acesso, como o IP, e que o tema fica salvo no navegador. Sem cookies, sem rastreadores e sem conta.
5. **Tema claro com seletor** (automático, claro e escuro) no menu: estava sendo feito por um agente em 20/12; confira se foi para o git.
6. **Netimóveis:** o link abre a busca de BH inteira, porque o formato por bairro não foi descoberto.
7. **ZAP:** bairros com "São", "Jardim" ou "Nova" às vezes não existem lá (dá 404).
8. **Nome da fonte serifada** dos títulos (`site/public/fontes/serifa.woff2`): precisa ser identificado para o crédito.

**Depois de 8/1/2027** (fim da primeira semana gravada):

1. rodar `node --env-file=.env dados/src/transito/gerar.ts`;
2. conferir os fatores dos corredores (Antônio Carlos, Cristiano Machado, Amazonas, Contorno);
3. regenerar os tempos (`npm run tempos`) e publicar.

O carro passa então a usar a lentidão medida em vez da estimativa por tipo de rua. Janeiro é férias escolares: troque pelos dados de fevereiro quando saírem.

## Rotina mensal

- **Dia 20:** o workflow **Dados** baixa as fontes, regenera e publica sozinho, depois que o GitHub estiver configurado.
- **Aluguel:** `cd dados && node src/aluguel/atualizar.ts && npm run gerar`. Os números do FipeZAP entram à mão, a partir do PDF do mês.
- **Trânsito:** depois do dia 7, rodar a análise e versionar `dados/transito/fatores.json`.

## Visão de futuro

Em ordem de valor para quem usa:

1. **Trânsito medido:** fatores por mês e por faixa horária, com a média de vários meses para tirar o efeito das férias. Considerar as faixas exclusivas de ônibus, onde o ônibus anda mais rápido que o carro.
2. **Aluguel cada vez mais certo:** mais fontes de anúncios, histórico mensal e o aluguel de casa separado do de apartamento. Mostrar a tendência do bairro (subindo ou caindo).
3. **Páginas por bairro** (`/bairro/savassi`): a ficha completa com endereço próprio, boa para busca no Google e para compartilhar.
4. **Mais horários:** ônibus à noite e no fim de semana, para quem trabalha em turno ou estuda à noite.
5. **Extensão do Chrome (v2):** nos anúncios do QuintoAndar, ZAP, OLX e Netimóveis, mostrar a ficha do bairro do imóvel e o tempo até os lugares da pessoa. Reaproveita os mesmos dados e a experiência do "Uai, cadê o busão?".
6. **Busca por endereço:** recusada por enquanto. Bairros e pontos conhecidos bastam; voltar a pensar se houver pedido.
7. **Alertas:** avisar quando o preço de um bairro mudar muito. Exige guardar um contato, o que vai contra a regra de não guardar nada; só com consentimento explícito.
8. **Outras cidades da região metropolitana:** Contagem, Betim e Nova Lima. Exigem GTFS de outras operadoras (DER-MG) e cadastros de outras prefeituras.

**Recusados de propósito:** nota do IDEB (basta saber se tem escola perto), ladeiras, iluminação pública e perguntas sobre renda ou família.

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
