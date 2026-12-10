# Descoberta com Google Trends (método e primeiro instantâneo, 2026-12-10)

Decisão: D-20261210-1945-t (Google Trends entra na etapa de Descoberta). Regras: RN-MID-17 (dado antes de nicho), RN-MID-18 (fato só com fonte).

## O que o Google Trends dá e não dá
| Fonte | Acesso neste ambiente | Serve para | Não serve para |
|---|---|---|---|
| "Trending now" (RSS `trends.google.com/trending/rss?geo=XX`) | funciona (HTTP 200), sem login | tema do dia por país: termo, tráfego aproximado ("500+"), manchete e fonte. Pilar 1 | filtrar por tecnologia (o parâmetro `category` é ignorado), histórico, volume absoluto; só 10 itens por país |
| Explore: interesse ao longo do tempo, comparar termos, busca do YouTube (`property=youtube`), consultas relacionadas | **bloqueado** (HTTP 429 a partir deste IP) | demanda relativa de um tema e sazonalidade; comparar nichos (P1/P2/P3) | números absolutos (o índice é relativo, 0–100) |
Consequência: a medição de demanda por nicho (Explore) precisa ser feita no navegador do usuário (passo manual abaixo) ou por outra rota, até haver conector confiável.

## Método de Descoberta (o que roda em cada pilar)
- **P1 Acontecimentos diários:** rodar `python scripts/descoberta_trends.py` todo dia (US, GB, CA, AU, IN). O instantâneo vai para `pesquisas/trends/AAAA-MM-DD.json`; o filtro por palavras-chave marca candidatos de tecnologia, IA e internet, e o gestor revisa à mão. Tema candidato só vira pauta com fonte primária (RN-MID-18).
- **P2 Deu problema. E agora?:** usar o Explore (passo manual) com termos de incidente (`outage`, `data breach`, `postmortem`, `down for everyone`, `ransomware attack`), geo mundial, 12 meses, e anotar picos e datas; cada pico aponta um incidente real para a biblioteca de casos.
- **P3 Histórias e experiências:** Explore comparando termos de lição/experiência (`lessons learned`, `i built`, `startup failure`) para ver se o formato tem busca; as histórias continuam sendo só experiências reais do usuário (RN-MID-15).
- **Registro de evidência:** cada achado entra no Registro de evidência do Discovery com fonte, data, país e confiança. Tráfego "500+" é faixa, não contagem.

## Passo manual no Explore (para o usuário, 10 min)
Ação: abrir trends.google.com/explore, escolher "Todo o mundo", "12 meses", propriedade "Pesquisa do YouTube", comparar até 5 termos por pilar (listas acima), exportar CSV ou tirar print da série e das consultas relacionadas e enviar. Critério de aceitação: série semanal por termo e consultas "em alta". Objetivo: demanda relativa por pilar com dado do YouTube, para fechar o Gate 0.

## Primeiro instantâneo (2026-12-10, resumo)
- **US:** SpaceX stock outlook 2027 (200+); recall de cereais; ao fundo, relato sobre a Nvidia e reapresentação de balanços (termo "multa", 500+).
- **IN:** "why us market is down today" (500+): queda do Dow com venda de ativos de IA e a Nvidia perto da mínima do ano.
- **GB, CA, AU:** nada de tecnologia entre os 10 itens (esporte e entretenimento dominam).
- Leitura: o tema de IA e mercado (queda ligada à Nvidia) aparece em dois países no mesmo dia, candidato a pauta P1 se houver fonte primária; não há incidente técnico no feed de hoje.
- Qualidade do filtro: crude, deixa passar falso positivo (ex.: "news headlines" em AU) e perde termos sem a palavra-chave; por isso a revisão humana é obrigatória.

## Limites (o que este método não prova)
- Tendência de busca no Google não é demanda de vídeo no YouTube. Para isso, usar o Explore com a propriedade YouTube e, depois, canais-modelo (1of10/TubeLab).
- O feed "Trending now" é dominado por esporte e entretenimento; tecnologia é minoria. A cobertura diária de tecnologia precisa de outras fontes além do Trends.

## Explore do usuário — "data breach" × "postmortem" × "outage" (Mundo, 10/12/2025–10/12/2026)
Dados brutos em `pesquisas/trends/explore-2026-12-10/` (série semanal, por região, consultas e assuntos principais e em alta). Índice relativo 0–100 entre os três termos, não volume. **Propriedade: Pesquisa do YouTube** (confirmado pelo usuário em 10/12/2026), então o índice mede busca dentro do YouTube.

| Termo | Média semanal | Pico | Leitura |
|---|---|---|---|
| outage | 13,6 | **100 na semana de 08/11/2026** (55 na seguinte) | demanda puxada por evento: some e explode com incidente grande |
| postmortem | 22,0 | 29 (14/06/2026) | **contaminado**: Índia 93, Bangladesh 96, Nepal 90, Paquistão 83 = "post-mortem" médico (autópsia). Não mede o tema de software; sai da lista |
| data breach | 1,9 | 7 (27/09/2026) | baixo no índice comparado, mas com cauda longa de buscas por empresa (abaixo) |

- **Pico de "outage" confirmado como evento real:** a semana de 08/11 contém a onda de quedas de 12 a 17/11/2026 (Microsoft 365 por bug latente na rede, sistema da FAA, Workday, Chase, Apple após atualização interna), segundo [TechRepublic](https://www.techrepublic.com/article/news-november-2026-tech-outages-timeline/), [WLOS](https://wlos.com/news/nation-world/list-a-wave-of-outages-hits-us-companies-and-government-systems-in-a-matter-of-days-faa-bank-microsoft) e [Outage Atlas](https://guptadeepak.com/outage-week-november-2026/). Fontes não apontam causa comum.
- **"data breach" vive de nome de empresa:** consultas em alta "Breakout" (crescimento > 5.000%): FBI, Revolut, Capcom, Chase, TikTok, DoorDash, Accenture, SBI, Woolworths, Mercor, Jagex/RuneScape, FIFA; "openai data breach" +300% (valor 13). Assunto em alta: o grupo ShinyHunters. Cada vazamento é uma pauta com data.
- **Demanda perene de explicação:** "what is a data breach" (24, +70%), "data breach meaning" (14, +70%), "what to do after a data breach" (6, +50%), "data breach lawsuit" (23). Bom para vídeo evergreen.
- **Onde cada termo pesa (participação entre os três, por país):** EUA 88 / Canadá 84 / Reino Unido 77 / Austrália 84 em "outage"; "data breach" pesa mais em Vietnã 22, França 20, Singapura 18, Itália 16, Alemanha 15.

### Conclusões para o Pilar 2 (evidência, confiança média)
1. **P2 tem demanda de busca real, mas puxada por evento:** o formato certo é reação rápida (24–72 h após uma queda ou vazamento grande), não calendário fixo. Isso casa com a coleta diária do "Trending now".
2. **Dois formatos com sinal:** (a) "o que aconteceu com X" a cada vazamento ou queda grande (nome da empresa no título); (b) explicador perene "what to do after a data breach".
3. **Usar "outage" e "data breach" (com nome de empresa) como termos de monitoramento; descartar "postmortem".**
4. **É demanda de busca no YouTube** (propriedade confirmada). Falta ver canais que já atendem essa busca (1of10/TubeLab) para medir concorrência.
