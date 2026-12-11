# Plano passo a passo até os primeiros R$ 100

**Data:** 02/12/2026 · **Gestor:** Claude (conduz, cobra e decide com você) · **Dono das contas e do dinheiro:** você
**Base:** `pipeline-agentes-midia-scarlet-e-publicacao.md` + doc do pipeline de 02/12/2026. Branch de pesquisa, **não mergear**.

## 0. Regras do jogo

- **Meta:** R$ 100 de **receita** (comissão de afiliado, AdSense ou outra), registrada com origem. Custo da operação **não** entra na conta: o objetivo é validar, não dar lucro no mês 1.
- **Honestidade sobre o caminho:** AdSense/YPP exige mínimos de inscritos e horas (**conferir os critérios atuais no YouTube Studio**), então o caminho mais provável para os primeiros R$ 100 é **afiliado** (Amazon Associados, ferramentas de IA/SaaS) com link rastreável por vídeo.
- **Humano aprova** toda publicação até o Gate 3.
- **Eu conduzo por gates:** só avançamos de fase quando o critério do gate for cumprido. Cada fase termina com um relatório curto meu (o que foi feito, números, decisão).
- **Divisão:** 🧑 = só você pode fazer (conta, pagamento, login). 🤖 = eu faço (pesquisa, roteiro, prompts, código, relatórios).

## Decisão de arquitetura (02/12/2026)

**Sem n8n.** Tudo em código (Python): um repositório `media-agents` com um módulo por etapa (discovery, research, factcheck, scriptwriting, production, qc, publishing, analytics), estado da pauta no banco (`discovered → … → published`), execução por CLI e agendamento por cron/systemd. Ferramentas externas só quando não dá para fazer em código (publicação via Upload-Post, nichos via 1of10, edição via FFmpeg/Scarlet). Vantagem: versionado, testável, revisável por PR.

## Mudança de premissa (02/12/2026): inglês e internacional

- Todo texto e áudio em **inglês**; formato sem texto quando der (D-20261202-1635-i e -j). Troca: voz TTS pt-BR por voz inglesa; 1of10 e afiliados avaliados no mercado em inglês; Amazon Associados BR deixa de ser opção natural (conferir programa e pagamento para o público dos EUA).
- Nichos: a Fase 0 passa a estudar o **Pilar 2 (Deu problema. E agora?)** e o **Pilar 3 (Histórias e experiências)**, sem escolha antes de dados (RN-MID-17). Ver `.github/instructions/discovery.instructions.md`.
- Risco novo: política de "conteúdo inautêntico" do YouTube (F13). O Gate 2 passa a exigir entrada humana e variação por vídeo.

## 1. Orçamento e ferramentas (ref. US$ 1 = R$ 5,60)

| Item | Quando | Custo/mês | Observação |
|---|---|---|---|
| VPS 2 vCPU/4 GB (código Python + PostgreSQL + cron/systemd) | Fase 1 | R$ 35–55 | Sem n8n: tudo em código. Para começar, SQLite no PC e VPS só quando houver rotina diária |
| IA via API (limite mensal fixo) | Fase 1 | R$ 5–30 | Teto no painel da API |
| TTS (ElevenLabs Starter, licença comercial) | Fase 2 | ~R$ 34 | Testar vozes pt-BR no plano grátis antes |
| Cloudflare R2 | Fase 1 | R$ 0 | Até 10 GB |
| **Publicação/analytics: Upload-Post Basic** | Fase 3 | ~US$ 24 (≈ R$ 135); anual US$ 16 | 5 perfis, TikTok incluso, API+MCP, analytics. Plano grátis não tem TikTok. 15 dias de garantia. |
| **Nichos/análise: 1of10 (grátis → Basic)** | Fase 0 (grátis); Basic só no Gate 1 | grátis; ~US$ 19 (≈ R$ 106) | Outliers, 3 canais rastreados no grátis. Preços variam entre fontes: **conferir na página oficial** |
| Edição: Scarlet (MIT) + FFmpeg | Fase 2 | R$ 0 | Piloto de legendas e Shorts |
| Tendências grátis: TikTok Creative Center, YouTube, RSS | Fase 0 | R$ 0 | |

