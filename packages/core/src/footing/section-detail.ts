// Základ v řezu (návrh základů Z4, maketa R1): co řez patou stěny protíná, po řádcích od stěny k zásypu. Hodnoty jsou
// z modelu (stěna, desky, pas), plochy v souřadnicích řezu slouží ke zvýraznění vrstvy.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { labelValues } from '../label/fields.ts';
import type { Material } from '../material/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { elevationText } from '../level-dim/value.ts';
import { slabCut, wallCut, type CutPiece } from '../section/cut.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { Slab } from '../slab/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { coverParts } from './cover.ts';
import { earthCutShapes } from './draw-marks.ts';
import { earthStripOf, earthText } from './earth.ts';
import { footingMark } from './resolve.ts';
import { footingCut, sectionFootings } from './section.ts';
import type { FootingSolved } from './foundation.ts';

export interface FootingDetailRow {
  /** Stálý klíč řádku: wall, floor, membrane, slab, base, cover, formwork, footing, earth, backfill. */
  readonly key: string;
  readonly label: string;
  readonly value: string;
  /** Plochy vrstvy v řezu (u, výška). */
  readonly shapes: readonly PlanePolygon[];
}

export interface FootingDetail {
  /** „pas Z1, deska ZD1“. */
  readonly title: string;
  readonly footingId: Id;
  readonly rows: readonly FootingDetailRow[];
}

const mm = (v: number) => String(Math.round(v));
const shapesOf = (pieces: readonly CutPiece[]) => pieces.flatMap((p) => p.shapes);
const isMembrane = (x: Material | undefined) => x?.joinLevelId === 'join-membrane';
const lastWord = (s: string) => s.trim().split(/\s+/).at(-1) ?? '';
const firstWord = (s: string) => (s.trim().split(/\s+/)[0] ?? '').toLocaleLowerCase('cs');
const sum = (list: readonly { readonly thickness: number }[]) => list.reduce((t, l) => t + l.thickness, 0);

interface Cut {
  readonly m: Model;
  readonly s: FootingSolved;
  readonly wall: readonly CutPiece[];
  readonly slabs: readonly { readonly slab: Slab; readonly pieces: readonly CutPiece[] }[];
  readonly own: readonly CutPiece[];
  readonly strip: readonly PlanePolygon[];
}

const row = (key: string, label: string, value: string, pieces: readonly CutPiece[]): FootingDetailRow[] => [
  { key, label, value, shapes: shapesOf(pieces) },
];

function wallRow({ m, s, wall }: Cut): FootingDetailRow[] {
  const layers = s.wall && m.wallTypes[s.wall.typeId]?.bands.at(-1)?.layers;
  if (!layers || !wall.length) return [];
  const core = layers.filter((l) => l.function === 'core');
  const name = firstWord(m.materials[core[0]?.materialId ?? '']?.name ?? 'jádro');
  return row('wall', 'Stěna', `${mm(sum(layers))}, ${name} ${mm(sum(core))}`, wall);
}

const layersOf = (m: Model, slab: Slab) =>
  m.compositions[m.slabTypes[slab.typeId]?.compositionId ?? '']?.layers ?? [];
const markOf = (m: Model, slab: Slab) => m.slabTypes[slab.typeId]?.mark ?? '';

function floorRow({ m, slabs }: Cut): FootingDetailRow[] {
  return slabs
    .filter((x) => x.slab.slabFunction === 'floor')
    .slice(0, 1)
    .flatMap(({ slab, pieces }) =>
      row('floor', 'Podlaha', `${markOf(m, slab)}, ${mm(sum(layersOf(m, slab)))} mm`, pieces),
    );
}

/** Hydroizolace: u desky, na soklu (jak vysoko) a na boku základu. */
function membraneRow({ m, slabs, wall, own }: Cut): FootingDetailRow[] {
  const of = (list: readonly CutPiece[]) => list.filter((p) => isMembrane(m.materials[p.materialId]));
  const [slab, up, side] = [of(slabs.flatMap((x) => x.pieces)), of(wall), of(own)];
  const tops = up.flatMap((p) => p.shapes.flatMap((q) => q.outer.map((v) => v.y)));
  const where = [
    slab.length ? 'u desky' : '',
    tops.length ? `sokl ${elevationText(Math.max(...tops))}` : '',
    side.length && !tops.length ? 'na základu' : '',
  ].filter(Boolean);
  return where.length ? row('membrane', 'Hydroizolace', where.join(', '), [...slab, ...up, ...side]) : [];
}

