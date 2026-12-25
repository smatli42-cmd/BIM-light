// Vymyšlené zaměření s terénními hranami (navrh-teren T2, maketa DX3): svah za domem, zídka se dvěma výškami u bodu
// a obrubník ze dvou čar. Totéž umí zapsat s výškou v textu, v atributu bloku i jako skutečné Z.
import { dxfBlock, dxfEntity, dxfFile, dxfLayer, dxfLine, dxfPoly } from './dxf-ukazka.ts';

type XY = readonly [x: number, y: number];
export interface EdgePointDraft {
  readonly at: XY;
  readonly z: number;
  /** Druhá, dolní výška u téhož bodu. */
  readonly low?: number;
}
export interface EdgeLineDraft {
  readonly layer: string;
  readonly points: readonly XY[];
  /** Skutečné výšky vrcholů; zapíšou se jen do výkresu se Z. */
  readonly zs?: readonly number[];
}
export interface EdgeDrawing {
  readonly points: readonly EdgePointDraft[];
  readonly lines: readonly EdgeLineDraft[];
}

const TOP = 'Horní hrana svahu';
const TOE = 'Pata svahu';
export const WALL_LAYER = 'Zídka u terasy';
export const KERB_LAYER = 'Obrubník';
/** Výška vymyšlené zídky (m). */
export const WALL_HEIGHT = 0.8;

const cm = (v: number) => Math.round(v * 100) / 100;
/** O kolik se terén u svahu a zídky liší od kopce; za jejich konci pozvolna mizí. */
function step(x: number, y: number): number {
  if (y > 17) return x > 18 ? 0.4 : 1;
  if (y > -5) return 0;
  return x > 19 || x < -12 ? 0 : x > 15 || x < -7 ? -WALL_HEIGHT / 2 : -WALL_HEIGHT;
}
const wave = (x: number) => 0.7 * Math.sin((x - 4) / 5);

/** Výkres v metrech stavby (dům 11 × 8 m má roh v počátku); `ground` = výška kopce. */
export function slopeDrawing(ground: (x: number, y: number) => number): EdgeDrawing {
  let r = 17;
  const dice = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5;
  const points: EdgePointDraft[] = [];
  const put = ([x, y]: XY, dz: number, low?: number) => {
    points.push({ at: [x, y], z: cm(ground(x, y) + dz), ...(low !== undefined && { low: cm(ground(x, y) + low) }) }); // prettier-ignore
  };
  const [top, toe]: [XY[], XY[]] = [[], []];
  for (let x = -14; x <= 18; x += 4) {
    top.push([x, 15.4 + wave(x)]);
    toe.push([x, 12.6 + wave(x)]);
  }
  // Volné body: mimo svah, zídku a obrubník, aby se texty nekryly.
  for (let x = -17; x <= 24; x += 5.8)
    for (let y = -15; y <= 24; y += 5.6) {
      const at: XY = [cm(x + dice() * 1.6), cm(y + dice() * 1.6)];
      const [px, py] = at;
      const slope = py > 10.4 && py < 17.6;
      const wall = Math.abs(py + 5) < 1.9 && px > -8 && px < 16;
      const inside = px > -1 && px < 12 && py > -1 && py < 9;
      if (!slope && !wall && !inside && Math.abs(px - 20.4) > 1.9) put(at, step(px, py));
    }
  top.forEach((p, i) => i !== 5 && put(p, 1));
  toe.forEach((p, i) => i % 2 === 0 && i < 8 && put(p, 0.02));
  const wall: XY[] = [[-6, -5], [0, -5], [6, -5], [14, -5]]; // prettier-ignore
  for (const p of wall) put(p, 0, -WALL_HEIGHT);
  // Obrubník: horní a dolní čára 15 cm od sebe, body na každé jinde.
  const kerb = (x: number): XY[] => [-12, -6, 0, 6, 10].map((y) => [x, y] as const);
  for (const y of [-12, 0, 10]) put([20.25, y], 0.12);
  for (const y of [-6, 6]) put([20.4, y], 0);
  for (const y of [-14, 12]) put([20.4, y], 0);
  return {
    points,
    lines: [
      { layer: TOP, points: top },
      { layer: TOE, points: toe },
      { layer: WALL_LAYER, points: wall },
      { layer: KERB_LAYER, points: kerb(20.25) },
      { layer: KERB_LAYER, points: [[20.4, -14], ...kerb(20.4).slice(1, 4), [20.4, 12]] },
      // Šrafy svahu: bez bodu na čáře, program je vynechá.
      ...top.slice(1, -1).map(([x, y]) => ({ layer: 'SRAFY', points: [[x + 1, y - 0.3], [x + 1, y - 1.2]] as XY[] })), // prettier-ignore
    ],
  };
}

