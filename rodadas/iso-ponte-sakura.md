# Refino de vídeo — iso-ponte-sakura (E1)

## Rodada 1 — 2026-12-04 — "refinar os 3 em paralelo" (v1 → v2)
**Notas da régua (crítico Opus, v1):** fidelidade 3 · composição 2 · legibilidade 3 · movimento 3 · laço 4 · compressão 3,5 (provisória). v2 sem nova nota (não houve passada do crítico).
**Achados sistêmicos:** P1 diorama ocupa só ~45% da altura (viewWidth/BASE_BOTTOM em `config.js`); P1 fumaça em bolas (`createSmoke`).
**Achados pontuais:** P1 trem fatiado na face cortada e velocidade linear; P1/P2 pétalas atravessam morro/chalé, deslizam pousadas e caem fora da base; P2 vaga-lumes invisíveis de dia; água com brilho tímido; nuvens de baixo pesadas; arestas sem chanfro.
**Conferido pelo gestor nas imagens:** diorama pequeno e fumaça em bolinhas (v1); na v2 trem para na estação sem ser fatiado, fumaça contínua, laço fecha.
**Correções:** trem de vaivém com smoothstep e parada na estação, plano de recorte da frente removido (`motion.js`); fumaça de 40 planos com textura radial em canvas (`kit.js`); estrato de rocha a mais, `viewWidth` 15,0, alvo -1,55 (diorama ~48% da altura); `floorAt` com morro, chalé, ponte e estação, pétala pousa e fica; halos de vaga-lume, brilhos de água, plinto chanfrado, sombra de contato; constantes HILL/CHALET/STATION em `config.js`.
**Trade-offs aceitos:** `viewWidth` 15,0 e não 14,6 para não cortar as quinas do plinto; fumaça discreta de propósito (pastel).
**Pendente:** diorama ainda < 50% da altura (limite da largura isométrica); pétalas atravessam copas; chanfro quase invisível no celular; v2 sem passada do crítico; fluidez e celular real não verificados.
**Prova:** 24,0 s, 1080x1920, 30 fps, 2,7 MB · capturas conferidas · commits d26ca4d, 95e7d48.
