// Zařizovací předměty (docs/navrh-zarizovaci-predmety.md, etapa Z1): druhy v nabídce a stav nástroje – vybraný druh, míry
// před vložením, pootočení a strana, od které se měří. Jen stav rozhraní, jeden na session.
import {
  FRONT,
  sourceKey,
  sourceOf,
  templateFor,
  templateOf,
  TOP_FIXTURES,
  WALL_FIXTURES,
  wallTemplate,
  type AxisSide,
  type FrontSize,
  type ItemParams,
  type ItemTemplateId,
  type Model,
  type ParamSpec,
  type Turn,
} from '@bim-light/core';
import type { FixtureTool } from '../interaction/tools/fixture-tool.ts';
import { bodyParams } from './fixture-outlets.ts';
import { ownParams, type ItemDefaults } from './item-defaults.ts';
import type { Session } from './session.ts';

export interface FixtureKind {
  /** Klíč šablony. */
  readonly template: string;
  /** Jméno druhu na dlaždici (Závěsné, Stojící). */
  readonly name: string;
}
export interface FixtureTile {
  readonly id: string;
  readonly name: string;
  readonly note?: string;
  readonly kinds: readonly FixtureKind[];
}

const one = (template: string, name: string, note?: string): FixtureTile => ({
  ...{ id: template, name, ...(note && { note }) },
  kinds: [{ template, name }],
});

/** Předstěna v nabídce; není předmět, vkládá se do mezery na stěně. */
export const FRONT_KIND = 'wallFront';

const GROUPS: readonly (readonly [string, readonly FixtureTile[]])[] = [
  [
    'Koupelna',
    [
      {
        ...{ id: 'umyvadlo', name: 'Umyvadlo', note: '4 druhy' },
        kinds: [
          { template: 'washbasin', name: 'Závěsné' },
          { template: 'washbasinTop', name: 'Na desku' },
          { template: 'washbasinInset', name: 'Zapuštěné' },
          { template: 'washbasinDouble', name: 'Dvoj\u00adumyvadlo' },
        ],
      },
      {
        ...{ id: 'zachod', name: 'WC', note: '2 druhy' },
        kinds: [
          { template: 'wcWall', name: 'Závěsné' },
          { template: 'wc', name: 'Stojící' },
        ],
      },
      {
        ...{ id: 'bidet', name: 'Bidet' },
        kinds: [
          { template: 'bidetWall', name: 'Závěsný' },
          { template: 'bidet', name: 'Stojící' },
        ],
      },
      {
        ...{ id: 'sprcha', name: 'Sprcha', note: 'žlab, vanička' },
        kinds: [
          { template: 'shower', name: 'Se žlabem' },
          { template: 'showerTray', name: 'S vaničkou' },
          { template: 'showerScreen', name: 'Zástěna' },
        ],
      },
      {
        ...{ id: 'vana', name: 'Vana', note: '3 druhy' },
        kinds: [
          { template: 'bathtub', name: 'Vestavěná' },
          { template: 'bathtubFree', name: 'Volná' },
          { template: 'bathtubCorner', name: 'Rohová' },
        ],
      },
      {
        ...{ id: 'baterie', name: 'Baterie', note: 'na stěnu' },
        kinds: [
          { template: 'tapWall', name: 'Na stěnu' },
          { template: 'tapConcealed', name: 'Pod omítku' },
          { template: 'tapDeck', name: 'Stojánková' },
        ],
      },
    ],
  ],
  [
    'Stěna a teplo',
    [
      one(FRONT_KIND, 'Předstěna', 'vyplní mezeru'),
      {
        ...{ id: 'zebrik', name: 'Žebřík', note: 'i radiátor' },
        kinds: [
          { template: 'towelRadiator', name: 'Žebřík' },
          { template: 'radiator', name: 'Radiátor' },
        ],
      },
    ],
  ],
  [
    'Technika a kuchyň',
    [
      {
        ...{ id: 'pracka', name: 'Pračka', note: 'i sušička' },
        kinds: [
          { template: 'washer', name: 'Pračka' },
          { template: 'dryer', name: 'Sušička' },
        ],
      },
      {
        ...{ id: 'drez', name: 'Dřez', note: 'do desky' },
        kinds: [
          { template: 'kitchenSink', name: 'S odkapem' },
          { template: 'sink', name: 'Jednoduchý' },
        ],
      },
      one('slopSink', 'Výlevka'),
    ],
  ],
];

/** Druhy, které měly nabídky Nábytek a nástroj Předmět už dřív; ostatní se vkládají jen tady. */
const OLDER = ['washbasin', 'washbasinTop', 'wc', 'wcWall', 'bathtub', 'radiator', 'sink', FRONT_KIND];
const ONLY_HERE: readonly string[] = GROUPS.flatMap(([, tiles]) => tiles)
  .flatMap((t) => t.kinds.map((k) => k.template))
  .filter((t) => !OLDER.includes(t));
export const onlyFixtureTool = (template: string): boolean => ONLY_HERE.includes(template);

