// Klávesy velké kresby editoru: nová kresba poslouchá hned, jak vystřídá starou (rozvinutá deska ↔ pohled), ještě před
// vykreslením – jinak by rychlý Esc po „Přesunout jinam“ zapadl.
import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { attachEditorKeys } from './editor-keys.ts';

export function useEditorKeys(ref: RefObject<HTMLCanvasElement | null>, s: Session, id: string, on = true) {
  useLayoutEffect(() => (on && ref.current ? attachEditorKeys(ref.current, s, id) : undefined), [s, id, on]);
}
