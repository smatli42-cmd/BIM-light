// Celý dům najednou (návrhy 30. 12., B2): prvky všech podlaží včetně skrytých a zamčených, řezy, pohledy
// a umístění skupin jdou stejnou shodností. Terén, pozemky, sítě a poloha projektu nejsou prvky domu a stojí.
import type { CommandContext } from '../commands/types.ts';
import { placeGroups } from '../group/in-place.ts';
import { isTranslation, type Similarity } from '../group/placement.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allItems, selectionByKind } from '../rules/items.ts';
import { elevationName, isCompassName } from '../section/elevations.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { transformSelection } from './shape-registry.ts';
import { mapPt } from './similar.ts';
import type { SelectionIds } from './types.ts';
import { turnViews } from './whole-views.ts';

const LOCKABLE = ['drafts', 'symbols', 'planLevelDims'] as const;
type Lockable = Readonly<Record<Id, { readonly locked?: boolean }>>;

/** Model s položkami `ids` zamčenými, nebo odemčenými – zámek brání posunu jednotlivé položky, ne celého domu. */
function withLocks(m: Model, ids: ReadonlySet<Id>, locked: boolean): Model {
  if (!ids.size) return m;
  const part = (rec: Lockable) =>
    Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, ids.has(id) ? { ...x, locked } : x]));
  return { ...m, ...Object.fromEntries(LOCKABLE.map((k) => [k, part(m[k])])) };
}

const lockedIds = (m: Model): Set<Id> =>
  new Set(
    LOCKABLE.flatMap((k) => Object.entries(m[k] as Lockable).flatMap(([id, x]) => (x.locked ? [id] : []))),
  );

/**
 * Prvky domu ve tvaru výběru. Řezy posouvá `turnedSection`; kresba a značky v řezu, na výkrese a v bloku mají
 * vlastní souřadnice, které se s domem nemění.
 */
function houseSelection(m: Model): SelectionIds {
  const own = allItems(m).filter((it) => {
    if (it.kind === 'section') return false;
    return (it.kind !== 'draft' && it.kind !== 'symbol') || it.record.owner.kind === 'storey';
  });
  return selectionByKind(
    m,
    own.map((it) => it.id),
  );
}

/** Čára řezu nebo pohledu po shodnosti; pohled se jménem světové strany dostane jméno podle nového směru. */
function turnedSection(m: Model, s: Section, t: Similarity): Section {
  const next = { ...s, points: s.points.map((p) => mapPt(t, p)) };
  if (s.kind !== 'elevation' || !isCompassName(s.name)) return next;
  return { ...next, name: elevationName(m, sectionFrame(next).look) };
}

/** Automatické pohledy při posunu doběhnou za obálkou samy; otočené zůstanou u svých fasád. */
const follows = (s: Section, t: Similarity) => !!s.auto && !s.auto.locked && isTranslation(t);

/** Celý dům po shodnosti (posun nebo otočení v půdorysu); id zůstanou. */
export function transformBuilding(model: Model, t: Similarity, ctx: CommandContext): Model {
  const locked = lockedIds(model);
  const free = withLocks(model, locked, false);
  const moved = transformSelection(free, houseSelection(free), t, ctx);
  const sections = Object.fromEntries(
    Object.entries(moved.sections).map(([id, s]) => [id, follows(s, t) ? s : turnedSection(model, s, t)]),
  );
  const placed = placeGroups({ ...moved, sections }, Object.keys(moved.groups), t);
  return turnViews(withLocks(placed, locked, true), t);
}
