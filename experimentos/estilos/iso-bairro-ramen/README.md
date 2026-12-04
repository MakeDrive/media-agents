# Bairro do Lámen (miniatura isométrica)

Estilo de vídeo procedural curto (sem texto, sem áudio, sem assets de terceiros) em three.js, do
prompt E3 de `prompts-de-estilo/miniaturas-isometricas.md`: diorama de um bairro japonês aconchegante
sobre uma base quadrada flutuante em corte (camadas de grama, terra, terra escura e rocha aparentes
na lateral, rochas pendentes por baixo e uma cascata saindo do canal), visto por uma câmera
isométrica ortográfica estática. No bairro: lanchonete de lámen com lanternas vermelhas brilhando,
cerejeiras com pétalas caindo, um trem de metrô em miniatura que sai de um túnel, cruza a ponte em
arco sobre o canal e entra no outro túnel, e pessoinhas chibi caminhando pelas ruas. Cores pastel,
luz suave de estúdio com sombras macias, céu pastel com nuvens e profundidade de campo tilt-shift
(desfoque gradiente nas faixas superior e inferior). Placas e cortinas só têm discos e faixas, nunca
letras.

Laço perfeito: tudo é função periódica de `t / DURAÇÃO` com número inteiro de ciclos (trem em 4
passagens com sentido alternado, na via ~80% do tempo; pessoas em voltas inteiras com passadas
inteiras; pétalas; nuvens que atravessam o quadro em travessias inteiras, com paralaxe entre a
camada de trás e a da frente; água; ruído periódico da cascata; lanternas).

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo
Node (local ou global; o `render.mjs` tenta os dois).

```bash
npm install && node render.mjs      # gera out/iso-bairro-ramen.mp4 (1080x1920, 30 fps, 24 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

A cena é desenhada direto em 1080x1920 (cerca de 0,7 s por quadro no Chromium por software, ~9 min
por vídeo); para prévia rápida, `?w=540` na URL desenha em 540x960. A renderização é determinística
(tempo por código) e retomável: quadros já gravados em `frames/` são pulados; `--clean` recomeça.

## Parâmetros

- Duração: `node render.mjs --duration=26 --clean` (20 a 28 s; tudo se ajusta para o laço fechar).
- Seed (cores das pessoas, copas, pétalas, rochas): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar vídeo: `--limit=30`. Ao vivo, os mesmos valores vão na URL: `?duration=26&seed=3`.

## Onde mexer

- `src/config.js`: enquadramento (largura visível), camadas da base, canal, via férrea e paleta.
- `src/base.js`: base em corte, ruas, canal, cascata, pontes e morros com túnel.
- `src/buildings.js`: casas, lanchonete, lanternas, postes e máquina de bebidas.
- `src/nature.js`: cerejeiras e pétalas. `src/train.js`: via elevada e trem.
- `src/people.js`: trajetos e bonecos chibi. `src/sky.js`: céu e nuvens.
- `src/post.js`: tilt-shift (faixa nítida, raio do desfoque) e correção de cor.
