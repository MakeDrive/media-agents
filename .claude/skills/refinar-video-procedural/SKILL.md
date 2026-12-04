---
name: refinar-video-procedural
description: Rodada iterativa de refino visual de vídeos procedurais curtos (three.js/canvas, até 30 s, 9:16) em vários estilos (mini mundos 32 bits, synthwave, cidade voxel, parallax 16 bits). Renderiza, tira capturas (folha geral, quadros-chave, tiras de movimento, laço), manda um crítico Opus avaliar contra a régua, o gestor confere e ordena por causa-raiz (sistêmico antes do pontual), manda o construtor Opus corrigir, re-renderiza, mede de novo e registra a rodada no log. Use quando pedirem "melhorar o vídeo", "refinar", "avaliar as capturas", "renderizar a próxima versão" ou "novo estilo de vídeo".
---

# Refinar vídeo procedural (rodada iterativa)

Processo completo, custos e lições: `processos/pipeline-de-video-procedural.md`; prompts dos estilos: `prompts-de-estilo/`; linha editorial: `linha-editorial/linha-editorial.md`.

Cada rodada é **medir → diagnosticar → achar a causa → corrigir o sistêmico → corrigir o pontual → medir de novo → registrar**. A rodada seguinte começa lendo o log da anterior: o que ficou pendente, o que foi aceito como trade-off e o que o usuário pediu. Nunca se refina "de olho" um quadro só: a folha geral mostra a inconsistência ENTRE momentos.
Papéis: o **gestor** (sessão principal) mede, confere e ordena; o **crítico** (subagente `opus`, só leitura) avalia imagens; o **construtor** (subagente `opus`) edita código e re-renderiza.

## Limites (não negociáveis)
- Sem texto em tela, sem áudio, sem asset de terceiros (tudo procedural), nada em português (RN-MID-04/05/13/14). Até 30,0 s, 9:16, 1080x1920, 30 fps, mp4 H.264 yuv420p, < 15 MB.
- **Sem fugir do estilo escolhido**: a régua de cada estilo (tabela abaixo) manda; não "modernizar" um estilo retrô.
- **Compressão é restrição, não saída:** se subir o crf matou o detalhe do estilo, ajuste o detalhe (ex.: bloco de ponteado maior, `-tune grain`) antes de piorar a qualidade.
- **Causa antes de correção:** cada defeito é rastreado ao trecho real do código que o produz (arquivo e função/constante) antes de editar; corrigir no sistema (ex.: ciclo do céu, luz ambiente, raio dos astros) e não quadro a quadro.
- **DRY:** a mesma peça em duas cenas vira uma função compartilhada, nunca duas cópias ajustadas.
- Gosto estético final é do usuário; a skill só aproxima a régua. Divergir de uma decisão registrada exige pergunta.

## Estilos e régua específica
| Estilo | Pasta | Régua extra (além da geral) |
|---|---|---|
| Mini mundos 32 bits | `experimentos/mini-worlds/` | baixa resolução sem suavização, ponteado visível, flat shading, névoa, paleta reduzida; ilhas legíveis à noite |
| Synthwave | `experimentos/estilos/synthwave/` | grade em perspectiva, sol listrado, contraste de neon, linhas de varredura/CRT, laço perfeito |
| Cidade voxel isométrica | `experimentos/estilos/voxel-city/` | câmera isométrica fixa, cubos legíveis, ciclo dia/noite com janelas acesas, efeito miniatura |
| Parallax 16 bits | `experimentos/estilos/parallax-16bit/` | camadas com velocidades coerentes, paleta pequena, pixel perfeito sem sub-pixel, laço sem emenda |
| Iso Ponte Sakura | `experimentos/estilos/iso-ponte-sakura/` | câmera isométrica estática, diorama em corte tátil, trem/fumaça/pétalas/água em laço, diorama preenchendo o 9:16 |
| Iso Ilha Flutuante | `experimentos/estilos/iso-ilha-flutuante/` | ilha anime fofa, hora dourada, cachoeira luminosa sem mancha, chalé/moinho legíveis, fundo em gradiente limpo |
| Iso Bairro Ramen | `experimentos/estilos/iso-bairro-ramen/` | diorama japonês em corte, lámen/lanternas como herói, pastel pintado à mão, tilt-shift perceptível, trem e chibis legíveis |

