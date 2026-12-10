# Linha editorial — séries e avulsos, vários temas, mesmos estilos (3 vídeos por dia)

Status: **proposta para decisão do usuário** (D-20261204-1135-p). **Revista por D-20261210-2026-b: os segmentos não se misturam (`segmentos/README.md`). Este documento vale só para o segmento S2 Mini Worlds; o mapa da seção 2, que punha pilares de tech nos universos de miniatura, está revogado.** Tudo marcado `[HIP]` é hipótese sem dado: só vira regra com evidência (RN-MID-17). Idioma: inglês, internacional, sem texto em tela quando possível (D-premissa internacional). Regras de base: RN-MID-04 (originalidade), RN-MID-16 (variação), RN-MID-18 (fonte para acontecimentos).

## 1. Ideia central
Os **estilos visuais** (Mini Worlds 32 bits, Synthwave, Voxel City, Parallax 16-bit, Ilha Flutuante, Ponte Sakura, Bairro Ramen…) são os **"universos" do canal**: reconhecíveis, repetidos. O **tema** muda a cada vídeo (o que acontece dentro do universo). Há dois tipos de vídeo, que se alternam:
- **Série (com sequência):** episódios numerados em um universo, com arco entre eles (o espectador tem motivo para voltar ao próximo).
- **Avulso (sem sequência):** assiste em qualquer ordem; mesmo estilo, tema diferente; serve de porta de entrada e de teste de tema.

## 2. Mapa: pilar × formato × estilo [HIP]
| Pilar (Discovery) | Série (sequência) | Avulso |
|---|---|---|
| P1 Acontecimentos diários (tech, IA, internet) | "Today in Tech": cena fixa por dia, um objeto/diorama novo por notícia (ex.: data center na ilha), narração por voz sintética | Explicação curta de uma notícia em um universo visual |
| P2 Deu problema. E agora? (incidentes reais) | "Incident Island": cada episódio é uma ilha/cidade que "quebra" (a falha) e é consertada (a solução); roteiros da biblioteca de casos | Um caso isolado (ex.: o incidente do roteiro 001) |
| P3 Histórias e experiências (reais do usuário) | "Build Log": diário de um projeto real do usuário, em ordem cronológica | Uma decisão errada/lição isolada |
| Loops de ambiente (sem voz) | — | Mini mundo em laço de 24–30 s por tema (estação, bioma, hora do dia), reaproveitável como fundo |

Regra: **o estilo é do formato, não do pilar**. O mesmo estilo serve a pilares diferentes para criar identidade; uma série fica sempre no **mesmo estilo** para o espectador reconhecê-la.

## 3. Cadência de 3 vídeos por dia [HIP]
| Slot | Tipo | O que é | Origem do tema |
|---|---|---|---|
| 1 | Notícia do dia (avulso, P1) | Short de 20–40 s, factual com fonte | scorecard do Discovery + fontes do dia (RN-MID-18) |
| 2 | Episódio de série (P2 ou P3) | Short ou vídeo 1–3 min do próximo episódio | fila de episódios da série |
| 3 | Avulso de universo (loop ou história curta) | Mini mundo/loop temático, com ou sem voz | banco de temas (seção 5) |
Semana de 21 vídeos ≈ 7 notícias + 7 episódios + 7 avulsos; fixo: 1 vídeo longo por semana (série) para acumular horas de exibição (o YPP exige 4.000 h ou 10 M de views de Shorts [VERIFY limites vigentes]).

## 4. Capacidade de produção: o gargalo real
Estilos prontos hoje geram **1 cena fixa** por estilo. Para 3 vídeos/dia com temas diferentes o custo por vídeo precisa cair de "agente Opus novo escreve uma cena" (≈ 12–15 min e ≈ 190 mil tokens) para "**parâmetros sobre um kit**".
- **Kit de tema por estilo:** cada estilo expõe `tema.json` (paleta, hora do dia, props escolhidas de uma biblioteca, trajetórias, duração) e a cena é montada em runtime. Criar o kit é um trabalho único por estilo (planejar após o primeiro estilo escolhido).
- **Render:** 3–6 min por vídeo, em lote, sem agente. Para 3 vídeos/dia cabe folgado.
- **Bibliotecas de props** (casa, árvore, trem, pessoa, servidor, nuvem, foguete…) compartilhadas entre estilos quando o formato permitir.
- **Estimativa de custo** [HIP]: sem dados de LLM/voz por vídeo ainda; medir no primeiro lote e registrar em `cost_ledger` (teto R$ 500 até o Gate 3).

## 5. Banco de temas (exemplos para começar; validar com dados)
- Universo ilha flutuante: estações do ano, tempestade, aurora, cidade-ilha com data center, oficina de robôs, biblioteca flutuante.
- Universo diorama isométrico: cidade em dia de chuva, mercado noturno, estação de trem de madrugada, escritório de startup, servidor em chamas (incidente).
- Universo 32 bits: ilhas por bioma, ciclo dia/noite, evento (eclipse).
- Universo synthwave/voxel/parallax: estrada ao pôr do sol, cidade de neon, viagem de trem entre biomas (série "Line 1…").
Cada tema registra: pilar, formato, estilo, fonte/evidência (quando factual), duração, status.

## 6. Anti-risco de "conteúdo inautêntico" (RN-MID-16)
3 vídeos/dia procedurais com o mesmo template são o maior risco à monetização [HIP, com base na política de conteúdo reutilizado/produzido em massa do YouTube; VERIFY texto vigente]. Mitigações obrigatórias:
1. **Análise e opinião próprias no roteiro** (não leitura de notícia) em vídeos de P1–P3, narradas por voz sintética licenciada e com rótulo de IA; ninguém aparece nem fala (D-20261210-2005-y). Avulsos sem narração só como minoria (≤ 1/3).
2. **Estrutura e ângulo próprios por episódio**; nada de mesmo roteiro com nome trocado.
3. **Variação real de cena** entre temas (props, câmera, ritmo), não só paleta.
4. **Fonte citada** para qualquer fato; sem rumor como fato.
5. Começar com cadência menor e subir só com sinal de dado (seção 7).

## 7. Como decidir com dados (nada de "achismo")
- **Rampa recomendada:** semanas 1–2 em 1–2 vídeos/dia para calibrar o processo e o custo; semana 3 em diante 3/dia se retenção e custo permitirem.
- **Experimento de 14 dias** por formato (notícia, série, avulso): métricas de retenção média, taxa de "swipe away", views por vídeo, inscritos por 1.000 views, RPM/receita quando houver.
- **Regras de corte** (propostas): formato com retenção abaixo da mediana do canal por 14 dias e sem inscritos é pausado; formato acima da mediana ganha cadência.
- **Discovery:** os ≥ 3 canais-modelo por pilar (outliers) seguem pendentes; precisamos dos resultados do 1of10 para fechar o Gate 0.

## 8. Calendário e fila (modelo)
`linha-editorial/fila.md` (a criar com o primeiro lote): tabela `data | slot | tipo | série/episódio | pilar | tema | estilo | roteiro | status | vídeo`. Séries têm bíblia própria em `linha-editorial/series/<nome>.md` (premissa, cenário, personagens/objetos fixos, arco, lista de episódios, regra de continuidade).

## 9. Perguntas em aberto
1. Voz própria em todos os vídeos de P1–P3 ou só nas séries?
2. Uma conta/canal único por universo visual, ou um canal só com playlists por série?
3. Posso começar o kit de tema pelo estilo "Ilha Flutuante" (mais próximo do que você quis)?
4. Rampa de 1–2 vídeos/dia por 2 semanas antes dos 3/dia, ou 3/dia já?
