# Refino de vídeo — iso-bairro-ramen (E3)

## Rodada 1 — 2026-12-04 — "refinar os 3 em paralelo" (v1 → v2)
**Notas da régua (crítico Opus, v1):** fidelidade 3 · composição 2 · legibilidade 3 · movimento 2 · laço 4 · compressão 4. v2 sem nova nota.
**Achados sistêmicos:** P1 cena desenhada em 540x960 e ampliada (mole); P1 diorama ocupa ~46% da altura; P1 nuvens repetidas e paradas (`makeCloud`, `sky.js`).
**Achados pontuais:** P1 pétalas invisíveis (raio 0,045); P1 lámen sem protagonismo; P1 trem pequeno e ausente ~40% do laço; P1 chibis se atravessando; P2 cachoeira em chevrons, luz chapada, fios sobre o canal, esquinas secas, tilt-shift fraco.
**Conferido pelo gestor nas imagens:** diorama pequeno, trem ausente em 10,69 s e pétalas invisíveis (v1); na v2 base quase de borda a borda, lámen aceso com lanternas, nitidez maior, laço fecha.
**Correções:** render nativo 1080x1920 com `MAX_RADIUS` escalado (`config.js`, `post.js`); `VIEW_WIDTH` 17,6 e camadas mais grossas, diorama ~51–55% da altura; nuvens por RNG atravessando o quadro com paralaxe; pétalas raio 0,1, 170 instâncias; 4 lanternas maiores, halo e poça de luz no chão (`buildings.js`, `groundDecal` em `kit.js`); bug real em `train.js` (`ramp` aplicado duas vezes dava PASSES² passagens), 4 passagens com `TRAVEL_FRAC` 0,8 e sombra do túnel corrigida; trajetos dos chibis em faixas separadas, esquinas em arco, fases com distância mínima 0,64; cachoeira com ruído periódico e espuma; luz com oclusão sob casas e copas; tilt-shift mais estreito.
**Trade-offs aceitos:** `VIEW_WIDTH` 17,6 e não 14–15 (a diagonal da base é 16,97; abaixo de ~17,2 as quinas saem do quadro); via do trem mantida em z=-4,3 (mover colidiria com casa e árvores); render leva ~7,5 min.
**Pendente:** diorama ainda ~51–55% da altura com céu embaixo; trem parcialmente atrás de cerejeiras e do morro; halo das lanternas discreto; fios ainda parecem cruzar o canal (projeção isométrica; pede mover a linha de postes); rochas de baixo muito desfocadas; v2 sem passada do crítico.
**Prova:** 24,0 s, 1080x1920, 30 fps, 3,1 MB · capturas conferidas · commit 7ef7f63.
