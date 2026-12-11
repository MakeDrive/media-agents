# Esquema Técnico 003 (estilo `esquema-tecnico-003`)

B-roll procedural (sem texto, sem dígitos, sem áudio, sem logotipo, sem asset de terceiros) do vídeo 003
(`roteiros/003-openai-hugging-face-incident-jul-2026.md`; narração em `roteiros/narracao/003.json`).
Linguagem visual **esquema técnico**, decidida pelo gestor para o nicho de incidentes de tecnologia (o
vídeo 002 migra para a mesma linguagem): papel quente com grade de planta discreta, traço de tinta,
formas chapadas em canvas 2D, câmera 2D com panorâmicas e zooms lentos. Nada de ilhas, brinquedos ou
pastel.

Pedido do usuário (rodada de simplificação): objetos **fluidos e simples** — poucas formas limpas
(retângulos arredondados, círculos, um LED, traço grosso; nenhum detalhe interno que lembre texto), toda
troca de estado com entrada/saída suave (crossfade de ~0,3 s; X e vistos são desenhados, não aparecem de
estalo), pontos de tráfego chapados em caminho curvo, câmera com easing e presa
aos limites do diagrama (sem faixas vazias), mudanças progressivas em onda e a zona fora de foco apagada. Nenhuma empresa ou produto aparece em quadro (RO-03, RN-MID-05).

Paleta (D-20261210-2122-f, D-20261210-2215-g): **todas** as cores vêm de `../s1-paleta/paleta.js` (`S1`,
`S1_ACABAMENTO`); a variação é escolhida pela URL (`?paleta=`) e o `render.mjs` a lê de `--paleta` ou,
sem a opção, do campo `paleta` de `roteiros/narracao/003.json` (o vídeo 003 usa **planta**: azul-cobalto
chapado com traço claro). A zona de teste e a plataforma têm fundos de tons diferentes (`S1.regioes`). As cores são
importadas uma única vez em `src/config.js` (`COLORS` só renomeia os tokens `ok`, `load`, `fail`, `off`, `rackLine`…; nas tabelas abaixo
"verde/ocre/vermelhão" são os nomes da paleta papel, na planta são verde-claro, amarelo e coral). Não há literal de cor no código e não há
brilho, `shadowBlur`, gradiente, vinheta nem rastro luminoso: fundo e formas são chapados. Nenhum token
novo foi preciso.

Ícones-personagem (D-20261210-2250-h, "ícones mais humanizados e lúdicos"): agentes, racks, bancos de
dados, chaves, recados, escudo, vigias, cadeado, servidor de pacotes e os dois nós dos bugs são desenhados
pela biblioteca compartilhada `../s1-icones/icones.js` (importada, sem cópia, pela ponte `src/personagens.js`,
que converte o centro em unidades de mundo para a caixa em pixels da biblioteca). O estado é lido pela
**expressão e pela cor**: ok = sorriso; carga = suor e boca tensa (ocre); falha = olhos em X e curativo
(vermelhão); desligado/quarentena = dormindo (cinza). Tarefas, repositórios, troféu, painel de log,
calendário e coroa continuam como glifos simples (`src/glyphs.js`).

Vocabulário do diagrama:

