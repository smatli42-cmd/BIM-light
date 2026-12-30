// Texty razítka místnosti (katalog pohledů: číslo, název, plocha). Které údaje razítko ukazuje a v jakém pořadí,
// říká volba `fields` položky kresby `room.stamp` (stamp-look.ts). Prázdný údaj se vynechá.
import { decimalText } from '../geometry/round.ts';
import { finishText } from '../covering/finish.ts';
import { roomHeights } from '../ceiling/zones.ts';
import type { Model } from '../model/types.ts';
import { STATUS_LABELS } from '../schedule/source-walls.ts';
import type { RoomGeometry } from './geometry.ts';
import { areaText } from './queries.ts';
import type { RoomStampField } from './stamp-fields.ts';
import type { Room } from './types.ts';

export * from './stamp-fields.ts';

const dec = decimalText;
/** Celé milimetry s mezerou po tisících („2 650“). */
const thousands = (mm: number) => String(Math.round(mm)).replace(/\B(?=(\d{3})+$)/g, ' ');
/** Světlá výška (návrh podhledů, rozhodnutí 2): nejmenší, u více výšek rozsah („sv. v. 2 400–2 800“). */
function clearText(model: Model, r: Room, g: RoomGeometry): string {
  const { highest } = roomHeights(model, r);
  const [low, high] = [thousands(g.height), thousands(highest)];
  return `sv. v. ${highest > g.height && high !== low ? `${low}–${high}` : low}`;
}
/** Kóta ±0,000 (m na 3 místa). */
export const levelText = (mm: number) =>
  Math.abs(mm) < 0.5 ? '±0,000' : `${mm > 0 ? '+' : '−'}${dec(Math.abs(mm) / 1000, 3)}`;

/** Obytná a užitková plocha podle kategorie (bez kategorie = užitková). */
export function areaSplit(model: Model, r: Room, area: number) {
  const living = model.roomCategories[r.categoryId ?? '']?.areaKind === 'living';
  return { living: living ? area : 0, utility: living ? 0 : area };
}

const labeled = (label: string, v: string | null) => (v ? `${label}: ${v}` : null);

/** Text jednoho údaje razítka; null = údaj chybí (řádek se vynechá). */
export function stampValue(model: Model, r: Room, g: RoomGeometry, f: RoomStampField): string | null {
  const p = r.props ?? {};
  const split = areaSplit(model, r, g.area);
  const level = (model.storeys[r.storeyId]?.elevation ?? 0) + (r.floorOffset ?? 0);
  const values: Record<RoomStampField, () => string | null> = {
    number: () => r.number,
    name: () => r.name || null,
    area: () => areaText(g.area),
    livingArea: () => (split.living ? `obytná ${areaText(split.living)}` : null),
    utilityArea: () => (split.utility ? `užitková ${areaText(split.utility)}` : null),
    perimeter: () => `O = ${dec(g.perimeter / 1000, 2)} m`,
    height: () => clearText(model, r, g),
    volume: () => `V = ${dec(g.volume / 1e9, 2)} m³`,
    floorLevel: () => levelText(level),
    storey: () => model.storeys[r.storeyId]?.name ?? null,
    category: () => model.roomCategories[r.categoryId ?? '']?.name ?? null,
    status: () => STATUS_LABELS[r.status],
    floorFinish: () => labeled('podlaha', finishText(model, r, 'floorFinish')),
    wallFinish: () => labeled('stěny', finishText(model, r, 'wallFinish')),
    ceilingFinish: () => labeled('strop', finishText(model, r, 'ceilingFinish')),
    occupants: () => (p.occupants !== undefined ? `${p.occupants} os.` : null),
    temperature: () => (p.temperature !== undefined ? `${dec(p.temperature, 0)} °C` : null),
    note: () => p.note || null,
    lowArea: () =>
      g.attic?.lowArea ? `pod ${dec(g.attic.limit / 1000, 2)} m ${areaText(g.attic.lowArea)}` : null,
  };
  return values[f]();
}