**Estimativa de custo mensal:** R$ 80–120 (fases 0–2) → ~R$ 350–400 com Upload-Post e 1of10 pagos. **Teto de gasto acumulado antes da primeira receita: R$ 500** (acima disso, paro e peço decisão).

## 2. Fases e gates

### Fase 0 — Nicho e marca (dias 1–3)
🤖
1. Montar a lista de 3 nichos candidatos dentro de "IA, histórias e problemas" (ex.: golpes/ fraudes com IA, histórias de falhas de produto/tecnologia, "problemas do dia a dia resolvidos com IA").
2. Para cada nicho, no **1of10 grátis** + TikTok Creative Center + YouTube: listar 10 canais, vídeos *outliers* (views ÷ mediana do canal), formatos, títulos, ganchos, idade do vídeo, e quais têm **afiliado natural** (ferramentas/produtos citados).
3. Entregar um quadro comparativo e **recomendar 1 nicho** com justificativa e 10 pautas originais.

🧑
4. Aprovar o nicho; escolher nome da marca (eu proponho 5).
5. Criar o 1of10 grátis (ou me passar acesso/exports; **nunca senhas no chat**).

**Gate 0:** nicho escolhido + 10 pautas aprovadas + pelo menos 3 canais-modelo com outliers documentados.

### Fase 1 — Fundação (dias 3–10)
🧑
1. E-mail Google dedicado da marca (2FA + códigos de recuperação guardados).
2. Canal YouTube, Instagram profissional + Página Facebook + Meta Business Portfolio, TikTok (conta de criador, 2FA).
3. VPS (Ubuntu LTS), Docker; conta OpenAI/Anthropic **com limite de gastos e alertas**; Cloudflare R2 (`media-assets`); repositório privado `media-agents`.
4. Conectar o repositório `media-agents` à sessão (preciso do acesso para escrever o código lá).

🤖
5. Escrever e entregar o projeto `media-agents` **em código (Python)**: CLI por etapa (`python -m media_agents <etapa>`), `docker-compose.yml` (app + PostgreSQL), agendamento por cron/systemd, esquema SQL (`stories`, `sources`, `topics`, `scripts`, `assets`, `channels`, `publications`, `analytics`, `affiliate_links`, `agent_runs`), máquina de estados (`discovered → … → published`) e prompts dos agentes.
6. Implementar os módulos `discovery` → `scriptwriting` e testar com 2 pautas.

**Gate 1:** projeto roda por CLI/cron na VPS; banco criado; contas das 3 redes prontas; módulos de descoberta a roteiro geram um roteiro com fontes registradas. Só aqui assino o **1of10 Basic** (se o grátis estiver limitando a análise de nicho).

### Fase 2 — Primeiro vídeo (dias 10–17)
🤖
1. Módulos `research` e `factcheck`: dossiê + checagem; **toda afirmação com fonte**.
2. Módulo `production`: narração (TTS), imagens/vídeo, legendas. Piloto do **Scarlet** para legendas estilizadas e Shorts (Mixes); plano B FFmpeg.
3. Módulo `qc`: relatório (áudio, legenda, fontes, direitos de imagem/música).
4. Entregar vídeo 1 (longo + 2 curtos) + título, descrição, thumbnail, horário e link de afiliado rastreável.

🧑
5. Revisar e aprovar (checklist de 10 itens que eu entrego). Publicar manualmente nas 3 redes (nativo) neste primeiro vídeo.

**Gate 2:** vídeo 1 publicado nas 3 redes; custo por vídeo calculado; tempo humano por vídeo ≤ 1 h.

