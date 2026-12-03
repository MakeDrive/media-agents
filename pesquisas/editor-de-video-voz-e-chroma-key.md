# Editor de vídeo: voz e chroma key (estudo)

**Necessidade (usuário):** gravar a própria voz em inglês e aparecer em alguns momentos com chroma key.

## Scarlet (editor de Matthew Berman)
- O README lista: edição por IA, `/dialogue-pass` (limpa muletas e silêncio), legendas, transcrição local, face tracking, Styles, motion graphics, Mixes (vários formatos), upload no YouTube.
- **Não encontrei chroma key (fundo verde) nem tratamento de áudio (ruído, nivelamento) citados.** Tratar como **não suportado até testar**.
- Papel provável: legendas, cortes de muletas e Shorts, não composição de fundo verde.

## Para chroma key e voz (a validar com teste de 1 minuto)
| Opção | Chroma key | Voz | Custo | Observação |
|---|---|---|---|---|
| DaVinci Resolve (versão gratuita) | Sim (chaveador próprio; conferir no manual) | Sim (módulo de áudio) | Grátis | Mais curva de aprendizado; é a escolha que eu testaria primeiro **[VERIFICAR]** |
| OBS Studio (gravação) | Filtro de chroma key na gravação | Filtros de ruído/ganho | Grátis | Grava já sem o fundo verde |
| Editores de IA de código aberto (OpenCut AI, OpenChatCut) | Citam chroma key e isolamento de voz | Citam loudness e vocal isolation | Grátis | Anúncios dos próprios projetos, sem teste independente **[VERIFICAR]** |

## Teste de aceitação (1 minuto de gravação)
1. Gravar 30 s com fundo verde e 30 s só de voz, no seu ambiente real.
2. Aplicar o chroma key e conferir: borda do cabelo, sombra, reflexo verde, fundo trocado por gráfico próprio.
3. Voz: ruído de fundo, nivelamento e cortes de respiração sem robotizar.
4. Anotar tempo de edição por minuto de vídeo (meta: ≤ 30 min por vídeo de 5 min).

Quando a conta do Scarlet estiver instalada, repetir o mesmo teste nele para decidir o papel dele.
