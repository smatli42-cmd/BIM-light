// Pole výpisu povrchových úprav místností (rozhodnutí uživatele 2026-12-08, základ 8): zdroj „místnosti“
// dostane skladbu podlahy a nášlapnou vrstvu, sokl, úpravy stěn po zónách i s výjimkami stěn, výšku obkladu,
// kód odstínu, výrobek a upozornění skladba × úprava. Česká DPS: výpis povrchových úprav po místnostech.
import { decimalText } from '../geometry/round.ts';
import { finishWarnings, type FinishWarningCode } from '../covering/finish-check.ts';
import { finishText } from '../covering/finish.ts';
import { floorBuildupText, floorTopText, roomFloor } from '../covering/room-finish.ts';
import type { CoveringType, CoveringZone } from '../covering/types.ts';
import { divisionTypeIds, roomParts } from '../division/room.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { text, type ScheduleField } from './fields.ts';
import type { CellValue } from './types.ts';
import { coveringShade } from '../covering/look.ts';

export const ROOM_FINISH_FIELDS: readonly ScheduleField[] = [
  text('floorBuildup', 'Skladba podlahy'),
  text('floorTop', 'Nášlapná vrstva'),
  text('skirting', 'Sokl'),
  text('wallZones', 'Stěny po zónách'),
  text('tileHeight', 'Výška obkladu'),
  text('shade', 'Odstín'),
  text('product', 'Výrobek'),
  text('finishCheck', 'Upozornění povrchů'),
];

const WARNING_SHORT: Readonly<Record<FinishWarningCode, string>> = {
  'plaster-twice': 'omítka dvakrát',
  'floor-no-slab': 'bez desky podlahy',
  'floor-no-top': 'skladba bez nášlapné vrstvy',
  'floor-material': 'jiný materiál než nášlapná vrstva',
};

const dec = (mm: number) => decimalText(mm / 1000, 2);

/** Všechny zóny místnosti: celá místnost a výjimky stěn. */
const allZoneLists = (r: Room): (readonly CoveringZone[])[] => [
  r.coverings?.wallZones ?? [],
  ...Object.values(r.coverings?.wallOverrides ?? {}),
];

/** Typy úprav použité v místnosti (podlaha, stěny, plochy, strop) bez opakování. */
function usedTypes(m: Model, r: Room): CoveringType[] {
  const c = r.coverings ?? {};
  const ids = [
    c.floor,
    ...allZoneLists(r).flatMap((z) => z.map((x) => x.typeId)),
    ...divisionTypeIds(r),
    c.ceiling,
  ];
  const out = new Map<Id, CoveringType>();
  for (const id of ids) if (id && m.coveringTypes[id]) out.set(id, m.coveringTypes[id]);
  return [...out.values()];
}

/** Sokl: „Sokl z dlažby v. 80 mm“ (výška zóny soklu nad podlahou). */
function skirtingText(m: Model, r: Room): string {
  const out = new Set<string>();
  for (const zones of allZoneLists(r)) {
    let v0 = 0;
    for (const z of zones) {
      const t = z.typeId ? m.coveringTypes[z.typeId] : undefined;
      if (t?.kind === 'skirting') out.add(z.top === null ? t.name : `${t.name} v. ${z.top - v0} mm`);
      v0 = z.top ?? v0;
    }
  }
  return [...out].join(', ');
}

/** Výška obkladu: horní hrany zón a ploch s obkladem („1,50 m“, „1,50–2,10 m“, „do stropu“). */
function tileHeightText(m: Model, r: Room): string {
  const isTiling = (id: Id | null) => (id ? m.coveringTypes[id]?.kind === 'tiling' : false);
  const tops = [
    ...allZoneLists(r).flatMap((z) => z.filter((x) => isTiling(x.typeId)).map((x) => x.top)),
    ...roomParts(m, r)
      .filter((x) => isTiling(x.part.typeId))
      .map((x) => (x.toCeiling ? null : Math.round(x.box.v1))),
  ];
  if (!tops.length) return '';
  const nums = tops.filter((t): t is number => t !== null).sort((a, b) => a - b);
  const toCeiling = tops.includes(null) ? 'do stropu' : '';
  const lo = nums[0];
  const hi = nums[nums.length - 1];
  const range =
    lo === undefined || hi === undefined ? '' : lo === hi ? `${dec(lo)} m` : `${dec(lo)}–${dec(hi)} m`;
  return [range, toCeiling].filter(Boolean).join(', ');
}

/** Úpravy stěn po zónách celé místnosti + typy, které mají jen některé stěny (výjimky, plochy). */
function wallZonesText(m: Model, r: Room): string {
  const base = finishText(m, { ...r, props: { ...r.props, wallFinish: '' } }, 'wallFinish') ?? '';
  const inRoom = new Set((r.coverings?.wallZones ?? []).map((z) => z.typeId));
  const extra = new Set<string>();
  const ids = [
    ...Object.values(r.coverings?.wallOverrides ?? {}).flatMap((z) => z.map((x) => x.typeId)),
    ...divisionTypeIds(r, true),
  ];
  for (const id of ids) if (id && !inRoom.has(id) && m.coveringTypes[id]) extra.add(m.coveringTypes[id].name);
  return [base, extra.size ? `jen některé stěny: ${[...extra].join(', ')}` : ''].filter(Boolean).join('; ');
}

/** Hodnoty polí výpisu povrchových úprav pro jednu místnost. */
export function roomFinishCells(m: Model, r: Room): Record<string, CellValue> {
  const floor = roomFloor(m, r);
  const types = usedTypes(m, r);
  const info = (k: 'shade' | 'product') =>
    types
      .flatMap((t) => {
        const v = k === 'shade' ? coveringShade(m, t) : [t.manufacturer, t.product].filter(Boolean).join(' ');
        return v ? [`${t.name}: ${v}`] : [];
      })
      .join('; ');
  const warnings = [...new Set(finishWarnings(m, r).map((w) => WARNING_SHORT[w.code]))];
  return {
    floorBuildup: floorBuildupText(m, floor),
    floorTop: floorTopText(m, floor),
    skirting: skirtingText(m, r),
    wallZones: wallZonesText(m, r),
    tileHeight: tileHeightText(m, r),
    shade: info('shade'),
    product: info('product'),
    finishCheck: warnings.join(', '),
  };
}