### Fase 3 — Cadência e distribuição (semanas 3–5)
1. 🧑 Assinar **Upload-Post Basic** (mensal primeiro; anual só após o Gate 4). 🤖 Integrar a API REST do Upload-Post no módulo `publishing`, com **aprovação humana** (comando `approve <id>`) e agendamento.
2. 🤖 Produzir **5 vídeos completos nas 3 redes** (Marco de sucesso 1), 2–3 por semana.
3. 🤖 Módulo `analytics`: puxar métricas por vídeo (views, retenção, CTR do link) e gravar no PostgreSQL.
4. 🤖 **Relatório semanal** (toda segunda): publicados, views, cliques de afiliado, custo, o que repetir/cortar.

**Gate 3:** 5 vídeos publicados com rastreabilidade de fonte e custo; zero publicação duplicada ou sem aprovação. Só então avalio liberar publicação sem revisão para o que for de baixo risco.

### Fase 4 — Monetização e otimização (semanas 4–8)
🧑
1. Abrir **no máximo 2** programas de afiliado ligados ao nicho (Amazon Associados + 1 ferramenta de IA/SaaS). Sem abrir dezenas.
🤖
2. Links com UTM/rastreio por publicação; CTA relevante e dentro das regras da plataforma e do programa (divulgação de afiliado obrigatória).
3. Dobrar nos temas/formatos que bateram acima da mediana; cortar o que não passou de 1 semana de teste.
4. Relatório de receita × custo (planilha/Postgres).

**Gate 4 (meta):** **R$ 100 de receita confirmados** (extrato do programa). Depois: decidir anual no Upload-Post, ampliar nichos, avaliar Mellow Hub/Statly.

## 3. Regras de decisão do gestor

- **Pivô de nicho:** após 5 vídeos, se nenhum passar de 1,5× a mediana de views do canal-modelo, troco de nicho/formato e repito a Fase 0.
- **Pivô de formato:** se o longo não anda e os curtos andam (ou o inverso), concentro 80% da produção no que anda.
- **Corte de custo:** se o gasto acumulado passar de R$ 500 sem tração, pauso as assinaturas pagas (1of10, Upload-Post) e opero no grátis + publicação nativa.
- **Risco jurídico/reputacional:** fatos sem fonte, imagem de terceiros ou pessoa citada sem base → o vídeo **não sai**.
- **Segurança:** credenciais só nos cofres das ferramentas, chaves de API com teto, permissões mínimas, log de ações.

## 4. Cadência e comunicação

- **Diário (rápido):** eu indico a próxima ação 🧑 e a 🤖 do dia.
- **Semanal (segunda):** relatório de números + decisão sobre o gate.
- **Bloqueio:** se faltar acesso, pagamento ou decisão sua, eu digo o que falta e o que fica parado.

## 5. Próximas 5 ações (começamos aqui)

1. 🤖 Pesquisa dos 3 nichos com ferramentas grátis → quadro + recomendação (Fase 0).
2. 🧑 Criar conta grátis no 1of10 (ou indicar a ferramenta de nicho que preferir).
3. 🧑 Escolher o provedor de VPS e criar o repositório privado `media-agents`.
4. 🧑 Criar o e-mail Google da marca e as contas YouTube/Instagram/TikTok.
5. 🤖 Entregar `docker-compose.yml`, esquema SQL e prompts para a Fase 1.

## 6. A validar (não confirmado)

- Critérios atuais do YouTube Partner Program (inscritos/horas/Shorts).
- Preço real do 1of10 e do Upload-Post (a página do Upload-Post mostra dois conjuntos de preço para os planos maiores; o Basic aparece como US$ 24).
- Cobertura do Upload-Post para YouTube, Reels e TikTok, e quais métricas ele devolve.
- Se o Scarlet roda headless e dá para chamá-lo do código (MCP stdio/Docker); senão, FFmpeg.
- Regras de rotulagem de conteúdo gerado por IA em cada rede e licença comercial do TTS.

## Fontes
- [Upload-Post – planos](https://www.upload-post.com/pricing)
- [1of10 – alternativas (comparativo do fornecedor)](https://1of10.com/blog/vidiq-alternatives/)
- [OutlierKit – ferramentas de outlier (comparativo do fornecedor)](https://outlierkit.com/blog/best-youtube-outlier-finder-tools)
- [Scarlet (Forward-Future)](https://github.com/Forward-Future/scarlet)
