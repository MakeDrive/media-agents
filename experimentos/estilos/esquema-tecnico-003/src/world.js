/**
 * Posicoes fixas do diagrama do "esquema-tecnico-003", em unidades de mundo,
 * calculadas a partir do LAYOUT da proporcao (config.js). Nada aqui desenha
 * nem depende de t.
 *
 * Fluxo de dados: scene.js chama `buildWorld()` uma vez e entrega o
 * resultado a clips.js (que move agentes, chaves, recados... entre estas
 * ancoras) e aos desenhos de scene.js. Elementos (coordenadas relativas u,v
 * de -0.5 a 0.5 dentro de cada zona):
 * - zona de teste: escudo + chave liga/desliga (canto superior esquerdo),
 *   6 agentes (esquerda), grade 10x9 de tarefas (direita) com 20 vazadas
 *   sorteadas, mural de recados (baixo), gateway na borda voltada a plataforma,
 *   radar, trofeu e painel de log (07), olho de monitor (08);
 * - plataforma publica: racks (RACK_COLS x RACK_ROWS por proporcao, config.js) com moldura de cluster, dois nos de
 *   processamento (arquivo e engrenagem: os dois bugs), 12 cilindros de dados
 *   (publicos, 5 de clientes, o malicioso, o de chaves e o de canal de comando),
 *   4 repositorios privados, radar e ponto de entrada do enlace.
 */

import {
  AGENT_COUNT, CUSTOMER_COUNT, KEY_COUNT, LAYOUT, NOTE_SLOTS, RACK_COLS, RACK_ROWS, REPO_COUNT, TASK_COLS, TASK_ROWS, TASK_UNSOLVED,
} from './config.js';
import { hash01 } from './anim.js';

/** Ponto (u, v) relativo a um retangulo de zona -> [x, y] de mundo. */
export const at = (rect, u, v) => [rect.x + u * rect.w, rect.y + v * rect.h];

/** Grade de n colunas x m linhas centrada num retangulo relativo, com passo quadrado. */
function grid(rect, u0, u1, v0, v1, cols, rows) {
  const pitch = Math.min(((u1 - u0) * rect.w) / cols, ((v1 - v0) * rect.h) / rows);
  const [cx, cy] = at(rect, (u0 + u1) / 2, (v0 + v1) / 2);
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ x: cx + (c - (cols - 1) / 2) * pitch, y: cy + ((rows - 1) / 2 - r) * pitch, r, c });
    }
  }
  return { cells, pitch, cx, cy, w: cols * pitch, h: rows * pitch };
}

/** Ponto do gateway na borda da zona de teste e entrada correspondente na plataforma. */
function gatewayPoints(sb, hub) {
  const gw = LAYOUT.gateway;
  if (gw.side === 'bottom') {
    const x = sb.x + gw.at * sb.w;
    return { gateway: [x, sb.y - sb.h / 2], entry: [x, hub.y + hub.h / 2], dir: [0, -1] };
  }
  const y = sb.y + gw.at * sb.h;
  return { gateway: [sb.x + sb.w / 2, y], entry: [hub.x - hub.w / 2, y], dir: [1, 0] };
}

