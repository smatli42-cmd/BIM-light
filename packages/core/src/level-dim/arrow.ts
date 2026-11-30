// Výšková kóta šipkou s odkazovou čarou (detail skladby, vzor uživatele 2026-11-30; obdobně ISO 7519 a česká
// praxe detailů): otevřená šipka (dvě čárky pod 45° do „V“) hrotem na kótované hraně, z hrotu svislá odkazová
// čára k lomu, z lomu vodorovné rameno; hodnota stojí nad ramenem, zarovnaná k jeho začátku (u lomu).
// Kóta spodní hrany (`below`) je zrcadlená dolů – šipka hrotem nahoru, text dál nad ramenem. Vše jedním perem
// z grafiky; velikost šipky, lom a písmo pevně na papíře (základ 29), měřítko násobí jen mm modelu.
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import type { PaperSizes, ResolvedEffect } from '../style/types.ts';
import { textWidth } from './terrain.ts';
import { ARROW_RISE, type LevelArmSide } from './types.ts';

/** Šipka s ramenem: bod hrotu na hraně (mm výkresu), text, strana ramene, lom (mm papíru). */
export interface LevelArrow {
  readonly x: number;
  readonly z: number;
  readonly text: string;
  readonly below: boolean;
  readonly side?: LevelArmSide;
  readonly rise?: number;
}

/** Délka čárky šipky (průmět, mm papíru) z velikosti praporku – vzor: šipka menší než praporek. */
const arrowSize = (sizes: PaperSizes) => (sizes.levelMark ?? sizes.labelText) * 0.5;
const textSize = (sizes: PaperSizes) => sizes.levelText ?? sizes.labelText;

/** Body značky v mm výkresu: hrot, lom, konec ramene, kotva textu (levý / pravý okraj), výška písma. */
export function arrowLayout(m: LevelArrow, sizes: PaperSizes, scale: number) {
  const dir = m.below ? -1 : 1;
  const sd = m.side === 'left' ? -1 : 1;
  const th = textSize(sizes);
  const gap = th * 0.4 * scale;
  const knee = { x: m.x, y: m.z + dir * (m.rise ?? ARROW_RISE) * scale };
  const len = textWidth(m.text || '+0,000', th * scale) + 2 * gap;
  const end = { x: m.x + sd * len, y: knee.y };
  // Kotva textu = střed výšky verzálek (vykreslení), mezera nad ramenem jako ve vzoru.
  const text = { x: m.x + sd * gap, y: knee.y + gap + (th * scale) / 2 };
  return { dir, sd, knee, end, text, th, a: arrowSize(sizes) * scale };
}

/** Obdélník značky (hrot až konec ramene s textem) pro výběr a tažení, mm výkresu. */
export function arrowBox(m: LevelArrow, sizes: PaperSizes, scale: number) {
  const l = arrowLayout(m, sizes, scale);
  const top = l.text.y + (l.th * scale) / 2;
  const ys = [m.z, l.knee.y, top];
  return {
    x0: Math.min(m.x - l.a, l.end.x),
    x1: Math.max(m.x + l.a, l.end.x),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
}

export function drawLevelArrow(
  m: LevelArrow,
  sizes: PaperSizes,
  scale: number,
  g: ResolvedEffect,
  source: PrimitiveSource,
): Primitive[] {
  const l = arrowLayout(m, sizes, scale);
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: 'solid' };
  const line = (points: { x: number; y: number }[]): Primitive => ({
    kind: 'line',
    points,
    closed: false,
    stroke,
    source,
  });
  const tip = { x: m.x, y: m.z };
  return [
    // Otevřená šipka: dvě čárky pod 45° hrotem na hranu (ne trojúhelník, ne výplň).
    line([{ x: m.x - l.a, y: m.z + l.dir * l.a }, tip, { x: m.x + l.a, y: m.z + l.dir * l.a }]),
    line([tip, l.knee, l.end]),
    {
      kind: 'text',
      at: l.text,
      text: m.text,
      heightMm: l.th,
      angle: 0,
      color: g.lineColor,
      align: l.sd > 0 ? 'left' : 'right',
      source,
    },
  ];
}

/** Nejmenší lom odkazové čáry (mm papíru), aby text nepřekryl šipku. */
export const ARROW_MIN_RISE = 2;

/**
 * Tažení ramene s hodnotou (hrot stojí): lom = svislá vzdálenost myši od hrotu na papíře, strana ramene
 * podle toho, na kterou stranu od hrotu myš je, pod hranou = myš pod hrotem. Parametry pro levelDim.move.
 */
export function arrowDrag(tip: { x: number; z: number }, mouse: { x: number; y: number }, scale: number) {
  const rise = Math.max(ARROW_MIN_RISE, Math.round((Math.abs(mouse.y - tip.z) / scale) * 10) / 10);
  return {
    rise,
    side: mouse.x < tip.x ? ('left' as const) : ('right' as const),
    below: mouse.y < tip.z,
  };
}
