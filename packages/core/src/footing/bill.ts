// Položky výkazu základů (návrh 3.11): každý pas a patka po částech, patky schodiště, základová deska a štěrk pod ní.
// Objemy jsou z těles společného výpočtu (foundation.ts), takže beton v rohu, v T a v průniku s deskou je jednou;
// délka je bez průniku.
import type { Id } from '../ids/index.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { ringLength } from './rings.ts';
import { wallPlace } from './candidates.ts';
import { coverParts } from './cover.ts';
import { earthStripOf, earthText } from './earth.ts';
import { excavations } from './excavation.ts';
import { loftSides, loftVolume, slicedLoft } from './loft.ts';
import { mergedLofts } from './outline.ts';
import { foundation, type FootingBody, type FootingSolved } from './foundation.ts';
import { padMain } from './pads.ts';
import { footingPartQuantities, mainConcrete, round2 } from './quantities.ts';
import { footingMark } from './resolve.ts';
import { stairPadRows } from './bill-stairs.ts';
import { slabCoreThickness, slabsOn, slabVolume } from './summary.ts';
import type { FootingPart } from './types.ts';

/** Přirážka betonu litého přímo do výkopu (nerovné stěny rýhy); vykazuje se zvlášť. */
export const PIT_EXTRA = 0.035;

export interface FoundationBillRow {
  readonly id: Id;
  readonly mark: string;
  readonly element: string;
  readonly storeyId: Id;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly materialId: Id;
  /** Materiál slovem, když v knihovně projektu není (zemnicí pásek). */
  readonly materialName?: string;
  readonly concreteClass: string;
  /** Čistá délka pasu (m); patka a deska ji nemají. */
  readonly length?: number;
  readonly size: string;
  /** Beton, ztracené bednění, bednění boků, podkladní vrstvy a přirážka do výkopu (m³ / m²). */
  readonly concrete?: number;
  readonly formwork?: number;
  readonly sides?: number;
  readonly base?: number;
  readonly pitExtra?: number;
  /** Plocha izolace základu (m²). */
  readonly insulation?: number;
}

const mm = (v: number) => String(Math.round(v));

/** Rozměr ve výkazu: průřez pasu, u patky šířka × délka × výška. */
const sizeOf = (
  s: FootingSolved,
  part: FootingPart,
  width: number,
  heights: readonly [number, number],
): string => {
  const pad = s.pad?.sizes[part.id];
  // Pas s odskoky: nejnižší až nejvyšší úsek.
  const height = [...new Set(heights.map(mm))].join('–');
  return pad ? `${mm(pad.width)} × ${mm(pad.length)} × ${height}` : `${mm(width)} × ${height}`;
};

/** Hlavní betonová část typu (nejširší); ostatní se jmenují podle svého názvu. */
function mainPart(s: FootingSolved): FootingPart | undefined {
  return s.pad ? padMain(s.type) : mainConcrete(s);
}

function elementOf(m: Model, s: FootingSolved, part: FootingPart): string {
  if (part.formwork) return 'ztracené bednění';
  if (part !== mainPart(s)) return part.name.toLocaleLowerCase('cs');
  if (s.pad) return 'základová patka';
  if (!s.wall) return 'základový pas';
  return wallPlace(m, s.wall) === 'střední' ? 'základový pas vnitřní' : 'základový pas obvodový';
}

/**
 * Boky betonu pasů (m²) po tělesech, u zkosení ve skutečném sklonu. Počítá se po výškových pásech přes všechny pasy najednou (různě hluboké
 * se dotýkají jen částí výšky): boky sloučeného obrysu pásu, rozdělené podle objemu těles.
 */
function sideAreas(list: readonly FootingSolved[]): Map<FootingBody, number> {
  const all = list
    .filter((s) => s.type.pour === 'formwork')
    .flatMap((s) => s.bodies.filter((b) => s.concreteParts.has(b.part.id)));
  const zs = [...new Set(all.flatMap((b) => [b.z0, b.z1]))].sort((a, b) => a - b);
  const out = new Map<FootingBody, number>();
  for (const [i, z1] of zs.slice(1).entries()) {
    const z0 = zs[i] ?? z1;
    const bodies = all.filter((b) => b.z0 < z1 && b.z1 > z0);
    const area = mergedLofts(bodies, z0, z1).reduce((t, l) => t + loftSides(l), 0);
    const own = bodies.map((b) => loftVolume(slicedLoft(b, z0, z1)));
    const total = own.reduce((t, v) => t + v, 0) || 1;
    for (const [k, b] of bodies.entries()) {
      const share = (area * ((own[k] ?? 0) / total)) / 1e6;
      out.set(b, (out.get(b) ?? 0) + share);
    }
  }
  return out;
}

