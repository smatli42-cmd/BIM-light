// Výška a vršek nové stěny z panelu nástroje Stěna (připomínka uživatele 2026-11-29; Revit Top Constraint
// při kreslení). Pamatuje se na sezení; vybrané podlaží se ukládá podle id, takže v jiném podlaží půdorysu
// se N přepočte (cíl pod / v úrovni podlaží = podlaží nad). K desce / Ke střeše = attachTop příkazu.
import { storeyStack, type HeightBinding, type HeightTop, type Id } from '@bim-light/core';
import type { Session } from './session.ts';

export interface NewWallHeight {
  baseOffset: number;
  choice: 'height' | 'storey' | 'slab' | 'roof';
  /** Cílové podlaží (null = horní úroveň nejvyššího podlaží). */
  storeyId: Id | null;
  value: number;
  offset: number;
}

const state = new WeakMap<Session, NewWallHeight>();

export function newWallHeight(s: Session): NewWallHeight {
  let h = state.get(s);
  if (!h) {
    h = { baseOffset: 0, choice: 'storey', storeyId: nextStorey(s), value: 3000, offset: 0 };
    state.set(s, h);
  }
  return h;
}

function nextStorey(s: Session): Id | null {
  const { stack, index } = storeyStack(s.model, s.storeyId);
  return stack[index + 1]?.id ?? null;
}

/** N = počet podlaží od podlaží kreslení k cíli; cíl neexistuje nebo není nad = podlaží nad (N = 1). */
function storeysTo(s: Session, target: Id | null): number {
  const { stack, index } = storeyStack(s.model, s.storeyId);
  const t = target === null ? stack.length : stack.findIndex((x) => x.id === target);
  return t > index ? t - index : 1;
}

/** Parametry výšky pro wall.create / wall.chain / wall.rectangle. */
export function newWallParams(s: Session): { height: HeightBinding; attachTop?: 'slab' | 'roof' } {
  const h = newWallHeight(s);
  const top: HeightTop =
    h.choice === 'height'
      ? { kind: 'height', value: h.value }
      : { kind: 'storey', storeys: storeysTo(s, h.storeyId), offset: h.choice === 'storey' ? h.offset : 0 };
  const height = { baseStoreyId: s.storeyId, baseOffset: h.baseOffset, top };
  return h.choice === 'slab' || h.choice === 'roof' ? { height, attachTop: h.choice } : { height };
}
