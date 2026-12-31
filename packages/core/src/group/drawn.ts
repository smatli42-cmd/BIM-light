// Co se nakreslilo v režimu Upravit skupinu a které klíče výběru skupiny neznají (revize 04-3): druhy se berou
// z registru (sloupce `groupMember` a `hosts`), ne z ručního výčtu částí modelu. Nový druh, který může být
// členem skupiny, se tu objeví sám.
import type { Id } from '../ids/index.ts';
import type { RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES, ELEMENT_KINDS, type ElementKind } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import { PICK_KEYS, pickKeyOfKind, type PickKey } from '../selection/keys.ts';
import { leafMembers, topGroupOf } from './members.ts';
import { ownedByStairs, railingHosts } from './stairs.ts';

const isMember = (kind: ElementKind): boolean => CROSS_RULES[kind].groupMember !== null;

/**
 * Druhy, které se po nakreslení přidávají do skupiny samy. Otvor ve stěně ne: patří skupině své stěny
 * (`groupOf`), takže jde s ní.
 */
const DRAWN_KINDS: readonly ElementKind[] = ELEMENT_KINDS.filter((k) => isMember(k) && k !== 'opening');
const DRAWN_PARTS: readonly RecordPart[] = [...new Set(DRAWN_KINDS.map((k) => CROSS_RULES[k].part))];

type Records = Readonly<Record<Id, unknown>>;

/**
 * Prvky, které v modelu `now` přibyly oproti `base` a mohou být členem skupiny (registr, sloupec
 * `groupMember`) – bez prvků, které už ve skupině jsou (kopie v jiných instancích, prvky nové vnořené skupiny),
 * a bez toho, co patří schodišti (otvor ve stropě, zábradlí na schodišti). Zábradlí na desce nebo schodišti,
 * které nejsou nové ani ve skupině `groupId`, se nepřidá.
 */
export function drawnSince(base: Model, now: Model, groupId?: Id): Id[] {
  const fresh = DRAWN_PARTS.flatMap((part) => {
    const before = base[part] as Records;
    const after = now[part] as Records;
    return after === before ? [] : Object.keys(after).filter((id) => !(id in before));
  });
  if (!fresh.length) return fresh;
  const owned = ownedByStairs(now, new Set(Object.keys(now.stairs)));
  const near = new Set([...fresh, ...(groupId ? leafMembers(now, groupId) : [])]);
  return fresh.filter((id) => {
    const it = itemOf(now, id);
    if (railingHosts(now, id).some((h) => !near.has(h))) return false;
    return !!it && DRAWN_KINDS.includes(it.kind) && !owned.has(id) && !topGroupOf(now, id);
  });
}

/** Zná skupina tento druh? Je členem sám, nebo jde se svým hostitelem, který členem je (otvor se stěnou). */
const groupsKnow = (kind: ElementKind): boolean =>
  isMember(kind) || ELEMENT_KINDS.some((h) => isMember(h) && CROSS_RULES[h].hosts.includes(kind));

/** Klíče výběru, které skupiny neznají (značka řezu, 2D kresba): do skupiny nejdou a výběr skupiny je nechá. */
export const UNGROUPED_KEYS: readonly PickKey[] = PICK_KEYS.filter(
  (key) => !ELEMENT_KINDS.some((k) => pickKeyOfKind(k) === key && groupsKnow(k)),
);
