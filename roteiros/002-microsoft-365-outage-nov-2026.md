# 002 — Microsoft 365 global outage (12–13/11/2026): plano de vídeo e roteiro (Pilar 2)

Status: **planejado, não gravado** (D-20261210-1949-u). Idioma do vídeo: inglês. Regras: RN-MID-04 (original), RN-MID-16 (ângulo próprio, voz humana), RN-MID-18 (só fato com fonte; `[VERIFY]` até conferir na fonte primária).

## 1. Por que este tema (dado, não achismo)
- **Demanda no YouTube:** no Explore com a propriedade **Pesquisa do YouTube** (mundo, 12 meses), "outage" foi a 100 na semana de 08/11/2026 e a 55 na seguinte; a média do ano é 13,6 (F20). É o maior pico dos três termos de incidente no ano.
- **O pico tem dono:** a onda de 12 a 17/11/2026, e o caso maior dela é o Microsoft 365 (Outlook, Teams, SharePoint, Copilot; número de países e de relatos no Downdetector **não confirmados**: fora do roteiro até achar fonte).
- **Tem fonte primária e um mecanismo que dá história:** relatório pós-incidente preliminar (15/11) e final (20/11) da Microsoft. Mecanismo (confirmado no PIR preliminar, lido na íntegra em 10/12): defeito latente de disputa de lock num processo interno do Windows, vindo de uma correção feita só para os servidores do gateway e implantada desde julho + ~14% da capacidade fora por um problema não relacionado do dia anterior + failover rotineiro do Teams para o gateway compartilhado com o Exchange Online ~15 h antes (01:07 UTC) → no pico de tráfego dos EUA, cascata de servidor em servidor; em menos de 2 h, mais de 80% dos servidores sem resposta. As barreiras entre regiões falharam "por um problema separado".
- **Ângulo com lacuna:** a busca não achou vídeo explicando o relatório final; a cobertura é texto. Formato do nicho que funciona (biblioteca de casos, roteiro 001): "o bug de meses atrás que derrubou X".
- **Gancho de segurança (cauda longa):** phishing explorando a queda **não confirmado** (o PIR não fala disso; Short C suspenso até achar fonte primária); mas "what to do after a data breach"/golpes têm busca crescente.
- **Risco do ângulo:** o evento tem 4 semanas; a janela de reação (24–72 h) passou. Por isso o vídeo é "o que realmente quebrou" (relatório final), formato que continua buscável, e o título leva o nome da empresa e "explained".

## 2. Peças (1 longo + 3 Shorts, todos do mesmo roteiro)
| Peça | Duração | Objetivo | Métrica principal |
|---|---|---|---|
| Longo "explained" | 4–6 min | busca + horas de exibição | retenção média ≥ 40% e CTR ≥ 4% `[HIP]` |
| Short A "the July bug" | 35–45 s | alcance | taxa de visualização ("viewed vs swiped") ≥ 60% `[HIP]` |
| Short B "80% in 2 hours" (efeito dominó) | 30–40 s | alcance | idem |
| Short C "why it took 24 hours to fix" (servidor volta e cai de novo; rollback não serve para bug de meses) | 30–40 s | retenção, compartilhamento | compartilhamentos/1.000 views |
Postagem: Short A no dia 1 com link para o longo; longo no dia 2; Shorts B e C nos dias 3 e 4. Comentário fixado com as fontes.

## 3. Títulos (testar 2 no recurso de teste de títulos do YouTube)
1. "The Months-Old Bug That Took Down Microsoft 365"
2. "Microsoft 365 Went Down Worldwide. Here's What Actually Broke"
3. "How One July Update Broke Outlook and Teams Worldwide"
Thumbnail: ilha/diorama com o "Núcleo" vermelho (identidade Incident Island) + logotipo genérico de e-mail e chat (sem marca registrada como imagem), texto curto "80% DOWN".

