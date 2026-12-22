// Věty a souhrny okna editoru popisek (docs/maketa-editor-popisek.md): sbalená sekce ukazuje hodnoty, ne názvy.
import {
  FIELD_OP_NAMES,
  defaultSpotsOf,
  isClosedShape,
  labelField,
  labelTextHeight,
  labelTypesFor,
  LABEL_SPOTS,
  opNeedsValue,
  rowAsText,
  type DisplaySettings,
  type FieldCondition,
  type LabelShapeKind,
  type LabelTarget,
  type LabelType,
  type LabelUsage,
  type RowPlace,
} from '@bim-light/core';

/** Typy druhu v pořadí seznamu: výchozí první, ostatní podle abecedy (kopie stojí hned za předlohou). */
export function listedTypes(d: DisplaySettings, target: LabelTarget): LabelType[] {
  const spots = LABEL_SPOTS[target];
  const rank = (t: LabelType) => {
    const [first] = defaultSpotsOf(d, t);
    return first ? spots.indexOf(first) : spots.length;
  };
  return labelTypesFor(d, target).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'cs'));
}

/** Číslo s desetinnou čárkou na jedno místo („2,5“, „8“). */
export const num = (v: number): string => String(Math.round(v * 10) / 10).replace('.', ',');

/** Velikost na dvě místa: kroužek stěny má 6,25 mm. */
export const sizeNum = (v: number): string => String(Math.round(v * 100) / 100).replace('.', ',');

const form = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

/** „14 popisek“, „2 popisky“. */
export const labelsCount = (n: number): string => form(n, 'popiska', 'popisky', 'popisek');

/** „v 6 pohledech“, „ve 2 pohledech“, „v 1 pohledu“. */
export const inViews = (n: number): string =>
  `${n >= 2 && n <= 4 ? 've' : 'v'} ${n} ${n === 1 ? 'pohledu' : 'pohledech'}`;

/** „Změna se projeví u 14 popisek v 6 pohledech“. */
export const impactText = (u: LabelUsage): string =>
  `Změna se projeví u ${form(u.count, 'popisky', 'popisek', 'popisek')} ${inViews(u.places.length)}`;

/** Popisky typu celkem, i ty, které styl pohledu teď nekreslí. */
export const usedCount = (u: LabelUsage): number => u.count + u.hidden;

/** „3 popisky styl pohledu teď nekreslí.“ */
export const hiddenText = (n: number): string => `${labelsCount(n)} styl pohledu teď nekreslí.`;

/** „2 popisky nábytku mají typ Text s čarou. Ty se nezmění.“ */
export const otherTypeText = (n: number, plural: string, typeName: string): string =>
  n === 1
    ? `1 popiska ${plural} má typ ${typeName}. Ta se nezmění.`
    : `${labelsCount(n)} ${plural} ${n < 5 ? 'mají' : 'má'} typ ${typeName}. Ty se nezmění.`;

/** „8 mm“, u textu „písmo 2,5 mm“. */
export const sizeMm = (t: LabelType): string =>
  isClosedShape(t.shape.kind) ? `${sizeNum(t.size.mm)} mm` : `písmo ${num(labelTextHeight(t))} mm`;

/** „8 mm na výkrese“. */
export const sizeText = (t: LabelType): string =>
  `${sizeMm(t)}${isClosedShape(t.shape.kind) ? ' na výkrese' : ''}`;

export const SHAPE_NAMES: Readonly<Record<LabelShapeKind, string>> = {
  circle: 'Kolečko',
  ellipse: 'Elipsa',
  rect: 'Rámeček',
  shelf: 'Polička',
  none: 'Jen text',
};

/** Tvar s předložkou: „v kolečku“, „pod kolečkem“, „vedle kolečka“. */
const PLACES: Readonly<Record<string, Readonly<Record<'in' | RowPlace, string>>>> = {
  circle: { in: 'v kolečku', below: 'pod kolečkem', beside: 'vedle kolečka' },
  ellipse: { in: 'v elipse', below: 'pod elipsou', beside: 'vedle elipsy' },
  rect: { in: 'v rámečku', below: 'pod rámečkem', beside: 'vedle rámečku' },
};
export const placeName = (kind: LabelShapeKind, place: 'in' | RowPlace): string =>
  PLACES[kind]?.[place] ?? '';

/** „Označení / Šířka × Hloubka“; pole bez závorek. */
export const rowsSummary = (t: LabelType): string =>
  t.rows.map((r) => rowAsText(t.target, r).replace(/[{}]/g, '').trim() || 'prázdný řádek').join(' / ');

export function shapeSummary(t: LabelType): string {
  const name = SHAPE_NAMES[t.shape.kind].toLocaleLowerCase('cs');
  const line = t.lineAfter ? ` · čára za ${t.lineAfter}. řádkem` : '';
  if (isClosedShape(t.shape.kind)) return `${name} ${sizeNum(t.size.mm)} mm${line}`;
  return `${name} · písmo ${num(labelTextHeight(t))} mm${line}`;
}

/** `axis` = text podél čáry v ose dveří: písmo je u tvaru, výplň nemá (maketa 9). */
export function textSummary(t: LabelType, stylePen: number, axis = false): string {
  const along = axis && t.shape.kind === 'shelf';
  const fill = t.shape.fill === null ? 'bez výplně' : t.shape.fill === 'paper' ? 'barva papíru' : 'výplň';
  return [
    t.text.font ?? 'podle stylu',
    ...(along ? [] : [`${num(labelTextHeight(t))} mm`]),
    `pero ${t.pen ?? stylePen}`,
    along ? 'podél dveří' : fill,
    ...(t.text.bold ? ['tučně'] : []),
  ].join(' · ');
}

export const END_NAMES = { dot: 'Tečka', arrow: 'Šipka', none: 'Nic' } as const;
export function leaderSummary(t: LabelType): string {
  if (t.leader.show === 'off') return 'nikdy';
  const end = t.leader.end === 'none' ? 'bez zakončení' : END_NAMES[t.leader.end].toLocaleLowerCase('cs');
  return `automaticky · ${t.leader.path === 'elbow' ? 'lomená' : 'rovná'} · ${end}`;
}

/** „Šířka je větší než 600“. */
export function conditionText(target: LabelTarget, c: FieldCondition): string {
  const value = opNeedsValue(c.op) ? ` ${c.value ?? ''}` : '';
  return `${labelField(target, c.field)?.label ?? c.field} ${FIELD_OP_NAMES[c.op]}${value}`;
}

/** V seznamu „výchozí · 14 popisek“, „nepoužitý“, „výchozí · teď skryté“ (styl je nekreslí). */
export const typeSub = (isDefault: boolean, u: Pick<LabelUsage, 'count' | 'hidden'>): string =>
  `${isDefault ? 'výchozí · ' : ''}${u.count ? labelsCount(u.count) : u.hidden ? 'teď skryté' : 'nepoužitý'}`;
