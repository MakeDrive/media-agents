# 002 — Microsoft 365 global outage (12–13/11/2026): plano de vídeo e roteiro (Pilar 2)

Status: **planejado, não gravado** (D-20261210-1949-u). Idioma do vídeo: inglês. Regras: RN-MID-04 (original), RN-MID-16 (ângulo próprio, voz humana), RN-MID-18 (só fato com fonte; `[VERIFY]` até conferir na fonte primária).

## 1. Por que este tema (dado, não achismo)
- **Demanda no YouTube:** no Explore com a propriedade **Pesquisa do YouTube** (mundo, 12 meses), "outage" foi a 100 na semana de 08/11/2026 e a 55 na seguinte; a média do ano é 13,6 (F20). É o maior pico dos três termos de incidente no ano.
- **O pico tem dono:** a onda de 12 a 17/11/2026, e o caso maior dela é o Microsoft 365 (Outlook, Teams, SharePoint, Copilot; relatos em 74 países, pico de ~130 mil no Downdetector `[VERIFY]`).
- **Tem fonte primária e um mecanismo que dá história:** relatório pós-incidente preliminar (15/11) e final (20/11) da Microsoft. Mecanismo: defeito latente vindo de uma atualização de julho nos gateways de rede + capacidade reduzida em manutenção + failover do Teams despejando tráfego no gateway compartilhado, no pico da América do Norte → mais de 80% dos gateways sem resposta. As barreiras entre regiões não contiveram a falha.
- **Ângulo com lacuna:** a busca não achou vídeo explicando o relatório final; a cobertura é texto. Formato do nicho que funciona (biblioteca de casos, roteiro 001): "o bug de meses atrás que derrubou X".
- **Gancho de segurança (cauda longa):** a Microsoft avisou de phishing explorando a queda (14/11) `[VERIFY]` e "what to do after a data breach"/golpes têm busca crescente.
- **Risco do ângulo:** o evento tem 4 semanas; a janela de reação (24–72 h) passou. Por isso o vídeo é "o que realmente quebrou" (relatório final), formato que continua buscável, e o título leva o nome da empresa e "explained".

## 2. Peças (1 longo + 3 Shorts, todos do mesmo roteiro)
| Peça | Duração | Objetivo | Métrica principal |
|---|---|---|---|
| Longo "explained" | 4–6 min | busca + horas de exibição | retenção média ≥ 40% e CTR ≥ 4% `[HIP]` |
| Short A "the July bug" | 35–45 s | alcance | taxa de visualização ("viewed vs swiped") ≥ 60% `[HIP]` |
| Short B "80% in 2 hours" (efeito dominó) | 30–40 s | alcance | idem |
| Short C "the phishing that followed" | 30 s | utilidade, compartilhamento | compartilhamentos/1.000 views |
Postagem: Short A no dia 1 com link para o longo; longo no dia 2; Shorts B e C nos dias 3 e 4. Comentário fixado com as fontes.

## 3. Títulos (testar 2 no recurso de teste de títulos do YouTube)
1. "The Months-Old Bug That Took Down Microsoft 365"
2. "Microsoft 365 Went Down in 74 Countries. Here's What Actually Broke"
3. "How One July Update Broke Outlook and Teams Worldwide"
Thumbnail: ilha/diorama com o "Núcleo" vermelho (identidade Incident Island) + logotipo genérico de e-mail e chat (sem marca registrada como imagem), texto curto "80% DOWN".

