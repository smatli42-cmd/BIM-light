// Hlavní kóty v obrázku pro AI (etapa K0): délka a šířka schodiště v půdorysu, výška v řezu. Nejsou to kóty
// modelu (neukládají se), jen primitiva přidaná do obrázku; pero, barva a typ čáry z funkce grafiky pro
// kategorii kót (základy 11, 32), velikost textu v mm na papíře (základ 29).
import { add, len, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { ResolvedEffect } from '../style/types.ts';

/** Výška textu kóty na papíře (mm). */
const TEXT_MM = 2.5;
/** Mezera mezi kótovací čarou a textem (mm na papíře). */
const TEXT_GAP_MM = 1;
const TICK_MM = 1.5;

const label = (v: number) => {
  const r = Math.round(v * 10) / 10;
  const [i, d] = r.toFixed(1).split('.');
  const grouped = (i ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return d === '0' ? grouped : `${grouped},${d}`;
};

/** Vynášecí čára od měřeného (`from` kolmo na kótu, 1 mm na papíře odstup) za kótovací čáru (2 mm přesah). */
function extension(c: Vec2, side: Vec2, scale: number, from: number | undefined, stroke: Stroke): Primitive {
  const across = Math.abs(side.x) > Math.abs(side.y) ? 'x' : 'y';
  const start = from === undefined ? c : { ...c, [across]: from };
  const toward = Math.sign(c[across] - start[across] || 1);
  const axis = across === 'x' ? { x: toward, y: 0 } : { x: 0, y: toward };
  return {
    kind: 'line',
    points: [add(start, mul(axis, scale)), add(c, mul(axis, 2 * scale))],
    closed: false,
    stroke,
    source: { role: 'kóta pro AI' },
  };
}

/**
 * Kóta mezi body a a b (kótovací čára přímo na nich); `side` = jednotkový vektor kolmý na ab směrem ven, kam se
 * píše text. `from` = souřadnice měřeného (kolmo na kótu), odkud vedou vynášecí čáry; `text` nahradí hodnotu.
 */
export function dimension(
  a: Vec2,
  b: Vec2,
  side: Vec2,
  scale: number,
  g: ResolvedEffect,
  opts: { from?: number; text?: string } = {},
): Primitive[] {
  const d = sub(b, a);
  const length = len(d);
  if (length < 1) return [];
  const p = a;
  const q = b;
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType ?? 'solid' };
  const source = { role: 'kóta pro AI' };
  const dir = mul(d, 1 / length);
  const tick = mul(add(dir, side), (TICK_MM * scale) / Math.SQRT2);
  const ticks = [p, q].map((c): Primitive => ({
    kind: 'line',
    points: [sub(c, tick), add(c, tick)],
    closed: false,
    stroke,
    source,
  }));
  const ext = (c: Vec2) => extension(c, side, scale, opts.from, stroke);
  const angle = Math.atan2(dir.y, dir.x);
  const readable = angle > Math.PI / 2 + 1e-6 || angle <= -Math.PI / 2 + 1e-6 ? angle + Math.PI : angle;
  const mid = add(mul(add(p, q), 0.5), mul(side, (TEXT_MM / 2 + TEXT_GAP_MM) * scale));
  return [
    { kind: 'line', points: [p, q], closed: false, stroke, source },
    ...ticks,
    ext(a),
    ext(b),
    {
      kind: 'text',
      at: mid,
      text: opts.text ?? label(length),
      heightMm: TEXT_MM,
      angle: readable,
      color: g.lineColor,
      source,
    },
  ];
}
