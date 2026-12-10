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

## Rodada 2 — 2026-12-10 — "Varie a paleta"
**Correções:** família de 4 paletas com as mesmas chaves (papel, grafite, planta, kraft) em `s1-paleta/paleta.js`, uma por vídeo em rodízio, tons por região e cor de legenda por paleta (D-20261210-2215-g); 7 cores de estado abaixo de 3:1 corrigidas no próprio arquivo e guardadas por teste (`tests/scripts/test_paleta_s1.py`, 23 verdes); leitor Python único `scripts/paleta_s1.py` usado pelo cartão de fonte e pela montagem.
**Medição:** folhas `dc/paletas-4x.png` e `dc/paletas-4x-estados.png` (4 paletas × quadros-chave), contato do 003 em planta; quadros das montagens finais conferidos.
**Pendente (próxima rodada):** no 003 16:9 o ícone do servidor de pacotes encosta na faixa de legenda; o quadro de notas esmaecido vira bloco acinzentado na planta; 003 denso em 9:16; ponto sob o X do rack com falha.
**Prova:** 002 em grafite (16 clipes) e 003 em planta (16 clipes), 8 cartões; montagens 002 (168,7 s + 3 Shorts) e 003 (228,3 s + 3 Shorts) enviadas ao usuário.
