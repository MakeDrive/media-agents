# Roteiro 001 — CrowdStrike: 21 campos, 20 valores (rascunho v0)

**Idioma de publicação:** inglês. **Duração alvo:** ~3 min (~430 palavras de fala, 140 ppm). **Formato:** visual-first, sem texto em tela exceto o código/números. **Você aparece:** blocos [CHROMA] (gancho e fecho), fundo trocado por gráfico próprio.
**Fontes:** [RCA CrowdStrike](https://www.crowdstrike.com/en-us/blog/channel-file-291-rca-available/) (leia o PDF completo antes de gravar). Itens **[VERIFY]** não foram confirmados: não leia como fato até conferir; apague a frase se não confirmar.
**Variação (RN-MID-16):** a estrutura é "pergunta, mecanismo, correção, lição"; mude a abertura em cada episódio.

## Outline
1. Gancho [CHROMA, ~15 s]: uma pergunta: "How does one missing number take down computers around the world?"
2. O que foi atualizado (~30 s): arquivo de conteúdo, não um programa novo.
3. O erro (~60 s): 21 campos esperados, 20 entregues; leitura de uma posição que não existe.
4. Por que ninguém viu antes (~30 s): validador com erro lógico; sem checagem de limites.
5. A correção (~25 s): checagem de limites e validação extra.
6. Lição prática (~20 s): liberar aos poucos; testar o comportamento real.
7. Fecho [CHROMA, ~10 s]: pergunta para o comentário.

## Roteiro (para gravar a voz)
**[CHROMA — on camera]**
"How does one missing number take down computers around the world? On July 19th, 2024, it did exactly that."

**[VOICE — visual: animation of a file moving to many computers, no text]**
"The update that caused it was not a new program. It was a small content file, called Channel File 291, sent to computers running CrowdStrike's security software on Windows."

**[VOICE — visual: two lists side by side, 21 slots and 20 filled; the last slot empty. Only the numbers 21 and 20 on screen]**
"Here is what went wrong. The new template type was defined with twenty-one input fields. But the code that fed it supplied only twenty values. When the software tried to read the twenty-first, there was nothing there."

**[VOICE — visual: arrow reading past the end of a row of boxes]**
"That is an out-of-bounds read. The software read memory it was never supposed to touch. And in this kind of low-level software, that can crash the whole machine."

**[VOICE — visual: a checkpoint gate that lets the file through]**
"So why didn't testing catch it? Two reasons, according to the company's own root cause analysis. First, a runtime check on the array's limits was missing. Second, a logic error in the content validator let this file pass when it should have been stopped."

**[VOICE — visual: gate plus a second gate being added]**
"After the incident, the company said it would add the missing bounds check, and add more checks to the validator. It also gave customers more control over when and how this kind of content is deployed."

**[VOICE — visual: a staircase, small group first, then everyone]**
"The lesson is simple, and it applies to any software you ship: validation is not the same as testing the real behavior. And the safest way to ship any update is to start with a small group, and widen it only when it works."

**[CHROMA — on camera]**
"If you could add one safety check to every software update in the world, what would it be? Tell me in the comments."

## Fatos que NÃO usei porque não foram verificados
Número de computadores afetados, voos cancelados, prejuízo financeiro, tempo até a correção **[VERIFY]**. Se for citar, pegue de fonte primária ou jornalística confiável e registre aqui.

## Checklist antes de publicar (RN-MID-02, 05, 07)
- [ ] Li a RCA completa e cada frase acima bate com ela.
- [ ] Todas as imagens e animações são nossas ou com licença; nenhum vídeo/foto de notícia.
- [ ] Rótulo de conteúdo alterado/gerado por IA aplicado, se houver.
- [ ] Título e descrição em inglês; link da fonte na descrição.
- [ ] Aprovação humana registrada.