export function buildWorld() {
  const sb = LAYOUT.sandbox;
  const hub = LAYOUT.hub;
  const { gateway, entry, dir } = gatewayPoints(sb, hub);

  // Zona de teste.
  const agents = [];
  for (let i = 0; i < AGENT_COUNT; i++) agents.push(at(sb, -0.37 + 0.135 * (i % 3), 0.13 - 0.25 * Math.floor(i / 3)));
  const tasks = grid(sb, 0.03, 0.47, -0.18, 0.42, TASK_COLS, TASK_ROWS);
  // Tarefas sem solucao (TASK_UNSOLVED de TASK_COLS x TASK_ROWS, ~22%): sorteio fixo por indice.
  const order = tasks.cells.map((_, i) => i).sort((a, b) => hash01(a, 21) - hash01(b, 21));
  const unsolved = new Set(order.slice(0, TASK_UNSOLVED));
  tasks.cells.forEach((c, i) => { c.unsolved = unsolved.has(i); c.wave = (c.c + (TASK_ROWS - 1 - c.r)) / (TASK_COLS + TASK_ROWS - 2); });
  // Tarefa de cada agente: os agentes 1 e 4 estao presos em tarefas sem solucao.
  const unsolvedList = order.slice(0, TASK_UNSOLVED);
  const solvedList = order.slice(TASK_UNSOLVED);
  const agentTask = agents.map((_, i) => ([1, 4].includes(i) ? unsolvedList[i === 1 ? 0 : 1] : solvedList[i]));

  // Mural abaixo da fileira de baixo dos agentes, sem encostar neles.
  const boardC = at(sb, -0.11, -0.365);
  const board = { x: boardC[0], y: boardC[1], w: 15, h: 7.6 };
  // Poucas vagas (9:16) => cartoes maiores em 3 colunas; muitas (16:9) => 6 colunas.
  const noteCols = NOTE_SLOTS > 6 ? 6 : 3;
  const noteScale = 6 / noteCols >= 2 ? 1.7 : 1;
  const noteRows = Math.ceil(NOTE_SLOTS / noteCols);
  const noteDy = noteRows > 2 ? 1.6 : 2.3;
  const notes = [];
  for (let i = 0; i < NOTE_SLOTS; i++) {
    const c = i % noteCols;
    const r = Math.floor(i / noteCols);
    notes.push([board.x + (c - (noteCols - 1) / 2) * (13.2 / noteCols), board.y + 2.55 - (noteScale > 1 ? 0.35 : 0) - r * noteDy]);
  }
  const keyCols = 7;
  const keyScale = KEY_COUNT <= keyCols ? 1.4 : 1;
  const keySlots = [];
  for (let i = 0; i < KEY_COUNT; i++) keySlots.push([board.x - 6.0 + (i % keyCols) * 2.0, board.y - 2.4 - Math.floor(i / keyCols) * 0.95]);

  const sandbox = {
    rect: sb,
    shield: at(sb, -0.41, 0.38),
    toggle: at(sb, -0.27, 0.38),
    agents,
    tasks,
    agentTask,
    board,
    notes,
    keySlots,
    noteScale,
    keyScale,
    gateway,
    radar: at(sb, 0.4, -0.35),
    trophy: at(sb, -0.15, 0.39),
    log: at(sb, -0.41, -0.33),
    eye: at(sb, -0.41, -0.33),
  };

  // Plataforma publica.
  const racks = grid(hub, -0.47, -0.03, -0.12, 0.43, RACK_COLS, RACK_ROWS);
  // Ordem de comprometimento: varre a partir da entrada (mais perto primeiro), com leve sorteio.
  const dist = (c) => Math.hypot(c.x - entry[0], c.y - entry[1]) + 3 * hash01(c.r * 31 + c.c, 5);
  const rackOrder = racks.cells.map((_, i) => i).sort((a, b) => dist(racks.cells[a]) - dist(racks.cells[b]));
  const crownRack = rackOrder[12];
  const ds = [];
  const kinds = [
    ['public', 'customer', 'customer'],
    ['customer', 'customer', 'customer'],
    ['malicious', 'keys', 'public'],
    ['relay', 'public', 'public'],
  ];
  kinds.forEach((row, r) => row.forEach((kind, c) => ds.push({ kind, p: at(hub, 0.215 + 0.12 * c, 0.33 - 0.22 * r) })));
  const customers = ds.filter((d) => d.kind === 'customer');
  if (customers.length !== CUSTOMER_COUNT) throw new Error('layout: clientes != 5');
  const repos = [];
  for (let i = 0; i < REPO_COUNT; i++) repos.push(at(hub, -0.31 + 0.1 * i, -0.34));
  const hubW = {
    rect: hub,
    racks,
    rackOrder,
    crownRack,
    datasets: ds,
    fileNode: at(hub, 0.075, 0.3),
    gearNode: at(hub, 0.075, 0.04),
    repos,
    radar: at(hub, 0.075, -0.33),
    entry,
    keysAt: ds.find((d) => d.kind === 'keys').p,
    // Cadeado de teste da chave: no corredor entre os nos de processamento e os cilindros.
    lock: at(hub, 0.145, -0.02),
    relayAt: ds.find((d) => d.kind === 'relay').p,
    maliciousAt: ds.find((d) => d.kind === 'malicious').p,
  };
  // Canal de comando: curva suave (Bezier quadratica amostrada) da entrada ate o dado publico usado
  // como "caixa de correio", contornando os cilindros por fora.
  const relay = hubW.relayAt;
  const ctrl = [relay[0] - 3.2, entry[1] + (relay[1] - entry[1]) * 0.15];
  hubW.channel = Array.from({ length: 33 }, (_, i) => {
    const k = i / 32;
    const a = (1 - k) * (1 - k);
    const b = 2 * k * (1 - k);
    const c = k * k;
    return [a * entry[0] + b * ctrl[0] + c * (relay[0] - 1.5), a * entry[1] + b * ctrl[1] + c * relay[1]];
  });

  return { sandbox, hub: hubW, gateway, entry, dir, calendar: LAYOUT.calendar };
}
