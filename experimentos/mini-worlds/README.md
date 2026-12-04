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
- Qualidade do H.264: `MW_CRF=26 node render.mjs` (padrão 31, com `-tune grain`); o render falha se o mp4 passar de 15 MB.
- Ao vivo, os mesmos valores vão na URL: `?duration=24&seed=3`.

Valores padrão e constantes (resolução interna 270x480, paleta, vertex snapping, anel, névoa) ficam em `src/config.js`.

## O que mudou na v2

Correções do diagnóstico da rodada 0 (`rodadas/mini-worlds.md`), cada uma na causa:

- **Laço (P0):** sol e lua tinham elevação e visibilidade por limiares (`u < 0.55`, `u > 0.5`), então o
  último quadro tinha lua e o primeiro, sol. Agora a elevação de cada astro é função de `u` com período
  exato (janelas dentro de [0,1]); fora da janela o disco se funde na névoa. Em u=0 e u=1 não há astro;
  o sol nasce da névoa por volta de 0,5 s e a lua se põe antes do fim (`src/sky.js`).
- **Astros:** raios ~22% menores, sol interpola para laranja `#ff9a4a` perto do horizonte, os dois ficam
  na área segura (8% das bordas, por projeção em NDC) e a lua só nasce depois que o sol tocou a névoa.
- **Noite legível:** a luz direcional virou luz-chave presa à câmera (a face vista é sempre iluminada; à
  noite, fria como a lua), ambiente noturno azulado mais forte, zênite noturno mais escuro, encostas da
  caverna e do vulcão com brilho próprio dosado pela noite e luzes pontuais com intensidade compatível
  com as luzes físicas do three r160 (as de 1,4 e 2,0 candela da v1 quase não iluminavam).
  100 estrelas de 1 px interno (4 px no vídeo), 10% piscando com número inteiro de ciclos.
- **Ponteado:** render interno 270x480 ampliado 4x (bloco de 4x4 px), paleta de 7 níveis por canal e
  H.264 crf 31 com `-tune grain`; Bayer 2x2 (o padrão repete a cada 8 px, alinhado à transformada do H.264; o 4x4 dava 28 MB em crf 25); o ponteado continua visível nos quadros extraídos do mp4.
- **Travessias:** anel ~30% menor (raio 7,6) e câmera com estadia de deriva lenta + travessia de 0,75 s
  com easing quíntico; a próxima ilha já está no quadro na troca (`src/camera.js`).
- **Farol e gaivotas:** farol 1,6x na borda da areia voltada para a câmera; 3 gaivotas 1,5x acima do
  farol e abaixo das nuvens.
- **Fumaça:** sprites quadrados opacos em 3 tons de cinza que crescem e encolhem (sem transparência).
- **Nuvens:** uma no vão entre cada par de ilhas, acima do topo das ilhas, mais as distantes; nenhuma cruza ilha.
- **Cristal flutuante:** mais baixo, dentro do raio da ilha e visível só com a caverna em cena.
- **Névoa:** além de 70% da distância até a ilha mais longe, a névoa fica 1,5x mais densa (patch no
  chunk de fog), separando a ilha ativa do fundo.
