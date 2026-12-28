// Zařízení v podhledu (návrh podhledů P7, maketa): bodovka, liniové a závěsné svítidlo, výustka, revizní dvířka a hlásič.
// Je to elektro prvek s příznakem `inCeiling`, takže svítidlo je na výkrese elektro totéž a není v projektu dvakrát.
// Typy, které knihovna elektra nemá, se do projektu doplní při prvním použití.
import { ELECTRO_GROUP_IDS as G } from '../electro/groups.ts';
import { electroTypeId } from '../electro/library-item.ts';
import { ELECTRO_LIBRARY } from '../electro/library.ts';
import { typeFromLibrary, type ElectroLibraryItem } from '../electro/library-item.ts';
import type { ElectroType, FixtureBody } from '../electro/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export type FixtureKind = 'spot' | 'linear' | 'pendant' | 'vent' | 'access' | 'smoke';
export const FIXTURE_KINDS: readonly FixtureKind[] = ['spot', 'linear', 'pendant', 'vent', 'access', 'smoke'];

export const FIXTURE_LIBRARY_ID = 'podhled-zarizeni';

/** Bodovka: v elektru stejná značka jako přisazené svítidlo, jen menší (kruh s křížem). */
const SPOT: ElectroLibraryItem = {
  ...{ key: 'ceiling-spot', name: 'Bodovka', description: 'Svítidlo zapuštěné v podhledu (bodovka)' },
  ...{ family: 'light', groupId: G.lighting, ifcClass: 'IfcLightFixture', predefinedType: 'POINTSOURCE' },
  ...{ mount: 'ceiling', defaultHeight: null },
  symbol: {
    kind: 'shapes',
    shapes: [
      { kind: 'circle', center: { x: 0, y: 0 }, r: 0.3 },
      {
        kind: 'line',
        points: [
          { x: -0.21, y: -0.21 },
          { x: 0.21, y: 0.21 },
        ],
      },
      {
        kind: 'line',
        points: [
          { x: -0.21, y: 0.21 },
          { x: 0.21, y: -0.21 },
        ],
      },
    ],
  },
};

const plain = (
  key: string,
  name: string,
  description: string,
  ifcClass: string,
  predefinedType: string,
): ElectroLibraryItem => ({
  ...{ key, name, description, ifcClass, predefinedType },
  // Skupina legendy je povinná; druh `ceiling` se v legendě elektra neukazuje.
  ...{ family: 'ceiling', groupId: G.control, mount: 'ceiling', defaultHeight: null },
  symbol: { kind: 'shapes', shapes: [] },
});

const OWN: readonly ElectroLibraryItem[] = [
  SPOT,
  plain('ceiling-vent', 'Výustka', 'Štěrbinová výustka v podhledu', 'IfcAirTerminal', 'DIFFUSER'),
  plain('ceiling-access', 'Revizní dvířka', 'Revizní dvířka v podhledu', 'IfcDoor', 'TRAPDOOR'),
];

/** Klíč typu v knihovně, míry nového kusu a tvar. */
const KINDS: Readonly<Record<FixtureKind, { readonly key: string; readonly body: FixtureBody }>> = {
  spot: {
    key: 'ceiling-spot',
    body: { round: true, width: 90, depth: 90, height: 5, rim: 7.5, recess: 60, sign: 'cross', light: true },
  },
  linear: {
    key: 'lamp-linear',
    body: { width: 1500, depth: 60, height: 3, rim: 5, recess: 60, light: true },
  },
  pendant: {
    key: 'lamp-pendant',
    body: { round: true, width: 300, depth: 300, height: 200, hang: 900, sign: 'dot', light: true },
  },
  vent: {
    key: 'ceiling-vent',
    body: { width: 1200, depth: 100, height: 3, rim: 10, recess: 80, sign: 'slots' },
  },
  access: {
    key: 'ceiling-access',
    body: { width: 400, depth: 400, height: 0, rim: 0, recess: 12.5, sign: 'panel' },
  },
  smoke: { key: 'smoke', body: { round: true, width: 110, depth: 110, height: 45, sign: 'letter' } },
};

/** Stropní prvek elektra bez vlastního tvaru (svítidlo přisazené, detektor CO…). */
const SURFACE: FixtureBody = { round: true, width: 250, depth: 250, height: 80, sign: 'cross', light: true };
const DEVICE: FixtureBody = { round: true, width: 110, depth: 110, height: 40, sign: 'dot' };

const BY_KEY = new Map(FIXTURE_KINDS.map((k) => [KINDS[k].key, k]));

/** Druh zařízení podle typu; null = jiný stropní prvek převzatý z elektra. */
export const fixtureKindOf = (t: ElectroType): FixtureKind | null =>
  BY_KEY.get(t.source?.itemId ?? '') ?? null;

/** Tvar typu: vlastní, jinak z knihovny podle původu. */
export function typeBody(t: ElectroType): FixtureBody {
  const kind = fixtureKindOf(t);
  if (t.body) return t.body;
  if (kind) return KINDS[kind].body;
  return t.family === 'light' ? SURFACE : DEVICE;
}

/** Délka nového liniového svítidla; typ v elektru má kratší. */
export const kindLength = (k: FixtureKind): number | undefined =>
  k === 'linear' ? KINDS.linear.body.width : undefined;

const libraryItem = (key: string): ElectroLibraryItem | undefined =>
  OWN.find((i) => i.key === key) ?? ELECTRO_LIBRARY.find((i) => i.key === key);

/** Typ druhu v projektu; chybí-li (nová zařízení, smazaný typ), doplní se z knihovny. */
export function ensureFixtureType(m: Model, kind: FixtureKind): { model: Model; type: ElectroType } {
  const { key } = KINDS[kind];
  const known =
    m.electroTypes[electroTypeId(key)] ?? Object.values(m.electroTypes).find((t) => t.source?.itemId === key);
  if (known) return { model: m, type: known };
  const item = libraryItem(key);
  if (!item) throw new Error(`Knihovna nemá zařízení ${key}`);
  const made = typeFromLibrary(item);
  const own = OWN.includes(item);
  const type: ElectroType = {
    ...made,
    ...(own && { source: { libraryId: FIXTURE_LIBRARY_ID, itemId: key, version: 1 } }),
  };
  return { model: { ...m, electroTypes: { ...m.electroTypes, [type.id]: type } }, type };
}

/** Patří typ do výkresu, legendy a palety elektra? Výustka a dvířka ne. */
export const isElectroType = (m: Model, typeId: Id): boolean => m.electroTypes[typeId]?.family !== 'ceiling';
