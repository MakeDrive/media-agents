# Ponte Sakura (`iso-ponte-sakura`)

Estilo E1 de `prompts-de-estilo/miniaturas-isometricas.md`: vídeo procedural curto (sem texto, sem
áudio, sem assets de terceiros) em three.js. Um diorama em miniatura, com a base quadrada cortada
(camadas de grama, terra, rocha e rocha funda com pedrinhas e cristais, sobre um plinto de madeira
chanfrado com borda clara), flutua entre nuvens pastel. Um rio cintilante atravessa a base. Uma ponte
em arco leva o trilho do túnel do morro até um para-choque ao lado da estação. Há um chalé com
chaminé soltando um fio de fumaça suave, cerejeiras com pétalas que caem e pousam, lanternas,
vaga-lumes na sombra e um barquinho com ondinhas.

A câmera é **estática**: ortográfica, com ~35° de elevação e 45° de azimute. O movimento fica com
o trem (2 idas e voltas no laço: sai do túnel, freia até a estação, espera ~1 s e volta de ré), a
fumaça, as pétalas, a água, as luzes quentes, os vaga-lumes, o barco e as nuvens.

Laço perfeito: tudo é função periódica de `t/DURAÇÃO`, com número inteiro de ciclos (`cycles`/`ramp`
de `src/loop.js`). O trem troca de passagem escondido dentro do túnel, e cada pétala nasce e some
encolhendo, por isso a emenda não mostra salto. O trem nunca chega à face da frente, então nada é
fatiado na borda.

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

- `src/config.js`: duração, câmera, medidas da base, do rio, do trilho, do túnel, do morro, do chalé,
  da estação e da ponte (as que mais de um módulo usa), e a paleta.
- `src/terrain.js`: plinto, camadas do corte, água (shader periódico), morro e portal do túnel.
- `src/props.js`: trilho, ponte, chalé, cerca, estação, lanternas, árvores e enfeites.
- `src/kit.js`: materiais, atalhos de malha, disco esfumado (canvas) e sombra de contato.
- `src/motion.js`: trem em vaivém (recorte só no túnel), fumaça, pétalas (pouso pré-calculado),
  vaga-lumes, barco e ondinhas.
- `src/sky.js`: fundo em degradê com ruído (contra faixas no H.264) e nuvens.
- `src/scene.js`: renderer, câmera, luzes e `renderAt(t)`.
