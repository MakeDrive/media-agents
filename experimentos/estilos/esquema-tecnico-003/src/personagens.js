/**
 * Ponte entre o mundo do "esquema-tecnico-003" e a biblioteca compartilhada de icones-personagem do S1
 * (../../s1-icones/icones.js, D-20261210-2250-h: icones "humanizados e ludicos", estado lido pela
 * expressao E pela cor).
 *
 * Fluxo de dados: scene.js desenha em unidades de mundo com y para cima (transformacao da camera ja
 * aplicada no contexto). A biblioteca desenha em pixels com y para baixo e traco com piso em px. Aqui o
 * centro (x, y) e o tamanho em unidades viram uma caixa em pixels pela transformacao corrente; o icone e
 * desenhado com a transformacao identidade (o recorte da faixa de legenda, feito antes, continua valendo).
 * Nada de copia da biblioteca: so importacao (DRY).
 */

import { icone } from '../../s1-icones/icones.js';

/** Mapeia cor de estado antiga (token) para os pesos de estado da biblioteca. */
export function estadoDaCor(color, COLORS) {
  if (color === COLORS.fail) return { fail: 1 };
  if (color === COLORS.load) return { load: 1 };
  if (color === COLORS.off) return { off: 1 };
  return {};
}

/**
 * Desenha o personagem `tipo` centrado em (x, y) de mundo, com altura `size` (unidades) e largura
 * `size * aspect`. `estado` = { fail, load, off, cap } (0..1). `fase` desencontra piscar/balanco.
 */
export function personagem(g, tipo, x, y, size, estado, t, { fase = 0, alpha = 1, aspect = 1 } = {}) {
  if (!(alpha > 0.001) || !(size > 0)) return;
  const m = g.getTransform();
  const p = m.transformPoint(new DOMPoint(x, y));
  const h = size * Math.hypot(m.a, m.b);
  const w = h * aspect;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  icone(g, tipo, [p.x - w / 2, p.y - h / 2, w, h], estado || {}, t, { fase, alpha });
  g.restore();
}
