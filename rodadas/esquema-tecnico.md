# Refino de design — S1 "esquema técnico" (b-roll do canal The Root Cause)

Log append-only das rodadas (método da skill `refinar-design-de-telas`, adaptado a vídeo: medir com folhas de contato de `capturas.sh`, diagnosticar, corrigir o sistêmico numa peça compartilhada, medir de novo). A próxima rodada começa por aqui.

## Rodada 1 — 2026-12-10 — "As cores tá com muita cara de IA"
**Medição:** folhas `dc/resumo-v2.png` e `dc/resumo-v2-16x9.png` (002 simplificado, 8 clipes).
**Achados sistêmicos:** (1) ciano neon `#33e1ff` + vermelho `#ff4b5c` saturados sobre azul-marinho `#0b1020` = clichê de "painel de IA"; (2) brilho/halo (`shadowBlur`) nos LEDs e pontos de tráfego reforça o clichê; (3) cada estilo (002, 003, cartão de fonte) com literais de cor próprios: inconsistência entre vídeos do mesmo canal.
**Correções:** paleta única "papel técnico" em `experimentos/estilos/s1-paleta/paleta.js` (papel quente, traço de tinta, sinais dessaturados e chapados, sem brilho/gradiente/rastro luminoso), importada por todos os estilos do S1 (D-20261210-2122-f).
**Trade-offs aceitos:** fundo claro perde o "ar noturno de data center"; ganha cara de infográfico editorial e contraste para a legenda (branca com contorno escuro).
**Medição depois (002):** folhas `dc/antes-depois-9x16.png` e `dc/antes-depois-16x9.png`; capturas de 01, 04 e 05 sem P0/P1; nenhum literal de cor no estilo (só o overlay de depuração `--guides`).
**Legenda:** branca só lia com contorno grosso (cara de adesivo); passou a tinta `#2B2B29`, Inter Bold, sem contorno nem sombra (`scripts/montar_video.py`); conferida em quadro do Short de teste.
**Trade-offs aceitos (novos):** o "apagão" do 01-hook agora desbota para o papel em vez de escurecer; o losango ocre perde destaque.
**Pendente:** 003 e cartões de fonte na paleta nova (em re-render); próxima rodada: ponto vermelho sob o X do rack com falha (poluído em tamanho pequeno), bancada pequena no 9:16.
**Prova:** 002 re-renderizado (16 clipes, EXIT 0, ffprobe ok) · commits a5871bb, f327bed, 267e294 (estilo) e o desta legenda
