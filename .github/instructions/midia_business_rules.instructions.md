# Regras de negócio — midia (RN-MID, I-MID)

## Regras
- **RN-MID-01 Meta:** a meta é R\$ 100 de receita comprovada por extrato; custo não entra na conta (D-20261202-1602-a).
- **RN-MID-02 Fonte:** toda afirmação factual de um roteiro tem fonte registrada em `sources`; sem fonte, a afirmação sai ou a pauta é rejeitada.
- **RN-MID-03 Aprovação humana:** nenhuma publicação sem aprovação humana registrada até o Gate 3 (D-20261202-1602-g).
- **RN-MID-04 Originalidade:** conteúdo é original (roteiro, narração, edição próprios); tendência inspira tema/formato, nunca copia vídeo, texto ou thumbnail.
- **RN-MID-05 Direitos:** imagem, vídeo, música e voz com licença comercial registrada em `assets`; sem licença, não entra. Exceção de comentário (D-20261210-2105-e): captura de tela de **fonte primária pública** (relatório, post ou página oficial da empresa envolvida) pode aparecer enquanto a narração comenta aquele trecho: recorte só do trecho citado (citação ≤ 25 palavras), origem visível na tela, sem foto/vídeo/ilustração de terceiros e sem ser o vídeo inteiro.
- **RN-MID-06 Pessoas e saúde/finanças:** pessoa real só citada com base em fonte pública; sem conselho médico/financeiro/jurídico individual; golpes são explicados sem ensinar a aplicá-los.
- **RN-MID-07 Rotulagem:** conteúdo gerado/alterado por IA segue a rotulagem exigida por cada rede (conferir regra atual antes de publicar).
- **RN-MID-08 Afiliado:** link rastreável por publicação, divulgação de afiliado visível, no máximo 2 programas até o Gate 4; só produto/ferramenta que o roteiro de fato cita.
- **RN-MID-09 Custo:** teto acumulado R\$ 500 antes da primeira receita; acima, assinaturas pagas pausam e o usuário decide (D-20261202-1602-g).
- **RN-MID-10 Pivô:** após 5 vídeos, se nenhum passar de 1,5× a mediana de views do canal-modelo, trocar nicho/formato e refazer a Discovery.
- **RN-MID-11 Plataformas:** respeitar termos de uso, limites de API e direitos autorais de cada rede; nada de "nicho black", engano, spam ou conteúdo que imite pessoa/marca.
- **RN-MID-12 Relatório:** relatório semanal (segunda) com publicados, views, cliques de afiliado, custo e decisão.

- **RN-MID-13 Idioma:** todo texto e áudio publicado é em inglês, para consumo internacional (D-20261202-1635-i). Nenhum asset em português vai para publicação.
- **RN-MID-14 Visual-first:** preferir formato que dispensa texto; texto em tela e legenda só quando necessário e sempre em inglês (D-20261202-1635-j).
- **RN-MID-15 Experiência real:** o Pilar 3 usa só experiência real do usuário, fornecida por ele; é proibido inventar experiência pessoal ou usar persona de IA como pessoa real (D-20261202-1635-l). Narrada por voz sintética, a história diz no vídeo e na descrição que é relato real do criador do canal com voz sintética (D-20261210-2005-z).
- **RN-MID-16 Variação:** cada vídeo tem roteiro, análise e estrutura/ângulo próprios (a entrada humana é a aprovação do usuário, RN-MID-03; ninguém aparece nem fala, a narração é voz sintética licenciada — D-20261210-2005-y); template idêntico repetido em escala é risco de "conteúdo inautêntico" no YouTube e bloqueia a monetização.
- **RN-MID-17 Dados:** escolha de nicho, formato ou pauta só avança com evidência registrada (fonte, data, confiança); hipótese sem dado fica marcada como hipótese.
- **RN-MID-18 Acontecimentos:** conteúdo de acontecimento só afirma o que tem fonte primária ou veículo confiável citado com data; sem rumor como fato; sem reaproveitar vídeo, foto ou texto de terceiros sem licença; cada vídeo traz análise ou contexto próprio (valor agregado), nunca só repetição da notícia (D-20261202-1638-m).

## Invariantes
- **I-MID-01:** nenhuma pauta chega a `published` sem ter passado por `fact_checked`, `approved` e aprovação humana.
- **I-MID-02:** a mesma pauta nunca é publicada duas vezes na mesma rede (idempotência por `story_id` + rede).
- **I-MID-03:** todo gasto pago existe em `cost_ledger`; soma > teto bloqueia nova chamada paga.
- **I-MID-04:** nenhum segredo aparece em repositório, log, prompt ou mensagem.
- **I-MID-06:** nenhum asset publicado contém texto ou áudio em português.
- **I-MID-05:** toda publicação tem `affiliate_link` rastreável ou justificativa registrada de que não cita produto.

## Gates
G0 nicho + 10 pautas · G1 base rodando · G2 vídeo 1 publicado · G3 5 vídeos nas 3 redes · G4 R\$ 100 de receita. Critérios completos em `pesquisas/plano-ate-100-reais.md`.
