# Ícones-personagem do S1 (`s1-icones`)

Biblioteca compartilhada (canvas 2D, módulo ES) dos objetos técnicos do segmento S1 desenhados como
personagens simpáticos, planos e chapados (D-20261210-2250-h: "ícones mais humanizados e lúdicos").
Cores só dos tokens da paleta S1 ativa (`../s1-paleta/paleta.js`, `?paleta=` na URL); sem texto, marca,
brilho, gradiente ou sombra; nada isométrico, 3D ou de diorama (isso é o S2). Traço grosso, com piso,
para ler no celular.

## Ícones (`TIPOS`)

| tipo | objeto |
|---|---|
| `servidor` | rack/servidor com rosto |
| `robo` | agente: cabeça arredondada, antena e orelhas |
| `pacote` | envelope pequeno com olhos (sem boca) |
| `chave` | chave com rosto no anel |
| `escudo` | escudo |
| `reparo` | chave inglesa (ajudante de reparo) |
| `documento` | folha/nota com dobra |
| `banco` | cilindro de banco de dados |
| `cadeado` | cadeado/baú |
| `vigia` | torre de vigia com um olho grande |

## Estados (expressão E cor, para daltonismo)

`estado` = pesos contínuos 0..1 `{ fail, load, off, cap }` (os mesmos do estado dos racks); a mistura é
contínua, então qualquer rampa vira uma troca suave de expressão.

| estado | expressão | cor do contorno |
|---|---|---|
| ok (`{}`) | olhos abertos e sorriso; pisca de vez em quando | `rackLine` |
| carga (`load`) | gota de suor, boca tensa ondulada, balanço leve a 0,8 Hz | `load` |
| falha (`fail`) | olhos em X (desenhados traço a traço), curativo, espiral de tontura girando (sem piscar) | `fail` |
| desligado (`off`) | olhos fechados dormindo, boca curta, "z" desenhados como curvas | `off` |
| manutenção (`cap`) | capacete de obra descendo; conta como desligado | `off` |

No meio de cada troca o corpo faz um achatar-e-esticar leve (calculado só pelos pesos, sem estado entre
quadros), e o piscar é sorteado pela `fase` de cada ícone.

## Uso

```js
import { icone, TIPOS, ESTADOS, mix, blend, pesosDeEstado } from '../../s1-icones/icones.js';
// a cada quadro, com o contexto já transformado pela câmera:
icone(g, 'servidor', [x, y, w, h], { fail: 0.4 }, t, { fase: 0.33, alpha: 1 });
```

- `fase` (0..1) desencontra piscar, balanço, suor e "z" entre ícones; `alpha` multiplica a opacidade.
- Tipo desconhecido cai em `servidor`.
- `mix`/`blend` (mistura de cores) e `pesosDeEstado` são exportados como fonte única: não copie.
- Quem usa hoje: `esquema-tecnico-002` (racks = `servidor`; chip de julho = `documento`; reparo = `reparo`).

## Folha de referência

```bash
node folha.mjs --saida /tmp/icones.png --paletas grafite,planta [--t 0.9]
```

`folha.html` desenha todo ícone (linhas) × todo estado (colunas) numa paleta; `folha.mjs` captura com o
Playwright (servidor estático do `esquema-tecnico-002`, sem cópia) e junta as paletas lado a lado.
