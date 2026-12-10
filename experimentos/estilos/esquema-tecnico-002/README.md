# Esquema Técnico 002 (estilo `esquema-tecnico-002`)

B-roll procedural (sem texto, dígito, logotipo, marca, áudio nem asset de terceiros) do vídeo 002
(`roteiros/002-*.md`, a queda global de nov/2026). Linguagem **esquema técnico**: diagrama de rede
em 2D, plano, na paleta "papel técnico" do S1 (`../s1-paleta/paleta.js`, D-20261210-2122-f): papel
quente, traço de tinta, sinais dessaturados e chapados, sem brilho nem gradiente; visual de infográfico/painel de
operações, sem miniatura de brinquedo (decisão do usuário: o nicho de incidentes não pode lembrar o
segmento "mini worlds").

- **Regiões** = zonas de cantos arredondados, com cantoneiras. A do meio é a compartilhada.
- **Gateways** = racks como o personagem "servidor" da biblioteca compartilhada `../s1-icones/`
  (retângulo arredondado com rosto, traço grosso; D-20261210-2250-h); 9 por região (3x3), 27 no total.
- **Tráfego** = pontos de tinta com rastro curto e fraco, fazendo curva nos caminhos de cantos
  arredondados: entrada de cada rack (porta → espinha → alimentador → rack) e duas faixas por ligação
  entre regiões (uma por sentido).
- **Anteparos** = barreiras atravessando as ligações, que trincam e se partem.
- **Medidor** = barra de 10 células; **atualização/reparo** = personagem "documento" (julho) ou
  "reparo" (chave inglesa) que desliza até a região e deixa a marca de chip no canto de cada rack; **vigias** = losango com anel lento sobre as ligações; **guardas** =
  contorno tracejado e cantoneiras verde-petróleo em volta da região.

Estado nunca só por cor, lido pela expressão do personagem (ver `../s1-icones/README.md`):
**saudável** = olhos abertos e sorriso; **sobrecarga** = gota de suor, boca tensa ondulada, balanço a
0,8 Hz (+ tremor), contorno ocre; **falha** = olhos em X, curativo e espiral de tontura girando (sem
piscar), contorno vermelhão; **desligado** = dormindo, com "z" desenhados; **retirado** = capacete de obra
e dormindo. Defeito latente = losango ocre no canto de cima do rack; marca do chip (atualizado) no canto
de baixo.

Movimento fluido: toda troca de estado é rampa suave (cor e expressão fundem em ~0,3–0,5 s, com um
achatar-e-esticar leve no meio da troca), os olhos piscam de vez em quando, o X dos olhos se desenha traço a traço, os pulsos sobem e descem por seno (≤ 1 Hz), a falha em cascata é
uma onda contínua (rampas que se sobrepõem), o chip desliza com easing e a câmera anda por
quadros-chave com easeInOut, sem trava de borda (a grade é desenhada só na área visível).

Premissas de produção: ninguém em câmera; narração por voz sintética com legenda em inglês queimada
depois. Os **18% de baixo** ficam sem ação-chave (`CAPTION_SAFE_FRACTION`; conferir com `--guides`).

## Clipes (um por batida da narração; duração = narração)