function footingRows(
  m: Model,
  s: FootingSolved,
  sides: ReadonlyMap<FootingBody, number>,
): FoundationBillRow[] {
  return footingPartQuantities(s).map(
    ({ part, bodies, volume, width, heights, length }): FoundationBillRow => {
      const isConcrete = s.concreteParts.has(part.id);
      const side = bodies.reduce((t, b) => t + (sides.get(b) ?? 0), 0);
      return {
        id: s.footing.id,
        mark: footingMark(m, s.footing),
        element: elementOf(m, s, part),
        storeyId: s.footing.storeyId,
        status: s.footing.status,
        variant: s.footing.variant,
        materialId: part.materialId,
        concreteClass: part.formwork
          ? `zálivka ${s.type.concreteClass}`
          : isConcrete
            ? s.type.concreteClass
            : '',
        ...(!s.pad && { length }),
        size: sizeOf(s, part, width, heights),
        ...(isConcrete && { concrete: volume, ...(side && { sides: side }) }),
        ...(isConcrete && s.type.pour === 'pit' && { pitExtra: volume * PIT_EXTRA }),
        ...(part.formwork && { formwork: (volume * 1000) / (width || 1) }),
        ...(!isConcrete && !part.formwork && { base: volume }),
      };
    },
  );
}

/** Izolace základu po vrstvách a zemnicí pásek. */
function extraRows(m: Model, s: FootingSolved): FoundationBillRow[] {
  const { id, storeyId, status, variant } = s.footing;
  const own = { id, mark: footingMark(m, s.footing), storeyId, status, variant, concreteClass: '' };
  const cover = coverParts(s.type).flatMap((part, i): FoundationBillRow[] => {
    const thickness = s.type.cover?.[i]?.thickness ?? 1;
    const area = s.cover.filter((b) => b.part === part).reduce((t, b) => t + loftVolume(b) / thickness, 0);
    const size = `tl. ${mm(thickness)}`;
    return area
      ? [{ ...own, element: 'izolace základu', materialId: part.materialId, size, insulation: area / 1e6 }]
      : [];
  });
  const earth = earthStripOf(m, s);
  if (!earth) return cover;
  const { strip, length } = earth;
  const size = `${mm(strip.width)} × ${mm(strip.thickness)}`;
  return [
    ...cover,
    {
      ...own,
      element: `zemnicí pásek ${earthText(strip)}`,
      materialId: '',
      materialName: strip.name,
      size,
      length,
    },
  ];
}

function slabRows(m: Model, list: readonly FootingSolved[]): FoundationBillRow[] {
  const pits = excavations(m).filter((e) => e.kind === 'pit');
  return slabsOn(m, list).flatMap((slab) => {
    const type = m.slabTypes[slab.typeId];
    const layers = m.compositions[type?.compositionId ?? '']?.layers ?? [];
    const core = slabCoreThickness(m, slab);
    const rings = [slab.outline, ...(slab.holes ?? [])].reduce((t, r) => t + ringLength(r), 0);
    const own = {
      id: slab.id,
      mark: type?.mark ?? '',
      storeyId: slab.storeyId,
      status: slab.status,
      variant: slab.variant,
      concreteClass: '',
    };
    const below = pits.find((e) => e.sourceIds.includes(slab.id))?.layers ?? [];
    return [
      {
        ...own,
        element: 'základová deska',
        materialId: layers.find((l) => l.function === 'core')?.materialId ?? '',
        size: `tl. ${mm(core)}`,
        concrete: slabVolume(m, slab),
        sides: (rings * core) / 1e6,
      },
      ...below.map((l) => ({
        ...own,
        element: `${(m.materials[l.materialId]?.name ?? 'vrstva').toLocaleLowerCase('cs')} pod deskou`,
        materialId: l.materialId,
        size: `tl. ${mm(l.thickness)}`,
        base: l.volume,
      })),
    ];
  });
}

const SUMS = ['length', 'concrete', 'formwork', 'sides', 'base', 'pitExtra', 'insulation'] as const;

/**
 * Zaokrouhlení na dvě místa tak, aby součet řádků téže značky dal přesně zaokrouhlený celek (14,78 m³ jako okno Založit
 * pod stěnami), ne součet pěti chyb zaokrouhlení.
 */
function apportioned(rows: readonly FoundationBillRow[]): FoundationBillRow[] {
  const run = new Map<string, number>();
  return rows.map((r) => {
    const out: Record<string, number> = {};
    for (const k of SUMS) {
      const v = r[k];
      if (v === undefined) continue;
      const key = `${r.mark}|${k}|${k === 'length' ? r.element : ''}`;
      const before = run.get(key) ?? 0;
      run.set(key, before + v);
      out[k] = round2(round2(before + v) - round2(before));
    }
    return { ...r, ...out };
  });
}

/** Řádky výkazu základů, které projdou filtrem. */
export function foundationBill(
  m: Model,
  pass: (x: Pick<FoundationBillRow, 'id' | 'storeyId' | 'status' | 'variant'>) => boolean,
): FoundationBillRow[] {
  const list = foundation(m).filter((s) => pass(s.footing));
  // Bouraný a nový základ na stejném místě se nedotýkají – každý má své boky.
  const gone = (s: FootingSolved) => s.footing.status === 'demolished';
  const sides = new Map([...sideAreas(list.filter((s) => !gone(s))), ...sideAreas(list.filter(gone))]);
  return apportioned([
    ...list.flatMap((s) => footingRows(m, s, sides)),
    ...list.flatMap((s) => extraRows(m, s)),
    ...stairPadRows(m).filter(pass),
    ...slabRows(m, list).filter(pass),
  ]);
}