## 4. Roteiro (EN, voz do usuário; [CHROMA] = você em quadro)
**Hook (0–8 s)** [CHROMA] "On November 12th, Outlook and Teams went dark in 74 countries. The cause wasn't a hack. It was a bug that had been sitting there since July."
**Context (8–40 s)** Mapa/diorama acendendo em vermelho. "Microsoft 365 runs through gateways, the front doors every email and meeting passes through. That morning, more than 80% of them stopped answering." `[VERIFY: % e horário]`
**The three conditions (40 s–2:30)**
1. "In July, a Windows update reached those gateways with a hidden defect. Nothing broke. For months." `[VERIFY: mês e natureza do defeito]`
2. "Then, part of the capacity was offline for planned maintenance." `[VERIFY: ~14%, fonte única]`
3. "And a routing problem made Teams fail over onto the shared gateway, right at North America's peak." `[VERIFY]`
[CHROMA] "Any one of these is survivable. All three at once is an outage."
**Why it spread (2:30–3:30)** Animação do efeito dominó entre regiões. "The barriers meant to keep one region's failure from reaching another didn't hold." `[VERIFY: o que o relatório final diz sobre isso]`
**What came after (3:30–4:10)** "Within two days, attackers were sending fake 'service restored' emails." `[VERIFY: aviso da Microsoft Threat Intelligence de 14/11]` Dica prática: não clicar em link de "restauração", checar o status no painel oficial.
**The lesson (4:10–4:50)** [CHROMA] "Latent bugs are the scariest kind: they pass every test, then wait for the right traffic. Microsoft says it is adding [fixes from the final report]." `[VERIFY: correções listadas]` "If you run anything in production: test your failover under peak load, not on a quiet Sunday."
**Close (4:50–5:00)** "This was one of six outages in six days. Next: the one that grounded every flight in the US." (gancho para o episódio sobre a FAA)

## 5. Checagem obrigatória antes de gravar (fact_checked)
- [ ] Baixar e ler o relatório pós-incidente final da Microsoft (fonte primária); hoje só há o preliminar via imprensa e um resumo de fonte única do final.
- [ ] Confirmar: datas e horários (início 12/11; fim 13/11 16:10 UTC no preliminar), % de gateways, mês da atualização, ~14% de capacidade em manutenção, failover do Teams, correções.
- [ ] Confirmar o aviso de phishing (post da Microsoft Threat Intelligence de 14/11).
- [ ] Números de Downdetector só como "reports", nunca como pessoas afetadas.
- [ ] Nenhuma imagem, logotipo ou trecho de vídeo de terceiros sem licença (RN-MID-05): visuais procedurais próprios.

## 6. Produção
- Visual: estilo Ilha Flutuante (modo episódio já existe) ou diorama novo "data center" do kit isométrico; gráfico de dominó procedural.
- Voz e [CHROMA]: você grava; o teste de 1 min de chroma/voz ainda está pendente.
- Shorts: recortes do longo, reenquadrados em 9:16, com legenda queimada em inglês só no Short C (utilidade).

## 7. Como saberemos se deu resultado (decisão em 14 dias)
- Comparar com a mediana do canal (ainda sem base: os 3 primeiros vídeos formam a base).
- Sinal bom: Short com taxa de visualização ≥ 60% e longo com retenção ≥ 40% → produzir a série "six outages in six days" (FAA, Workday, Chase, Apple).
- Sinal ruim: Shorts < 45% de visualização → trocar o gancho (abrir com o número "80%") antes de abandonar o tema.

## Fontes consultadas (imprensa; a fonte primária ainda falta)
- BleepingComputer, "Microsoft says months-old bug caused global Microsoft 365 outage": https://bleepingcomputer.com/news/microsoft/microsoft-says-months-old-bug-caused-global-microsoft-365-outage
- Expert Insights, "Microsoft Traces Global 365 Outage to a July Fix That Its Own Failover Spread": https://expertinsights.com/news/microsoft-365-outage-post-incident-report
- Windows Report, "three failures behind global meltdown": https://windowsreport.com/microsoft-explains-root-cause-of-massive-outlook-and-exchange-outage-reveals-three-failures-behind-global-meltdown/
- NeoTeo, "what the final report found" (fonte única do relatório final): https://www.neoteo.com/en/microsoft-365-outage-what-the-final-report-found
- ITPro, "The Microsoft 365 outage explained": https://www.itpro.com/software/microsoft/the-microsoft-365-outage-explained-what-happened-what-apps-are-affected-and-is-a-fix-available
- TechRepublic, linha do tempo das quedas de novembro: https://www.techrepublic.com/article/news-november-2026-tech-outages-timeline/
