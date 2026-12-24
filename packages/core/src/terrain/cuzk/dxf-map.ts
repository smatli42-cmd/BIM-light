// Katastrální mapa území ve formátu DXF (navrh-situace 3.2): z celého území se vezme jen výřez a jen to, co k hranicím
// parcel z RÚIAN chybí – vnitřní kresba (druh 218xx) a značky druhů pozemků a budov. Texty se neberou (čísla parcel
// jsou z RÚIAN, česká písmena v názvech jsou v souboru poškozená). Cizí vstup: vadná čára se vynechá.
import { round2 } from '../grid.ts';
import type { CadastreMap, JtskBox, JtskPoint, MapMark, MapSymbol } from '../types.ts';
import { CuzkError } from './error.ts';
import { insideCz } from './heights.ts';

/** Vnitřní kresba parcel (kód druhu čáry 2.18 podle vyhlášky 357/2013 Sb.). */
const INNER = /^218\d\d$/;
/** Značky druhů pozemků (3.01–3.19) a budov (4.02–4.04) z přílohy téže vyhlášky. */
const MARK = /^(3_\d\d|4_0[2-4])\$/;
/** Nejvíc bodů kresby výřezu. */
export const MAX_MAP_POINTS = 200_000;

export type MapDrawing = Pick<CadastreMap, 'lines' | 'marks' | 'symbols'>;

/** Dvojice kód–hodnota souboru DXF; text se čte po bajtech, soubor má i 60 MB. */
function* pairsOf(b: Uint8Array): Generator<readonly [code: number, value: string]> {
  let at = 0;
  const line = (): string | null => {
    if (at >= b.length) return null;
    let s = '';
    while (at < b.length && b[at] !== 10) s += String.fromCharCode(b[at++] as number);
    at++;
    return s.trim();
  };
  for (;;) {
    const [code, value] = [line(), line()];
    if (code === null || value === null) return;
    yield [Number(code), value];
  }
}

/** Jedna entita: typ, hladina a hodnoty podle kódu. */
interface Entity {
  readonly type: string;
  readonly values: ReadonlyMap<number, string>;
}

function* entities(b: Uint8Array): Generator<Entity> {
  let type = '';
  let values = new Map<number, string>();
  for (const [code, value] of pairsOf(b)) {
    if (code !== 0) {
      values.set(code, value);
      continue;
    }
    if (type) yield { type, values };
    type = value;
    values = new Map();
  }
  if (type) yield { type, values };
}

const num = (e: Entity, code: number, d = NaN) => {
  const v = e.values.get(code);
  return v === undefined ? d : Number(v);
};
const point = (e: Entity, k: 0 | 1 = 0): JtskPoint => [num(e, 10 + k), num(e, 20 + k)];

const arc = ([x, y]: JtskPoint, r: number, from: number, to: number): JtskPoint[] => {
  const sweep = to > from ? to - from : to - from + 360;
  const n = Math.max(4, Math.ceil(sweep / 30));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + (sweep * i) / n) * Math.PI) / 180;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
};

/** Čáry entity: úsečka, kružnice, oblouk; lomená čára se skládá z vrcholů zvlášť. */
function shapeOf(e: Entity): JtskPoint[] | null {
  if (e.type === 'LINE') return [point(e), point(e, 1)];
  if (e.type === 'CIRCLE') return arc(point(e), num(e, 40), 0, 360);
  return e.type === 'ARC' ? arc(point(e), num(e, 40), num(e, 50), num(e, 51)) : null;
}

/** Skládá lomené čáry z POLYLINE – VERTEX – SEQEND a ostatní tvary pouští rovnou. */
class Shapes {
  private open: { layer: string; closed: boolean; points: JtskPoint[] } | null = null;

  add(e: Entity): { layer: string; line: JtskPoint[] } | null {
    if (e.type === 'VERTEX') {
      this.open?.points.push(point(e));
      return null;
    }
    if (e.type === 'POLYLINE') {
      this.open = { layer: e.values.get(8) ?? '', closed: (num(e, 70, 0) & 1) === 1, points: [] };
      return null;
    }
    if (e.type === 'SEQEND' && this.open) {
      const { layer, closed, points } = this.open;
      this.open = null;
      const first = points[0];
      return { layer, line: closed && first ? [...points, first] : points };
    }
    const line = shapeOf(e);
    return line && { layer: e.values.get(8) ?? '', line };
  }
}

