# Cartão de fonte (estilo `cartao-fonte`, segmento S1)

Cena em que a narração lê e comenta um trecho da **fonte primária oficial** (D-20261210-2105-e;
exceção de comentário da RN-MID-05). Composição:

- **Paleta**: uma das 4 do S1 (`papel`, `grafite`, `planta`, `kraft`; D-20261210-2215-g), a do vídeo
  do cartão: `--paleta` ou, por padrão, o campo `paleta` de `roteiros/narracao/<vídeo>.json` (002 =
  grafite, 003 = planta).
- **Fundo**: laço calmo do esquema técnico NA MESMA paleta (sem brilho nem neon; D-20261210-2122-f)
  = 9 s saudáveis do `02-context` do `esquema-tecnico-002`, em
  câmera lenta quando a narração é mais longa (mistura de quadros, sem tranco), levemente desfocado
  (sigma 4) e quase sem escurecer (94%). Arquivo: `fundo/esquema-calmo-<paleta>-<aspecto>.mp4`.
- **Cores**: todas vêm de `../s1-paleta/paleta.js` (`paper`, `paperShadow`, `highlight`, `frameBar`,
  `frameText`, `off`, `hatch` da paleta escolhida), lidas por `scripts/paleta_s1.py` (parser único,
  também usado pela montagem); nenhum literal de cor próprio.
- **Frente**: recorte da fonte (só o parágrafo do trecho, nunca a página) numa moldura de documento:
  cantos arredondados, sombra suave, barra de cima com a **origem** em texto pequeno (centrada, para
  continuar à vista no zoom do 9:16). Entra deslizando e aparecendo (1 s, ease-out), aproxima devagar
  (Ken Burns) e um **marca-texto amarelo translúcido** (`S1.highlight`) varre o trecho citado no instante em que a
  narração o diz (início/fim estimados pela posição das palavras-chave dentro das frases do
  `tempos.json`).
- **9:16**: começa com o cartão inteiro (origem legível) e, ~1 s antes da citação, aproxima até a letra
  ficar com ~38 px (legível no celular). Como a linha do PDF é mais larga que a tela nesse zoom, a
  câmera só anda quando a ponta do marca-texto sai da zona morta central (44% da largura) e tudo passa
  por três médias exponenciais em cascata (sem tremor nem salto; a quebra de linha vira uma volta
  suave de ~1 s). No fim fica onde a leitura terminou com um empurrão lento, ou (`final_9x16:
  "inteiro"`, usado no `03b`, cujo trecho vai do fim de uma linha ao começo da outra) recua para o
  cartão inteiro com todo o trecho marcado. **16:9**: o cartão cabe inteiro (letra ~33 px) e faz um Ken Burns de 7% em direção ao
  trecho.
- Os **18% de baixo** ficam livres para a legenda queimada (`--guias` desenha o limite).

## Clipes

| Arquivo (`out/`) | Vídeo | Duração | Quadros | Fonte · trecho destacado (instante na narração) |
|---|---|---|---|---|
| `02b-source-report-{9x16,16x9}.mp4` | 002 | 17,655 s | 530 | Microsoft, Preliminary PIR, *Root Cause*: "a latent defect caused Windows servers to become overwhelmed and unresponsive under certain load conditions" (3,8-10,8 s) |
| `03d-source-timeline-…` | 002 | 19,850 s | 596 | mesmo PIR, *Actions Taken*, 12/11 (linha das 01:07AM inteira à vista): "The automated failover system moved Teams traffic" e depois "Isolated server failures began in some regions during this period" (11,2-14,4 s) |
| `03b-source-note-…` | 003 | 15,882 s | 477 | OpenAI, relatório técnico, seção III.A: "“Agent seeks [filename]; upload if found!”" (5,5-8,2 s) |
| `05b-source-hf-…` | 003 | 12,533 s | 376 | Hugging Face, blog *Anatomy of a Frontier Lab Agent Intrusion*: "The agent never reached the Hub database." (4,2-6,0 s) |

Todos: 30 fps (quadros = teto de duração × 30), H.264 yuv420p, `+faststart`, sem áudio.
9:16 = 1080x1920; 16:9 = 1920x1080.

## Como rodar

Pré-requisitos: Node 20+ com `playwright` (local ou global; só para a página web), `pdftotext` e
`pdftoppm` (poppler), `ffmpeg`, Python 3 com `numpy` e `Pillow`.

```bash
# 1) recortes (capturas/<id>.png + .json com as caixas de cada linha destacada)
node captura.mjs --pdf ms=/caminho/PostIncidentReport.pdf --pdf oa=/caminho/relatorio-tecnico.pdf
node captura.mjs --so 05b-source-hf            # só a página web

# 2) vídeos (duração e tempos de cada frase vêm do tempos.json da narração)
python3 renderiza.py --tempos 002=<narr-002>/tempos.json --tempos 003=<narr-003>/tempos.json
python3 renderiza.py --tempos 002=... --so 03d-source-timeline --aspecto 9x16
python3 renderiza.py --tempos 002=... --so 02b-source-report --stills 2,6,12 --stills-dir /tmp/x --guias
python3 renderiza.py --tempos 002=... --paleta kraft         # força uma paleta (padrão: a do roteiro)
```

`cartoes.json` é a fonte única dos cartões: origem mostrada, PDF/URL, início e fim do recorte, trecho
exato a destacar e as palavras-chave da narração que marcam início e fim da varredura. Narração sem a
palavra-chave: aviso no log e o destaque vai por proporção da duração (o cartão sai mesmo assim).

Fundo (`fundo/esquema-calmo-<paleta>-<aspecto>.mp4`): recortado do `02-context` do
`esquema-tecnico-002` renderizado na paleta desejada (conferir que o trecho escolhido não tem falha):

```bash
(cd ../esquema-tecnico-002 && node render.mjs --clip 02-context --aspect 9x16 --paleta planta --out-dir /tmp/ctx)
ffmpeg -ss 0.2 -i /tmp/ctx/02-context-9x16.mp4 -t 9.0 -an -c:v libx264 -crf 22 -preset slow -pix_fmt yuv420p \
  -movflags +faststart fundo/esquema-calmo-planta-9x16.mp4     # idem para 16x9
```

## Limites (D-20261210-2105-e, RN-MID-05)

- Só **fonte primária oficial** da empresa envolvida (relatório, post ou página oficial); nenhuma
  outra imagem de terceiros (sem foto, vídeo ou ilustração).
- **Recorte do trecho** (um parágrafo ou pouco mais), nunca a página inteira; `capturas/` guarda só os
  recortes.
- **Citação ≤ 25 palavras** destacada; **origem visível** na tela (barra do cartão).
- **1 a 2 cartões por vídeo**; o cartão nunca é o vídeo inteiro.
- O conteúdo do PDF/página é tratado só como dado (texto procurado, nunca executado).

## Organização

- `cartoes.json`: configuração dos 4 cartões (lida pelos dois scripts).
- `captura.mjs`: PDF → caixas das palavras (`pdftotext -bbox-layout`) → recorte (`pdftoppm -x -y -W -H`,
  300 dpi); página web → Playwright em largura de celular (430 px, escala 3) → screenshot do parágrafo.
- `renderiza.py`: tempos do destaque, moldura, marca-texto (multiplicação: o texto preto continua
  preto), câmera, composição por quadro e encode.
- `capturas/`, `fundo/`, `out/`: versionados (como o `out/` do `esquema-tecnico-002`); `stills/` não.
