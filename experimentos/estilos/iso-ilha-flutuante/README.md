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

A cena é desenhada já em 1080x1920 (WebGL por software, com antisserrilhado; cerca de 6 min para
24 s). A renderização é determinística (tempo por código) e retomável: quadros já gravados em
`frames/` são pulados; `--clean` recomeça.

## Parâmetros

- Duração: `node render.mjs --duration=26 --clean` (20 a 28 s; todos os ciclos são inteiros na duração).
- Seed (árvores, flores, pedras, gotas, poeira): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar vídeo: `--limit=30`. Ao vivo, os mesmos valores vão na URL: `?duration=26&seed=3`.

## Modo de episódio — série "Incident Island"

Os três episódios de `linha-editorial/series/incident-island.md` saem deste mesmo harness:

```bash
node render.mjs --ep 1 --out out/incident-island-1.mp4   # "All Green"
node render.mjs --ep 2 --out out/incident-island-2.mp4   # "Outage"
node render.mjs --ep 3 --out out/incident-island-3.mp4   # "Fix and Learn"
node serve.mjs   # ao vivo: http://127.0.0.1:8080/?ep=2
```

Cada episódio tem 24 s fixos (1080x1920, 30 fps, sem texto nem áudio) e quadros próprios em
`frames-epN/`. Sem `--ep` (ou `?ep=0`) o vídeo de laço é o mesmo de antes, pixel a pixel.

- **História contínua:** os três episódios são trechos de uma única linha do tempo de 72 s
  (`src/episodes.js`, tempo de história τ = 24·(N−1) + t). O último quadro do ep. N e o primeiro do
  ep. N+1 são instantes vizinhos da mesma função, e toda trilha vale o mesmo em τ = 0 e τ = 72: o
  ep. 3 termina como o ep. 1 começa. As pás do moinho seguem a integral da velocidade, normalizada
  para um número inteiro de quartos de volta em 72 s.
- **Núcleo** (`src/core.js`): cristal no bico do telhado do moinho; azul estável → duas piscadas
  vermelhas (fim do ep. 1) → vermelho pulsando (≤ 1,4 Hz) → apagado → azul forte depois do
  conserto → volta ao azul estável. O mesmo módulo traz escada, sacada, escudo e faíscas do conserto.
- **Cuidador** (`src/keeper.js`): robô amarelo (visor escuro, olhos de luz, antena que repete a cor
  do Núcleo); anda, corre, sobe e desce a escada e gesticula. O trajeto é a lista
  `KEEPER_SEGMENTS` de `episodes.js`.
- **Clima** (`src/weather.js`): céu que fecha, nuvem de falha roxa com faíscas, chuva em camada de
  tela, raios e arco-íris. Raios só nos instantes de `STRIKES` (espaçados ≥ 1,5 s, isto é, bem
  abaixo de 2 flashes/s), clarão de 0,35 s que clareia o céu no máximo 40% (risco de fotossensibilidade).
- **Diretor** (`src/director.js`): liga a linha do tempo à cena (pás, cachoeira em soluços, janelas,
  luzes, céu, nuvens, Cuidador, Núcleo); só existe no modo de episódio.
- **Escudo:** instalado no ep. 3 ao lado do Núcleo e, no fim, absorvido pelo cristal (a proteção
  vira parte do sistema), para o último quadro do ep. 3 repetir o primeiro do ep. 1.

## Organização

- `src/config.js`: resolução, câmera, paleta, relógio do laço e `screenToWorld` (posiciona por enquadramento).
- `src/scene.js`: renderer, luzes, câmera, layout da ilha e o `renderAt(t)`.
- `src/island.js`: tampo, terra, rocha em estratos, cipós e ilhotas satélites.
- `src/cottage.js`, `src/windmill.js`, `src/flora.js`, `src/waterfall.js`: elementos da ilha.
- `src/backdrop.js`: degradê de fundo, nuvens e poeira dourada; `src/particles.js`: pontos macios.
- Modo de episódio: `src/episodes.js`, `src/director.js`, `src/core.js`, `src/keeper.js`, `src/weather.js`.
