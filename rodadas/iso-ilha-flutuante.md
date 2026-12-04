# Refino de vídeo — iso-ilha-flutuante (E2)

## Rodada 1 — 2026-12-04 — "refinar os 3 em paralelo" (v1 → v2)
**Notas da régua (crítico Opus, v1):** fidelidade 4 · composição 3 · legibilidade 3,5 · movimento 3 · laço 4,5 · compressão 4. v2 sem nova nota.
**Achados sistêmicos:** P1 sem hora dourada (hemisférica dominava o sol, `scene.js`); P2 render em 720x1280 ampliado; P2 movimento sutil demais (bobbing e balanço).
**Achados pontuais:** P1 névoa branca uniforme no pé da cachoeira; P1 poeira "dourada" branca (mistura aditiva); P1 fumaça some no brilho do sol; P1 vazio no quadrante inferior direito (`WATERFALL_ANGLE`); P2 nuvens do rodapé chapadas; fundo poluído; listras da cachoeira regulares.
**Conferido pelo gestor nas imagens:** mancha branca, poeira branca e quadrante vazio (v1); na v2 neblina azulada, poeira dourada, ilhota no quadrante, laço fecha.
**Correções:** névoa 25–60 px alpha 0,18 azul-claro e halo afinado (`waterfall.js`); poeira com mistura normal e dourado denso (`backdrop.js`); fumaça lilás-cinza com vida mais longa (`cottage.js`); luz hemisférica 1,0 e sol 3,2 baixo (`scene.js`/`config.js`); `WATERFALL_ANGLE` 75°→60°; nuvens menores e tingidas; `BOB_HEIGHT` 0,32 e balanço das copas maior; render nativo 1080x1920; shader da cachoeira com colunas irregulares.
**Pendente:** falta respingo no pé da cachoeira; fumaça lê pêssego e não lilás; listras ainda em colunas de perto; v2 sem passada do crítico.
**Prova:** 24,0 s, 1080x1920, 30 fps, 9,7 MB · capturas conferidas · commit 2747636.
