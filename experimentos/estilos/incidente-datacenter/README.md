# Incidente Datacenter (estilo `incidente-datacenter`)

B-roll procedural (sem texto, sem áudio, sem logotipo, sem asset de terceiros) do vídeo 002
(`roteiros/002-*.md`, a queda global de nov/2026). Diorama isométrico pastel de um **campus de rede**
de brinquedo: três ilhas flutuantes (regiões), cada uma com 12 gateways (blocos de servidor com LED,
porta de entrada e grelha), ligadas por pontes de luz onde correm pacotes (tráfego). A ilha do meio é a
**compartilhada**. Nenhuma empresa ou produto aparece em quadro (RO-03, RN-MID-05).

Premissa de produção (gestor, 2026-12-10): ninguém aparece em câmera; narração por voz sintética com
legenda em inglês queimada depois. Por isso os clipes são 100% visuais e os **18% de baixo** de cada
quadro ficam sem ação-chave (faixa de legenda; `CAPTION_SAFE_FRACTION` em `src/config.js`, conferível
com `--guides`).

## Clipes (um por batida do roteiro)

| Arquivo (`out/`) | Batida | Duração | O que se vê |
|---|---|---|---|
| `01-hook-{9x16,16x9}.mp4` | Hook | 8 s | tudo verde, pacotes fluindo; a partir de 3,4 s o campus apaga em onda (ilha 0 → ilha 2) |
| `02-context-…` | Context | 12 s | pacotes entrando pelas portas; gateways falham um a um até 30/36 (83%); medidor de 10 gomos sem texto enche até 8,3 |
| `03a-latent-bug-…` | Condição 1 | 8 s | um único gateway (ilha 2, canto da frente) com um losango âmbar escondido na lateral; a câmera chega perto; nada acontece |
| `03b-maintenance-…` | Condição 2 | 8 s | 5 de 36 (~14%) recebem tampa de manutenção (lilás com faixa amarela) e apagam |
| `03c-failover-…` | Condição 3 | 10 s | tampas mantidas; no pico, o tráfego da ilha 2 é despejado pela ponte na ilha compartilhada (pacotes âmbar maiores), que entra em sobrecarga (âmbar pulsando + tremor) e começa a falhar |
| `04-domino-…` | Why it spread | 12 s | a ilha 0 falha; um orbe de falha anda pela ponte, a barreira de vidro trinca e se parte, a falha passa à ilha 1 e depois à ilha 2 |
| `05-phishing-…` | What came after | 8 s | campus restaurado; 7 envelopes falsos com anzol (selo vermelho, sem texto) chegam às portas |
| `06-lesson-…` | The lesson | 10 s | bloco de teste numa bancada sob carga de pico recebe escudo hexagonal; guardas nas ilhas; tudo volta ao verde em onda |

Todos: 30 fps, H.264 yuv420p, `+faststart`, sem trilha de áudio, < 12 MB (o `render.mjs` sobe o crf
até caber). 9:16 = 1080x1920 (Shorts); 16:9 = 1920x1080 (longo), com enquadramento próprio (ilhas em
zigue-zague no 9:16, lado a lado no 16:9).

## Legibilidade (celular e daltonismo)

O estado nunca é só cor: **OK** = cúpula redonda verde acesa fixa; **falha** = X vermelho deitado no
topo piscando devagar (1 Hz, cosseno suave) e corpo do bloco escurecido; **sobrecarga** = cúpula âmbar
pulsando a 0,5 Hz + tremor; **desligado** = cúpula cinza sem brilho. Sem flashes rápidos (todo pisca ≤ 1 Hz).

## Como renderizar

Pré-requisitos: Node 20+, `ffmpeg` no PATH, pacote `playwright` com Chromium (local ou global).

```bash
npm install
node render.mjs --clip 01-hook --aspect 9x16        # um clipe -> out/01-hook-9x16.mp4
node render.mjs --clip 04-domino --aspect 16x9      # -> out/04-domino-16x9.mp4
node render.mjs --all                               # os 8 clipes nas duas proporções
node render.mjs --all --aspect 16x9                 # os 8 clipes só em 16:9
node render.mjs --clip 06-lesson --stills 2,5,9 --stills-dir /tmp/x --scale 0.5 --guides   # quadros soltos
node serve.mjs   # ao vivo: http://127.0.0.1:8080/incidente-datacenter/index.html?clip=04-domino&aspect=16x9
```

Ids de clipe: `01-hook`, `02-context`, `03a-latent-bug`, `03b-maintenance`, `03c-failover`,
`04-domino`, `05-phishing`, `06-lesson`. Quadros em `frames/<clipe>-<proporção>/` (retomável; `--clean`
recomeça). Custo observado: ~0,35 s/quadro nativo no SwiftShader (~14 min por proporção, as duas em paralelo).

## Organização

- `src/config.js`: clipes e durações, proporção/resolução, enquadramento por proporção (`LAYOUTS`, em coordenadas de tela), paleta, `screenToWorld`/`worldToScreen`.
- `src/clips.js`: linha do tempo pura de cada clipe (t → estado do quadro).
- `src/campus.js`: ilhas, gateways (LED, X, halo, porta, tampa, anel, losango âmbar), guardas.
- `src/traffic.js`: pontes de luz, pacotes (uma `InstancedMesh`), entrada pelas portas, faixa da bancada, orbe de falha.
- `src/props.js`: barreiras de vidro em cacos, envelopes com anzol, medidor de gomos, bancada de teste com escudo.
- `src/scene.js`: renderer, luz, fundo, câmera, contexto dos clipes e `renderAt(t)`.
- `src/anim.js`: rampas, easings, pisca suave e sorteio por índice.

## Dívida DRY registrada

- **Reusado sem cópia** (import relativo, servido pelo `serve.mjs` a partir de `experimentos/estilos/`):
  `iso-ilha-flutuante/src/loop.js` (`numParam`, `makeRng`) e `iso-ilha-flutuante/src/materials.js`
  (`toyMaterial`, `roundedBox`, `withShadow`, `softDotTexture`). Mudança nesses arquivos afeta os dois estilos.
- **Copiado e adaptado** (dívida): `render.mjs` (laço de captura Playwright + encode ffmpeg) e `serve.mjs`
  vêm do harness do `iso-ilha-flutuante`. A lista `CLIPS` do `render.mjs` repete a de `src/config.js`.
  Resolver junto da pendência "extrair harness comum" de `processos/pipeline-de-video-procedural.md`.