function slabRows({ m, slabs }: Cut): FootingDetailRow[] {
  const base = slabs.find((x) => x.slab.slabFunction === 'base' || x.slab.slabFunction === 'structure');
  if (!base) return [];
  const layers = layersOf(m, base.slab);
  const core = layers.findIndex((l) => l.function === 'core');
  const name = (i: number) => m.materials[layers[i]?.materialId ?? '']?.name ?? '';
  const at = (i: number) => base.pieces.filter((p) => p.layer === i);
  const under = layers
    .slice(0, Math.max(0, core))
    .map((_, i) => i)
    .reverse();
  return [
    ...(core < 0
      ? []
      : row(
          'slab',
          `Deska ${markOf(m, base.slab)}`,
          `${mm(layers[core]?.thickness ?? 0)}, ${firstWord(name(core))}`,
          at(core),
        )),
    ...under.flatMap((i) => row('base', name(i), mm(layers[i]?.thickness ?? 0), at(i))),
  ];
}

function footingRows({ m, s, own, wall, strip }: Cut): FootingDetailRow[] {
  const cover = coverParts(s.type).filter((p) => !isMembrane(m.materials[p.materialId]));
  // Sokl stěny ze stejného materiálu na izolaci navazuje, zvýrazní se s ní.
  const covered = own.filter((p) => !p.core && cover.some((c) => c.materialId === p.materialId));
  const plinth = wall.filter((p) => cover.some((c) => c.materialId === p.materialId));
  const formwork = s.type.parts.find((p) => p.formwork);
  const values = labelValues(m, 'footing', s.footing.id) ?? {};
  const blocks = String(values['formwork'] ?? '').replace(/^\D+/, '');
  const text = (key: string) => String(values[key] ?? '');
  const body = own.filter((p) => p.core && p.materialId !== formwork?.materialId);
  const insulation = cover.map((c) => {
    const thickness = s.type.cover?.find((l) => l.id === c.id)?.thickness ?? 0;
    return `${lastWord(m.materials[c.materialId]?.name ?? '')} ${mm(thickness)}`;
  });
  const earth = earthStripOf(m, s);
  return [
    ...(covered.length ? row('cover', 'Izolace soklu', insulation.join(', '), [...covered, ...plinth]) : []),
    ...(formwork && blocks
      ? row(
          'formwork',
          'Ztracené bednění',
          blocks,
          own.filter((p) => p.core && p.materialId === formwork.materialId),
        )
      : []),
    ...row('footing', s.pad ? 'Patka' : 'Pas', `${text('size')}, ${text('strength')}`, body),
    ...(earth ? [{ key: 'earth', label: 'Zemnič', value: earthText(earth.strip), shapes: strip }] : []),
  ];
}

/** Základ, který řez protíná (pas pod stěnou má přednost), a skladba kolem něj; null = řez základem nevede. */
export const footingDetail = modelMemo(
  (sectionId: Id) => sectionId,
  (m: Model, sectionId: Id): FootingDetail | null => {
    const view: Section | undefined = m.sections[sectionId];
    if (!view || view.kind !== 'section') return null;
    const f = effectiveFrame(m.sectionPresets, view);
    const hits = sectionFootings(m, view)
      .map(({ s }) => ({ s, own: footingCut(s, f, view.range) }))
      .filter((x) => x.own.length);
    const hit = hits.find((x) => x.s.wall) ?? hits[0];
    if (!hit) return null;
    const { s, own } = hit;
    const low = s.wall ? wallHeight(m, s.wall).bottom : s.range.top;
    const us = shapesOf(own).flatMap((p) => p.outer.map((q) => q.x));
    const [u0, u1] = [Math.min(...us) - 1, Math.max(...us) + 1];
    // Jen desky, které se základu v řezu dotýkají a leží u paty stěny.
    const near = (p: CutPiece) =>
      p.shapes.some((q) =>
        q.outer.some((v, i) => {
          const w = q.outer[(i + 1) % q.outer.length] ?? v;
          return Math.min(v.x, w.x) < u1 && Math.max(v.x, w.x) > u0 && Math.abs(v.y - low) < 1000;
        }),
      );
    const slabs = Object.values(m.elements).flatMap((e) => {
      if (e.category !== 'slab' || e.variant.kind !== 'main') return [];
      const pieces = slabCut(m, e, f, view.range);
      return pieces.some(near) ? [{ slab: e, pieces }] : [];
    });
    const cut: Cut = {
      m,
      s,
      own,
      slabs,
      strip: earthCutShapes(m, view, s, f),
      wall: s.wall ? wallCut(m, s.wall, f, view.range) : [],
    };
    const slab = slabRows(cut);
    const deck = slab.find((r) => r.key === 'slab');
    return {
      title: [
        `${s.pad ? 'patka' : 'pas'} ${footingMark(m, s.footing)}`,
        ...(deck ? [deck.label.replace('Deska', 'deska')] : []),
      ].join(', '),
      footingId: s.footing.id,
      rows: [
        ...wallRow(cut),
        ...floorRow(cut),
        ...membraneRow(cut),
        ...slab,
        ...footingRows(cut),
        { key: 'backfill', label: 'Zásyp', value: 'jen v kresbě', shapes: [] },
      ],
    };
  },
  4,
);
