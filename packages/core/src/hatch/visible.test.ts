// Šrafa jen ve viditelné části (pád programu při kótách 2. 1. 2027, docs/STAV-vykon.md): řez velkého měřítka má v jedné
// ploše desítky tisíc značek. Kreslí se jen ty na plátně, na stejných místech, a cesta se dělí – closePath je v Chromiu
// u dlouhé cesty kvadratický.
import { describe, expect, it } from 'vitest';
import { HATCH_LIBRARY, paintHatch, type PaintRect } from './index.ts';
import type { HatchPen } from './pen.ts';

const P = 'STAV-vykon / dávka kót';
interface Stroke {
  readonly pts: { x: number; y: number }[];
  readonly dash: number;
}

/** Pero, které si pamatuje tahy: body, u čárkované čáry i fázi čárek. */
function recorder() {
  const strokes: Stroke[] = [];
  let [path, longest]: [{ x: number; y: number }[][], number] = [[], 0];
  let dash: number[] = [];
  let closed = 0;
  const flush = (offset: number) => {
    const period = dash.reduce((a, b) => a + b, 0);
    for (const pts of path) {
      const a = pts[0]!;
      const b = pts.at(-1)!;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      // Fáze čárkování v patě kolmice z počátku: nezávisí na tom, kde čára začíná.
      const along = (a.x * (b.x - a.x) + a.y * (b.y - a.y)) / len;
      const phase = period ? (((offset - along) % period) + period) % period : 0;
      strokes.push({ pts, dash: phase });
    }
    longest = Math.max(longest, closed);
  };
  const pen = {
    ...{ strokeStyle: '#000', fillStyle: '#000', lineDashOffset: 0 },
    beginPath: () => void ([path, closed] = [[], 0]),
    moveTo: (x: number, y: number) => void path.push([{ x, y }]),
    lineTo: (x: number, y: number) => void path.at(-1)!.push({ x, y }),
    closePath: () => void closed++,
    arc: (x: number, y: number) => void path.push([{ x, y }]),
    stroke: () => flush(pen.lineDashOffset),
    fill: () => flush(0),
    fillRect: () => undefined,
    setLineDash: (d: number[]) => void (dash = d),
  };
  return { pen: pen as unknown as HatchPen, strokes, longest: () => longest };
}

const SCREEN: PaintRect = { x0: 0, y0: 0, x1: 500, y1: 350 };
const AREA = { x0: -700.3, y0: -500, x1: 1300, y1: 900.5, origin: { x: -1234.5, y: 777.2 } };
const draw = (h: (typeof HATCH_LIBRARY)[number], pxPerMm: number, visible?: PaintRect) => {
  const r = recorder();
  paintHatch(r.pen, h, { ...AREA, pxPerMm, bands: false, ...(visible && { visible }) });
  return r;
};
const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
/** Body, kde značka nebo křivka začíná, na obrazovce. */
const starts = (s: readonly Stroke[]) =>
  s
    .map((x) => x.pts[0]!)
    .filter((p) => p.x > 0 && p.x < 500 && p.y > 0 && p.y < 350)
    .map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .sort();
/** Přímky čar: odchylka od počátku a fáze čárek. */
const lines = (s: readonly Stroke[]) =>
  s.map(({ pts: [a, b], dash }) => {
    const len = Math.hypot(b!.x - a!.x, b!.y - a!.y);
    return { off: (a!.x * b!.y - b!.x * a!.y) / len, dash };
  });

describe(`${P}: šrafa jen ve viditelné části`, () => {
  const marks = HATCH_LIBRARY.filter((h) => h.families.length && h.families.every((f) => f.kind !== 'lines'));
  it.each(marks.map((h) => [h.name, h] as const))(
    `${P}: %s – značky na obrazovce stejné jako z celé plochy`,
    (_n, h) => {
      const [all, seen] = [draw(h, 8), draw(h, 8, SCREEN)];
      // Vlnovka začíná mimo obrazovku jinde, porovnávají se jen značky a motivy.
      if (h.families.every((f) => f.kind === 'marks' || f.kind === 'motif'))
        expect(starts(seen.strokes)).toEqual(starts(all.strokes));
      expect(seen.strokes.length).toBeLessThanOrEqual(all.strokes.length);
    },
  );

  const lined = HATCH_LIBRARY.filter((h) => h.families.length && h.families.every((f) => f.kind === 'lines'));
  it.each(lined.map((h) => [h.name, h] as const))(
    `${P}: %s – čáry ve stejné poloze a se stejnou fází čárek`,
    (_n, h) => {
      const all = lines(draw(h, 8).strokes);
      const seen = lines(draw(h, 8, SCREEN).strokes);
      expect(seen.length).toBeGreaterThan(0);
      const samePhase = (a: number, b: number) => near(a, b) || wraps(h, a, b);
      for (const l of seen)
        expect(all.some((x) => near(x.off, l.off) && samePhase(x.dash, l.dash))).toBe(true);
    },
  );

  it(`${P}: počet značek drží obrazovka, ne velikost plochy; jedna cesta má nejvýš 400 uzavřených značek`, () => {
    let compared = 0;
    for (const h of HATCH_LIBRARY) {
      const half = recorder();
      paintHatch(half.pen, h, { ...AREA, x0: -300, x1: 800, pxPerMm: 8, bands: false, visible: SCREEN });
      const full = draw(h, 8, SCREEN);
      // Hustou šrafu velké plochy mez MAX_ITEMS nekreslí vůbec (platí dál podle celé plochy).
      if (full.strokes.length && half.strokes.length) {
        expect(half.strokes.length).toBe(full.strokes.length);
        compared++;
      }
      expect(draw(h, 3).longest()).toBeLessThanOrEqual(400);
    }
    expect(compared).toBeGreaterThan(15);
  });

  it(`${P}: plocha celá mimo obrazovku se nekreslí`, () => {
    for (const h of HATCH_LIBRARY)
      expect(draw(h, 8, { x0: 9000, y0: 0, x1: 9500, y1: 350 }).strokes).toEqual([]);
  });
});

/** Fáze na přelomu periody: 0 a celá perioda je totéž. */
function wraps(h: (typeof HATCH_LIBRARY)[number], a: number, b: number) {
  return h.families.some((f) => {
    if (f.kind !== 'lines') return false;
    const period = f.dash.reduce((x, y) => x + y, 0) * 8;
    return near(Math.abs(a - b), period);
  });
}
