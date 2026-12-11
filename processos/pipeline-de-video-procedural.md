# Pipeline de vídeo procedural — como produzimos um estilo, do prompt ao vídeo refinado

Receita repetível aprendida nas rodadas de Mini Worlds, Synthwave, Voxel City, Parallax 16-bit e dos três estilos isométricos (E1–E3). Quem executa: Claude (gestor) + subagentes Opus (construtor e crítico). Evidência de cada rodada: `rodadas/<estilo>.md`. Skill operacional: `.claude/skills/refinar-video-procedural/SKILL.md`.

## 1. Papéis
| Papel | Quem | Pode | Não pode |
|---|---|---|---|
| Gestor | sessão principal | medir, conferir imagens, ordenar defeitos por causa, dar push, registrar log e decisões, falar com o usuário | desenvolver o estilo "de cabeça" sem construtor |
| Construtor | subagente Opus | criar/editar a pasta do estilo, renderizar, commitar só a pasta dele | dar push (quando há agentes em paralelo), editar pasta alheia |
| Crítico | subagente Opus, **somente leitura** | avaliar capturas contra a régua, listar ≤ 12 defeitos | editar qualquer coisa, pedir texto/áudio/asset externo |

## 2. Fluxo (uma rodada = um ciclo; no máximo 3 rodadas por pedido)
1. **Prompt de estilo** → arquivo em `prompts-de-estilo/` (fonte de verdade, marcas de terceiros neutralizadas — RO-03). O estilo ganha id (`iso-ilha-flutuante`) e pasta `experimentos/estilos/<id>/`.
2. **Construção (v1)** — um construtor Opus por estilo, em paralelo (3 ao mesmo tempo funcionou). Brief fechado: prompt-alvo, harness-modelo (`experimentos/estilos/synthwave/`), limites (1080x1920, 30 fps, 24–30 s, laço perfeito por ciclos inteiros, sem texto/áudio/asset externo, mp4 < 12 MB), autoverificação (ffprobe + `capturas.sh` + olhar `geral.png` e `laco_fim_ini.png`), commit só da pasta, push com `git pull --rebase` ou deixado ao gestor.
3. **Medir** — `bash .claude/skills/refinar-video-procedural/scripts/capturas.sh <mp4> <scratchpad>/<estilo>`: `geral.png` (1 quadro/s), `chave_*.png`, `movimento_*.png`, `laco_fim_ini.png`.
4. **Crítico (Opus, só leitura)** — notas 0–5 na régua (fidelidade, composição 9:16, legibilidade, movimento, laço, compressão), ≤ 12 defeitos P0/P1/P2 com onde/o quê/causa/correção, 3 pontos fortes, o que não avaliou. Dar ao crítico o contexto já conhecido, mas não a conclusão.
5. **Gestor confere ≥ 2 defeitos nas imagens** (o crítico erra) e rebaixa/descarta o que não procede. Separa **sistêmico** (várias cenas: luz, resolução, enquadramento) de **pontual**.
6. **Construtor Opus corrige** — sistêmico primeiro, depois P1, P2 só se barato; confirma a causa no código antes de editar; re-renderiza; commita (harness antes do vídeo).
7. **Medir de novo** — ffprobe + capturas; comparar com a versão anterior; se crítico e imagem divergirem, vale a imagem.
8. **Registrar** — `rodadas/<estilo>.md` (modelo na skill), decisão `D-…` se mudou regra/escopo, push, enviar o vídeo ao usuário e perguntar "mais uma rodada? com que foco?".

## 3. Lições que viraram regra de ouro
- **Laço perfeito por construção:** todo movimento é função de `t/DURAÇÃO` com ciclos inteiros (`cycles`/`ramp`); partículas nascem e morrem com opacidade 0. Testar sempre `laco_fim_ini.png`.
- **Compressão é restrição:** detalhe fino some no H.264. Ponteado/dither precisa render em baixa resolução ampliada + `-tune grain`; cena suave tolera crf 19–24.
- **Resolução nativa** (ou meio-termo 810x1440) elimina o "mole" de ampliar 2x; custo: ~0,5 s/quadro (≈ 4–6 min por vídeo).
- **Composição 9:16 é o defeito mais comum de dioramas isométricos:** a diagonal limita a largura e sobra céu. Corrigir com `viewWidth`, base mais funda (mais estratos) e alvo da câmera, não com zoom que corta quinas.
- **Fumaça, pétalas e partículas** só leem no celular se forem grandes, translúcidas e sobrepostas (planos com degradê radial gerado em canvas, não bolas).
- **Evite mistura aditiva sobre céu claro:** satura em branco (poeira "dourada" virou branca).
- **Movimento:** trem de vaivém com parada na estação lê melhor e fecha o laço sem cortar a malha; velocidade linear parece robô.
- **Pessoas/objetos que cruzam trajetos** precisam de fase com distância mínima.
- **DRY entre estilos:** `loop.js`, kit de partículas e render são copiados por pasta; ao ter 3 consumidores estáveis, extrair para pacote compartilhado (dívida registrada, ver "Pendências").

## 4. Custos e tempos observados (hipótese até termos mais rodadas)
- v1 de um estilo: 12–15 min de agente Opus (≈ 190 mil tokens). Refino de uma rodada: 8–11 min (≈ 170–190 mil tokens) + crítico ≈ 1–2 min (≈ 130 mil tokens).
- Render: 3–6 min por vídeo de 24 s.
- Três estilos em paralelo: ≈ 15 min de relógio por fase (v1, crítico, refino).

## 5. Checklist do gestor por estilo
- [ ] prompt em `prompts-de-estilo/` · [ ] pasta do estilo com README e docstrings · [ ] ffprobe ok · [ ] capturas olhadas (geral, laço, 2 chaves) · [ ] crítico rodado · [ ] ≥ 2 defeitos conferidos · [ ] refino feito e remedido · [ ] log da rodada · [ ] push · [ ] vídeo enviado ao usuário · [ ] pergunta de próxima rodada.

## 6. Pendências
- Extrair harness comum (`loop.js`, render, kit de partículas) para um pacote único usado pelos estilos.
- Medir fluidez a 30 fps e legibilidade em celular real (nenhum crítico avalia isso por imagem estática).
