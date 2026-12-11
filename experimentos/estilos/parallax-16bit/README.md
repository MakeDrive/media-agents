# Parallax 16-bit

Estilo de vídeo procedural curto (sem texto, sem áudio, sem assets de terceiros) em canvas 2D, sem
dependências: cena lateral em pixel art com um trem a vapor atravessando camadas parallax (céu,
nuvens, serra distante, camada média, trilho com postes, primeiro plano) que mudam de bioma ao longo
do laço: floresta → deserto → neve (com aurora) → cidade neon (com chuva) → floresta. Resolução
interna 180x320 ampliada 6x por vizinho mais próximo (pixel perfeito), paleta pequena por bioma,
troca de bioma por frente pontilhada (Bayer) e partículas de pixel (pássaros, poeira, neve, chuva).
Laço perfeito: cada camada percorre um número inteiro de pixels no laço com conteúdo periódico.

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo
Node (local ou global; o `render.mjs` tenta os dois).

```bash
npm install && node render.mjs      # gera out/parallax-16bit.mp4 (1080x1920, 30 fps, 24 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

A renderização é determinística e retomável: quadros já gravados em `frames/` são pulados;
`--clean` recomeça.

## Parâmetros

- Duração: `node render.mjs --duration=28 --clean` (20 a 28 s; cada bioma ocupa 1/4 do laço).
- Seed (relevo, árvores, prédios, nuvens, partículas): `node render.mjs --seed=3 --clean`.
- Teste rápido sem montar vídeo: `--limit=30`. Ao vivo: `?duration=28&seed=3`.

Constantes (resolução, velocidade das camadas, linhas da composição) ficam em `src/config.js`;
paletas e linha do tempo dos biomas em `src/biomes.js`.
