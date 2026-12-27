// Výpis čalounění pro čalouníka (STAV-calouneni 6): podklad, pěna, čistá plocha potahu, vzor, knoflíky, lem a
// počet polí. Přídavek na prošití prameny uvádějí s několikanásobným rozdílem, proto je plocha čistá s poznámkou.
import type { CushionInfo } from '../item-template/cushion-types.ts';
import { CUSHION_PATTERN_NAMES } from '../item-template/cushion-types.ts';
import type { Model } from '../model/types.ts';
import type { PlacedPart } from './custom-part.ts';
import { isOwnBox, softMeasure } from './upholstery-measure.ts';

/** Druh, který už se jmenuje „Čalouněný…“, slovo čalounění neopakuje. */
const softName = (name: string) => (/^čaloun/i.test(name) ? name : `Čalounění ${name}`);

/** Čalouněný kus pro výpis: pole na dílci skříně nebo samostatný panel. */
export type SoftPart = Pick<PlacedPart, 'mount' | 'type' | 'shape'>;

export const COVER_NOTE = 'bez přídavku na prošití a záložky';

const mm = (v: number) => String(Math.round(v));
export const m2 = (v: number) => (v / 1e6).toLocaleString('cs-CZ', { maximumFractionDigits: 2 });
const m3 = (v: number) => (v / 1e9).toLocaleString('cs-CZ', { maximumFractionDigits: 3 });

/** Údaje čalouněných těles jednoho pole. */
export const cushionsOf = (p: Pick<PlacedPart, 'shape'>): CushionInfo[] =>
  p.shape.boxes.flatMap((b) => (b.cushion ? [b.cushion] : []));

/** Vzor slovy: „svislé kanály 8 × 150 mm“, „kosočtverce 200 × 225 mm, 17 knoflíků“. */
function patternText(i: CushionInfo): string {
  const name = CUSHION_PATTERN_NAMES[i.pattern];
  const [a, b] = i.pitch;
  const text =
    i.pattern === 'plain'
      ? name
      : i.pattern === 'vertical'
        ? `${name} ${i.cells[0]} × ${mm(a)} mm`
        : i.pattern === 'horizontal'
          ? `${name} ${i.cells[1]} × ${mm(b)} mm`
          : `${name} ${mm(a)} × ${mm(b)} mm`;
  return i.buttons ? `${text}, knoflíků ${i.buttons}` : text;
}

/** Popis jednoho pole bez plochy potahu. */
export function cushionText(i: CushionInfo): string {
  const [w, h] = i.size;
  return [
    patternText(i),
    ...(i.corner ? [`rohy R ${mm(i.corner)}`] : []),
    i.base ? `podklad ${mm(w)} × ${mm(h)} × ${mm(i.base)}` : 'přímo na desku',
    `pěna ${mm(i.foam)}`,
    ...(i.piping ? [`lem Ø ${mm(i.piping)}, ${(i.pipingLength / 1000).toFixed(1).replace('.', ',')} m`] : []),
  ].join(', ');
}

export interface UpholsteryRow {
  readonly name: string;
  /** Vzor, podklad a pěna slovy. */
  readonly about: string;
  readonly kind: 'upholstery';
  readonly length: number;
  readonly width: number;
  readonly thickness: number;
  /** Počet polí. */
  readonly count: number;
  /** Čistá plocha potahu všech polí (m²). */
  readonly area: number;
  /** Objem pěny všech polí (m³). */
  readonly volume: number;
  /** Knoflíků na všech polích. */
  readonly buttons: number;
  readonly material: string;
  readonly typeId: string;
}

/** Čalounění z vlastního tvaru: obálka a pěna; vzor knihovny ho nemá. */
function ownText(p: SoftPart, volume: number): string[] {
  const { width, height, depth, boxes } = p.shape;
  const size = [width, height, depth].map(mm).join(' × ');
  return boxes.some(isOwnBox) ? [`vlastní tvar ${size} mm, pěna ${m3(volume)} m³`] : [];
}

/** Popis pole: vzory měkkých povrchů a vlastní tvar. */
const aboutOf = (m: Model, p: SoftPart): string =>
  [...cushionsOf(p).map(cushionText), ...ownText(p, softMeasure(m, p.type, p.shape).volume)].join(' + ');

/** Klíč řádku: stejný typ, rozměr a vzor pole patří na jeden řádek. */
const keyOf = (m: Model, p: SoftPart) =>
  [p.type.id, ...cushionsOf(p).map((i) => i.size.map(mm).join('x')), aboutOf(m, p)].join('|');

const materialsOf = (m: Model, p: SoftPart) => {
  const names = p.shape.boxes.map((b) => {
    const id = p.type.materials[b.role];
    return (id && m.materials[id]?.name) || '';
  });
  return [...new Set(names.filter(Boolean))].join(', ');
};

/** Řádky čalounění kusu; klíč = jeden druh pole. */
export function upholsteryRows(m: Model, parts: readonly SoftPart[]): Map<string, UpholsteryRow> {
  const groups = new Map<string, SoftPart[]>();
  for (const p of parts.filter((x) => x.mount === 'upholstery'))
    groups.set(keyOf(m, p), [...(groups.get(keyOf(m, p)) ?? []), p]);
  return new Map(
    [...groups].map(([key, [p, ...more]]) => {
      const one = p as SoftPart;
      const [count, cushions] = [more.length + 1, cushionsOf(one)];
      const sum = (f: (i: CushionInfo) => number) => cushions.reduce((n, i) => n + f(i), 0) * count;
      const soft = softMeasure(m, one.type, one.shape);
      const area = soft.area * count;
      const { width, height, depth } = one.shape;
      return [
        key,
        {
          name: `${softName(one.type.name)}: ${aboutOf(m, one)}, potah ${m2(area)} m² ${COVER_NOTE}`,
          about: aboutOf(m, one),
          kind: 'upholstery' as const,
          ...{ length: Math.round(width), width: Math.round(height), thickness: Math.round(depth) },
          ...{ count, area: area / 1e6, volume: (soft.volume * count) / 1e9, buttons: sum((i) => i.buttons) },
          ...{ material: materialsOf(m, one), typeId: one.type.id },
        },
      ];
    }),
  );
}
