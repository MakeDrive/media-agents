# Mini Worlds

Experimento visual-first (sem texto, sem áudio) em three.js com estética de jogos de 32 bits:
seis dioramas flutuantes (floresta, deserto, neve, vilarejo à beira-mar, caverna de cristais,
ilha vulcânica) percorridos por uma câmera em travelling contínuo, enquanto o céu vai do
amanhecer à noite e volta ao início (loop sem emenda). Tudo é procedural: geometria e texturas
são geradas por código, sem assets de terceiros.

## Como rodar

Pré-requisitos: Node 20+, `ffmpeg` no PATH e o pacote `playwright` (com Chromium) resolvível pelo Node.

```bash
npm install && node render.mjs      # gera out/mini-worlds.mp4 (1080x1920, 30 fps, 28 s)
node serve.mjs                      # ver ao vivo em http://127.0.0.1:8080/
```

O `render.mjs` é determinístico (o tempo é controlado por código, não por relógio) e retomável:
quadros já gravados em `frames/` são pulados. Use `--clean` para recomeçar.

## Parâmetros

- Duração: `node render.mjs --duration=24` (6 a 29,5 s; o vídeo nunca passa de 30 s).
- Seed (posição de árvores, cristais etc.): `node render.mjs --seed=3`.
- Taxa de quadros: `--fps=30`. Teste rápido: `--limit=60` (não monta o vídeo).
- Ao vivo, os mesmos valores vão na URL: `?duration=24&seed=3`.

Valores padrão e constantes (resolução interna 360x640, paleta, vertex snapping) ficam em `src/config.js`.
