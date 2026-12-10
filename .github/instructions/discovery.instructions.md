# Discovery — Fase 0 (nicho e marca)

**Objetivo:** escolher 1 nicho dentro de "IA, histórias e problemas" com evidência de demanda, produzível sem rosto, com afiliado natural e risco controlável. **Gate 0:** nicho aprovado + 10 pautas + 3 canais-modelo com outliers documentados.

## Método (ferramentas grátis primeiro, D-20261202-1602-e)
1. Para cada nicho candidato: 10 canais-modelo (YouTube, TikTok, Instagram) no 1of10 grátis, TikTok Creative Center e YouTube.
2. Por vídeo: views, data, criador, views ÷ mediana do canal (outlier), formato, título, gancho, thumbnail.
3. Padrões por nicho; 10 pautas **originais**; programas de afiliado possíveis para o que as pautas citam.
4. Pontuar no scorecard e recomendar 1 nicho; usuário aprova.

- **Google Trends (D-20261210-1945-t):** o feed "Trending now" é coletado por `scripts/descoberta_trends.py` (sinal diário de tema do Pilar 1); o Explore (demanda relativa, YouTube) fica como passo manual do usuário, pois a API respondeu 429 daqui. Método e primeiro instantâneo em `pesquisas/descoberta-google-trends.md`.

## Scorecard (0–5, peso)
| Critério | Peso | Pergunta |
|---|---|---|
| Demanda | 3 | Há outliers recentes de canais pequenos em pt-BR? |
| Afiliado natural | 3 | O vídeo cita ferramenta/produto com programa de afiliado acessível? |
| Risco | 3 | Fato verificável, baixo risco jurídico, sem política de plataforma contra? (5 = baixo risco) |
| Produzível sem rosto | 2 | Narração + imagem/vídeo gerados bastam? |
| Diferenciação | 2 | Dá para um ângulo próprio, não repetição do que já saturou? |
| Custo por vídeo | 1 | Cabe no orçamento do cenário A? |

## Revisão 2 (02/12/2026): mercado internacional, inglês, e Pilares 2 e 3

**Premissa nova:** conteúdo 100% em inglês para público internacional; formato sem texto quando der (RN-MID-13/14). Isso **substitui** os nichos N1–N3 abaixo (pensados para pt-BR e Pix), que ficam só como histórico. As notas do scorecard N1–N3 **não valem mais**.

### Pilares em estudo (hipótese do usuário; evidência abaixo)
| Pilar | Escopo | O que os dados dizem hoje | Risco principal | Status |
|---|---|---|---|---|
| P1 "Acontecimentos diários" | cobertura diária de acontecimentos (escopo assumido: tecnologia, IA e internet, em inglês; a confirmar, Q6) | Demanda de notícia em vídeo é real e crescente, mas o segmento de notícia diária de IA já tem canais grandes e os pequenos têm audiência baixa (F16–F18). Pior encaixe para automação faceless (F19) | Conteúdo reaproveitado/genérico (F19), erro factual, velocidade contra veículos grandes | hipótese; precisa de outliers |
| P2 "Deu problema. E agora?" | falhas de software, bugs, vazamentos, interrupções, erros de engenharia, incidentes de IA e soluções | Há assunto recorrente e fatos públicos: ex.: a queda global do YouTube em 17/02/2026 (recomendações) afetou mais de 250 mil relatos; análises técnicas e relatórios oficiais de incidente (status pages) existem como fonte. **Não achei dado de demanda de canal** (views, outliers) | Exatidão: depende de relatório oficial; atribuir culpa sem fonte é risco jurídico | hipótese; precisa de outliers |
| P3 "Histórias e experiências" | experiências reais do usuário com tecnologia, projetos, erros e soluções | **Sem dado de demanda.** Depende de matéria-prima que só o usuário tem | Persona de IA em tema sensível não monetiza; experiência inventada engana (RN-MID-15); template repetido vira "conteúdo inautêntico" | hipótese; precisa de inventário (Q7) |

