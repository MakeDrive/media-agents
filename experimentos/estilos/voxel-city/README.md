# Voxel City

Estilo de vídeo procedural curto (sem texto, sem áudio, sem assets de terceiros) em three.js:
diorama isométrico de uma cidade-miniatura de cubos (prédios de alturas variadas, rio com ponte,
parque com lago, carrinhos em mão dupla, pessoinhas e um barco), câmera ortográfica quase fixa com
respiração e giro lento, efeito tilt-shift (faixa central nítida, bordas desfocadas) e ciclo
dia → noite → dia que dura o laço inteiro, com janelas acendendo uma a uma, postes e faróis.
Laço perfeito: tudo é função do tempo com número inteiro de ciclos/voltas no laço.

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo
Node (local ou global; o `render.mjs` tenta os dois).

```bash
npm install && node render.mjs      # gera out/voxel-city.mp4 (1080x1920, 30 fps, 24 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

A cena é desenhada em 540x960 (com sombras) e ampliada para 1080x1920 no ffmpeg. A renderização é
determinística e retomável: quadros já gravados em `frames/` são pulados; `--clean` recomeça.

## Parâmetros

- Duração (= um ciclo dia/noite): `node render.mjs --duration=26 --clean` (20 a 28 s).
- Seed (prédios, cores, árvores, carros, janelas): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar vídeo: `--limit=30`. Ao vivo: `?duration=26&seed=3`.

Constantes (tamanho do diorama, câmera, voltas dos carros) ficam em `src/config.js`; a planta da
cidade em `src/layout.js`; o foco do tilt-shift em `src/tiltshift.js`.
