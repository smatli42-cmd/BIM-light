// Zařizovací předmět u stěny (docs/navrh-zarizovaci-predmety.md kap. 6, etapa Z1): které šablony se uchycují zády na
// líc stěny a od čeho se u nich měří. Mísa na desku a dřez se osazují do desky (item/seating), sem nepatří.
import { itemTemplateOf } from '../item/frame.ts';
import { builtinOf } from '../item/template-for.ts';
import type { ItemTemplate } from '../item/templates/spec.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';

/** Vestavěné šablony, které stojí nebo visí zády ke stěně. */
export const WALL_FIXTURES = [
  ...(['washbasin', 'wc', 'wcWall', 'bathtub', 'radiator'] as const),
  ...(['shower', 'showerTray', 'showerScreen', 'tapWall', 'tapConcealed'] as const),
  ...(['washbasinDouble', 'bidetWall', 'bidet', 'bathtubFree', 'bathtubCorner'] as const),
  ...(['slopSink', 'washer', 'dryer', 'towelRadiator'] as const),
] as const;
/** Vestavěné šablony, které leží v desce nábytku. */
export const TOP_FIXTURES = ['washbasinTop', 'washbasinInset', 'sink', 'kitchenSink', 'tapDeck'] as const;
const BATHS = ['bathtub', 'bathtubFree', 'bathtubCorner'];
/** Od vany, sprchy, zástěny a pračky se měří k hraně. */
const BY_EDGE = [...BATHS, 'shower', 'showerTray', 'showerScreen', 'washer', 'dryer'];

const has = (list: readonly string[], id: string) => list.includes(id);

/** Vlastní zařizovací předmět z projektu, který smí stát volně nebo na svislé ploše. */
const ownFixture = (t: ItemTemplate): boolean =>
  !!t.custom &&
  t.function === 'fixture' &&
  !t.panel &&
  !t.front &&
  !t.part &&
  !t.seating &&
  (t.mounts ?? ['free']).some((k) => k === 'free' || k === 'faceSide');

/** Uchycuje se předmět této šablony na stěnu? */
export const wallTemplate = (t: ItemTemplate | undefined): boolean =>
  !!t && (t.custom ? ownFixture(t) : has(WALL_FIXTURES, t.id));

export const isWallFixture = (m: Model, it: Item): boolean => wallTemplate(itemTemplateOf(m, it));

/** Zařizovací předmět vůbec (i mísa a dřez v desce). */
export const isFixture = (m: Model, it: Item): boolean => {
  const t = itemTemplateOf(m, it);
  return wallTemplate(t) || (!!t && !t.custom && has(TOP_FIXTURES, t.id));
};

/** Předmět v desce nábytku (mísa, dřez, stojánková baterie): u stěny stojí deska, ne on. */
export const inWorktop = (m: Model, it: Item): boolean => {
  const t = itemTemplateOf(m, it);
  return !!t && !t.custom && has(TOP_FIXTURES, t.id);
};

const keyOf = (m: Model, it: Item) => builtinOf(m.itemTypes?.[it.typeId]?.source) ?? '';

/** Sprchový kout: stojí v rohu a zabírá celou svou plochu. */
export const isShower = (m: Model, it: Item): boolean => has(['shower', 'showerTray'], keyOf(m, it));
/** Sprcha a rohová vana mají svůj roh vlevo vzadu, v pravém rohu místnosti se zrcadlí. */
export const isCornerItem = (m: Model, it: Item): boolean =>
  isShower(m, it) || keyOf(m, it) === 'bathtubCorner';
/** Dvě mísy vedle sebe: má dvě osy. */
export const isDouble = (m: Model, it: Item): boolean => keyOf(m, it) === 'washbasinDouble';
/** Dřez s odkapem: osa vany není uprostřed kusu. */
export const isDrainerSink = (m: Model, it: Item): boolean => keyOf(m, it) === 'kitchenSink';
/** Drží se rohu po změně šířky (vana, sprcha, pračka)? Zástěna ne: sklo nestojí v rohu, ale na kraji koutu. */
export const keepsCorner = (m: Model, it: Item): boolean =>
  has(BY_EDGE, keyOf(m, it)) && keyOf(m, it) !== 'showerScreen';
/** Sklo sprchy u kraje kusu: samostatná zástěna, nebo kout, který ji má. */
export const hasScreen = (m: Model, it: Item): boolean =>
  isScreen(m, it) || (isShower(m, it) && it.params['pane'] !== 'Bez');
/** Samostatná zástěna: sklo kolmo ke stěně. */
export const isScreen = (m: Model, it: Item): boolean => keyOf(m, it) === 'showerScreen';
/** Baterie na stěně: visí nad vanou, umyvadlem i ve sprše a místo u stěny nezabírá. */
export const isWallTap = (m: Model, it: Item): boolean => has(['tapWall', 'tapConcealed'], keyOf(m, it));

/** Od takového souseda se měří k ose; od vany, sprchy, skříně a ostatního nábytku k hraně. */
export const axisFixture = (m: Model, it: Item): boolean => {
  const t = itemTemplateOf(m, it);
  return !!t && wallTemplate(t) && !has(BY_EDGE, t.id);
};

/** Sprcha a vana: plocha, přes kterou smí vést kóta. */
export const hasFloorArea = (m: Model, it: Item): boolean => isShower(m, it) || has(BATHS, keyOf(m, it));

const BASINS = ['washbasin', 'washbasinDouble', 'washbasinTop', 'washbasinInset'];
const PANS = ['wc', 'wcWall', 'bidet', 'bidetWall'];
/** Předmět, podle kterého je místnost koupelna nebo WC. */
export const isBathroomItem = (m: Model, it: Item): boolean =>
  isShower(m, it) || has([...BATHS, ...BASINS, ...PANS], keyOf(m, it));

/** Druh pro meze volného prostoru (bidet jako WC); null = mez pro něj není. */
export function limitKind(m: Model, it: Item): 'wc' | 'basin' | 'bath' | null {
  const id = keyOf(m, it);
  if (has(PANS, id)) return 'wc';
  if (id === 'washbasin' || id === 'washbasinDouble') return 'basin';
  return has(BATHS, id) ? 'bath' : null;
}
