// Legenda elektro z modelu (navrh-jednotny-predmet J4; základ 8 – výkaz a legenda jeden mechanismus): přístroje
// jsou elektro prvky na stěně / stropě i předměty v nábytku s elektro typem (blok zásuvek v desce stolu).
// Jeden předmět = jeden kus (Rozhodl Code 4), elektro prvek pro něj nevzniká – nic se nepočítá dvakrát.
// Sloupec „Umístění“ (doplnění uživatele 2026-12-19): stěna / strop / volně / nábytek + označení kusu nábytku.
import { faceFrame } from '../item/face-frame.ts';
import { typeElectroTypeId } from '../item/functions.ts';
import { itemShape } from '../item/frame.ts';
import { faceOf, type FaceHost } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { LEGEND_ROWS } from './legend-order.ts';
import { electroHeight, electroTypeOf } from './place.ts';
import type { ElectroElement } from './types.ts';

export type DeviceLocation = 'stěna' | 'strop' | 'volně' | 'nábytek';

/** Jeden přístroj legendy: elektro prvek, nebo předmět s elektro typem. */
export interface LegendDevice {
  readonly id: Id;
  readonly source: 'electro' | 'item';
  readonly storeyId: Id;
  readonly status: Status;
  readonly main: boolean;
  readonly typeId: Id;
  /** Výška osy / líce nad podlažím (mm); null = strop. */
  readonly height: number | null;
  readonly location: DeviceLocation;
  /** Označení kusu nábytku (skříň, deska), jen u umístění „nábytek“. */
  readonly piece: string | null;
}

function electroDevice(m: Model, el: ElectroElement): LegendDevice {
  const h = electroHeight(m, el);
  const location: DeviceLocation = el.host.kind === 'wall' ? 'stěna' : h === null ? 'strop' : 'volně';
  return {
    id: el.id,
    source: 'electro',
    storeyId: el.storeyId,
    status: el.status,
    main: el.variant.kind === 'main',
    typeId: el.typeId,
    height: h,
    location,
    piece: null,
  };
}

/** Označení kusu nábytku, na kterém předmět je (skříň, jinak pracovní deska). */
function pieceMark(m: Model, h: FaceHost): string {
  if ('board' in h) return m.cabinets?.[h.board[0]]?.mark ?? '';
  if ('wall' in h) return '';
  if ('behind' in h) return m.cabinets?.[h.behind]?.mark ?? '';
  const c = h.cabinet ? m.cabinets?.[h.cabinet]?.mark : undefined;
  return c ?? m.worktops?.[h.worktop]?.mark ?? '';
}

/** Výška přístroje v nábytku: horní líc plochy (blok v desce stolu = výška desky), jinak horní hrana kusu. */
export function itemDeviceHeight(m: Model, it: Item): number {
  const f = faceOf(it);
  if (f?.side === 'top') {
    const fr = faceFrame(m, f.host, 'top');
    if (fr) return fr.z0 - (m.storeys[fr.storeyId]?.elevation ?? 0);
  }
  return it.elevation + (itemShape(m, it)?.height ?? 0);
}

function itemDevice(m: Model, it: Item, typeId: Id): LegendDevice {
  const f = faceOf(it);
  return {
    id: it.id,
    source: 'item',
    storeyId: it.storeyId,
    status: it.status,
    main: it.variant.kind === 'main',
    typeId,
    height: Math.round(itemDeviceHeight(m, it)),
    location: f ? 'nábytek' : 'volně',
    piece: f ? pieceMark(m, f.host) || null : null,
  };
}

/** Elektro typ předmětu (J4): typ předmětu s funkcí s elektro značkou a existujícím elektro typem. */
export const itemElectroTypeId = (m: Model, it: Item): Id | null =>
  typeElectroTypeId(m.itemTypes[it.typeId], m.electroTypes);

/** Všechny přístroje modelu pro legendu (elektro prvky + předměty s elektro typem). */
export function legendDevices(m: Model): LegendDevice[] {
  const els = Object.values(m.electroElements ?? {}).flatMap((el) =>
    // Výustka a dvířka v podhledu elektro nejsou, vypisuje je výkaz podhledů (podhledy P7).
    (electroTypeOf(m, el)?.family ?? 'ceiling') === 'ceiling' ? [] : [electroDevice(m, el)],
  );
  const items = Object.values(m.items ?? {}).flatMap((it) => {
    const t = itemElectroTypeId(m, it);
    return t ? [itemDevice(m, it, t)] : [];
  });
  return [...els, ...items];
}

/** Řádek legendy: skupina × typ; výšky, umístění a kusy nábytku sloučené (jeden řádek = jeden symbol). */
export interface LegendRow {
  readonly groupId: Id;
  readonly group: string;
  readonly typeId: Id;
  readonly description: string;
  /** Odlišné výšky vzestupně „300 / 750“; strop = „strop“. */
  readonly heights: string;
  /** Umístění „stěna, nábytek (S01, S02)“ – v pořadí stěna, strop, volně, nábytek. */
  readonly location: string;
  readonly locations: readonly DeviceLocation[];
  /** Počet kusů v nábytku (zbytek je mimo nábytek). */
  readonly inFurniture: number;
  readonly count: number;
  /** Pořadí řádku (skupina, pak pořadí legendy uživatele). */
  readonly order: number;
}

const LEGEND_INDEX = new Map(LEGEND_ROWS.map(([k], i) => [k, i]));
const LOCATION_ORDER: readonly DeviceLocation[] = ['stěna', 'strop', 'volně', 'nábytek'];

function rowOrder(m: Model, typeId: Id): number {
  const t = m.electroTypes[typeId];
  const g = m.electroGroups[t?.groupId ?? '']?.order ?? 99;
  return g * 10000 + (LEGEND_INDEX.get(t?.source?.itemId ?? '') ?? 9999);
}

function locationText(ds: readonly LegendDevice[], locations: readonly DeviceLocation[]): string {
  return locations
    .map((l) => {
      if (l !== 'nábytek') return l;
      const pieces = [...new Set(ds.flatMap((d) => (d.piece ? [d.piece] : [])))].sort();
      return pieces.length ? `nábytek (${pieces.join(', ')})` : l;
    })
    .join(', ');
}

const heightText = (hs: readonly (number | null)[]): string =>
  [...new Set(hs)]
    .sort((a, b) => (a ?? Infinity) - (b ?? Infinity))
    .map((h) => (h === null ? 'strop' : String(h)))
    .join(' / ');

/** Řádky legendy z přístrojů (už vyfiltrovaných), seřazené podle skupiny a legendy. */
export function legendRows(m: Model, devices: readonly LegendDevice[]): LegendRow[] {
  const by = new Map<string, LegendDevice[]>();
  for (const d of devices) {
    by.set(d.typeId, [...(by.get(d.typeId) ?? []), d]);
  }
  return [...by.entries()]
    .map(([typeId, ds]): LegendRow => {
      const t = m.electroTypes[typeId];
      const g = m.electroGroups[t?.groupId ?? ''];
      const locations = LOCATION_ORDER.filter((l) => ds.some((d) => d.location === l));
      return {
        groupId: g?.id ?? '',
        group: g?.name ?? '',
        typeId,
        description: t?.description ?? t?.name ?? '?',
        heights: heightText(ds.map((d) => d.height)),
        location: locationText(ds, locations),
        locations,
        inFurniture: ds.filter((d) => d.location === 'nábytek').length,
        count: ds.length,
        order: rowOrder(m, typeId),
      };
    })
    .sort((a, b) => a.order - b.order);
}
