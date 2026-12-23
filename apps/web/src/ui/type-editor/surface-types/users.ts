// Kdo povrch používá: materiály, úpravy povrchů a přetřené plochy (seznam „Ukázat kde“); klik otevře nebo vybere.
import { ELEMENT_NAMES, type Element, type Id, type Model } from '@bim-light/core';
import { selectIds } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import { openType, type UseItem } from './parts.tsx';

/** „stěna S1 Zdivo 300“ – druh prvku a jeho typ. */
function nameOf(m: Model, e: Element): string {
  const typeId = 'typeId' in e ? String(e.typeId) : '';
  const t = m.wallTypes[typeId] ?? m.slabTypes[typeId] ?? m.roofTypes[typeId];
  return [ELEMENT_NAMES[e.category]?.[0] ?? 'prvek', t && [t.mark, t.name].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(' ');
}

export function lookUsers(s: Session, id: Id): UseItem[] {
  const m = s.model;
  const by = <T extends { id: Id; name: string; appearanceId?: string | null }>(list: T[], kind: string) =>
    list
      .filter((x) => x.appearanceId === id)
      .map((x) => ({ id: x.id, name: x.name, kind, onOpen: () => openType(s, x.id) }));
  const painted = Object.values(m.elements).filter((e) =>
    Object.values(e.surfaces ?? {}).some((x) => x.appearanceId === id),
  );
  return [
    ...by(Object.values(m.materials), 'materiál'),
    ...by(Object.values(m.coveringTypes), 'úprava povrchu'),
    ...painted.map((e) => ({
      id: e.id,
      name: nameOf(m, e),
      kind: 'přetřená plocha',
      onOpen: () => (selectIds(s, [e.id]), s.changed()),
    })),
  ];
}
