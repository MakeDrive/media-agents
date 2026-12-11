# Pesquisa: Scarlet (Matthew Berman) e apps de conexão com redes

**Data:** 02/12/2026 · **Contexto:** pipeline de agentes para YouTube/Instagram/TikTok (doc de 02/12/2026).
**Status:** pesquisa de referência. Branch/PR **não deve ser mergeado**.

> Fontes são páginas públicas e comparativos escritos por fornecedores (viés de marketing). Preços de set–out/2026: conferir antes de contratar.

## 1. "Starlet" = **Scarlet**

Não existe lib "starlet" do Matthew Berman. O que ele abriu em código é o **Scarlet**, editor de vídeo com IA (org Forward-Future, licença MIT, macOS/Windows/Ubuntu). Ele mesmo já usou para editar vídeo real de 50+ min.

### O que faz (README)
- Edição por pedido (texto/voz) e *skills* `/dialogue-pass` (tira muletas, falsas partidas, silêncio) e `/add-captions`.
- Agentes mexem numa *cut list*; re-renderiza só o trecho alterado; original intocado. "Safe edits" automáticos vs. "Needs review" para decisão humana; histórico de versões.
- Exporta MP4, SRT/VTT, pacote para DaVinci/Final Cut/Premiere e **upload direto no YouTube**.
- *Styles* reutilizáveis (legendas, lower thirds, motion graphics, transições, SFX, LUT), keyframes, vários formatos de tela e **"Mixes"** (saídas separadas, ex.: Shorts a partir de um projeto).
- Transcrição local (Whisper large-v3-turbo), OCR local, face tracking.
- **Claude Code/Codex/Gemini via MCP**; servidor MCP stdio (`scarlet-engine mcp`) para Cursor/Claude Desktop; engine **headless em Docker** (`docker compose up -d`).
- Stack: Tauri 2 (Rust), engine Node + SQLite, FFmpeg, Chrome headless.

### Como ajuda no nosso pipeline
Nosso vídeo é **sem apresentador** (narração TTS + imagens/vídeo gerados), e o Scarlet é pensado para **footage gravado**. Encaixe real:

| Etapa | Uso do Scarlet | Valor |
|---|---|---|
| Produção · Produção | Montar legendas estilizadas (`/add-captions` + Styles) sobre a narração | Alto: legenda de qualidade sem código FFmpeg |
| Produção · Produção | "Mixes": do vídeo longo sair Shorts/Reels/TikTok em 9:16 | Alto: três redes com um projeto |
| QC · QC | "Safe edits" vs "Needs review" como fila de revisão humana | Médio: casa com "humano aprova antes de publicar" |
| Publicação · Publicação | Upload direto YouTube | Baixo/médio: o canal principal já é YouTube; cobre só ele |
| Identidade visual | Styles reutilizáveis como template da marca | Médio |
| `/dialogue-pass` | Limpar muletas | Baixo: TTS não tem muletas (útil só se houver voz gravada) |

**Limites / a validar**
- Não há API/SDK pública documentada além do MCP e do engine headless; integrar ao código exige testar (MCP via stdio ou Docker). **Não verificado** neste levantamento.
- Roda com plano de Claude Code/Codex/Gemini ou modelos locais → custo de IA a medir.
- Geração de imagem/vídeo/narração continua fora dele (ElevenLabs, modelos de imagem/vídeo).

**Recomendação:** pilotar no primeiro vídeo (marco 1: 5 vídeos nas 3 redes) só para **legendas + Shorts (Mixes)**. Manter FFmpeg como plano B para automação 100% determinística em código. Se a integração headless não funcionar, usar o Scarlet como estação de acabamento com humano no loop (que já é o requisito inicial).

## 2. Apps/APIs para conectar nas redes (publicação + analytics)

Critério do usuário: **menos atrito, mesmo pagando**.

| Opção | Preço (ref.) | Prós | Contras |
|---|---|---|---|
| **Upload-Post** | Grátis (sem TikTok); ~US$ 24/mês (US$ 16 anual), posts ilimitados | 1 API key, REST + **MCP**, analytics, comentários/DM, ~22 redes; o fornecedor trata app review/OAuth | Comparativo é do próprio fornecedor; confirmar cobertura de TikTok/Reels e métricas |
| **Zernio (ex-Late)** | Por conta/uso; 2 contas grátis (segundo fontes) | Barato com poucas contas; publicação, analytics, inbox | Menos referências independentes |
| **Postiz Cloud** | ~US$ 29/mês (5 canais, API, MCP) | Open source, pode migrar para self-host | Mais "app de agendamento" que API pura |
| **Postiz self-host** | Só servidor | Controle total, sem mensalidade | Você administra OAuth/credenciais e as aprovações de cada rede — **é o atrito que queremos evitar** |
| **Ayrshare** | A partir de ~US$ 149/mês | Mais antigo, estável, foco em revenda | Caro; sobra recurso para o nosso caso |
| **Buffer** | Plano grátis limitado (1 chave, 3 canais) | Simples | Scheduler com API anexada |
| **APIs nativas** | Grátis | Controle | Atrito máximo: apps de dev, OAuth, limites (Instagram 100 posts/24 h; quota diária do YouTube; **TikTok exige auditoria** para postar público) |

### Recomendação (menos atrito, aceitando pagar)
1. **Upload-Post (~US$ 24/mês)** como camada de publicação + analytics: tira de nós OAuth, app review do TikTok/Meta e manutenção, e já tem MCP/REST para chamar do código. É o que casa com "não depender de um bot" (mesma ferramenta via REST/MCP).
2. **Plano B:** Zernio (se preço por conta compensar) ou Postiz Cloud (se quisermos opção de sair para self-host).
3. **Não** self-host de Postiz nem APIs nativas agora; **não** Ayrshare.
4. Manter **humano aprovando** a publicação (módulo de publicação) até validar os controles, usando a opção de agendamento/rascunho do serviço.

**Mudança vs. doc de 02/12:** o doc decidia "nativo primeiro (custo zero)". Pelo critério atual (menos atrito, pagando), a decisão passa a ser **Upload-Post desde a Fase 4**, ~R$ 135/mês (US$ 24 × 5,60), somando ao Cenário A.

### Validar antes de contratar (checklist)
- [ ] Upload-Post cobre YouTube (título/descrição/thumbnail/agendamento), Reels e TikTok **sem** auditoria própria nossa?
- [ ] Analytics por rede: quais métricas (views, retenção, alcance) realmente vêm?
- [ ] Limites do plano (uploads/mês, tamanho de arquivo, número de perfis).
- [ ] Termos de uso para conteúdo gerado por IA em cada rede (rotulagem).
- [ ] Teste de 1 vídeo ponta a ponta antes de assinar anual.

## Fontes
- [Scarlet (Forward-Future) – README](https://github.com/Forward-Future/scarlet)
- [Post: Matthew Berman usando Scarlet em vídeo de 50+ min](https://x.com/MatthewBerman/status/2124958675597185514)
- [Post: Scarlet open-source](https://x.com/aiedge_/status/2121741220993216691)
- [Comparativo Upload-Post (fornecedor)](https://www.upload-post.com/best-social-media-apis/)
- [bundle.social – comparativo](https://bundle.social/blog/best-social-media-apis)
- [Blotato – comparativo](https://www.blotato.com/blog/best-social-media-api-tools)
- [bulkpublish – comparativo](https://www.bulkpublish.com/blog/best-social-media-posting-apis/)
- [blckalpaca – limites e custos das APIs nativas](https://blckalpaca.at/en/knowledge-base/social-media/social-media-platforms-compared/social-media-apis-access-limits-costs)