## 4. Roteiro (EN, narração por voz sintética Kokoro, legenda em inglês queimada; ninguém em quadro — D-20261210-2005-y; [CARD] = cartão visual de frase-chave sobre o diorama)
**Hook (0–8 s)** [CARD] "On November 12th, most people couldn't open their Outlook mailbox for almost a full day. The cause was a bug that had been sitting there since July." (PIR: impacto 12/11 16:20 → 13/11 16:10 UTC)
**Context (8–40 s)** Mapa/diorama acendendo em vermelho. "Microsoft 365 runs through a networking gateway: thousands of servers that every mailbox connection passes through. In less than two hours, more than 80% of them stopped answering." (PIR ✅)
**The three conditions (40 s–2:30)**
1. "In July, Microsoft rolled out a fix built just for those gateway servers. It hid a defect: under heavy load, an internal Windows process jams on a lock and eats all the CPU and memory. It passed testing, because the lab used smaller machines. For three months, nothing broke." (PIR ✅; não chamar de "Windows update": o PIR diz que não se aplica a outras instalações do Windows)
2. "On November 11th, an unrelated problem took about 14% of the servers out. On its own, harmless: there was headroom." (PIR preliminar ✅; o relatório final, segundo imprensa, fala em manutenção: usar a versão do preliminar até ler o final)
3. "And at 1 a.m., Teams did a routine failover onto the same gateway Outlook uses. Normal operations. Fifteen hours later, US traffic peaked." (PIR ✅)
[CARD] "Any one of these is survivable. All three at once is an outage."
**Why it spread (2:30–3:30)** Animação do efeito dominó entre regiões. "When a server dies, traffic moves to healthy ones. Normally that saves you. Here it pushed the same load onto fewer servers, and they fell one by one. The walls between regions should have stopped it; because of a separate issue, they didn't." (PIR ✅)
**Why the fix took a day (3:30–4:10)** "Servers that came back were flattened by the waiting traffic. And rollback didn't help: the bug was three months old. At 7:20 a.m. UTC they shipped an update returning the code to the old path, and brought servers back in batches." (PIR ✅) Teams e OneDrive conseguiram sair do gateway; o Exchange Online não, por escala.
**The lesson (4:10–4:50)** [CARD] "Latent bugs are the scariest kind: they pass every test, then wait for the right traffic. Microsoft says it added capacity, monitoring for traffic-redirection patterns, and guardrails so redirected traffic can't cascade." (PIR preliminar ✅; lista completa no final de 20/11) "If you run anything in production: test your failover under peak load, not on a quiet Sunday."
**Close (4:50–5:00)** "This was one of six outages in six days. Next: the one that grounded every flight in the US." (gancho para o episódio sobre a FAA) `[VERIFY: contagem "six in six days" e caso FAA, só imprensa]`

## 5. Checagem obrigatória antes de gravar (fact_checked)
- [x] PIR preliminar (15/11, incidente EX1550543/MO1550821) lido na íntegra: datas, 80%, julho, lock contention, ~14%, failover 01:07 UTC, barreiras, recuperação e correções conferidos.
- [ ] Relatório final (20/11): só cópia em host de terceiros; ler antes de citar algo que só ele traz (ex.: "manutenção").
- [x] Phishing e "74 países / 130 mil relatos": sem fonte primária → fora do roteiro (Short C trocado).
- [ ] Números de Downdetector só como "reports", nunca como pessoas afetadas.
- [ ] Nenhuma imagem, logotipo ou trecho de vídeo de terceiros sem licença (RN-MID-05): visuais procedurais próprios.

## 6. Produção
- Visual: estilo Ilha Flutuante (modo episódio já existe) ou diorama novo "data center" do kit isométrico; gráfico de dominó procedural.
- Narração: voz sintética (Kokoro-82M, Apache-2.0, local, custo zero) gerada a partir do roteiro; legenda em inglês queimada; rótulo de IA conforme cada rede (RN-MID-07). Ninguém em quadro (D-20261210-2005-y).
- Shorts: recortes do longo, reenquadrados em 9:16, com legenda queimada em inglês só no Short C (utilidade).

## 7. Como saberemos se deu resultado (decisão em 14 dias)
- Comparar com a mediana do canal (ainda sem base: os 3 primeiros vídeos formam a base).
- Sinal bom: Short com taxa de visualização ≥ 60% e longo com retenção ≥ 40% → produzir a série "six outages in six days" (FAA, Workday, Chase, Apple).
- Sinal ruim: Shorts < 45% de visualização → trocar o gancho (abrir com o número "80%") antes de abandonar o tema.

## Fontes consultadas
- **Primária:** Microsoft, Preliminary Post Incident Report, Microsoft 365, EX1550543/MO1550821, 15/11/2026 (PDF lido em 10/12/2026).
- BleepingComputer, "Microsoft says months-old bug caused global Microsoft 365 outage": https://bleepingcomputer.com/news/microsoft/microsoft-says-months-old-bug-caused-global-microsoft-365-outage
- Expert Insights, "Microsoft Traces Global 365 Outage to a July Fix That Its Own Failover Spread": https://expertinsights.com/news/microsoft-365-outage-post-incident-report
- Windows Report, "three failures behind global meltdown": https://windowsreport.com/microsoft-explains-root-cause-of-massive-outlook-and-exchange-outage-reveals-three-failures-behind-global-meltdown/
- NeoTeo, "what the final report found" (fonte única do relatório final): https://www.neoteo.com/en/microsoft-365-outage-what-the-final-report-found
- ITPro, "The Microsoft 365 outage explained": https://www.itpro.com/software/microsoft/the-microsoft-365-outage-explained-what-happened-what-apps-are-affected-and-is-a-fix-available
- TechRepublic, linha do tempo das quedas de novembro: https://www.techrepublic.com/article/news-november-2026-tech-outages-timeline/
