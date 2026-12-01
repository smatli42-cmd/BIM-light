// Spojit prvky (požadavek uživatele 2026-11-28; Revit Oříznout / prodloužit, Archicad Oříznout k prvku):
// klik na první trám a na druhý prvek. Druhý trám: automaticky roh (konce obou u průsečíku os → pokos,
// nebo tupý spoj), jinak první k líci druhého; deska → k líci desky, střecha → k rovině střechy. S předem
// vybranými trámy (2 a víc) je první klik cíl – všechny vybrané se k němu oříznou. Stejně v půdorysu, řezu
// i 3D (společný stav nástroje). Model mění jen příkazy beam.joinCorner / beam.trimToElement (jako AI).
// Strop + střecha (pokyn uživatele 2026-12-01, Archicad Spojit / oříznout ke střeše): klik na strop a na
// střechu (v libovolném pořadí) = slab.joinRoof – společné vrstvy přejdou ze stropu do střechy.
import { joinKind, sectionPickAt, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';

/** Způsob spojení dvou trámů: automaticky, pokos, tupý spoj (první na druhý), k prvku. */
export type JoinMode = 'auto' | 'miter' | 'butt' | 'trim';

export interface JoinState {
  mode: JoinMode;
  /** První kliknutý trám (čeká na druhý prvek). */
  first: Id | null;
  /** Trámy vybrané před spuštěním nástroje (hromadně k jednomu cíli). */
  many: Id[];
}

const states = new WeakMap<Session, JoinState>();

export function joinState(s: Session): JoinState {
  let st = states.get(s);
  if (!st) {
    st = { mode: 'auto', first: null, many: [] };
    states.set(s, st);
  }
  return st;
}

/** Spuštění nástroje: zapamatuje vybrané trámy (2+ = hromadně k cíli). */
export function startJoin(s: Session) {
  const st = joinState(s);
  st.first = null;
  st.many = s.selection.beams.length >= 2 ? [...s.selection.beams] : [];
}

export function joinHint(s: Session): string {
  const st = joinState(s);
  if (st.many.length)
    return `Klikni na prvek, ke kterému se ${st.many.length} vybraných trámů oříznou / prodlouží.`;
  const first = st.first ? s.model.elements[st.first] : undefined;
  if (first?.category === 'slab') return 'Klikni na střechu, ke které se strop napojí. Esc zruší.';
  if (first?.category === 'roof') return 'Klikni na strop, který se na střechu napojí. Esc zruší.';
  if (st.first) return 'Klikni na druhý prvek: trám (roh nebo k líci), desku nebo střechu. Esc zruší.';
  return 'Klikni na první trám (ten se zakončí), nebo na strop a pak na střechu (napojení stropu).';
}

function joinTwo(s: Session, a: Id, target: Id) {
  const st = joinState(s);
  const el = s.model.elements[target];
  if (el?.category !== 'beam') return s.run('beam.trimToElement', { beamIds: [a], targetId: target });
  const first = s.model.elements[a];
  if (first?.category !== 'beam') return;
  const kind = st.mode === 'auto' ? joinKind(s.model, first, el) : null;
  if (st.mode === 'trim' || kind === 'trim')
    return s.run('beam.trimToElement', { beamIds: [a], targetId: target });
  return s.run('beam.joinCorner', {
    beamId: a,
    otherId: target,
    mode: st.mode === 'butt' ? 'butt' : 'miter',
  });
}

/** Klik na prvek (id z půdorysu, řezu nebo 3D); null = klik mimo prvek. */
export function joinClick(s: Session, id: Id | null) {
  const st = joinState(s);
  const el = id ? s.model.elements[id] : undefined;
  const ok = el && (el.category === 'beam' || el.category === 'slab' || el.category === 'roof');
  if (!id || !ok) return s.toast('Klikni na trám, desku nebo střechu.', 'bad');
  if (st.many.length) {
    s.run('beam.trimToElement', { beamIds: st.many.filter((b) => b !== id), targetId: id });
    st.many = [];
    return;
  }
  if (!st.first) {
    st.first = id;
    const k = el.category;
    s.selection.set(
      [],
      [],
      [],
      k === 'slab' ? [id] : [],
      [],
      [],
      [],
      [],
      k === 'roof' ? [id] : [],
      k === 'beam' ? [id] : [],
    );
    return s.changed();
  }
  const a = st.first;
  st.first = null;
  if (a === id) return;
  const kind = s.model.elements[a]?.category;
  if (kind === 'beam') return joinTwo(s, a, id);
  // Strop a střecha v libovolném pořadí: napojení stropu na střechu.
  const pair =
    kind === 'slab' && el.category === 'roof'
      ? [a, id]
      : kind === 'roof' && el.category === 'slab'
        ? [id, a]
        : null;
  if (!pair) return s.toast('Strop se napojuje na střechu: klikni na strop a na střechu.', 'bad');
  s.run('slab.joinRoof', { slabId: pair[0], roofId: pair[1] });
}

/** Esc: zruší první klik; false = nebylo co rušit. */
export function joinEscape(s: Session): boolean {
  const st = joinState(s);
  if (!st.first && !st.many.length) return false;
  st.first = null;
  st.many = [];
  return true;
}

/** Spojit prvky v okně řezu: trám, deska nebo střecha pod bodem výkresu (řezaná i za řezem). */
export function joinInSection(s: Session, sectionId: Id, p: Vec2, tol: number) {
  const sec = s.model.sections[sectionId];
  const ids = sec ? sectionPickAt(s.model, sec, p, tol) : [];
  const kinds = ['beam', 'slab', 'roof'];
  joinClick(s, ids.find((id) => kinds.includes(s.model.elements[id]?.category ?? '')) ?? null);
}
