// Údaje jednoho základu pro popisku v půdorysu základů (návrh 3.10, maketa V1). Výkaz základů má řádky po částech,
// popiska potřebuje celý kus: označení, rozměr, beton, bednění, výšky, počet stejných patek a zemnicí pásek.
import { earthText } from '../footing/earth.ts';
import { foundation, soleOf, type FootingSolved } from '../footing/foundation.ts';
import { footingGroups } from '../footing/groups.ts';
import { padMain } from '../footing/pads.ts';
import { footingLength, footingQuantities, mainConcrete, round2 } from '../footing/quantities.ts';
import { footingMark } from '../footing/resolve.ts';
import type { Id } from '../ids/index.ts';
import { elevationText } from '../level-dim/value.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleRow } from './types.ts';

const mm = (v: number) => String(Math.round(v));

/** „600 × 500“, u patky šířka × délka × výška. */
function sizeText(s: FootingSolved): { size: string; width: number; height: number } {
  const part = s.pad ? padMain(s.type) : mainConcrete(s);
  const levels = s.segments.flatMap((x) => x.parts.filter((p) => p.part === part).map((p) => p.z1 - p.z0));
  const heights = [...new Set(levels.map(mm))].join('–');
  const pad = part && s.pad?.sizes[part.id];
  if (pad)
    return {
      size: `${mm(pad.width)} × ${mm(pad.length)} × ${mm(s.range.top - s.range.bottom)}`,
      width: pad.width,
      height: s.range.top - s.range.bottom,
    };
  const width = s.widths[part?.id ?? ''] ?? 0;
  return { size: `${mm(width)} × ${heights}`, width, height: Math.max(0, ...levels) };
}

/** „ztracené bednění 300, 2 × 250“. */
function formworkText(s: FootingSolved): string | undefined {
  const p = s.segments[0]?.parts.find((x) => x.part.formwork);
  if (!p) return undefined;
  const { id, module } = p.part;
  const height = p.z1 - p.z0;
  const rows = module ? `${Math.round(height / module)} × ${mm(module)}` : `výška ${mm(height)}`;
  return `ztracené bednění ${mm(s.widths[id] ?? 0)}, ${rows}`;
}

function postsText(m: Model, group: readonly FootingSolved[]): string | undefined {
  const names = [...new Set(group.flatMap((s) => (s.post ? [m.beamTypes[s.post.typeId]?.name ?? ''] : [])))];
  if (!names.length) return undefined;
  const count = group.filter((s) => s.post).length;
  return `${count > 1 ? 'sloupky' : 'sloupek'} ${names.filter(Boolean).join(', ')}`.trim();
}

function rowOf(
  m: Model,
  s: FootingSolved,
  group: readonly FootingSolved[],
  all: readonly FootingSolved[],
): ScheduleRow {
  const f = s.footing;
  const { low, high } = soleOf(s);
  const strip = s.type.earthStrip;
  const outlets = all.some((x) => x.type === s.type && x.footing.earthOutlets?.length);
  const values: Record<string, ScheduleRow[string] | undefined> = {
    mark: footingMark(m, f),
    type: s.type.name,
    element: s.pad ? 'patka' : 'základový pas',
    pieces: s.pad && group.length > 1 ? group.length : undefined,
    posts: s.pad ? postsText(m, group) : undefined,
    ...sizeText(s),
    length: s.pad ? undefined : footingLength(s) / 1000,
    formwork: formworkText(s),
    top: elevationText(s.range.top),
    bottom: low === high ? elevationText(low) : `${elevationText(high)} až ${elevationText(low)}`,
    concreteClass: s.type.concreteClass,
    // „C16/20 – XC2“: do popisu v půdorysu stačí pevnost.
    strength: s.type.concreteClass.split(' – ')[0],
    concrete: round2(footingQuantities(s).concrete),
    earth: strip && !s.pad ? earthText(strip) : undefined,
    earthOutlets: strip && outlets ? 'vývody u svodů' : undefined,
    storey: m.storeys[f.storeyId]?.name ?? '',
    status: STATUS_LABELS[f.status],
    variant: variantLabel(m, f),
  };
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as ScheduleRow;
}

const allRows = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, ScheduleRow> => {
    const all = foundation(m);
    return new Map(
      footingGroups(m, all).flatMap((g) => g.map((s) => [s.footing.id, rowOf(m, s, g, all)] as const)),
    );
  },
);

export const FOOTING_LABEL_SOURCE: ScheduleSourceDef = {
  label: 'Základy',
  fields: [
    text('mark', 'Označení'),
    text('type', 'Typ'),
    text('element', 'Prvek'),
    num('pieces', 'Počet stejných', 'ks', 0),
    text('posts', 'Sloupky'),
    text('size', 'Rozměr'),
    num('width', 'Šířka', 'mm', 0),
    num('height', 'Výška', 'mm', 0),
    num('length', 'Délka', 'm', 2),
    text('formwork', 'Ztracené bednění'),
    text('top', 'Vrch základu'),
    text('bottom', 'Základová spára'),
    text('concreteClass', 'Třída betonu'),
    text('strength', 'Pevnost betonu'),
    num('concrete', 'Beton', 'm³', 2),
    text('earth', 'Zemnicí pásek'),
    text('earthOutlets', 'Vývody pásku'),
    text('storey', 'Podlaží'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  rows: (m) => [...allRows(m).values()],
  values: allRows,
};
