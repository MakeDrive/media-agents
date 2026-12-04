# Ilha Flutuante (estilo E2 `iso-ilha-flutuante`)

Estilo de vídeo procedural curto (sem texto, sem áudio, sem assets de terceiros) em three.js,
seguindo o prompt E2 de `prompts-de-estilo/miniaturas-isometricas.md`: miniatura isométrica de uma
ilha flutuante fofa em estilo anime, com chalé de fantasia (chaminé fumegando, janelas acesas),
moinho de madeira com pás girando, cachoeira azul luminosa despencando da borda (gotas e névoa),
árvores, arbustos e flores silvestres, luz dourada de fim de tarde e aparência de diorama de
brinquedo (materiais foscos, cantos arredondados, sombras suaves) sobre fundo em degradê limpo.

Movimento: a ilha sobe e desce devagar (bobbing), a câmera ortográfica faz uma órbita mínima de
±3,5° e respira o zoom; fumaça, pás, copas, água, névoa, ilhotas, nuvens e poeira dourada animam em
ciclos inteiros da duração, então o laço fecha sem salto.

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo
Node (local ou global; o `render.mjs` tenta os dois).

```bash
npm install && node render.mjs      # gera out/iso-ilha-flutuante.mp4 (1080x1920, 30 fps, 24 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

A cena é desenhada em 720x1280 (WebGL por software, com antisserrilhado) e ampliada para 1080x1920
no ffmpeg. A renderização é determinística (tempo por código) e retomável: quadros já gravados em
`frames/` são pulados; `--clean` recomeça.

## Parâmetros

- Duração: `node render.mjs --duration=26 --clean` (20 a 28 s; todos os ciclos são inteiros na duração).
- Seed (árvores, flores, pedras, gotas, poeira): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar vídeo: `--limit=30`. Ao vivo, os mesmos valores vão na URL: `?duration=26&seed=3`.

## Organização

- `src/config.js`: resolução, câmera, paleta, relógio do laço e `screenToWorld` (posiciona por enquadramento).
- `src/scene.js`: renderer, luzes, câmera, layout da ilha e o `renderAt(t)`.
- `src/island.js`: tampo, terra, rocha em estratos, cipós e ilhotas satélites.
- `src/cottage.js`, `src/windmill.js`, `src/flora.js`, `src/waterfall.js`: elementos da ilha.
- `src/backdrop.js`: degradê de fundo, nuvens e poeira dourada; `src/particles.js`: pontos macios.