/** Část úsečky ve výřezu (Liang–Barsky); celá mimo = null. */
function clip([ax, ay]: JtskPoint, [bx, by]: JtskPoint, b: JtskBox): [JtskPoint, JtskPoint] | null {
  let [t0, t1] = [0, 1];
  const [dx, dy] = [bx - ax, by - ay];
  for (const [p, q] of [[-dx, ax - b.x0], [dx, b.x1 - ax], [-dy, ay - b.y0], [dy, b.y1 - ay]] as const) {
    if (p === 0 && q < 0) return null;
    if (p < 0) t0 = Math.max(t0, q / p);
    if (p > 0) t1 = Math.min(t1, q / p);
  } // prettier-ignore
  const at = (t: number): JtskPoint => [ax + t * dx, ay + t * dy];
  return t0 < t1 ? [t0 ? at(t0) : [ax, ay], t1 < 1 ? at(t1) : [bx, by]] : null;
}

const same = (a: JtskPoint | undefined, b: JtskPoint) => !!a && a[0] === b[0] && a[1] === b[1];

/** Lomená čára oříznutá výřezem: části, které jsou vidět. */
export function clipLine(line: readonly JtskPoint[], box: JtskBox): JtskPoint[][] {
  const out: JtskPoint[][] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]] as [JtskPoint, JtskPoint];
    const part = clip(a, b, box);
    if (!part) continue;
    const [p, q] = part.map(([e, n]): JtskPoint => [round2(e), round2(n)]) as [JtskPoint, JtskPoint];
    const last = out.at(-1);
    if (last && same(last.at(-1), p)) last.push(q);
    else out.push([p, q]);
  }
  return out;
}

const within = ([e, n]: JtskPoint, b: JtskBox) => e >= b.x0 && e <= b.x1 && n >= b.y0 && n <= b.y1;
const sound = (line: readonly JtskPoint[]) => line.length > 1 && line.every(([e, n]) => insideCz(e, n));
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** Kresba výřezu ze souboru DXF katastrálního území. */
export function readCadastreDxf(bytes: Uint8Array, box: JtskBox): MapDrawing {
  const shapes = new Shapes();
  const blocks = new Map<string, JtskPoint[][]>();
  const lines: JtskPoint[][] = [];
  const marks: MapMark[] = [];
  const symbols: Record<string, MapSymbol> = {};
  let block: JtskPoint[][] | null = null;
  let drawing = false;
  let points = 0;
  for (const e of entities(bytes)) {
    if (e.type === 'SECTION') drawing = e.values.get(2) === 'ENTITIES';
    else if (e.type === 'BLOCK') blocks.set(e.values.get(2) ?? '', (block = []));
    else if (e.type === 'ENDBLK') block = null;
    else if (e.type === 'INSERT' && drawing) {
      const [name, at, k] = [e.values.get(2) ?? '', point(e), num(e, 41, 1)];
      const code = MARK.exec(name)?.[1];
      if (!code || !blocks.has(name) || !within(at, box) || !(k > 0)) continue;
      const symbol = k === 1 ? code : `${code}/${k}`;
      symbols[symbol] ??= (blocks.get(name) as JtskPoint[][]).map((l) =>
        l.map(([x, y]) => [round3(x * k), round3(y * k)] as const),
      );
      marks.push({ symbol, at: [round2(at[0]), round2(at[1])] });
    } else {
      const s = shapes.add(e);
      if (!s) continue;
      if (block) block.push(s.line);
      else if (drawing && INNER.test(s.layer) && sound(s.line))
        for (const part of clipLine(s.line, box)) {
          points += part.length;
          if (points > MAX_MAP_POINTS) throw new CuzkError('Výřez má příliš mnoho čar, zmenši ho.');
          lines.push(part);
        }
    }
  }
  if (!drawing) throw new CuzkError('Katastrální mapa přišla v nečekaném tvaru.');
  return { lines, marks, symbols };
}
