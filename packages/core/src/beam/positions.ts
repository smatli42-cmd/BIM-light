// Pozice prvků krovu pro tesaře (S4d; česká praxe výkresu krovu – číslo pozice v kroužku u prvku v půdorysu
// i v příčné vazbě a stejné číslo ve výpisu řeziva; Revit Mark / Archicad ID u trámů). Pozice = stejné prvky:
// role, typ (průřez, materiál), délka řeziva zaokrouhlená na 10 mm a stav. Čísluje se 1, 2, 3… v pořadí rolí
// (pozednice, vaznice, sloupky, krokve…), pak průřezu a délky od nejdelší. Nic se neukládá – počítá se
// z modelu (základ 4); výsledek se pamatuje pro tentýž stav modelu (kresba se volá často).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { STATUSES } from '../model/types.ts';
import { beamCutLength, beamSection } from './geometry.ts';
import { profileLabel } from './profile.ts';
import { allBeams } from './queries.ts';
import type { Beam, BeamRole } from './types.ts';

/** Pořadí rolí ve výpisu (od podpor ke krokvím a ztužení). */
const ROLE_ORDER: readonly BeamRole[] = [
  'wallplate',
  'purlin',
  'post',
  'collarBeam',
  'rafter',
  'hip',
  'valley',
  'trimmer',
  'collar',
  'brace',
  'strut',
  'beam',
];

/** Délka řeziva pozice (mm, na 10 mm). */
export const pieceLength = (m: Model, b: Beam): number => Math.round(beamCutLength(m, b) / 10) * 10;

export interface BeamPositions {
  /** Číslo pozice trámu. */
  readonly of: ReadonlyMap<Id, number>;
  /** Počet pozic. */
  readonly count: number;
}

interface Item {
  readonly b: Beam;
  readonly key: string;
  readonly len: number;
}

function sortKey(m: Model, it: Item): (string | number)[] {
  const s = beamSection(m, it.b);
  return [
    ROLE_ORDER.indexOf(it.b.role),
    STATUSES.indexOf(it.b.status),
    profileLabel(s.type?.profile, s.width, s.height),
    s.type?.materialId ?? '',
    -it.len,
  ];
}

const cmp = (a: (string | number)[], b: (string | number)[]) => {
  for (let i = 0; i < a.length; i++) {
    const [x, y] = [a[i] ?? 0, b[i] ?? 0];
    if (x !== y)
      return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
  }
  return 0;
};

function compute(m: Model): BeamPositions {
  const items: Item[] = allBeams(m)
    .filter((b) => b.variant.kind === 'main')
    .map((b) => {
      const len = pieceLength(m, b);
      return { b, len, key: [b.role, b.typeId, len, b.status].join('|') };
    });
  const first = new Map<string, Item>();
  for (const it of items) if (!first.has(it.key)) first.set(it.key, it);
  const order = [...first.values()].sort((a, b) => cmp(sortKey(m, a), sortKey(m, b)));
  const num = new Map(order.map((it, i) => [it.key, i + 1] as const));
  return { of: new Map(items.map((it) => [it.b.id, num.get(it.key) ?? 0] as const)), count: order.length };
}

const cache = new WeakMap<object, { deps: readonly object[]; result: BeamPositions }>();
/** Na čem kromě prvků závisí délka řeziva (typy trámů a střech, skladby, výšky podlaží). */
const depsOf = (m: Model): readonly object[] => [m.beamTypes, m.roofTypes, m.compositions, m.storeys];

/** Pozice všech trámů hlavního modelu (varianty se nečíslují). */
export function beamPositions(m: Model): BeamPositions {
  const deps = depsOf(m);
  const hit = cache.get(m.elements);
  if (hit && hit.deps.every((d, i) => d === deps[i])) return hit.result;
  const result = compute(m);
  cache.set(m.elements, { deps, result });
  return result;
}

/** Pozice jednoho trámu (0 = trám ve variantě). */
export const beamPosition = (m: Model, id: Id): number => beamPositions(m).of.get(id) ?? 0;