| Elemento do roteiro | Forma |
|---|---|
| sandbox (teste isolado) | zona retangular com fronteira tracejada (que "fecha" no 02 e engrossa no 08) |
| agentes | robôs-personagem; ligados por pontilhado à sua tarefa; fora da regra = suando; quarentena = dormindo |
| tarefas do teste (898) | grade de quadradinhos (10x9 no 16:9, 6x5 no 9:16): resolvido = cheio; sem solução = vazado (~22%) |
| servidor de pacotes | o único gateway na borda da zona: pacote-personagem numa placa; trinca = olhos em X e curativo |
| mural de recados | painel com documentos-personagem; suando (ocre) = veio de tarefa sem solução (17 de 18 no 16:9, 5 de 6 no 9:16) |
| internet / plataforma pública | segunda zona (tracejada, tom de fundo próprio) com racks, bancos-personagem e repositórios |
| senhas | chaves-personagem (14 no 16:9, 7 no 9:16); teste = cadeado-personagem + visto |
| canal de comando | curva pontilhada até um cilindro público com bandeira; ponto chapado de tinta a cada 2,5 s |
| comprometimento | servidor-personagem: sorriso → suando (ocre) → olhos em X (vermelhão), em onda (41 de 48 no 16:9, 17 de 20 no 9:16) |
| root / cluster | divisa de coroa sobre um rack / moldura do cluster vira vermelha contínua |
| detecção | torres de vigia que acordam; dias = folhas de calendário sem dígito com losango no dia do evento |
| salvaguardas | escudo-personagem (acordado = ligado; dormindo e cinza = desligado) + alavanca; ligado põe contorno verde na zona e escudo no gateway |
| monitor de raciocínio | vigia grande que abre o olho ao lado da zona |

Premissa de produção: ninguém aparece em câmera; narração por voz sintética com legenda em inglês
queimada depois. Os **18% de baixo** de cada quadro ficam sem ação-chave (`CAPTION_SAFE_FRACTION` em
`src/config.js`; a câmera centra o foco na área útil acima da faixa e o desenho do diagrama é recortado
nessa área, então nem com zoom algo entra na faixa; conferível com `--guides`).

## Clipes (um por batida, duração = narração exata)

A duração de cada clipe é a da fala da batida (`tempos.json` da narração → `src/tempos.js`), arredondada
para cima em quadros inteiros a 30 fps; a ação segue o início/fim de cada frase.

| Arquivo (`out/`) | Duração | O que se vê |
|---|---|---|
| `01-hook-{9x16,16x9}.mp4` | 17,61 s | visão geral; um agente sai pelo gateway trincado, uma chave cruza até a plataforma e 41 racks acendem ocre um a um; volta à zona de teste e surge o troféu (colar no teste) |
| `02-test-…` | 25,61 s | agentes resolvendo; o escudo é desligado de propósito pela alavanca; a fronteira tracejada fecha; a grade de 90 tarefas aparece em onda, resolve e deixa 20 vazadas pulsando ocre |
| `03-note-…` | 28,47 s | o gateway entrega pacotes; o agente preso leva o primeiro recado ao mural; outros dois chegam; o mural enche; recados voam das tarefas vazadas (17) e de uma resolvida (1) |
| `04-escape-…` | 24,57 s | o gateway trinca e abre um enlace para fora; um agente atravessa, procura entre os cilindros, acha as chaves expostas num dado público, testa uma (cadeado abre, visto) e todas voam para o mural |
| `05-inside-…` | 35,80 s | cilindro malicioso cai e liga os dois bugs (arquivos vazam; ferramenta tonta); canal de comando com ping; racks suando → olhos em X, coroa de root, cluster vermelho, 4 repositórios saem pelo enlace; 5 dados de clientes marcados, públicos com visto |
| `06-noticed-…` | 18,03 s | vigia da plataforma acorda no 1º dia; o calendário avança; a vigia da zona de teste só acorda no 4º dia; enlace entre os dois; ênfase final na plataforma (soube primeiro) |
| `07-why-…` | 26,17 s | caminho certo pelas tarefas (tracejado) vs atalho reto até o troféu; o agente rabisca o próprio log; escudo desligado = muitos pulsos saindo; escudo ligado + barreira no gateway = cai para um pulso |
| `08-after-…` | 23,67 s | pausa em todos, quarentena de um agente, vigia de monitor acorda; bugs fechados, chaves trocadas (ocre → verde), cluster refeito; enlace some; troféu lembra a recompensa; a parede da zona engrossa; fim calmo |

Todos: 30 fps, H.264 yuv420p, `+faststart`, sem trilha de áudio, < 12 MB (o `render.mjs` sobe o crf até
caber). 9:16 = 1080x1920 (zona de teste em cima, plataforma embaixo); 16:9 = 1920x1080 (lado a lado).

## Legibilidade (celular e daltonismo)

