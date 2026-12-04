# Ponte Sakura (`iso-ponte-sakura`)

Estilo E1 de `prompts-de-estilo/miniaturas-isometricas.md`: vídeo procedural curto (sem texto, sem
áudio, sem assets de terceiros) em three.js. Um diorama em miniatura, com a base quadrada cortada
(camadas de grama, terra e rocha com pedrinhas e cristais, sobre um plinto de madeira com borda
clara), flutua entre nuvens pastel. Um rio cintilante atravessa a base. Uma ponte em arco leva o
trilho do túnel do morro até a face cortada da frente. Há um chalé com chaminé soltando fumaça
suave, cerejeiras com pétalas à deriva, uma estação, lanternas, vaga-lumes e um barquinho.

A câmera é **estática**: ortográfica, com ~35° de elevação e 45° de azimute. O movimento fica com
o trem (3 passagens no laço), a fumaça, as pétalas, a água, as luzes quentes, os vaga-lumes, o
barco e as nuvens.

Laço perfeito: tudo é função periódica de `t/DURAÇÃO`, com número inteiro de ciclos (`cycles`/`ramp`
de `src/loop.js`). O trem troca de passagem escondido dentro do túnel, e cada pétala nasce e some
encolhendo, por isso a emenda não mostra salto.

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo
Node (local ou global; o `render.mjs` tenta os dois).

```bash
npm ci && node render.mjs           # gera out/iso-ponte-sakura.mp4 (1080x1920, 30 fps, 24 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

A cena é desenhada direto em 1080x1920, com antialias e sombras suaves, no WebGL por software. Cada
quadro leva ~0,5 s, então o vídeo todo sai em ~6 min. A renderização é determinística (o tempo vem
do código) e retomável: os quadros já gravados em `frames/` são pulados, e `--clean` recomeça.

## Parâmetros

- Duração: `node render.mjs --duration=26 --clean` (20 a 28 s; todos os ciclos seguem inteiros).
- Seed (flores, pedrinhas, pétalas, vaga-lumes, nuvens): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar o vídeo: `--limit=30`. Ao vivo, os mesmos valores vão na URL:
  `?duration=26&seed=3`.

## Arquivos

- `src/config.js`: duração, câmera, medidas da base, do rio, do trilho e do túnel, e a paleta.
- `src/terrain.js`: plinto, camadas do corte, água (shader periódico), morro e portal do túnel.
- `src/props.js`: trilho, ponte, chalé, cerca, estação, lanternas, árvores e enfeites.
- `src/motion.js`: trem (com recorte no túnel e na borda), fumaça, pétalas, vaga-lumes e barco.
- `src/sky.js`: fundo em degradê com ruído (contra faixas no H.264) e nuvens.
- `src/scene.js`: renderer, câmera, luzes e `renderAt(t)`.
