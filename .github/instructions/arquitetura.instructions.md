# Arquitetura — midia-agentes

## Decisão
Sem n8n. Um projeto Python com **agentes lógicos** (módulos), CLI por etapa e agendamento por cron/systemd. Menos serviços, custo e pontos de falha (D-20261202-1602-c).

## Estrutura alvo
```
media-agents/
├── .github/            (copilot-instructions, instructions/, decisions/)
├── src/media_agents/
│   ├── discovery/      tendências e nichos
│   ├── research/       dossiê com fontes
│   ├── factcheck/      aprovação/rejeição de fatos
│   ├── scriptwriting/  roteiro longo + curtos
│   ├── production/     TTS, imagens/vídeo, legendas (FFmpeg/Scarlet)
│   ├── qc/             relatório de qualidade
│   ├── publishing/     Upload-Post (aprovação humana)
│   ├── analytics/      métricas e recomendações
│   ├── core/           estado, banco, custos, logs, config
│   └── cli.py          `python -m media_agents <etapa>`
├── prompts/  templates/  migrations/  tests/
└── README.md
```

## Padrões
- **Máquina de estados** da pauta: `discovered → researching → fact_checked → approved → scripted → produced → quality_checked → published`. Nenhuma etapa pula estado; transição só pelo módulo dono (I-MID-01).
- **Banco:** SQLite no início (PC), PostgreSQL ao ir para a VPS; mesmas tabelas: `stories`, `sources`, `topics`, `scripts`, `assets`, `channels`, `publications`, `analytics`, `affiliate_links`, `agent_runs`, `cost_ledger`.
- **Provedores atrás de interface:** IA, TTS, imagem, publicação e nichos têm um adaptador cada; trocar de provedor não toca nas etapas (não depender de um bot/ferramenta única).
- **Idempotência:** rodar a mesma etapa duas vezes não duplica registro nem publicação (chave por `story_id` + etapa + versão).
- **Custo:** toda chamada paga grava em `cost_ledger` (agente, provedor, tokens/créditos, R\$); teto mensal lido da configuração.
- **Segredos:** só variáveis de ambiente/cofre; nunca em repositório, log ou prompt.
- **Browser automation** só onde não há API, e nunca como base.
- **Testes:** cada módulo com testes unitários e provedores simulados; nada de chamada paga em teste.

## Anti-patterns
Agente que publica sem passar por `approved` e aprovação humana; segundo caminho para uma transição de estado; segredo em código; chamada de provedor fora do adaptador; lógica de negócio dentro do prompt sem teste.