### Achados novos
| # | Achado | Confiança | Implicação | Fonte |
|---|---|---|---|---|
| F12 | RPM de audiência dos EUA é de 3 a 10× o do Brasil (fontes de terceiros): ex.: longo US$ 3–9 nos EUA vs US$ 1–2,5 no Brasil; Shorts US$ 0,10–0,32 vs US$ 0,03–0,05. Valores absolutos divergem muito | Média na direção, baixa nos números | Inglês/EUA melhora o potencial por view, mas não vira meta de R\$ 100 sozinho: o gargalo é audiência e monetização (F1/F2) | [Fluxnote](https://fluxnote.io/guides/youtube-earnings-by-country-comparison), [Fluxnote Shorts](https://fluxnote.io/guides/youtube-shorts-rpm-by-country), [Dynamoi](https://dynamoi.com/data/youtube-adsense-rpm.html) |
| F13 | YouTube (jul/2026) esclareceu "conteúdo inautêntico": não monetiza conteúdo genérico/repetitivo, insatisfatório, e persona de IA em tema sensível. Uso de IA em roteiro, edição e voz não desqualifica; o risco é saída em massa, com template e pouca entrada original | Média: confirmar na página oficial | **Risco central do projeto**: automatizar demais mata a monetização. Cada vídeo precisa de entrada humana e variação (RN-MID-16) | [Tubefilter](https://www.tubefilter.com/2026/07/13/youtube-inauthentic-content-monetization-policy-update/), [TechCrunch](https://techcrunch.com/2026/07/20/youtube-clarifies-policies-around-ai-slop-and-upsetting-videos/), [vidIQ](https://vidiq.com/blog/post/youtube-ai-monetization/) |
| F14 | Incidentes reais geram fontes primárias públicas e checáveis (ex.: relatório de incidente da Buffer de 13/05/2026 atribuindo a causa ao serviço de upload do YouTube; análises técnicas independentes da queda de 17/02/2026) | Média | P2 tem matéria-prima com fonte; dá para cumprir RN-MID-02 | [Buffer](https://status.buffer.com/incidents/01KRGEAA5EM0BMNH959CHNS3DH/write-up), [TechRadar](https://www.techradar.com/news/live/youtube-down-february-2026) |
| F15 | A busca aberta não localizou canais específicos de pós-mortem/incidente nem sua audiência; o canal que eu tinha em mente não apareceu | — | Demanda de P2 e P3 **não comprovada**; tratar como hipótese até medir | — |

### Achados do Pilar 1 (02/12/2026)
| # | Achado | Confiança | Implicação | Fonte |
|---|---|---|---|---|
| F16 | Reuters Institute (DNR 2026): pela primeira vez, plataformas sociais e de vídeo (YouTube, TikTok, Facebook, Instagram) superaram TV e sites como forma mais usada de acessar notícia; vídeo curto domina em várias plataformas, mas no YouTube 23% de quem vê notícia em vídeo assiste a vídeos de mais de 20 min (vs 12% no Instagram/TikTok; número vindo de matéria do Nieman Lab) | Média/Alta | Demanda por notícia em vídeo existe; no YouTube o formato longo importa, não só Shorts | [Reuters Institute](https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/dnr-executive-summary), [Nieman Lab](https://niemanlab.org/2026/06/the-demand-for-news-video-is-growing-and-thats-a-good-thing-for-publishers) |
| F17 | Notícia diária de IA em inglês é segmento ocupado: The AI Daily Brief ~585 mil inscritos (1.489 vídeos); AI News & Strategy Daily ~306 mil (1.088 vídeos); AI News ~94 mil | Média: rastreadores de terceiros, datas diferentes e números anômalos em alguns | Concorrência forte e já consolidada; entrar com o mesmo formato é desvantagem | [Social Blade](https://socialblade.com/youtube/handle/aidailybrief), [Social Blade](https://socialblade.com/youtube/handle/natebjones) |
| F18 | Sinal de entrada difícil: um canal pequeno de "AI & Technology News Daily" tem ~2 mil inscritos e 114 vídeos com 47,3 mil views no total (cerca de 415 views por vídeo) | Média/Baixa: um único caso | Notícia diária genérica sem diferencial tende a ter audiência mínima; não é prova estatística | [DeveloperEducators](https://developereducators.com/channel/aitechnewsdaily/) |
| F19 | Política do YouTube: conteúdo reaproveitado sem valor agregado (comentário, análise, edição substancial) pode perder a monetização do CANAL INTEIRO, e vale mesmo com permissão ou licença; narração com template quase igual entre vídeos cai em "genérico/repetitivo"; Shorts reenviados perdem alcance | Média: guias de terceiros; conferir a política oficial | Notícia faceless com narração templada e imagem de agência é o pior caso; precisa de análise própria por vídeo | [vidIQ](https://vidiq.com/blog/post/youtube-reused-content-policy-guide/), [Search Engine Journal](https://www.searchenginejournal.com/youtube-original-shorts-reposted-clips-reach/591774/) |

| F21 | Explore (Pesquisa do YouTube, mundo, 12 meses): "chatgpt" domina e dobrou (média 36,7→80), com busca de uso ("photo editing", "prompt", "claude vs chatgpt" +450%); "ai news" é pequeno (3,2→5,5) e o líder é buscado pelo nome ("The AI Daily Brief" +650%); "openai" em alta traz "hugging face incident" (Breakout) e "openai incident" (+4.500%) | média-alta (atribuição das listas inferida pelo conteúdo) | P1 por resumo diário genérico é fraco por busca; notícia com nome de empresa e comparações/tutoriais puxam busca; incidente de IA é ponte com P2 | `pesquisas/descoberta-google-trends.md`, `pesquisas/trends/explore-2026-12-10-p1/` |

**Leitura de Claude (julgamento, não dado):** P1 é a hipótese de maior demanda e a de maior concorrência e risco de política. Pode servir como motor de audiência e de sinal de tendência (cadência diária mostra rápido o que funciona) alimentando P2, mas isso só vale se algum formato diário pequeno mostrar outlier. Sem esse dado, não recomendo P1 como base.

### Achados do Pilar 2 — Google Trends (10/12/2026)
| # | Achado | Confiança | Implicação | Fonte |
|---|---|---|---|---|
| F20 | Explore (mundo, 12 meses): "outage" teve pico 100 na semana de 08/11/2026, coincidente com a onda de quedas de 12–17/11 (Microsoft 365, FAA, Workday, Chase, Apple); "data breach" tem buscas "Breakout" por empresa (FBI, Revolut, Capcom, Chase, TikTok, DoorDash) e demanda perene de explicação (+50–70%); "postmortem" é contaminado pelo sentido médico no sul da Ásia | média-alta (propriedade confirmada pelo usuário em 10/12/2026: Pesquisa do YouTube) | P2 tem demanda de busca puxada por evento: reação rápida + explicador perene; monitorar "outage" e "data breach"; descartar "postmortem" | `pesquisas/descoberta-google-trends.md`, `pesquisas/trends/explore-2026-12-10/` |

### Como transformar hipótese em dado (próximos passos de pesquisa)
1. 1of10 (grátis) em inglês, nos termos: "outage explained", "postmortem", "data breach explained", "AI failure", "bug that cost", "engineering mistake": canais pequenos com vídeos acima da mediana (views ÷ mediana ≥ 3), formato, duração, se há narração/texto em tela.
2. Mesmo teste para "my mistake / what I learned / lessons" em tecnologia (P3), para ver se há demanda por experiência pessoal sem rosto.
3. Medir quantos desses vídeos funcionam **sem texto em tela** (visual-first) e com qual tipo de visual.
4. Afiliados em inglês: ferramentas de monitoramento, segurança, hospedagem e IA citadas nas pautas; programas globais com pagamento para residente no Brasil (a validar).
5. Critério de decisão: nicho/formato só avança com ≥ 3 canais-modelo com outliers documentados (RN-MID-17).

### Perguntas novas
- Q6: o Pilar 1 'Acontecimentos diários' cobre só tecnologia, IA e internet, ou outros assuntos?
- Q7: lista de experiências reais do usuário com tecnologia (projetos, falhas, decisões erradas, soluções) com o que ele aceita contar publicamente.
- Q8: o usuário quer aparecer (rosto/voz própria) em algum vídeo? Muda a política de conteúdo inautêntico e o P3.
- Q9: conta de afiliado e recebimento em dólar: qual pessoa/empresa recebe e qual meio de pagamento?

## Nichos candidatos (HISTÓRICO, pt-BR, superado pela Revisão 2)
| # | Nicho | Hipótese | Afiliado provável (a validar) | Status |
|---|---|---|---|---|
| N1 | Golpes e fraudes com IA (pt-BR) | Tema em alta, público amplo, fatos checáveis em fontes jornalísticas | Segurança digital, gerenciador de senhas, VPN — a validar | pontuado (provisório) |
| N2 | Histórias de falhas de produto/tecnologia | Narrativa forte; checagem de fato exige mais fonte | Livros e produtos citados — a validar | pontuado (provisório) |
| N3 | Problemas do dia a dia resolvidos com IA | Mais próximo de ferramentas de IA/SaaS com programa de afiliado | Ferramentas de IA/SaaS (ex.: ElevenLabs, F9) — a validar | pontuado (provisório) |

## Pontuação provisória N1–N3 (HISTÓRICO, superada pela Revisão 2)
Notas 0–5 × peso; máximo 70. **Provisório**: a nota de Demanda não tem dado de outliers de canais pequenos (F11).

| Critério (peso) | N1 Golpes com IA | N2 Falhas de tech | N3 Problemas com IA |
|---|---|---|---|
| Demanda (3) | 4 | 3 | 3 |
| Afiliado natural (3) | 2 | 1 | 4 |
| Risco, 5 = baixo (3) | 2 | 3 | 4 |
| Produzível sem rosto (2) | 4 | 4 | 4 |
| Diferenciação (2) | 3 | 3 | 2 |
| Custo por vídeo (1) | 4 | 3 | 4 |
| **Total / 70** | **42 (60%)** | **38 (54%)** | **49 (70%)** |

**Recomendação provisória (superada):** N3 como nicho-base, pelo afiliado mais direto e pelo menor risco; usar golpes com IA (N1) como série dentro do N3, e não como canal inteiro. Falta validar Q1 (outliers) e Q2 (aprovação de afiliado) antes do Gate 0.

## Achados verificados (02/12/2026)
| # | Achado | Confiança | Implicação | Fonte |
|---|---|---|---|---|
| F1 | YouTube Partner Program: 500 inscritos libera só apoio de fãs; anúncios pedem 1.000 inscritos + 4.000 h ou 10 mi de views em Shorts (guia de terceiros) | Média: conferir no YouTube Studio | AdSense não é caminho curto para R\$ 100 | [vidIQ](https://vidiq.com/pt/blog/post/youtube-partner-program-guide) |
| F2 | A partir de 01/02/2027 o YouTube eleva os mínimos (reportado: 8.000 h em 12 meses ou 20 mi de views em Shorts em 90 dias) e exige aceitar novos termos até 31/01/2027 | Média: terceiros; conferir no blog oficial | Reforça afiliado como meta de R\$ 100; checar termos no Studio | [No Film School](https://nofilmschool.com/youtube-partner-program-changes), [Metricool](https://metricool.com/youtube-partner-program-2027-changes/) |
| F3 | Conteúdo fraudulento viraliza no Brasil: ao menos 115 casos entre mai/2024 e abr/2026 (Lupa); IA generativa triplicou a circulação de falsos entre 2024 e 2025 | Média: metodologia a conferir | Demanda por conteúdo que explica golpes em N1 | [Jornal Opção](https://www.jornalopcao.com.br/ultimas-noticias/avanco-da-ia-generativa-aumenta-circulacao-de-conteudos-fraudulentos-na-internet-820928/) |
| F4 | Redes de canais com avatares de "médicos" por IA miram idosos; "nicho black" ensina a burlar regras de plataformas | Média | **Risco de reputação e política em N1**: explicar sem ensinar a aplicar; nunca usar avatar de profissional | [BBC via Band](https://www.band.com.br/entretenimento/melhor-da-tarde/noticias/golpe-dos-falsos-medicos-com-ia-veja-como-funciona-e-como-evitar-202607311703), [Aos Fatos](https://www.aosfatos.org/noticias/videos-youtube-nicho-black-golpes/) |
| F5 | Números de RPM por nicho divergem muito entre guias e não têm origem rastreável; canais faceless de automação superaram o próprio canal em 10× só 3,1% das vezes (vs. 16,7% em finanças pessoais) | Baixa | Não escolher nicho por RPM; qualidade e ângulo pesam | [FluxNote](https://fluxnote.io/blog/faceless-youtube-niches-that-pay-2026) |
| F6 | Afiliados: Amazon Associados 4–10% com cookie de 24 h (guia BR); programas recorrentes de IA/SaaS citados: HubSpot 30%, Jasper 25%; levantamento de 2026 diz que Claude, ChatGPT, Perplexity e Cursor não têm programa de afiliado ou o encerraram | Média/Baixa: conferir nas páginas oficiais | Afiliado de IA depende de ferramentas menores; Amazon pede produto físico | [Shopify BR](https://www.shopify.com/br/blog/programas-de-afiliados-para-ferramentas-de-ia), [Stork](https://www.stork.ai/blog/pt/ai-affiliate-programs-2026.md) |
| F7 | Hotmart: taxa específica para ferramentas de IA não encontrada | — | Pesquisar na página oficial | — |
| F8 | Golpes com Pix/boletos: cerca de 24 milhões de vítimas entre jul/2024 e jun/2025, prejuízo estimado de quase R\$ 29 bi (Fórum Brasileiro de Segurança Pública, via imprensa); jovens de 16 a 29 anos são os mais afetados | Média | Escala do problema sustenta demanda em N1 (não prova outliers de canais pequenos) | [Canaltech](https://canaltech.com.br/seguranca/golpes-com-pix-no-youtube-utilizam-transmissao-ilegal-de-tv-e-grandes-marcas-249054/), [Estado de Minas](https://www.em.com.br/emfoco/?p=52555) |
| F9 | ElevenLabs tem programa de afiliados via PartnerStack: 22% sobre os pagamentos do indicado nos primeiros 12 meses (blog do programa); cookie de 90 dias NÃO confirmado | Média: conferir termos oficiais | Afiliado natural para N3 (narração/voz com IA); declarar a relação, já que a própria operação usa a ferramenta | [ElevenLabs](https://elevenlabs.io/affiliate), [blog](https://www.elevenlabs.io/blog/join-the-elevenlabs-affiliate-program) |
| F10 | Amazon Associados BR: conta se valida com 3 vendas qualificadas em 180 dias (fontes de terceiros); comissão por categoria diverge entre fontes (eletrônicos ~3–5%, livros ~8–10%); pagamento até ~60 dias depois | Baixa/Média: sem fonte oficial | Com audiência zero, o prazo de 180 dias é risco para a meta; usar como complemento, não como base | [Plusdin](https://plusdin.com.br/como-ser-afiliado-da-amazon/), [Divulga Ninja](https://www.divulganinja.com.br/blog/como-se-afiliar-na-amazon-passo-a-passo-2026) |
| F11 | Busca aberta não revela canais brasileiros pequenos com outliers em N1 nem em N2; essa evidência só vem de ferramenta de canais (1of10, Social Blade, YouTube) | — | Q1 segue aberta; sem ela o scorecard é provisório | — |

## Perguntas abertas
- Q1: quais canais brasileiros pequenos tiveram outliers em N1, N2 e N3? (1of10 grátis)
- Q2: quais programas de afiliado aprovam canal novo sem audiência e pagam em reais? (Amazon, Hotmart, ferramentas de IA/SaaS)
- Q3: critérios atuais e termos do YPP no Studio do usuário (e se o programa de Shorts/fã se aplica ao Brasil).
- Q4: regras de rotulagem de conteúdo de IA em YouTube, Instagram e TikTok.
- Q5: licença comercial do TTS escolhido e das imagens/vídeos gerados.

## Registro de evidência (modelo)
`canal | URL | vídeo | views | idade | mediana do canal | views÷mediana | formato | gancho | observação`

## Saída esperada da Fase 0
Quadro preenchido, recomendação de 1 nicho com justificativa, 10 pautas originais com fontes candidatas e afiliado possível, e registro em `decisions/` da escolha do nicho.