| Arquivo (`out/`) | Duração | Quadros | O que se vê (sincronizado com as frases) |
|---|---|---|---|
| `01-hook-{9x16,16x9}.mp4` | 10,031 s | 301 | tudo saudável e fluindo; apaga em onda; no escuro acende o losango ocre e a câmera chega perto |
| `02-context-…` | 14,362 s | 431 | câmera abre das entradas da região do meio para o diagrama; a partir de 9,6 s, 22/27 (81%) falham; medidor enche até 8,1 células |
| `03a-latent-bug-…` | 23,525 s | 706 | chip de julho passa região a região; um rack fica com losango ocre; zoom; sob carga ele trava (hipótese); bancada com máquina menor passa; meses calmos |
| `03b-maintenance-…` | 10,269 s | 309 | 4 de 27 (~15%) ganham capacete e dormem; folga |
| `03c-failover-…` | 16,823 s | 505 | tráfego da região 2 vai à compartilhada (normal); no pico, sobrecarga (ocre) e falhas |
| `04-domino-…` | 15,309 s | 460 | um rack cai, vizinhos sobrecarregam e caem numa onda contínua; orbe de falha empurra o anteparo, que trinca e se parte; a falha passa às outras regiões |
| `05-recovery-…` | 18,485 s | 555 | racks religam e são derrubados de novo pela fila (3 vezes); chip de reparo por lotes (região 0, região 1, meia região 2, outra meia); ficam saudáveis; tráfego vira envelopes estilizados |
| `06-lesson-…` | 22,349 s | 671 | losango ocre; bancada passa no teste; máquina cresce (capacidade); vigias; guardas e anteparos; teste de failover sob pico com escudo; tudo saudável |

Todos: 30 fps (quadros = teto de duração × 30), H.264 yuv420p, `+faststart`, sem áudio, < 12 MB.
9:16 = 1080x1920 (regiões empilhadas, coluna da direita para medidor e bancada); 16:9 = 1920x1080
(regiões grandes lado a lado, centradas na área útil; faixa de cima para medidor e bancada).

## Como renderizar

Pré-requisitos: Node 20+, `ffmpeg`, pacote `playwright` com Chromium (local ou global). Sem
dependência npm (canvas 2D puro).

```bash
node render.mjs --clip 01-hook --aspect 9x16                 # -> out/01-hook-9x16.mp4
node render.mjs --all                                        # os 8 clipes nas duas proporções
node render.mjs --all --durations-file <tempos.json>          # durações lidas de batidas[].id/duracao
node render.mjs --clip 04-domino --aspect 16x9 --duration 16  # outra duração: estica só as fases calmas
node render.mjs --clip 06-lesson --stills 2,9,18 --stills-dir /tmp/x --scale 0.5 --guides
node serve.mjs   # ao vivo: http://127.0.0.1:8080/esquema-tecnico-002/index.html?clip=04-domino&aspect=16x9
```

Duração: o padrão é a nominal de `src/config.js` (= narração). Com outra duração, `warpTime`
(`src/clips.js`) reparte a diferença só pelas janelas calmas de cada clipe; o movimento nunca fica mais
lento. Custo: ~0,08 s/quadro (todos os clipes, as duas proporções em paralelo, em poucos minutos).

## Organização

- `src/config.js`: clipes e durações, proporção/resolução, faixa de legenda, paleta.
- `src/layout.js`: geometria em pixels (zonas, racks e caminhos arredondados de entrada, ligações, bancada, medidor).
- `src/clips.js`: linha do tempo pura de cada clipe (t → estado), câmera por quadros-chave e `warpTime`.
- `src/draw.js`: primitivas de desenho (grade, zona, rack = personagem servidor, pacote com rastro, chip, anteparo, orbe, medidor).
- `src/scene.js`: contexto dos clipes, câmera 2D (sem trava) e ordem de desenho por quadro.
- `src/anim.js`: rampas, easings, pisca suave e sorteio por índice.

## Dívida DRY registrada

- **Reusado sem cópia**: `iso-ilha-flutuante/src/loop.js` (`numParam`, `makeRng`), `s1-paleta/paleta.js`
  e `s1-icones/icones.js` (personagens, `mix`/`blend`), importados por caminho
  relativo (o `serve.mjs` serve `experimentos/estilos/`).
- **Copiado e adaptado** (dívida): `render.mjs` (captura Playwright + encode ffmpeg) e `serve.mjs` vêm do
  harness do `iso-ilha-flutuante`. Resolver na pendência "extrair harness comum" de
  `processos/pipeline-de-video-procedural.md`.
- História: a pasta nasceu como `incidente-datacenter` (diorama isométrico pastel, descartado pelo
  usuário) e foi renomeada; o código 3D saiu.
