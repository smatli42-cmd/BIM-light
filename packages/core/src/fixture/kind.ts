// Zařizovací předmět u stěny (docs/navrh-zarizovaci-predmety.md kap. 6, etapa Z1): které šablony se uchycují zády na
// líc stěny a od čeho se u nich měří. Mísa na desku a dřez se osazují do desky (item/seating), sem nepatří.
import { itemTemplateOf } from '../item/frame.ts';
import { builtinOf } from '../item/template-for.ts';
import type { ItemTemplate } from '../item/templates/spec.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';

/** Vestavěné šablony, které stojí nebo visí zády ke stěně. */
export const WALL_FIXTURES = ['washbasin', 'wc', 'wcWall', 'bathtub', 'radiator'] as const;
/** Vestavěné šablony, které leží v desce nábytku. */
export const TOP_FIXTURES = ['washbasinTop', 'sink'] as const;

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

/** Od takového souseda se měří k ose; od vany, skříně a ostatního nábytku k hraně. */
export const axisFixture = (m: Model, it: Item): boolean => {
  const t = itemTemplateOf(m, it);
  return wallTemplate(t) && t?.id !== 'bathtub';
};

/** Druh pro meze volného prostoru; null = mez pro něj není. */
export function limitKind(m: Model, it: Item): 'wc' | 'basin' | 'bath' | null {
  const id = builtinOf(m.itemTypes?.[it.typeId]?.source);
  if (id === 'wc' || id === 'wcWall') return 'wc';
  if (id === 'washbasin') return 'basin';
  return id === 'bathtub' ? 'bath' : null;
}