export interface EdgeDrawingOptions {
  /** Kde je výška: text u bodu, atribut bloku, nebo skutečné Z bodů i čar. */
  readonly heights?: 'text' | 'attribute' | 'z';
  /** Výkres zrcadlený podle svislé osy. */
  readonly mirror?: boolean;
  /** O kolik jsou výšky v textu zkrácené. */
  readonly short?: number;
}

/** Plochý (nebo prostorový) výkres DXF; `place` převede metry stavby na S-JTSK. */
export function edgesDxf(d: EdgeDrawing, place: (p: XY) => XY, o: EdgeDrawingOptions = {}): string {
  const { heights = 'text', mirror = false, short = 200 } = o;
  const at = (p: XY): XY => {
    const [e, n] = place(p);
    return [cm(mirror ? -e : e), cm(n)];
  };
  const text = (type: string, layer: string, x: number, y: number, h: number, value: string) =>
    dxfEntity(type, layer, [10, x], [20, y], [40, h], [1, value], ...(type === 'ATTRIB' ? [[2, 'VYSKA'] as const] : [])); // prettier-ignore
  const out: string[] = [];
  d.points.forEach((p, i) => {
    const [x, y] = at(p.at);
    const label = (z: number) => (z - short).toFixed(2);
    if (heights === 'z') {
      out.push(dxfEntity('POINT', 'BODY', [10, x], [20, y], [30, p.z]));
      return;
    }
    if (heights === 'attribute') {
      // Atributy leží u každého bodu jinde: patří mu vložením, ne místem.
      const [dx, dy] = [((i * 7) % 5) - 2, ((i * 3) % 4) - 1.5];
      out.push(dxfEntity('INSERT', 'BODY', [2, 'BOD'], [10, x], [20, y], [66, 1]), text('ATTRIB', 'VYSKY', x + dx, y + dy, 0.6, label(p.z)), dxfEntity('SEQEND', 'BODY')); // prettier-ignore
      return;
    }
    out.push(dxfLine('BODY', x - 0.15, y - 0.15, x + 0.15, y + 0.15), dxfLine('BODY', x - 0.15, y + 0.15, x + 0.15, y - 0.15)); // prettier-ignore
    out.push(text('TEXT', 'VYSKY', x + 0.5, y + 0.25, 0.6, label(p.z)));
    if (p.low !== undefined) out.push(text('TEXT', 'VYSKY', x + 0.53, y + 0.94, 0.6, label(p.low)));
    out.push(text('TEXT', 'CISLA', x + 0.5, y - 0.7, 0.45, String(4001 + i)));
  });
  for (const l of d.lines) {
    if (heights !== 'z' || !l.zs) {
      out.push(dxfPoly(l.layer, false, ...l.points.map(at)));
      continue;
    }
    const zs = l.zs;
    out.push(dxfEntity('POLYLINE', l.layer, [66, 1], [70, 8]));
    l.points.forEach((p, i) => out.push(dxfEntity('VERTEX', l.layer, [10, at(p)[0]], [20, at(p)[1]], [30, zs[i] ?? 0], [70, 32]))); // prettier-ignore
    out.push(dxfEntity('SEQEND', l.layer));
  }
  const names = ['BODY', 'VYSKY', 'CISLA', ...new Set(d.lines.map((l) => l.layer))];
  const block = dxfBlock('BOD', dxfLine('0', -0.15, 0, 0.15, 0) + dxfLine('0', 0, -0.15, 0, 0.15));
  return dxfFile({
    units: 6,
    layers: names.map((n) => dxfLayer(n, 7)).join(''),
    blocks: block,
    entities: out.join(''),
  });
}
