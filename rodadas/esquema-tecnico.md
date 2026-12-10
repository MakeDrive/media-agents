# Refino de design — S1 "esquema técnico" (b-roll do canal The Root Cause)

Log append-only das rodadas (método da skill `refinar-design-de-telas`, adaptado a vídeo: medir com folhas de contato de `capturas.sh`, diagnosticar, corrigir o sistêmico numa peça compartilhada, medir de novo). A próxima rodada começa por aqui.

## Rodada 1 — 2026-12-10 — "As cores tá com muita cara de IA"
**Medição:** folhas `dc/resumo-v2.png` e `dc/resumo-v2-16x9.png` (002 simplificado, 8 clipes).
**Achados sistêmicos:** (1) ciano neon `#33e1ff` + vermelho `#ff4b5c` saturados sobre azul-marinho `#0b1020` = clichê de "painel de IA"; (2) brilho/halo (`shadowBlur`) nos LEDs e pontos de tráfego reforça o clichê; (3) cada estilo (002, 003, cartão de fonte) com literais de cor próprios: inconsistência entre vídeos do mesmo canal.
**Correções:** paleta única "papel técnico" em `experimentos/estilos/s1-paleta/paleta.js` (papel quente, traço de tinta, sinais dessaturados e chapados, sem brilho/gradiente/rastro luminoso), importada por todos os estilos do S1 (D-20261210-2122-f).
**Trade-offs aceitos:** fundo claro perde o "ar noturno de data center"; ganha cara de infográfico editorial e contraste para a legenda (branca com contorno escuro).
**Pendente:** medir de novo após o re-render dos 3 estilos; conferir legenda sobre fundo claro.
**Prova:** (preencher ao fim da rodada)
