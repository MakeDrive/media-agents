# Série "Incident Island" — Temporada 0 (piloto de 3 episódios sem palavra)

Status: piloto produzido em 2026-12-04 (D-20261204-1524-r). Estilo: **Ilha Flutuante** (`experimentos/estilos/iso-ilha-flutuante/`). Idioma: sem texto e sem fala (neutro para o mundo todo); narração em inglês é opcional e vem depois (roteiros curtos abaixo). Pilar: P2 "Deu problema. E agora?" contado como fábula visual de um incidente de software: **tudo funciona → algo dá errado → conserta-se e aprende-se**.

## Premissa
Uma ilha flutuante vive de um **Núcleo** (cristal azul em uma torre no moinho/cachoeira) que mantém a luz, o moinho e a cachoeira funcionando: a metáfora de um sistema em produção. A ilha tem um cuidador (um pequeno robô amarelo, sem rosto humano) que faz a manutenção.

## Elementos fixos (continuidade)
- Ilha, chalé de telhado coral, moinho de pás de madeira, cachoeira azul, ilhotas satélites.
- **Núcleo:** cristal azul pulsante no alto do moinho. Seu estado é o termômetro da história: azul estável (ok) → piscando vermelho (falha) → azul limpo e mais forte (corrigido).
- **Cuidador:** robô amarelo pequeno, caminha pela ilha.
- **Nuvem de falha ("bug"):** nuvem roxo-escura com faíscas que chega no episódio 1.
- Regra de continuidade: o último quadro de um episódio é o primeiro do seguinte (mesma pose, mesma luz, mesmo estado do Núcleo).
- **Fechamento do ciclo (D-20261204-1549-s):** o escudo instalado no ep. 3 é absorvido pelo cristal no fim do episódio e o Núcleo volta do azul forte ao azul estável, para o último quadro do ep. 3 repetir o primeiro do ep. 1. Produção: modo de episódio do estilo (`node render.mjs --ep N`, ver README do estilo).

## Arco (cada episódio ≈ 24 s, 9:16, sem texto, sem fala)
| Ep | Título interno | Estado do Núcleo | O que acontece |
|---|---|---|---|
| 1 | "All Green" | azul estável | Hora dourada calma. O cuidador passeia, o moinho gira, a cachoeira corre. Ao fim, uma nuvem roxa com faíscas surge no horizonte e o Núcleo dá o primeiro piscar. |
| 2 | "Outage" | piscando vermelho, depois apagado | A nuvem chega, o céu fecha, chuva e raios. O moinho trava, a cachoeira falha em soluços, as janelas apagam, o Núcleo apaga. O cuidador corre até o moinho e sobe a torre. |
| 3 | "Fix and Learn" | volta azul, mais forte | O cuidador troca/limpa uma peça do Núcleo, que reacende; a nuvem se desfaz, o céu abre, arco-íris; moinho e cachoeira voltam. O cuidador coloca uma pequena placa de proteção (um escudo) ao lado do Núcleo: aprendizado. Fecha na hora dourada do ep. 1 (convite ao próximo ciclo). |

## Narração opcional (inglês, voz sintética — D-20261210-2005-y; ~45–55 palavras cada, não gravada)
- **Ep1:** "Everything was green. Quiet. Boring, in the best way. Then, far away, something started to flicker. Nobody noticed. Except the one who watches the core."
- **Ep2:** "The outage hit fast. Wheels stopped, lights died. Real incidents are rarely dramatic. They are quiet, then everything stops at once. And someone has to climb the tower."
- **Ep3:** "The fix was small: one worn part. The lesson was bigger. Add a guard, write it down, and keep the island running. Next time, it will flicker earlier."

## Postagem em sequência
Ordem 1 → 2 → 3, intervalo de ~1 dia entre eles (ou 3 no mesmo dia, com playlist). Título (EN) e descrição são feitos na fase de publicação: "Incident Island 1/3 — All Green", "2/3 — Outage", "3/3 — Fix and Learn". Tags: incident, outage, devops, postmortem, cozy.