## Régua geral (crítico dá nota 0 a 5 por item e justifica)
1. **Fidelidade ao estilo** (régua extra da tabela). 2. **Composição vertical 9:16:** foco principal grande, detalhes legíveis no celular. 3. **Legibilidade e contraste** em todos os horários/cenas. 4. **Movimento:** vida na cena, câmera suave, sem trecho vazio, sem atravessar geometria (julgar pelas tiras de movimento). 5. **Laço e ritmo:** último quadro ≈ primeiro, nenhum trecho "morto" de mais de 2 s. 6. **Compressão:** o detalhe do estilo sobrevive ao H.264.

## Ferramentas (em `scripts/`)
| Script | O que faz |
|---|---|
| `capturas.sh <video> <pasta>` | `geral.png` (1 quadro/s), `chave_<t>.png` (7 quadros em 540x960), `movimento_<t>.png` (6 quadros a cada 0,2 s), `laco_fim_ini.png` (último × primeiro). |

Saídas sempre no **scratchpad**, nunca no repositório. A rodada anterior fica como `v<N-1>/` no scratchpad para comparar antes × depois.

## Passo a passo de uma rodada
### 0. Abrir
Leia `rodadas/<estilo>.md` (crie com o modelo abaixo se não existir). Anote o pedido nas palavras do usuário e o que ficou pendente.
### 1. Medir
`cd experimentos/<estilo> && node render.mjs`; depois `capturas.sh out/<video>.mp4 <scratchpad>/rN`. Veja TODAS as capturas, não só a folha geral.
### 2. Diagnosticar (crítico Opus)
Subagente `model: opus`, só leitura. Entregue: caminhos das capturas, a régua (geral + extra do estilo), restrições e o contexto conhecido. Peça: nota 0–5 por item; **no máximo 12 defeitos** com severidade (P0 quebra, P1 fraco, P2 polimento), onde (tempo/cena/imagem), o que se vê, hipótese de causa e correção pequena e concreta; 3 pontos fortes a preservar; o que **não** conseguiu avaliar. Proibido pedir texto, áudio ou asset externo.
### 3. Conferir e achar a causa
O gestor confere **pelo menos 2 defeitos nas imagens** (o crítico erra), descarta o que não procede, separa **sistêmicos** (aparecem em várias cenas: luz, ciclo do céu, escala dos astros, ponteado, crf) de **pontuais** (uma cena) e pede ao construtor o trecho do código que causa cada um.
### 4. Corrigir (construtor Opus)
Lista final para o construtor: P0 e P1 sempre, P2 só se barato; sistêmicos primeiro. Ele corrige, re-renderiza, **commita** (harness primeiro, vídeo depois, só os caminhos da pasta do estilo) e **não dá push** quando houver outros agentes em paralelo (o gestor faz o push). Sem force push.
### 5. Medir de novo
`ffprobe` (≤ 30,0 s, 1080x1920, 30 fps, < 15 MB); novas capturas; compare antes × depois lado a lado; confira que os defeitos P0/P1 sumiram e que os pontos fortes foram preservados. Se o crítico e as imagens discordam, vale a imagem.
### 6. Registrar e entregar
Acrescente a rodada ao log; envie o vídeo (SendUserFile) e 1–2 folhas; termine com perguntas numeradas, sempre incluindo "mais uma rodada? com que foco?". **Máximo 3 rodadas por pedido**; depois disso, o usuário decide.

## Modelo do log (`rodadas/<estilo>.md`, append-only)
```markdown
# Refino de vídeo — <estilo>

## Rodada N — AAAA-MM-DD — <pedido do usuário, nas palavras dele>
**Notas da régua (antes → depois):** 1:x→y · 2:x→y · ...
**Achados sistêmicos:** ...
**Achados pontuais:** ...
**Correções:** <o quê> (<arquivo/função>) ...
**Trade-offs aceitos:** ...
**Pendente / perguntado ao usuário:** ...
**Prova:** duração=<s> tamanho=<MB> · capturas conferidas · commits <sha>
```