/** Míry, které při zvolené zástěně a baterii něco mění; ostatní v panelu nejsou. */
const NEEDS: Readonly<Record<string, (p: ItemParams) => boolean>> = {
  door: (p) => p['pane'] === undefined || p['pane'] === 'S dveřmi',
  height: (p) => p['pane'] !== 'Bez',
  axis: (p) => p['tap'] !== 'Bez',
  hand: (p) => p['tap'] !== 'Bez',
  head: (p) => p['tap'] !== 'Bez' && p['shower'] !== 0,
};
export const shownParams = (
  template: string,
  params: readonly ParamSpec[],
  values: ItemParams,
): readonly ParamSpec[] =>
  bodyParams(template, params, values).filter(
    (x) => !onlyFixtureTool(template) || (NEEDS[x.key]?.(values) ?? true),
  );

const inTop = (template: string) => (TOP_FIXTURES as readonly string[]).includes(template);

/** Osazuje se druh do desky nábytku (mísa, dřez, vlastní díl s výřezem), ne ke stěně? */
export function goesInTop(m: Model, template: string): boolean {
  const source = sourceOf(m, template);
  return inTop(template) || (!!source && !wallTemplate(templateFor(m, source)));
}

/** Skupiny nabídky; Vlastní jen když projekt vlastní zařizovací předmět má. */
export function fixtureGroups(m: Model): readonly (readonly [string, readonly FixtureTile[]])[] {
  const own = Object.values(m.itemTemplates)
    .filter((t) => t.function === 'fixture')
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'))
    .map((t) => one(t.id, t.name));
  return own.length ? [...GROUPS, ['Vlastní', own] as const] : GROUPS;
}

/** Druhy, mezi kterými jde předmět přepnout (Závěsné / Stojící). */
export const kindsOf = (template: string): readonly FixtureKind[] =>
  GROUPS.flatMap(([, tiles]) => tiles).find((t) => t.kinds.some((k) => k.template === template))?.kinds ?? [];

/** Druhy, na které jde přepnout vybraný předmět u stěny. */
export const wallKindsOf = (template: string): readonly FixtureKind[] =>
  kindsOf(template).filter((k) => (WALL_FIXTURES as readonly string[]).includes(k.template));

/** Název druhu do panelu („WC závěsné“). */
export const fixtureName = (m: Model, template: string): string => {
  const source = sourceOf(m, template);
  return source ? templateFor(m, source).name : templateOf(template as ItemTemplateId).name;
};

export interface FixtureUi {
  /** Vybraný druh; null = nabídka. */
  readonly template: string | null;
  /** Šablona, míry a osazení nového kusu (stejný tvar jako u nástroje Předmět, ale vlastní). */
  readonly item: ItemDefaults;
  /** Pootočení u stěny Mezerníkem. */
  readonly turn: Turn;
  /** Natočení volně stojícího kusu: naposledy podle stěny. */
  readonly facing: number;
  /** Strana, od které se měří; null = nejbližší doraz. */
  readonly side: AxisSide | null;
  /** Hloubka a výška nové předstěny. */
  readonly front: FrontSize;
}

const states = new WeakMap<Session, FixtureUi>();
const blank = (template: string): ItemDefaults => ({ template, typeId: null, rotation: 0, seating: null });
const INITIAL: FixtureUi = {
  ...{ template: null, item: blank('wcWall'), turn: 0, facing: 0, side: null },
  front: FRONT,
};

export const fixtureUi = (s: Session): FixtureUi => states.get(s) ?? INITIAL;

export function setFixtureUi(s: Session, patch: Partial<FixtureUi>) {
  states.set(s, { ...fixtureUi(s), ...patch });
}

/** Nabídka druhů; nástroj čeká na výběr. */
export function openFixtures(s: Session) {
  setFixtureUi(s, { template: null, turn: 0, side: null });
  if (s.tool.id === 'fixture') s.changed();
  else s.setTool('fixture');
}

/** Klik na druh: drží pod kurzorem s výchozími mírami. */
export function chooseFixture(s: Session, template: string) {
  setFixtureUi(s, { template, item: blank(template), turn: 0, side: null, front: FRONT });
  s.setTool('fixture');
}

/** Vložený předmět: nabídka se vrátí, se Shiftem zůstane tentýž druh v ruce. */
export function fixturePlaced(s: Session, keep: boolean) {
  setFixtureUi(s, { ...(!keep && { template: null }), turn: 0, side: null });
}

/** Nástroj, když je zapnutý. */
export const fixtureTool = (s: Session): FixtureTool | null =>
  s.tool.id === 'fixture' ? (s.tool as FixtureTool) : null;

/** Klíč šablony kusu v projektu. */
export const templateKeyOf = (m: Model, itemId: string): string => {
  const t = m.itemTypes[m.items[itemId]?.typeId ?? ''];
  return t ? sourceKey(t.source) : '';
};

/** Míry kusu změněné před vložením. */
export function setFixtureParams(s: Session, patch: ItemParams) {
  const { item } = fixtureUi(s);
  const params = { ...ownParams(item), ...patch };
  setFixtureUi(s, { item: { ...item, own: { template: item.template, typeId: item.typeId, params } } });
  s.changed();
}

/** Dlaždice nabídky, pod kterou druh patří. */
export const tileOf = (m: Model, template: string): FixtureTile | undefined =>
  fixtureGroups(m)
    .flatMap(([, tiles]) => tiles)
    .find((t) => t.kinds.some((k) => k.template === template));
