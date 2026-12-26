// Nástroj Podhled (docs/navrh-podhledy.md 5, stav Nový podhled): výchozí nastavení nového podhledu a otevřená
// stránka úrovně vybraného. Stav rozhraní mimo model, jeden na session; model mění jen příkazy ceiling.*.
import {
  ceilingTypeOptions,
  DEFAULT_CEILING_DROP,
  DEFAULT_CEILING_KEY,
  roomFloorLevel,
  roomPolys,
  roomStructureLevel,
  type CeilingHeight,
  type CeilingTypeOption,
  type Id,
} from '@bim-light/core';
import type { Session } from './session.ts';

export type CeilingPlace = 'room' | 'own';
/** Tvar vlastního obrysu; body = řetěz úseček a oblouků. */
export type CeilingShape = 'rect' | 'rotated' | 'polygon' | 'circle';

export interface CeilingDefaults {
  place: CeilingPlace;
  shape: CeilingShape;
  /** Id typu v projektu, nebo klíč knihovny. */
  typeRef: string;
  /** Výška tak, jak ji uživatel zadal (od podlahy, nebo pod stropem). */
  height: CeilingHeight;
  /** Místnost pod kurzorem: z jejího stropu se dopočítá druhé pole výšky. */
  over: Id | null;
}

const defaults = new WeakMap<Session, CeilingDefaults>();

export function ceilingDefaults(s: Session): CeilingDefaults {
  let d = defaults.get(s);
  if (!d) {
    d = {
      place: 'room',
      shape: 'rect',
      typeRef: DEFAULT_CEILING_KEY,
      height: { from: 'slab', value: DEFAULT_CEILING_DROP },
      over: null,
    };
    defaults.set(s, d);
  }
  return d;
}

export function setCeilingDefaults(s: Session, p: Partial<CeilingDefaults>) {
  Object.assign(ceilingDefaults(s), p);
  s.changed();
}

/** Skladba nových podhledů (klíč knihovny po prvním založení ukazuje na typ projektu). */
export function newCeilingType(s: Session): CeilingTypeOption | undefined {
  const { typeRef } = ceilingDefaults(s);
  const list = ceilingTypeOptions(s.model);
  return list.find((t) => t.ref === typeRef) ?? list.find((t) => t.key === typeRef) ?? list[0];
}

/** Výška stropu nad podlahou (mm): místnost pod kurzorem, jinak první uzavřená místnost podlaží, jinak podlaží. */
export function structureOver(s: Session): number {
  const { over } = ceilingDefaults(s);
  const here = Object.values(s.model.rooms).filter((r) => r.storeyId === s.storeyId);
  const room = here.find((r) => r.id === over) ?? here.find((r) => roomPolys(s.model, r).length);
  if (room) return Math.round(roomStructureLevel(s.model, room) - roomFloorLevel(s.model, room));
  return s.model.storeys[s.storeyId]?.height ?? 2800;
}

/** Obě pole výšky nového podhledu (mm). */
export function newHeights(s: Session): { structure: number; clear: number; drop: number } {
  const structure = structureOver(s);
  const { from, value } = ceilingDefaults(s).height;
  return from === 'slab'
    ? { structure, clear: structure - value, drop: value }
    : { structure, clear: value, drop: structure - value };
}

/** Společné parametry ceiling.create z nastavení nástroje. */
export function ceilingParams(s: Session) {
  const { from, value } = ceilingDefaults(s).height;
  return {
    typeId: newCeilingType(s)?.ref ?? DEFAULT_CEILING_KEY,
    ...(from === 'slab' ? { drop: value } : { clearHeight: value }),
  };
}

const pages = new WeakMap<Session, Id>();

/** Otevřená stránka úrovně Základní u vybraného podhledu. */
export const levelOpen = (s: Session, id: Id): boolean => pages.get(s) === id;
export function openLevel(s: Session, id: Id | null) {
  if (id) pages.set(s, id);
  else pages.delete(s);
  s.changed();
}

/** Vybere podhled a ukáže ho v panelu. */
export function showCeiling(s: Session, id: Id) {
  pages.delete(s);
  s.setTool('select');
  s.selection.only('ceilingIds', [id]);
  s.changed();
}

export function deleteCeilings(s: Session, ceilingIds: readonly Id[]) {
  if (!s.run('ceiling.delete', { ceilingIds }).ok) return;
  const one = ceilingIds.length === 1;
  s.toast(one ? 'Podhled je smazaný. Zpět ho vrátí.' : 'Podhledy jsou smazané. Zpět je vrátí.');
}
