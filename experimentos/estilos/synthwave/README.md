# Synthwave Drive

Estilo de vídeo procedural curto (sem texto, sem áudio, sem assets de terceiros) em three.js:
câmera baixa avançando em velocidade constante por uma estrada sobre a planície de grade neon,
sol listrado grande no horizonte, montanhas wireframe em silhueta, céu degradê magenta → ciano
com estrelas, palmeiras e postes low-poly passando e um leve efeito CRT (linhas de varredura,
aberração cromática pequena, curvatura e vinheta). Laço perfeito: a distância percorrida no laço é
um número inteiro de períodos do cenário.

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo
Node (local ou global; o `render.mjs` tenta os dois).

```bash
npm install && node render.mjs      # gera out/synthwave.mp4 (1080x1920, 30 fps, 24 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

A cena é desenhada em 540x960 e ampliada para 1080x1920 no ffmpeg. A renderização é determinística
(tempo por código) e retomável: quadros já gravados em `frames/` são pulados; `--clean` recomeça.

## Parâmetros

- Duração: `node render.mjs --duration=26 --clean` (20 a 28 s; a velocidade se ajusta para o laço fechar).
- Seed (montanhas, giro das palmeiras, estrelas): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar vídeo: `--limit=30`. Ao vivo, os mesmos valores vão na URL: `?duration=26&seed=3`.

Constantes (resolução, velocidade, câmera, paleta) ficam em `src/config.js`; força do CRT em `src/crt.js`.