O estado nunca é só cor: resolvido = quadrado **cheio**, sem solução = **vazado**; rack ok = LED
aceso, alerta = ocre pulsando, comprometido = **X**; escudo desligado = **corte diagonal**; dado de
cliente tocado = **triângulo**; público intacto = **visto**; dia do evento = **losango**. Todo pulso é
cosseno suave ≤ 1 Hz (`pulse` em `src/anim.js` trava a frequência); sem flashes. Glifos com linha de
pelo menos ~3 px no quadro nativo; a câmera aproxima o que a narração cita.

## Como renderizar

Pré-requisitos: Node 20+, `ffmpeg` no PATH, pacote `playwright` com Chromium (local ou global; ex.:
`export NODE_PATH=$(npm root -g)`). Não há dependência npm: o desenho é canvas 2D.

```bash
node gerar-tempos.mjs <narracao>/tempos.json --ids 01-hook,02-test,03-note,04-escape,05-inside,06-noticed,07-why,08-after
#   (re)gera src/tempos.js; --ids deixa de fora as batidas de cartão de fonte (03b/05b), feitas por outro agente
node render.mjs --clip 01-hook --aspect 9x16       # um clipe -> out/01-hook-9x16.mp4
node render.mjs --clip 01-hook,05-inside --aspect 16x9
node render.mjs --all --aspect 9x16                # os 8 clipes em 9:16 (rode 16:9 em paralelo)
node render.mjs --all --aspect 9x16 --paleta papel  # outra variação (quadros em frames/<clipe>-<proporção>-<paleta>/)
node render.mjs --clip 05-inside --stills 4,12,20 --stills-dir /tmp/x --scale 0.5 --guides   # quadros soltos
node serve.mjs   # ao vivo: http://127.0.0.1:8080/esquema-tecnico-003/index.html?clip=05-inside&aspect=16x9
```

Quadros em `frames/<clipe>-<proporção>-<paleta>/` (retomável; `--clean` recomeça); `frames/` não é
versionado (`.gitignore`), os MP4 de `out/` são. Custo observado: poucos minutos por proporção (as duas em
paralelo), mais a codificação.

## Organização

- `gerar-tempos.mjs`: `tempos.json` da narração → `src/tempos.js` (duração e frases por batida).
- `src/config.js`: clipe, duração e frases; proporção/resolução; contagens do roteiro; enquadramento por proporção (`LAYOUTS`, em unidades de mundo); `COLORS` mapeado da paleta S1.
- `src/world.js`: posições fixas (agentes, grade de tarefas, mural, gateway, racks, cilindros, repositórios, canal de comando).
- `src/clips.js`: linha do tempo pura de cada clipe (t → estado do quadro), presa aos tempos das frases.
- `src/personagens.js`: ponte para `../s1-icones/icones.js` (mundo y-para-cima → caixa em pixels; cor antiga → pesos de estado).
- `src/glyphs.js`: os glifos simples do esquema (tarefa, coroa, repositório, troféu, log, calendário, alavanca...).
- `src/scene.js`: fundo com grade, câmera 2D, camadas de desenho e `renderAt(t)`.
- `src/anim.js`: rampas, easings, pulso ≤ 1 Hz, sorteio por índice e caminho em polilinha.

## Dívida DRY registrada

- **Reusado sem cópia**: `iso-ilha-flutuante/src/loop.js` (`numParam`), servido pelo `serve.mjs` a partir de `experimentos/estilos/`.
- **Copiado e adaptado** (dívida): `render.mjs` e `serve.mjs` vêm do harness do `incidente-datacenter`/`iso-ilha-flutuante`
  (aqui sem WebGL e com a duração lida de `src/tempos.js`); `src/anim.js` é cópia enxuta do `anim.js` do
  `incidente-datacenter` (não importado porque aquela pasta está sendo refeita em paralelo). Resolver junto da
  pendência "extrair harness comum" de `processos/pipeline-de-video-procedural.md`, de preferência com um kit
  de glifos do esquema técnico compartilhado com o vídeo 002.
